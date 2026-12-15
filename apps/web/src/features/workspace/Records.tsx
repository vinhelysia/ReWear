import { useState } from "react";
import { Link } from "react-router-dom";
import { Feedback } from "@/components/common/feedback";
import { DonationStatusBadge } from "@/components/common/status-badge";
import { organizationName, reference, type Role, type Match, type Distribution, type Workspace, type Donation, type Need } from "@/services/platform";
import { WorkflowForm } from "./WorkflowForm";
import { appointment,canApprove,expiredOffer,inventory,unallocated } from "./quantities";
import { ItemFields,conditions,groups } from "./ItemFields";

export const matchLabels={SUGGESTED:"Được đề xuất",APPROVED:"Đã phê duyệt",CONFIRMED:"Người nhận đã xác nhận",REJECTED:"Không phù hợp",CANCELLED:"Đã hủy",COMPLETED:"Đã hoàn tất"};
export const needLabels={OPEN:"Đang tìm quần áo",PARTIALLY_FULFILLED:"Đáp ứng một phần",FULFILLED:"Đã đáp ứng đầy đủ",CANCELLED:"Đã hủy"};
export const distLabels={PENDING:"Chờ lên lịch",SCHEDULED:"Đã lên lịch",RESCHEDULED:"Đã đổi lịch",CANCELLED:"Đã hủy",COMPLETED:"Đã bàn giao"};
export const date=(s?:string)=>s ? new Date(s).toLocaleString("vi-VN") : "Chưa ghi nhận";
export const priorities={LOW:"Thông thường",MEDIUM:"Trung bình",HIGH:"Cao"};
export function Tag({status,children}:{status:string;children:React.ReactNode}) {
  return <span className="status-label" data-status={status}>{children}</span>;
}
export function History({rows}:{rows:Donation["history"]}) {
  const actors={DONOR:"Người tặng",RECEIVER:"Người nhận",ORGANIZATION:"Tổ chức"};
  return <section className="stack"><h3>Lịch sử xử lý</h3>{rows?.length ? <ol className="timeline">{rows.map((e,i)=><li key={i}>
    <strong>{e.label}</strong><small>{actors[e.role]} · <time dateTime={e.at}>{date(e.at)}</time></small></li>)}</ol> : <Feedback kind="empty">Chưa có sự kiện được ghi nhận.</Feedback>}</section>;
}
function Schedule({id,previous}:{id:string;previous?:Distribution}) {
  return <WorkflowForm intent={previous ? "reschedule" : "schedule"} id={id} label={previous ? "Lưu lịch mới" : "Hẹn lịch nhận"}>
    {previous && <p>Lịch hiện tại · {date(previous.scheduledAt)} · {previous.location}</p>}
    <label>Thời gian nhận<input required type="datetime-local" name="when"/></label>
    <label>Điểm nhận<input name="location" maxLength={160} required defaultValue={previous?.location}/></label>
    <label>Hướng dẫn nhận đồ<input name="instructions" maxLength={600} defaultValue={previous?.instructions}/></label></WorkflowForm>;
}
export function MatchRow({m,role,data,detail}:{m:Match;role:Role;data:Workspace;detail:boolean}) {
  const org=role==="ORGANIZATION",base=org ? "/organization/matching/" : "/receiver/matches/";
  const need=data.needs.find(n=>n.id===m.needId),d=data.donations.find(d=>d.id===m.donationId);
  const available=d ? inventory(d,data.matches).available : undefined;
  const free=need ? unallocated(need,data.matches) : undefined;
  const expired=expiredOffer(m);
  const supply=d?.inspection ?? m;
  const enabled=canApprove(m,data.donations,data.needs,data.matches);
  return <article className="panel stack"><div className="record-head"><small>Phân bổ {reference(m.id)}</small><Tag status={expired ? "CANCELLED" : m.status}>{expired ? "Hết hạn xác nhận" : matchLabels[m.status]}</Tag></div>
    <h3>{m.category} · Cỡ {m.size}</h3><p>{m.quantity} món · {expired ? "Đã hết hạn" : m.status==="APPROVED" ? "Đã giữ đồ" : m.status==="SUGGESTED" ? "Chờ tổ chức duyệt" : m.status==="CONFIRMED" ? "Người nhận đã đồng ý" : matchLabels[m.status]}</p>
    {m.photoUrl && <img className="preview" src={m.photoUrl} alt={m.category}/>}
    <div className="compare"><div><small>Nguồn đã kiểm duyệt</small><strong>{supply.category} · Cỡ {supply.size}</strong>
      {supply.condition && <p>{conditions[supply.condition]}</p>}
      {org && d && <Link to={"/organization/inventory/"+d.id}>Lô kho {reference(d.id)}</Link>}
      <p>{organizationName}{available!==undefined && " · "+available+" món sẵn có"}</p></div>
      <div><small>Nhu cầu {reference(m.needId)}</small><strong>{need?.category ?? m.category} · Cỡ {need?.size ?? m.size}</strong>
      {need && <Link to={"/"+role.toLowerCase()+"/needs/"+need.id}>Chi tiết nhu cầu</Link>}
      {need && need.status!=="CANCELLED" && <p>Còn thiếu {need.quantity-need.fulfilled} món · Ưu tiên {need.priority ? priorities[need.priority] : "chưa xác minh"}</p>}
      {org && need?.createdAt && <small>Đã chờ {Math.max(0,Math.floor((Date.now()-Date.parse(need.createdAt))/86400000))} ngày</small>}</div></div>
    {m.explanation && <p>{m.explanation.join(" ")}</p>}
    {m.score!==undefined && org && <p>Điểm ghép: <strong>{m.score}/100</strong></p>}
    {org && m.status==="REJECTED" && m.reason && <p>Lý do bỏ đề xuất · {m.reason}</p>}
    {expired && <p>Đã hết hạn xác nhận. {m.status==="CANCELLED" ? "Số món đang giữ đã được trả về kho." : "Đang chờ cập nhật trạng thái giữ kho."} {!org && "Bạn có thể tiếp tục chờ đề xuất khác."}</p>}
    {m.status==="APPROVED" && m.expiresAt && <p>Hạn xác nhận · {date(m.expiresAt)}</p>}
    {!detail && <Link to={base+m.id}>Chi tiết phân bổ</Link>}
    {org && m.status==="SUGGESTED" && <>
      {enabled && available!==undefined && free!==undefined && <p>Sau khi duyệt · Kho còn {available-m.quantity} món · Nhu cầu còn {free-m.quantity} món chưa phân bổ.</p>}
      <WorkflowForm intent="approve" id={m.id} label={`Duyệt giữ ${m.quantity} món`} disabled={!enabled} confirm={`Giữ ${m.quantity} món cho nhu cầu ${reference(m.needId)}?`}/>
      {!enabled && <p>Kho hoặc nhu cầu đã thay đổi. Hãy tạo lại đề xuất.</p>}
      <WorkflowForm intent="decline" id={m.id} label="Bỏ đề xuất" confirm="Bỏ đề xuất ghép đôi này?">
        <label>Lý do bỏ đề xuất<input name="reason" required maxLength={250}/></label>
      </WorkflowForm></>}
    {!org && !expired && m.status==="APPROVED" && <><WorkflowForm intent="confirm" id={m.id} label="Đồng ý nhận" confirm={`Đồng ý nhận ${m.quantity} món và chờ tổ chức hẹn lịch?`}/>
      <WorkflowForm intent="refuse" id={m.id} label="Từ chối nhận" confirm="Trả số đồ đang giữ về kho để phục vụ nhu cầu khác?"><input type="hidden" name="needId" value={m.needId}/></WorkflowForm></>}
    {m.status==="CONFIRMED" && !data.distributions.some(d=>d.matchId===m.id && d.status!=="PENDING") && (org ? <Schedule id={m.id}/> : <p>Đã xác nhận. Tổ chức đang chuẩn bị lịch nhận.</p>)}
    {detail && data.distributions.filter(d=>d.matchId===m.id).map(d=><Link key={d.id} to={"/"+role.toLowerCase()+"/distributions/"+d.id}>{distLabels[d.status]} · {date(d.scheduledAt)}</Link>)}
  </article>;
}
function Verification({d}:{d:Donation}) {
  const [qty,setQty]=useState(String(d.quantity));
  return <div className="stack"><WorkflowForm intent="verify" id={d.id} label="Duyệt vào kho" confirm={fields=>{
      const condition=fields.get("verifiedCondition") as keyof typeof conditions;
      return [
        "Xác nhận phê duyệt quyên góp "+reference(d.id)+"?",
        "Khai báo "+d.quantity+" món · Đạt "+qty+" món · Chưa đạt "+(d.quantity-Number(qty))+" món",
        fields.get("verifiedGroup")+" · "+fields.get("verifiedCategory")+" · Cỡ "+fields.get("verifiedSize")+" · "+conditions[condition],
        "Nhập kho "+qty+" món tại "+fields.get("storage"),
      ].join("\n");
    }}>
    <h3>Kết quả kiểm tra thực tế</h3><div className="field-grid">
    <label>Danh mục kiểm duyệt<select name="verifiedGroup" required defaultValue={d.group || ""}><option value="">Chọn danh mục</option>{groups.map(group=><option key={group}>{group}</option>)}</select></label>
    <label>Loại đồ kiểm duyệt<input required name="verifiedCategory" defaultValue={d.category} maxLength={80}/></label>
    <label>Cỡ kiểm duyệt<input required name="verifiedSize" defaultValue={d.size} maxLength={15}/></label>
    <label>Tình trạng kiểm duyệt<select name="verifiedCondition" defaultValue={d.condition ?? "GOOD"}>{Object.entries(conditions).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
    <label>Số món thực tế đạt yêu cầu<input type="number" name="quantity" min="1" max={d.quantity} required value={qty} onChange={e=>setQty(e.target.value)}/></label>
    <label>Vị trí lưu kho<input required name="storage" maxLength={120} placeholder="Ví dụ: Kệ A1"/></label></div>
    <label>Ghi chú kiểm tra nội bộ<textarea name="inspectionNotes" maxLength={600}/></label>
    {+qty>0 && +qty<=d.quantity && <p>Nhập kho {qty} món · Chưa đạt {d.quantity-Number(qty)} món.</p>}
    <label className="check-field"><input type="checkbox" name="physical" required/> Tôi đã kiểm tra trực tiếp trang phục.</label>
    </WorkflowForm><details><summary>Từ chối quyên góp</summary><WorkflowForm intent="reject" id={d.id} label="Xác nhận từ chối" confirm="Từ chối quyên góp và gửi lý do cho người tặng?">
    <label>Lý do từ chối<input name="reason" required maxLength={250}/></label><label className="check-field"><input name="physical" required type="checkbox"/> Tôi đã đối chiếu trang phục thực tế trước khi từ chối.</label></WorkflowForm></details></div>;
}
export function DonationRow({d,role,detail}:{d:Donation;role:Role;detail:boolean}) {
  const org=role==="ORGANIZATION";
  const reviewing=org && d.status==="PENDING";
  const compare=reviewing && detail;
  return <article className="panel stack"><div className="record-head"><small>Quyên góp {reference(d.id)}</small><DonationStatusBadge status={d.status}/></div>
    <div className={compare ? "inspection-review" : "stack"}>
    <div className={compare ? "declared stack" : "stack"}>
    {compare && <h3>Thông tin người tặng khai báo</h3>}
    {d.title && d.title!==d.category && <p>Loại đồ · {d.category}</p>}
    <h3>{d.title || d.category} · Cỡ {d.size}</h3><p>{d.quantity} món khai báo{d.group && " · "+d.group}{d.createdAt && " · "+date(d.createdAt)}</p>
    {org && d.donorRef && <small>Mã người tặng · {reference(d.donorRef)}</small>}
    {d.condition && <p>Tình trạng khai báo · {conditions[d.condition]}</p>}{d.description && <p>{d.description}</p>}
    {d.photoUrl && <img loading="lazy" alt={d.title || d.category} className="preview" src={d.photoUrl}/>}
    {reviewing && !detail && <Link to={"/organization/verification/"+d.id}>Bắt đầu kiểm duyệt</Link>}
    </div>
    {reviewing && <Verification d={d}/>}
    </div>
    {d.reason && <p className="callout">Lý do từ chối · {d.reason}</p>}
    {!org && d.status==="REJECTED" && detail && <Link to="/donor/donations/new">Tạo quyên góp khác</Link>}
    {!org && d.status==="PENDING" && <p>{organizationName} · Mang quần áo và mã quyên góp đến bàn tiếp nhận để kiểm tra.</p>}
    {d.status==="APPROVED" && <p>Đã duyệt {d.verifiedQuantity}/{d.quantity} món{d.distributed!==undefined && " · Đã trao "+d.distributed+" món"}{d.reserved!==undefined && " · Đang giữ "+d.reserved+" món"}</p>}
    {detail && d.status==="APPROVED" && d.distributed!==undefined && d.reserved!==undefined && <p>Còn khả dụng trong kho · {d.verifiedQuantity-d.distributed-d.reserved} món</p>}
    {detail && d.inspection && <p>Kiểm duyệt · {d.inspection.category} · Cỡ {d.inspection.size} · {conditions[d.inspection.condition]}{org && d.inspection.notes && " · "+d.inspection.notes}</p>}
    {!detail && !reviewing && <Link to={(org ? "/organization/verification/" : "/donor/donations/")+d.id}>{org ? "Chi tiết kiểm duyệt" : "Chi tiết quyên góp"}</Link>}
    {!org && d.status==="DRAFT" && <><details><summary>Chỉnh sửa bản nháp</summary><WorkflowForm intent="editDraft" id={d.id} label="Lưu chỉnh sửa"><ItemFields existing={d}/></WorkflowForm></details>
      <WorkflowForm intent="submit" id={d.id} label="Gửi kiểm duyệt">{d.target && <label className="check-field"><input type="checkbox" name="general"/> Chuyển sang quyên góp chung</label>}</WorkflowForm>
      <WorkflowForm intent="deleteDraft" id={d.id} label="Xóa bản nháp" confirm="Xóa bản nháp quyên góp này?"/></>}
    {detail && !!d.groupItems?.length && <section className="stack"><h3>Các lô cùng lần quyên góp</h3>{d.groupItems.map(line=><Link key={line.id} to={(org ? "/organization/verification/" : "/donor/donations/")+line.id}>{line.category} · Cỡ {line.size} · {line.quantity} món</Link>)}</section>}
    {detail && <History rows={d.history}/>}
    </article>;
}
export function NeedRow({n,role,data,detail}:{n:Need;role:Role;data:Workspace;detail:boolean}) {
  const org=role==="ORGANIZATION",base="/"+role.toLowerCase()+"/";
  const linked=data.matches.filter(m=>m.needId===n.id);
  const held=n.status==="CANCELLED" ? 0 : n.quantity-n.fulfilled-unallocated(n,linked);
  return <article className="panel stack"><div className="record-head"><small>Nhu cầu {reference(n.id)}</small><Tag status={n.status}>{needLabels[n.status]}</Tag></div>
    <h3>{n.category} · Cỡ {n.size}</h3><p>{needLabels[n.status]} · Đã trao {n.fulfilled}/{n.quantity} món</p>
    <progress value={n.fulfilled} max={n.quantity} aria-label="Tiến độ đáp ứng"/>{n.status!=="CANCELLED" && <p>Còn thiếu {n.quantity-n.fulfilled} món · Chờ bàn giao {held} món</p>}
    {detail && !org && unallocated(n,linked)>0 && <p>Tổ chức đang tìm trang phục phù hợp cho phần còn thiếu. Bạn sẽ nhận thông báo khi có đề xuất được duyệt.</p>}
    {detail && !org && n.status==="CANCELLED" && <Link to="/receiver/needs/new">Tạo nhu cầu mới</Link>}
    {detail && !org && n.status==="OPEN" && !held && <details><summary>Chỉnh sửa nhu cầu</summary><WorkflowForm intent="editNeed" id={n.id} label="Lưu nhu cầu">
      <div className="field-grid"><label>Danh mục<select name="group" required defaultValue={n.group ?? ""}>
        <option value="">Chọn danh mục</option>{groups.map(group=><option key={group}>{group}</option>)}</select></label>
      {([["category","Loại đồ"],["size","Cỡ"],["area","Khu vực muốn nhận"],["notes","Ghi chú"],["requirements","Yêu cầu bổ sung"]] as const).map(([k,l])=><label key={k}>{l}<input name={k} required={k==="category" || k==="size"} defaultValue={n[k]} maxLength={k==="size" ? 15 : k==="category" ? 80 : 600}/></label>)}
      <label>Số lượng<input type="number" name="quantity" required min="1" max="999" defaultValue={n.quantity}/></label>
      <label>Ưu tiên mong muốn<select name="requestedPriority" defaultValue={n.requestedPriority ?? "LOW"}>{Object.entries(priorities).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
      </WorkflowForm></details>}
    {detail && <><p>{[n.group,n.area,n.notes,n.requirements].filter(Boolean).join(" · ")}</p>{n.requestedPriority && <small>Ưu tiên mong muốn · {priorities[n.requestedPriority]}</small>}
    {linked.map(m=><Link key={m.id} to={base+(org ? "matching/" : "matches/")+m.id}>Phân bổ {reference(m.id)} · {expiredOffer(m) ? "Hết hạn xác nhận" : matchLabels[m.status]}</Link>)}
    {data.distributions.filter(d=>linked.some(m=>m.id===d.matchId)).map(d=><Link key={d.id} to={base+"distributions/"+d.id}>{distLabels[d.status]} · {date(d.scheduledAt)}</Link>)}
    <History rows={n.history}/></>}
    {!detail && <Link to={base+"needs/"+n.id}>Chi tiết nhu cầu</Link>}
    {org && <><small>Ưu tiên đã xác minh · {n.priority ? priorities[n.priority] : "Chưa xét"}{n.createdAt && " · Đăng "+date(n.createdAt)+" · Chờ "+Math.max(0,Math.floor((Date.now()-Date.parse(n.createdAt))/86400000))+" ngày"}</small>
      {unallocated(n,linked)>0 && <Link to={base+"inventory?need="+encodeURIComponent(n.id)+"&status=available"}>Xem kho phù hợp</Link>}
      <Link to={base+"matching?need="+encodeURIComponent(n.id)}>Xem ghép nối cho nhu cầu</Link></>}
    {["OPEN","PARTIALLY_FULFILLED"].includes(n.status) && (org ? <WorkflowForm intent="priority" id={n.id} label="Cập nhật ưu tiên"><label>Ưu tiên đã xác minh<select name="priority" defaultValue={n.priority ?? "LOW"}>{Object.entries(priorities).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label></WorkflowForm> :
      <><WorkflowForm intent="cancelNeed" id={n.id} label="Hủy nhu cầu" disabled={held>0} confirm="Hủy nhu cầu này?"/>{held>0 && <small>Hãy xử lý phân bổ đang giữ trước khi hủy nhu cầu.</small>}</>)}
  </article>;
}
export function DistributionRow({d,role,data,detail}:{d:Distribution;role:Role;data:Workspace;detail:boolean}) {
  const m=data.matches.find(m=>m.id===d.matchId);
  const receiverRef=role==="ORGANIZATION" && m ? data.needs.find(n=>n.id===m.needId)?.receiverRef : undefined;
  return <article className="panel stack"><div className="record-head"><small>Bàn giao {reference(d.id)}</small><Tag status={d.status}>{distLabels[d.status]}</Tag></div>
    <h3>{d.location || "Đang chờ điểm nhận"}</h3><p>{d.scheduledAt ? date(d.scheduledAt) : "Thời gian chưa xác định"} · {d.quantity} món · {distLabels[d.status]}</p>
    <p>{organizationName} · {m?.category} {m && " · Cỡ "+m.size}</p>
    {role==="ORGANIZATION" && m && <p>Người nhận · {receiverRef ? reference(receiverRef) : "Theo phiếu nhu cầu"} · <Link to={"/organization/needs/"+m.needId}>{reference(m.needId)}</Link></p>}
    {appointment(d)==="overdue" && <p className="callout">Đã qua giờ hẹn. {role==="ORGANIZATION" ? "Kiểm tra việc bàn giao hoặc đổi lịch." : "Liên hệ tổ chức nếu bạn cần đổi lịch."}</p>}
    {d.instructions && <p>{d.instructions}</p>}
    {m && <Link to={"/"+role.toLowerCase()+"/"+(role==="ORGANIZATION" ? "matching/" : "matches/")+m.id}>Phân bổ {reference(m.id)}</Link>}
    {!detail && <Link to={"/"+role.toLowerCase()+"/distributions/"+d.id}>Chi tiết bàn giao</Link>}
    {role==="ORGANIZATION" && d.status==="PENDING" && <><Schedule id={d.matchId}/><WorkflowForm intent="cancelDistribution" id={d.id} label="Hủy phân phối" confirm="Hủy phân phối và giải phóng số đồ đã giữ?"/></>}
    {role==="ORGANIZATION" && ["SCHEDULED","RESCHEDULED"].includes(d.status) && <>
      <WorkflowForm intent="complete" id={d.id} label="Xác nhận đã trao" confirm={`Phiếu ${reference(d.id)} · Đã bàn giao thực tế ${d.quantity} món ${m?.category ?? ""} · Cỡ ${m?.size ?? "—"} cho người nhận ${receiverRef ? reference(receiverRef) : ""} của nhu cầu ${reference(m?.needId ?? "")}? Kho, tiến độ nhu cầu và tác động sẽ được cập nhật.`}/>
      <details><summary>Đổi lịch</summary><Schedule id={d.id} previous={d}/></details>
      <WorkflowForm intent="cancelDistribution" id={d.id} label="Hủy lịch" confirm="Hủy bàn giao và giải phóng số đồ đã giữ?"/></>}
    {detail && <History rows={d.history}/>}</article>;
}
