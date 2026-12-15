import { useEffect } from "react";
import { Link, NavLink, useLoaderData, useLocation, useParams, useRevalidator, useSearchParams } from "react-router-dom";
import { ArrowLeft, Boxes, ClipboardCheck, HandHeart, Home, LayoutDashboard, ListChecks, PackageCheck, Plus, Repeat2, Shirt, UsersRound } from "lucide-react";
import { Feedback } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { IntakeWizard } from "./IntakeWizard";
import { MatchRow, NeedRow, DonationRow, DistributionRow, History, matchLabels,needLabels,distLabels,priorities } from "./Records";
import { Metrics,Overview,Analytics } from "./Overview";
import { WorkflowForm } from "./WorkflowForm";
import { appointment, compatibleLot, expiredOffer, inventory, unallocated } from "./quantities";
import { conditions } from "./ItemFields";
import { reference,type Role,type Donation,type Workspace } from "@/services/platform";
import type { loadWorkspace } from "./data";
import { donationLabels } from "@/components/common/status-badge";
import { pages } from "./pages";

const icons={dashboard:LayoutDashboard,donations:Shirt,needs:ListChecks,matches:Repeat2,matching:Repeat2,inventory:Boxes,verification:ClipboardCheck,distributions:PackageCheck,impact:HandHeart,analytics:UsersRound};
function InventoryRow({d,data,detail}:{d:Donation;data:Workspace;detail:boolean}) {
  const q=inventory(d,data.matches),supply=d.inspection ?? d, linked=data.matches.filter(m=>m.donationId===d.id);
  return <article className="panel stack"><small>Lô kho {reference(d.id)}</small><h3>{supply.category} · Cỡ {supply.size}</h3>
    {d.photoUrl && <img className="preview" src={d.photoUrl} alt={supply.category}/>}
    {q.available<0 ? <Feedback kind="error">Số liệu kho cần đối soát.</Feedback> : <p>{q.available} có thể phân bổ · {q.reserved} đang giữ · {q.distributed} đã trao</p>}
    <p>{d.verifiedQuantity} món đạt kiểm duyệt · {supply.condition && conditions[supply.condition]} · {d.inspection?.storage || "Chưa ghi vị trí"}</p>
    {detail ? <><Link to={"/organization/verification/"+d.id}>Quyên góp {reference(d.id)}</Link>
      {linked.map(m=><Link key={m.id} to={"/organization/matching/"+m.id}>{m.quantity} món · {matchLabels[m.status]}</Link>)}
      {data.distributions.filter(r=>linked.some(m=>m.id===r.matchId)).map(r=><Link key={r.id} to={"/organization/distributions/"+r.id}>Bàn giao {reference(r.id)} · {distLabels[r.status]}</Link>)}
      <History rows={d.history}/></> : <Link to={"/organization/inventory/"+d.id}>Chi tiết lô kho</Link>}</article>;
}
function Records({data,role,section,id}:{data:Workspace;role:Role;section:string;id?:string}) {
  const [p,set]=useSearchParams(),base="/"+role.toLowerCase()+"/",org=role==="ORGANIZATION";
  const draft=section==="donations",verify=section==="verification",stock=section==="inventory",needs=section==="needs",distribution=section==="distributions",matching=section==="matching" || section==="matches";
  const requested=stock && !id ? p.get("need") : null;
  const scopedNeed=requested ? data.needs.find(n=>n.id===requested) : undefined;
  const outstanding=scopedNeed ? unallocated(scopedNeed,data.matches) : 0;
  const status=p.get("status") || (verify ? "PENDING" : ""),query=(p.get("q") ?? "").toLocaleLowerCase("vi").trim();
  function setFilter(k:string,v:string){const params=new URLSearchParams(p);if(v)params.set(k,v);else params.delete(k);set(params,{replace:true});}
  function select(k:string,label:string,options:Record<string,string>) {return <label>{label}<select value={k==="status" ? status : p.get(k) || ""} onChange={e=>setFilter(k,e.target.value)}><option value={k==="status" && verify ? "all" : ""}>Tất cả</option>{Object.entries(options).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>;}
  const states=stock ? {available:"Còn có thể phân bổ",held:"Có món đang giữ",done:"Có món đã trao"} : needs ? needLabels : matching ? (org ? matchLabels : {APPROVED:matchLabels.APPROVED,CONFIRMED:matchLabels.CONFIRMED,CANCELLED:matchLabels.CANCELLED,COMPLETED:matchLabels.COMPLETED}) : distribution ? {...distLabels,upcoming:"Sắp tới",overdue:"Quá giờ hẹn",...(org && {waiting:"Chờ người nhận"})} : donationLabels;
  const types=new Set<string>(),sizes=new Set<string>();
  const filters=(category:string,size:string)=>{types.add(category);sizes.add(size);return (!p.get("category") || p.get("category")===category) && (!p.get("size") || p.get("size")===size);};
  const contains=(...v:(string|undefined)[])=>!query || v.filter(Boolean).join(" ").toLocaleLowerCase("vi").includes(query);
  const rows:React.ReactNode[]=[];
  if(draft || verify || stock) for(const d of data.donations) {
    if(id && d.id!==id || verify && !id && status!=="all" && d.status!==status || stock && d.status!=="APPROVED") continue;
    if(requested && (!scopedNeed || outstanding<=0 || !compatibleLot(d,scopedNeed))) continue;
    const supply=stock ? d.inspection ?? d : d;
    if(!id && (!filters(supply.category,supply.size) || !contains(d.id,supply.category,d.title,d.donorRef))) continue;
    if(!id && draft && status && status!==d.status) continue;
    if(stock && !id) {const q=inventory(d,data.matches);
      if((p.get("condition") && supply.condition!==p.get("condition")) || status==="available" && q.available<=0 || status==="held" && q.reserved<=0 || status==="done" && q.distributed<=0) continue;}
    rows.push(stock ? <InventoryRow key={d.id} d={d} data={data} detail={!!id}/> : <DonationRow key={d.id} d={d} role={role} detail={!!id}/>);
  }
  if(needs) for(const n of data.needs) {
    if(id && id!==n.id || !id && (!filters(n.category,n.size) || !contains(n.id,n.category) || status && status!==n.status ||
      (p.get("group") && n.group!==p.get("group")) ||
      (p.get("remaining") && (n.status==="CANCELLED" || n.quantity-n.fulfilled<Number(p.get("remaining")))) || (p.get("priority")==="unset" && !["OPEN","PARTIALLY_FULFILLED"].includes(n.status)) || p.get("priority") && p.get("priority")!==(n.priority ?? "unset") || p.get("date") && (!n.createdAt || new Date(n.createdAt).toLocaleDateString("sv-SE")!==p.get("date")))) continue;
    rows.push(<NeedRow key={n.id} n={n} role={role} data={data} detail={!!id}/>);
  }
  if(matching) for(const m of data.matches) {
    if(id && id!==m.id || !id && (!filters(m.category,m.size) || !contains(m.id,m.category,m.needId) || p.get("need") && m.needId!==p.get("need") || status && status!==m.status)) continue;
    rows.push(<MatchRow key={m.id} m={m} role={role} data={data} detail={!!id}/>);
  }
  if(distribution) {
    const byId=new Map(data.matches.map(m=>[m.id,m]));
    if(!id && org && ["","PENDING","waiting"].includes(status)) for(const m of data.matches) {
      if(m.status!=="CONFIRMED" && m.status!=="APPROVED" || data.distributions.some(d=>d.matchId===m.id) || status==="PENDING" && m.status!=="CONFIRMED" || status==="waiting" && m.status!=="APPROVED" || expiredOffer(m) || !contains(m.id,m.category) || p.get("date")) continue;
      rows.push(<article key={m.id} className="panel stack"><small>{m.status==="CONFIRMED" ? "Chờ lên lịch" : "Chờ người nhận xác nhận"}</small><h3>{m.category} · Cỡ {m.size}</h3><p>{m.quantity} món</p><Link to={base+"matching/"+m.id}>Mở phân bổ</Link></article>);
    }
    for(const d of data.distributions) {
      if(id && id!==d.id || !id && (!contains(d.id,d.location,d.matchId,byId.get(d.matchId)?.category) || p.get("date") && new Date(d.scheduledAt ?? "").toLocaleDateString("sv-SE")!==p.get("date") ||
        (status==="upcoming" || status==="overdue" ? appointment(d)!==status : status && status!==d.status))) continue;
      rows.push(<DistributionRow key={d.id} d={d} role={role} data={data} detail={!!id}/>);
    }
  }
  const approved=data.donations.filter(d=>d.status==="APPROVED" && (!requested || (scopedNeed && outstanding>0 && compatibleLot(d,scopedNeed))));
  const qty=approved.map(d=>inventory(d,data.matches));
  const optionList=(values:Set<string>)=>Object.fromEntries([...values].sort().map(v=>[v,v]));
  const filtered=[...p.keys()].some(k=>k!=="created");
  return <>
    {requested && (scopedNeed ? <section className="panel stack"><h2>Kho phù hợp · {scopedNeed.category} · Cỡ {scopedNeed.size}</h2>
      <p>{outstanding} món chưa phân bổ. Số liệu bên dưới tính theo các lô cùng loại và cỡ. Việc xem kho không giữ đồ.</p>
      <Link to={base+"needs/"+encodeURIComponent(scopedNeed.id)}>Quay lại nhu cầu {reference(scopedNeed.id)}</Link>
      <Link to={base+"matching?need="+encodeURIComponent(scopedNeed.id)}>Xem đề xuất ghép nối</Link>
    </section> : <Feedback kind="error">Không tìm thấy nhu cầu. Hãy xóa bộ lọc để xem toàn bộ kho.</Feedback>)}
    {!id && stock && <Metrics rows={[["Món đã duyệt",approved.reduce((n,d)=>n+d.verifiedQuantity,0)],["Có thể phân bổ",qty.reduce((n,q)=>n+q.available,0)],["Đang giữ",qty.reduce((n,q)=>n+q.reserved,0)],["Đã trao",qty.reduce((n,q)=>n+q.distributed,0)]]}/>}
    {!id && section==="matching" && <><p>Đối chiếu kho đã kiểm duyệt với nhu cầu còn thiếu. Kho chỉ được giữ sau khi tổ chức phê duyệt phân bổ.</p><Metrics rows={[["Đề xuất chờ duyệt",data.matches.filter(m=>m.status==="SUGGESTED").length],["Chờ người nhận",data.matches.filter(m=>m.status==="APPROVED").length],["Đã xác nhận",data.matches.filter(m=>m.status==="CONFIRMED").length]]}/><WorkflowForm intent="generate" label="Tạo đề xuất ghép đôi"/></>}
    {!id && (draft || needs && !org) && <Link className="inline-action" to={base+section+"/new"}><Plus size={16}/>{draft ? "Tạo bản nháp quyên góp" : "Đăng nhu cầu"}</Link>}
    {!id && <div className="filter-bar"><label>Tìm kiếm<input placeholder="Loại đồ, mã phiếu" value={p.get("q") || ""} onChange={e=>setFilter("q",e.target.value)}/></label>
      {select("status",verify ? "Trạng thái kiểm duyệt" : "Trạng thái",states as Record<string,string>)}
      {!distribution && <>{select("category","Loại đồ",optionList(types))}{select("size","Cỡ",optionList(sizes))}</>}
      {needs && org && select("group","Danh mục",optionList(new Set(data.needs.flatMap(n=>n.group ? [n.group] : []))))}
      {needs && org && <label>Còn thiếu ít nhất<input type="number" min="0" value={p.get("remaining") || ""} onChange={e=>setFilter("remaining",e.target.value)}/></label>}{needs && org && select("priority","Ưu tiên",{unset:"Chưa xét",...priorities})}{stock && select("condition","Tình trạng",conditions)}
      {(distribution || needs && org) && <label>Ngày<input type="date" value={p.get("date") || ""} onChange={e=>setFilter("date",e.target.value)}/></label>}
      {filtered && <Button variant="secondary" onClick={()=>set({})}>Xóa bộ lọc</Button>}</div>}
    {rows.length ? <div className={id ? "stack" : "record-grid"}>{rows}</div> : <Feedback kind="empty">{id ? "Không tìm thấy mục này." : requested ? "Không có lô phù hợp với nhu cầu và bộ lọc này." : filtered ? "Không có kết quả phù hợp với bộ lọc." : matching ? "Chưa có đề xuất phù hợp." : "Danh sách hiện đang trống."}</Feedback>}
    {id && <Link to={base+section}><ArrowLeft size={16}/> Quay lại danh sách</Link>}</>;
}
export function WorkspacePage() {
  const {data,role,viewer,target,targetedNeed,targetClosed,community,notices,creating:isNew}=useLoaderData<ReturnType<typeof loadWorkspace>>();
  const {revalidate}=useRevalidator();
  useEffect(()=>{
    const now=Date.now();
    let next=Infinity;
    for(const m of data.matches) {
      if(m.status!=="APPROVED" || !m.expiresAt || m.expired) continue;
      const at=Date.parse(m.expiresAt);
      if(at>now) next=Math.min(next,at);
    }
    if(!Number.isFinite(next)) return;
    const timer=window.setTimeout(()=>void revalidate(),Math.min(next-now+1,2147483647));
    return ()=>window.clearTimeout(timer);
  },[data.matches,revalidate]);
  const {pathname,search}=useLocation(),{id}=useParams();
  const [, ,section]=pathname.split("/"),base="/"+role.toLowerCase()+"/";
  const nav=Object.entries(pages[role]),title=nav.find(([k])=>k===section)?.[1] ?? "Không gian cá nhân";
  const labels={DONOR:"Người quyên góp",RECEIVER:"Người nhận",ORGANIZATION:"Tổ chức điều phối"};
  const donor=role==="DONOR";
  const heading=isNew ? donor ? "Quyên góp quần áo" : "Tạo nhu cầu quần áo" : section==="dashboard" && role!=="ORGANIZATION" ? "Chào bạn, "+(viewer.name || "thành viên ReWear") : title;
  return <div className="workspace"><aside className="side-panel"><p className="eyebrow">{labels[role]}</p><nav aria-label="Điều hướng không gian cá nhân">{nav.map(([k,l])=>{
    const Icon=icons[k as keyof typeof icons] ?? Home;
    return <NavLink key={k} to={base+k}><Icon size={17}/>{l}</NavLink>;})}
    {role!=="ORGANIZATION" && <NavLink end to={base+(donor ? "donations/new" : "needs/new")}><Plus size={17}/>{donor ? "Quyên góp mới" : "Tạo nhu cầu"}</NavLink>}
    {donor && <Link to="/community-needs"><UsersRound size={17}/>Nhu cầu cộng đồng</Link>}</nav></aside>
    <section className="stack"><p className="crumb"><Link to={base+"dashboard"}>{labels[role]}</Link> / {title}{id && " / "+reference(id)}</p><h1>{heading}</h1>
    {new URLSearchParams(search).get("created")==="1" && id && (data.needs.some(n=>n.id===id) || data.donations.some(d=>d.id===id)) && <>
      <Feedback kind="success">Đã ghi nhận phiếu {reference(id)}.</Feedback>
      <div className="actions">{donor && <Link to="/donor/donations">Theo dõi quyên góp</Link>}
        <Link to={base+"dashboard"}>Quay về tổng quan</Link></div>
    </>}
    {isNew ? <IntakeWizard key={viewer.id+pathname+(target ?? "")} donor={donor} owner={viewer.id} target={targetedNeed} targetId={target} targetClosed={targetClosed}/> :
      section==="dashboard" ? <Overview role={role} data={data} community={community} notices={notices}/> :
      section==="impact" || section==="analytics" ? <Analytics role={role} data={data}/> : <Records data={data} role={role} section={section} id={id}/>}
    </section></div>;
}
