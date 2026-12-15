import type { Donation, Distribution, Match, Need } from "@/services/platform";
import { garmentKey } from "./garments";
export const held = (row: Match) => row.status === "APPROVED" || row.status === "CONFIRMED";
export function expiredOffer(m: Match, now = Date.now()) {
  return !!m.expired || (m.status==="APPROVED" && !!m.expiresAt && Date.parse(m.expiresAt)<=now);
}
export function appointment(d: Distribution, now = Date.now()) {
  if ((d.status!=="SCHEDULED" && d.status!=="RESCHEDULED") || !d.scheduledAt) return undefined;
  return Date.parse(d.scheduledAt) < now ? "overdue" : "upcoming";
}
const total = (rows: Match[]) => rows.reduce((n,m) => n+m.quantity,0);
export function unallocated(n: Need, matches: Match[]) {
  if (n.status !== "OPEN" && n.status !== "PARTIALLY_FULFILLED") return 0;
  return n.quantity - n.fulfilled - total(matches.filter(m => m.needId === n.id && held(m)));
}
export function inventory(d: Donation, matches: Match[]) {
  const rows = matches.filter(m => m.donationId === d.id);
  const reserved = total(rows.filter(held));
  const distributed = total(rows.filter(m => m.status === "COMPLETED"));
  return { reserved, distributed, available: (d.status === "APPROVED" ? d.verifiedQuantity : 0)-reserved-distributed };
}
export function consistentStock(d: Donation, matches: Match[]) {
  const stock = inventory(d,matches);
  return stock.available >= 0 && (d.reserved === undefined || d.reserved === stock.reserved)
    && (d.distributed === undefined || d.distributed === stock.distributed);
}
// Only use with complete, role-scoped lists from the same snapshot.
export function consistentDemand(needs: Need[], matches: Match[]) {
  const totals = new Map<string,{reserved:number; delivered:number}>();
  for (const m of matches) {
    if (!held(m) && m.status!=="COMPLETED") continue;
    const sums = totals.get(m.needId) ?? {reserved:0,delivered:0};
    if (held(m)) sums.reserved+=m.quantity;
    else sums.delivered+=m.quantity;
    totals.set(m.needId,sums);
  }
  return needs.every(n=>{
    const sums=totals.get(n.id);
    const remaining=n.status==="CANCELLED" ? 0 : n.quantity-n.fulfilled;
    return (sums?.reserved ?? 0)<=remaining && (sums?.delivered ?? 0)===n.fulfilled;
  });
}
export function consistentHandovers(matches: Match[], distributions: Distribution[]) {
  const allocations = new Map(matches.map(m=>[m.id,m]));
  const seen = new Set<string>();
  for (const row of distributions) {
    const allocation = allocations.get(row.matchId);
    if (!allocation || row.quantity !== allocation.quantity || seen.has(row.matchId)) return false;
    const required = row.status==="COMPLETED" ? "COMPLETED" : row.status==="CANCELLED" ? "CANCELLED" : "CONFIRMED";
    if (allocation.status !== required) return false;
    seen.add(row.matchId);
  }
  return matches.every(m=>m.status!=="COMPLETED" || seen.has(m.id));
}
export function compatibleLot(d: Donation, n: Need) {
  if (d.status !== "APPROVED") return false;
  if (d.donorRef && d.donorRef === n.receiverRef) return false;
  const group = d.inspection?.group || d.group;
  if (group && n.group && group !== n.group) return false;
  const verified = d.inspection ?? d;
  return garmentKey(verified.category,verified.size) === garmentKey(n.category,n.size);
}
export function canApprove(m: Match, donations: Donation[], needs: Need[], matches: Match[]) {
  const d = donations.find(x => x.id === m.donationId);
  const n = needs.find(x => x.id === m.needId);
  if (!d || !n || !compatibleLot(d,n) || m.status !== "SUGGESTED" || !Number.isSafeInteger(m.quantity) || m.quantity <= 0) return false;
  if (garmentKey(m.category,m.size) !== garmentKey(n.category,n.size)) return false;
  return consistentStock(d,matches) && inventory(d,matches).available >= m.quantity && unallocated(n,matches) >= m.quantity;
}
