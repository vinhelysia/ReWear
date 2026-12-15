import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { Role, Workspace, CommunityNeed, Notice } from "@/services/platform";
import { ButtonLink } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import { appointment,expiredOffer,inventory } from "./quantities";
import { date } from "./Records";

export function Metrics({rows}:{rows:[string,number|string][]}) {
  return <dl className="metrics">{rows.map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v}</dd></div>)}</dl>;
}
export function Overview({data,role,community,notices}:{data:Workspace;role:Role;community:CommunityNeed[]|null;notices:Notice[]|null}) {
  const base="/"+role.toLowerCase()+"/",org=role==="ORGANIZATION",donor=role==="DONOR";
  const {needs,matches,donations,distributions}=data;
  const open=needs.filter(n=>["OPEN","PARTIALLY_FULFILLED"].includes(n.status));
  const approved=donations.filter(d=>d.status==="APPROVED");
  const overdue=distributions.filter(d=>appointment(d)==="overdue");
  const due=distributions.filter(d=>appointment(d)==="upcoming").sort((a,b)=>Date.parse(a.scheduledAt!)-Date.parse(b.scheduledAt!));
  const pending=donations.filter(d=>d.status==="PENDING").length, proposals=matches.filter(m=>m.status==="APPROVED" && !expiredOffer(m));
  const queues:[string,number,string][]=[
    ["Quyên góp chờ kiểm duyệt",pending,"verification?status=PENDING"],
    ["Nhu cầu cần xem xét",open.filter(n=>!n.priority).length,"needs?priority=unset"],
    ["Đề xuất chờ phê duyệt",matches.filter(m=>m.status==="SUGGESTED").length,"matching?status=SUGGESTED"],
    ["Người nhận chờ xác nhận",proposals.length,"matching?status=APPROVED"],
    ["Chờ lên lịch",matches.filter(m=>m.status==="CONFIRMED" && !distributions.some(d=>d.matchId===m.id && d.status!=="PENDING")).length,"distributions?status=PENDING"],
    ["Lịch trao nhận sắp tới",due.length,"distributions?status=upcoming"],
    ["Bàn giao đã hủy",distributions.filter(d=>d.status==="CANCELLED").length,"distributions?status=CANCELLED"],
  ];
  return <div className="stack sections-small">
    {org ? <section className="stack"><h2>Việc cần xử lý</h2><div className="queue-grid">{queues.map(([label,v,path])=><Link key={path} to={base+path}><span>{label}</span><b>{v}</b><ArrowRight size={16}/></Link>)}</div></section> :
      <div className="actions"><ButtonLink><Link to={base+(donor ? "donations/new" : "needs/new")}>{donor ? "Quyên góp quần áo" : "Tạo nhu cầu"} <ArrowRight size={16}/></Link></ButtonLink>
      <Link to={donor ? "/community-needs" : base+"matches"}>{donor ? "Xem nhu cầu cộng đồng" : "Xem đề xuất phù hợp"}</Link></div>}
    <Metrics rows={org ? [["Kho sẵn có",approved.reduce((v,d)=>v+inventory(d,matches).available,0)],["Đang giữ",approved.reduce((v,d)=>v+inventory(d,matches).reserved,0)],["Nhu cầu mở",open.length],["Lượt đã bàn giao",distributions.filter(d=>d.status==="COMPLETED").length],["Món đã trao",distributions.reduce((v,d)=>v+(d.status==="COMPLETED"?d.quantity:0),0)]] :
      donor ? [["Lượt đã gửi",new Set(donations.filter(d=>d.status!=="DRAFT").map(d=>d.groupId ?? d.id)).size],["Lô chờ kiểm duyệt",pending],["Lô đã phê duyệt",approved.length],["Món đã trao",data.contribution?.items ?? "—"]] :
      [["Nhu cầu mở",open.length],["Món còn thiếu",open.reduce((v,n)=>v+n.quantity-n.fulfilled,0)],["Đề xuất chờ xác nhận",proposals.length],["Lịch nhận sắp tới",due.length]]}/>
    {donor && <><section className="panel stack"><h2>Quyên góp gần đây</h2>{!donations.length && <p>Bạn chưa có quyên góp nào.</p>}
      {donations.slice(-4).reverse().map(d=><Link key={d.id} to={base+"donations/"+d.id}>{d.title || d.category} · {d.quantity} món</Link>)}<Link to={base+(donations.length ? "donations" : "donations/new")}>{donations.length ? "Lịch sử quyên góp" : "Bắt đầu quyên góp"}</Link></section>
      <section className="panel stack"><h2>Nhu cầu cộng đồng nổi bật</h2>{community===null ? <Feedback kind="error">Chưa tải được nhu cầu cộng đồng.</Feedback> : !community.length ? <p>Hiện chưa có nhu cầu đang mở.</p> : community.slice(0,3).map(n=><Link key={n.id} to={"/community-needs/"+encodeURIComponent(n.id)}>{n.category} · Cỡ {n.size} · Thiếu {n.quantity-n.fulfilled} món</Link>)}<Link to="/community-needs">Tất cả nhu cầu</Link></section></>}
    {!org && !donor && <section className="panel stack"><h2>Nhu cầu của tôi</h2>{!needs.length ? <><p>Bạn chưa tạo nhu cầu quần áo nào.</p><Link to={base+"needs/new"}>Tạo nhu cầu đầu tiên</Link></> :
      needs.slice(-5).reverse().map(n=><Link key={n.id} to={base+"needs/"+n.id}>{n.category} · Đã trao {n.fulfilled}/{n.quantity}</Link>)}
      {proposals.map(m=><Link key={m.id} to={base+"matches/"+m.id}>Xác nhận đề xuất · {m.category} · {m.quantity} món</Link>)}</section>}
    {!donor && overdue.length>0 && <Link className="callout" to={base+"distributions?status=overdue"}>{overdue.length} lịch đã quá giờ hẹn cần kiểm tra</Link>}
    {!donor && <section className="panel stack"><h2>Lịch trao nhận sắp tới</h2>{due.length ? due.slice(0,5).map(d=><Link key={d.id} to={base+"distributions/"+d.id}>{date(d.scheduledAt)} · {d.location}</Link>) : <p>Chưa có lịch trao nhận.</p>}</section>}
    <section className="panel stack"><h2>Thông báo mới</h2>{notices===null ? <Feedback kind="error">Chưa tải được thông báo.</Feedback> : notices.length ? notices.slice(0,3).map(n=>n.href ? <Link key={n.id} to={n.href}>{n.title}</Link> : <p key={n.id}>{n.title}</p>) : <p>Chưa có thông báo.</p>}<Link to="/notifications">Mở trung tâm thông báo</Link></section>
  </div>;
}
export function Analytics({data,role}:{data:Workspace;role:Role}) {
  const [params,set]=useSearchParams();
  if(role==="DONOR") return <div className="stack"><Metrics rows={[
    ["Món đã gửi",data.donations.filter(d=>d.status!=="DRAFT").reduce((s,d)=>s+d.quantity,0)],
    ["Món đã kiểm duyệt đạt",data.donations.reduce((s,d)=>s+d.verifiedQuantity,0)],["Món đã trao",data.contribution?.items ?? "—"],
    ["Lượt bàn giao",data.contribution?.handovers ?? "—"]]}/><section className="panel stack"><h2>Trao nhận đã xác nhận</h2>
    {data.contribution && <p>{data.contribution.items} món đã trao</p>}<Link to="/donor/donations">Xem lịch sử đóng góp</Link></section></div>;
  const days=Number(params.get("days") || 0);
  const done=data.distributions.filter(d=>d.status==="COMPLETED" && (!days || (d.completedAt && Date.parse(d.completedAt)>=Date.now()-days*86400000)));
  const matches=new Map(data.matches.map(m=>[m.id,m]));
  const requests=new Map(data.needs.map(n=>[n.id,n]));
  const recipients=new Set<string>();
  const categories=new Map<string,number>();
  const lastHandover=new Map<string,number>();
  let completeRecipientData=true;
  for(const distribution of done) {
    const match=matches.get(distribution.matchId);
    const need=match && requests.get(match.needId);
    if(need?.receiverRef) recipients.add(need.receiverRef);
    else completeRecipientData=false;
    const category=match?.category || "Chưa có phân loại";
    categories.set(category,(categories.get(category) ?? 0)+distribution.quantity);
    if(need?.status==="FULFILLED" && distribution.completedAt) {
      const at=Date.parse(distribution.completedAt);
      lastHandover.set(need.id,Math.max(at,lastHandover.get(need.id) ?? 0));
    }
  }
  const elapsed=[...lastHandover].flatMap(([id,at])=>{
    const created=requests.get(id)?.createdAt;
    return created ? [(at-Date.parse(created))/86400000] : [];
  });
  const people=(!days ? data.beneficiaries : undefined) ?? (completeRecipientData ? recipients.size : "—");
  const byCategory=[...categories].sort((a,b)=>b[1]-a[1]);
  return <div className="stack"><h2>Kết quả bàn giao</h2><label>Thời gian báo cáo<select value={days} onChange={e=>set(e.target.value==="0" ? {} : {days:e.target.value})}><option value="0">Toàn bộ thời gian</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select></label>
    <Metrics rows={[["Món đã trao",done.reduce((v,d)=>v+d.quantity,0)],["Lượt bàn giao",done.length],["Người nhận được hỗ trợ",people],["Số ngày trung bình để đáp ứng đủ",elapsed.length ? (elapsed.reduce((s,v)=>s+v,0)/elapsed.length).toFixed(1) : "—"]]}/>
    {byCategory.length>0 && <section className="panel stack"><h2>Món đã trao theo loại trang phục</h2><ul className="stack">{byCategory.map(([category,total])=><li key={category}>
      <span>{category} · {total} món</span><progress aria-label={"Số món đã trao · "+category} max={byCategory[0][1]} value={total}/></li>)}</ul></section>}
    <h2>Kho và nhu cầu hiện tại</h2><Metrics rows={[["Món được duyệt",data.donations.reduce((s,d)=>s+d.verifiedQuantity,0)],["Nhu cầu đã đáp ứng",data.needs.filter(n=>n.status==="FULFILLED").length],["Đáp ứng một phần",data.needs.filter(n=>n.status==="PARTIALLY_FULFILLED").length]]}/>
  </div>;
}
