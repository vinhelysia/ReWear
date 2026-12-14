import type { Donation, Match, Need } from "@/services/platform";
import { garmentKey } from "./garments";
const held = (row: Match) => row.status === "APPROVED" || row.status === "CONFIRMED";
const total = (rows: Match[]) => rows.reduce((n,m) => n+m.quantity,0);
export function inventory(d: Donation, matches: Match[]) {
  const rows = matches.filter(m => m.donationId === d.id);
  const reserved = total(rows.filter(held));
  const distributed = total(rows.filter(m => m.status === "COMPLETED"));
  return { reserved, distributed, available: d.verifiedQuantity-reserved-distributed };
}
export function canApprove(m: Match, donations: Donation[], needs: Need[], matches: Match[]) {
  const d = donations.find(x => x.id === m.donationId);
  const n = needs.find(x => x.id === m.needId);
  if (!d || d.status !== "APPROVED" || !n || !["OPEN","PARTIALLY_FULFILLED"].includes(n.status) || m.status !== "SUGGESTED") return false;
  const key = garmentKey(m.category,m.size);
  if (key !== garmentKey(d.inspection?.category ?? d.category,d.inspection?.size ?? d.size) || key !== garmentKey(n.category,n.size)) return false;
  const heldForNeed = total(matches.filter(x => x.needId === n.id && held(x)));
  return inventory(d,matches).available >= m.quantity && n.quantity-n.fulfilled-heldForNeed >= m.quantity;
}
