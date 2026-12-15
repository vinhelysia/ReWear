import type { Command, Role } from "../platform";
import type { DemoState } from "./store";

const labels: Record<Command["type"],string> = {
  editNeed:"Chỉnh sửa nhu cầu",donate:"Tạo bản nháp",editDraft:"Cập nhật bản nháp",deleteDraft:"Xóa bản nháp",request:"Đăng nhu cầu",priority:"Xác minh ưu tiên",
  submit:"Gửi kiểm duyệt",verify:"Duyệt số lượng thực nhận",reject:"Từ chối quyên góp",generate:"Tạo đề xuất",
  approve:"Duyệt giữ đồ",decline:"Bỏ đề xuất",confirm:"Đồng ý nhận",refuse:"Từ chối nhận",cancelNeed:"Hủy nhu cầu",
  schedule:"Hẹn lịch",reschedule:"Đổi lịch",complete:"Hoàn tất bàn giao",cancelDistribution:"Hủy bàn giao",
};
export function recordChange(s:DemoState, role:Role, cmd:Command) {
  // Internal proposals and review decisions stay out of member histories.
  if (cmd.type==="generate" || cmd.type==="decline") return;
  const event={role,at:new Date().toISOString(),label:labels[cmd.type]};
  if(cmd.type==="donate") {
    const count=1+(cmd.additional?.length ?? 0);
    for(const d of s.donations.slice(-count)) {
      (d.history??=[]).push(cmd.submitNow ? {...event,label:labels.submit} : event);
    }
    return;
  }
  const id="id" in cmd ? cmd.id : undefined;
  const dist=cmd.type==="schedule" || cmd.type==="confirm" ? s.distributions.find(d=>d.matchId===id) : s.distributions.find(d=>d.id===id);
  const m=s.matches.find(m=>m.id===(dist?.matchId ?? id));
  const d=s.donations.find(d=>d.id===(m?.donationId ?? id));
  const n=cmd.type==="request" ? s.needs.at(-1) : s.needs.find(n=>n.id===(m?.needId ?? id));
  if(d) (d.history??=[]).push(event);
  if(n) (n.history??=[]).push(event);
  if(dist) (dist.history??=[]).push(event);
}
export function notifyChanges(s:DemoState, actor:string, cmd:Command) {
  function add(owner:string|undefined,title:string,href:string) {
    if(owner) (s.notices??=[]).push({id:crypto.randomUUID(),owner,title,href,readAt:null,createdAt:new Date().toISOString()});
  }
  const org="demo-ORGANIZATION";
  if(cmd.type==="submit") return add(org,"Có quyên góp mới cần kiểm duyệt.","/organization/verification/"+cmd.id);
  if(cmd.type==="donate" && cmd.submitNow) {
    for(const d of s.donations.slice(-(1+(cmd.additional?.length ?? 0)))) add(org,"Có quyên góp mới cần kiểm duyệt.","/organization/verification/"+d.id);
  }
  if(cmd.type==="editNeed") return add(org,"Người nhận đã cập nhật nhu cầu.","/organization/needs/"+cmd.id);
  if(cmd.type==="request") return add(org,"Có nhu cầu mới trong cộng đồng.","/organization/needs/"+s.needs.at(-1)!.id);
  if(cmd.type==="verify" || cmd.type==="reject") {
    const d=s.donations.find(d=>d.id===cmd.id);
    return add(d?.owner,cmd.type==="verify" ? `Đã duyệt ${cmd.quantity} món từ quyên góp của bạn.` : "Quyên góp đã có kết quả kiểm duyệt.","/donor/donations/"+cmd.id);
  }
  if(!("id" in cmd)) return;
  const dist=cmd.type==="schedule" ? s.distributions.find(d=>d.matchId===cmd.id) : s.distributions.find(d=>d.id===cmd.id);
  const m=s.matches.find(m=>m.id===(dist?.matchId ?? cmd.id));
  if(!m) return;
  const receiver=s.needs.find(n=>n.id===m.needId)?.owner;
  switch(cmd.type) {
    case "approve": return add(receiver,`Tổ chức đang giữ ${m.quantity} món cho bạn. Vui lòng xác nhận.`,"/receiver/matches/"+m.id);
    case "confirm": return add(org,"Người nhận đã đồng ý. Có thể lên lịch trao nhận.","/organization/matching/"+m.id);
    case "refuse": return add(org,"Người nhận từ chối. Đồ đã được trả về kho.","/organization/inventory/"+m.donationId);
    case "schedule": case "reschedule": case "cancelDistribution":
      return add(receiver,cmd.type==="cancelDistribution" ? "Lịch bàn giao đã hủy." : "Lịch nhận quần áo đã được cập nhật.","/receiver/distributions/"+dist!.id);
    case "complete":
      add(receiver,`Đã ghi nhận bàn giao ${m.quantity} món.`,"/receiver/needs/"+m.needId);
      add(s.donations.find(d=>d.id===m.donationId)?.owner,`${m.quantity} món bạn quyên góp đã được trao.`,"/donor/donations/"+m.donationId);
      return add(actor,"Đã ghi nhận hoàn tất bàn giao.","/organization/distributions/"+cmd.id);
  }
}
