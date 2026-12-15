import { requestItem, garment, inspection, type Command, type Role, type Need, type Item } from "../platform";
import type { DemoState } from "./store";
import { demandId } from "./store";
import { canApprove, compatibleLot, held as reserved, inventory, unallocated } from "../../features/workspace/quantities";

function requireCondition(value: unknown, message = "Trạng thái đã thay đổi. Hãy tải lại danh sách."): asserts value {
  if (!value) throw new Error(message);
}
const weights = { eligible:70, LOW:5, MEDIUM:12, HIGH:20, maxWaiting:10 };
function score(n: Need, now: number) {
  const days = n.createdAt ? Math.max(0,Math.floor((now-Date.parse(n.createdAt))/86400000)) : 0;
  return weights.eligible + (n.priority ? weights[n.priority] : 0) + Math.min(weights.maxWaiting,days);
}
function openTarget(needs: Need[], id: string, item: Item) {
  const key = demandId(item.category,item.size);
  return needs.some(n => (n.status==="OPEN" || n.status==="PARTIALLY_FULFILLED") && n.fulfilled < n.quantity &&
    key === demandId(n.category,n.size) && (!n.group || n.group === item.group) &&
    // Previously saved drafts used the two-field key.
    (id === demandId(n.category,n.size,n.group) || id === key));
}
export function applyCommand(s: DemoState, actor: { id: string; role: Role }, cmd: Command) {
  const role = (r: Role) => requireCondition(actor.role === r, "Bạn không có quyền thực hiện thao tác này.");
  const uid = () => crypto.randomUUID();
  if (cmd.type === "donate" || cmd.type === "request") {
    const fields = cmd.type === "donate" ? garment.parse(cmd.item) : requestItem.parse(cmd.item);
    fields.size = fields.size.toUpperCase();
    if (cmd.type === "donate") {
      role("DONOR");
      if (cmd.target) requireCondition(openTarget(s.needs,cmd.target,fields),
        "Nhu cầu mục tiêu đã thay đổi. Hãy chọn lại nhu cầu.");
      const groupId = uid();
      const lines = [fields,...(cmd.additional ?? []).map(line=>garment.parse(line))];
      requireCondition(lines.length <= 20, "Tối đa 20 loại đồ mỗi lần gửi.");
      for (const [index,line] of lines.entries()) {
        s.donations.push({ ...line, size:line.size.toUpperCase(), id:index===0 ? groupId : uid(), groupId,
          createdAt:new Date().toISOString(), owner:actor.id, status:cmd.submitNow ? "PENDING" : "DRAFT",
          verifiedQuantity:0,target:index===0 ? cmd.target : undefined });
      }
    } else {
      role("RECEIVER");
      s.needs.push({ ...fields, id: uid(), owner: actor.id, fulfilled: 0, status: "OPEN", createdAt:new Date().toISOString() });
    }
    return;
  }
  if(cmd.type==="editNeed") {
    role("RECEIVER");
    const n=s.needs.find(n=>n.id===cmd.id && n.owner===actor.id);
    requireCondition(n?.status==="OPEN" && !s.matches.some(m=>m.needId===cmd.id && reserved(m)),
      "Chỉ có thể sửa nhu cầu đang mở và chưa có phân bổ đang giữ.");
    const fields=requestItem.parse(cmd.item);
    Object.assign(n,fields,{size:fields.size.toUpperCase(),priority:undefined});
    for(const m of s.matches.filter(m=>m.needId===n.id && m.status==="SUGGESTED")) {m.status="CANCELLED";m.withdrawn=true;}
    return;
  }
  if (cmd.type === "deleteDraft") {
    role("DONOR");
    const index = s.donations.findIndex(d=>d.id===cmd.id && d.owner===actor.id && d.status==="DRAFT");
    requireCondition(index>=0);
    s.donations.splice(index,1);
    return;
  }
  if (cmd.type === "editDraft") {
    role("DONOR");
    const d = s.donations.find(row => row.id === cmd.id);
    requireCondition(d && d.owner === actor.id && d.status === "DRAFT");
    const fields = garment.parse(cmd.item);
    if (d.target) requireCondition(demandId(d.category,d.size,d.group) === demandId(fields.category,fields.size,fields.group), "Giữ nguyên loại đồ và cỡ cho nhu cầu đã chọn.");
    Object.assign(d,fields,{ size:fields.size.toUpperCase() });
    if (cmd.removePhoto) delete d.photoUrl;
    return;
  }
  if (cmd.type === "submit" || cmd.type === "verify" || cmd.type === "reject") {
    const d = s.donations.find(row => row.id === cmd.id);
    requireCondition(d);
    if (cmd.type === "submit") {
      role("DONOR"); requireCondition(d.owner === actor.id && d.status === "DRAFT");
      if (cmd.general) delete d.target;
      requireCondition(!d.target || openTarget(s.needs,d.target,d),
        "Nhu cầu mục tiêu đã đóng. Bạn có thể gửi dưới dạng quyên góp chung.");
      d.status = "PENDING";
    } else {
      role("ORGANIZATION"); requireCondition(d.status === "PENDING" && d.owner !== actor.id);
      if (cmd.type === "reject") {
        requireCondition(cmd.reason.trim(), "Cần ghi lý do từ chối.");
        d.status = "REJECTED"; d.reason = cmd.reason.trim();
      } else {
        requireCondition(Number.isInteger(cmd.quantity) && cmd.quantity > 0 && cmd.quantity <= d.quantity);
        d.inspection = inspection.parse(cmd.inspection);
        d.status = "APPROVED"; d.verifiedQuantity = cmd.quantity;
      }
    }
    return;
  }
  if (cmd.type === "priority") {
    role("ORGANIZATION");
    const n = s.needs.find(row => row.id === cmd.id);
    requireCondition(n && ["OPEN","PARTIALLY_FULFILLED"].includes(n.status));
    n.priority = cmd.priority;
    for (const m of s.matches.filter(m => m.needId === n.id && m.status === "SUGGESTED")) m.score = score(n,Date.now());
    return;
  }
  if (cmd.type === "generate") {
    role("ORGANIZATION");
    const now = Date.now();
    for (const d of s.donations) for (const n of s.needs) {
      if (d.owner === n.owner) continue;
      const supply = d.inspection ?? d;
      const quantity = compatibleLot(d,n) ? Math.min(inventory(d,s.matches).available, unallocated(n,s.matches)) : 0;
      const existing = s.matches.find(m => m.donationId === d.id && m.needId === n.id && m.status === "SUGGESTED");
      if (existing) {
        if (quantity > 0 && existing.quantity === quantity) { existing.score = score(n,now); continue; }
        // A stale approval must never reserve a different quantity under the same ID.
        existing.status = "CANCELLED";
        existing.withdrawn = true;
      }
      if (quantity <= 0) continue;
      if (s.matches.some(m => m.donationId === d.id && m.needId === n.id &&
        (m.status === "REJECTED" || (m.status === "CANCELLED" && !m.withdrawn)))) continue;
      s.matches.push({ id: uid(), donationId: d.id, needId: n.id, category: n.category, size: n.size, quantity, condition:supply.condition, photoUrl:d.photoUrl, explanation:["Loại trang phục và kích thước phù hợp.","Lô đồ đã qua kiểm tra thực tế."], score:score(n,now), status: "SUGGESTED" });
    }
    return;
  }
  if (cmd.type === "cancelNeed") {
    role("RECEIVER");
    const n = s.needs.find(row => row.id === cmd.id && row.owner === actor.id);
    requireCondition(n && ["OPEN","PARTIALLY_FULFILLED"].includes(n.status) && !s.matches.some(m => m.needId === n.id && reserved(m)));
    n.status = "CANCELLED";
    for (const m of s.matches.filter(m => m.needId === n.id && m.status === "SUGGESTED")) m.status = "CANCELLED";
    return;
  }
  if (cmd.type === "complete" || cmd.type === "reschedule" || cmd.type === "cancelDistribution") {
    role("ORGANIZATION");
    const dist = s.distributions.find(row => row.id === cmd.id);
    requireCondition(dist && (["SCHEDULED","RESCHEDULED"].includes(dist.status) || (cmd.type==="cancelDistribution" && dist.status==="PENDING")));
    const m = s.matches.find(row => row.id === dist.matchId);
    requireCondition(m?.status === "CONFIRMED");
    if (cmd.type === "complete") {
      const n = s.needs.find(row => row.id === m.needId);
      const lot = s.donations.find(d=>d.id===m.donationId);
      requireCondition(lot?.status==="APPROVED" && inventory(lot,s.matches).available >= 0 &&
        dist.quantity === m.quantity && m.quantity > 0 && n && ["OPEN","PARTIALLY_FULFILLED"].includes(n.status) &&
        unallocated(n,s.matches) >= 0, "Kho, phiếu bàn giao và nhu cầu chưa khớp. Hãy đối chiếu trước khi trao.");
      n.fulfilled += m.quantity;
      n.status = n.fulfilled === n.quantity ? "FULFILLED" : "PARTIALLY_FULFILLED";
      dist.status = "COMPLETED"; dist.completedAt = new Date().toISOString(); m.status = "COMPLETED";
    } else if (cmd.type === "cancelDistribution") {
      dist.status = "CANCELLED"; m.status = "CANCELLED"; m.withdrawn = true;
    } else {
      requireCondition(Date.parse(cmd.scheduledAt) > Date.now() && cmd.location.trim());
      (dist.history ??= []).push({ role:"ORGANIZATION",at:new Date().toISOString(),label:"Lịch trước · "+dist.location+" · "+new Date(dist.scheduledAt!).toLocaleString("vi-VN") });
      dist.scheduledAt = cmd.scheduledAt; dist.location = cmd.location; dist.instructions=cmd.instructions; dist.status = "RESCHEDULED";
    }
    return;
  }
  const m = s.matches.find(row => row.id === cmd.id);
  requireCondition(m);
  if (cmd.type === "confirm" || cmd.type === "refuse") {
    role("RECEIVER");
    requireCondition(m.status === "APPROVED" && s.needs.some(n => n.id === m.needId && n.owner === actor.id));
    m.status = cmd.type === "confirm" ? "CONFIRMED" : "CANCELLED";
    if(cmd.type==="confirm") s.distributions.push({id:uid(),matchId:m.id,quantity:m.quantity,location:"",status:"PENDING"});
  } else {
    role("ORGANIZATION");
    if (cmd.type === "schedule") {
      const pending=s.distributions.find(d=>d.matchId===m.id);
      requireCondition(m.status==="CONFIRMED" && (!pending || pending.status==="PENDING"));
      requireCondition(Date.parse(cmd.scheduledAt) > Date.now() && cmd.location.trim());
      const appointment={location:cmd.location,scheduledAt:cmd.scheduledAt,instructions:cmd.instructions,status:"SCHEDULED" as const};
      if(pending) Object.assign(pending,appointment);
      else s.distributions.push({id:uid(),matchId:m.id,quantity:m.quantity,...appointment});
    } else {
      requireCondition(m.status === "SUGGESTED");
      if (cmd.type === "approve") {
        const supply=s.donations.find(d=>d.id===m.donationId);
        const demand=s.needs.find(n=>n.id===m.needId);
        requireCondition(supply && demand && supply.owner!==demand.owner && canApprove(m,s.donations,s.needs,s.matches),
          "Kho hoặc nhu cầu đã thay đổi. Hãy chạy lại ghép đôi.");
        m.status = "APPROVED";
        m.expiresAt = new Date(Date.now()+72*60*60*1000).toISOString();
      } else {
        requireCondition(cmd.reason.trim(), "Ghi lý do bỏ đề xuất.");
        m.status = "REJECTED";
        m.reason = cmd.reason.trim();
      }
    }
  }
}
