import { Link, useLoaderData, useParams, useRevalidator, useRouteLoaderData, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCheck, ClipboardCheck, HandHeart, ListChecks, PackageCheck, Search, Shirt, UsersRound } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import { dashboard, organizationName, type CommunityNeed } from "@/services/platform";
import type { loadViewer } from "@/features/auth/actions";
import type { homeLoader, needsLoader } from "./data";

export function Retry({message}:{message:string}) {
  const {revalidate,state}=useRevalidator();
  return <div className="stack"><Feedback kind="error">{message}</Feedback><Button variant="secondary" loading={state==="loading"} onClick={()=>void revalidate()}>Thử tải lại</Button></div>;
}
function DemandAction({row}:{row:CommunityNeed}) {
  const org=useRouteLoaderData<typeof loadViewer>("root")?.session?.role==="ORGANIZATION";
  const target=org ? "/organization/needs?"+new URLSearchParams({category:row.category,size:row.size,...(row.group ? {group:row.group} : {})})
    : "/donor/donations/new?"+new URLSearchParams({target:row.id});
  return <Link className="inline-action" to={target}>{org ? "Xem phiếu nhu cầu" : "Tôi có món đồ này"} <ArrowRight size={16}/></Link>;
}
function DemandCard({row}:{row:CommunityNeed}) {
  return <article className="need-card">
    <div className="garment-tile" aria-hidden><Shirt strokeWidth={1.15}/></div>
    <div className="need-copy"><span className="metadata">{row.group || "Trang phục"} · Cỡ {row.size}</span>
      <h3><Link aria-label={["Xem nhu cầu "+row.category,row.group,"Cỡ "+row.size].filter(Boolean).join(" · ")} to={"/community-needs/"+encodeURIComponent(row.id)}>{row.category}</Link></h3>
      <p>{row.fulfilled ? "Đáp ứng một phần" : "Đang tìm quần áo"} · Còn thiếu <b>{row.quantity-row.fulfilled}</b> món</p>
      <progress aria-label="Tiến độ trao nhận" value={row.fulfilled} max={row.quantity}/><small>Đã trao {row.fulfilled}/{row.quantity} món</small>
      <DemandAction row={row}/>
    </div></article>;
}
function Listing({rows}:{rows:CommunityNeed[]}) {
  return rows.length ? <div className="needs-grid">{rows.map(r=><DemandCard key={r.id} row={r}/>)}</div> : <Feedback kind="empty">Hiện chưa có nhu cầu phù hợp.</Feedback>;
}
const steps=[
  [ListChecks,"Đăng nhu cầu","Người nhận cho biết loại đồ, cỡ và số lượng cần."],
  [Shirt,"Quyên góp","Người tặng chọn trang phục phù hợp để gửi."],
  [ClipboardCheck,"Kiểm duyệt","Tổ chức kiểm tra tình trạng và số lượng thực tế."],
  [UsersRound,"Ghép nối","Tổ chức duyệt phân bổ và người nhận xác nhận."],
  [HandHeart,"Trao nhận","Hai bên trao quần áo tại điểm hẹn."],
  [CheckCheck,"Ghi nhận tác động","Số món đã trao được cập nhật sau bàn giao."],
] as const;
export function Process() {
  return <section className="stack"><h2>Cách hoạt động</h2><ol className="process-grid">{steps.map(([Icon,title,copy],i)=><li key={title}>
    <span className="step-icon"><Icon aria-hidden size={23}/></span><h3>{i+1}. {title}</h3><p>{copy}</p></li>)}</ol></section>;
}
function FoldedIllustration() {
  return <div className="fold-art" role="img" aria-label="Minh họa trang phục gấp gọn trong bảng màu xanh của ReWear">
    <i className="backdrop"/><i className="sun"/><i className="fabric"><i/><b/></i><i className="shelf"/><span>REWEAR / SECOND LIFE</span>
  </div>;
}
export function Home() {
  const {needs,impact}=useLoaderData<typeof homeLoader>();
  const session = useRouteLoaderData<typeof loadViewer>("root")?.session;
  return <div className="sections stack"><section className="editorial-hero">
    <div className="hero-copy"><p className="eyebrow">Sống xanh từ những điều nhỏ</p>
      <h1>Cũ với bạn,<br/>mới với ai đó.</h1>
      <p>Kết nối quần áo bạn không còn sử dụng với những người thực sự cần. Cùng ReWear mở ra một vòng đời mới cho những điều tử tế.</p>
      <div className="actions">{session?.role==="ORGANIZATION" ? <>
        <ButtonLink><Link to="/organization/verification">Kiểm duyệt <ArrowRight size={18}/></Link></ButtonLink>
        <Link className="secondary-action" to="/organization/needs">Xem nhu cầu</Link>
      </> : <><ButtonLink><Link to="/donor/donations/new">Quyên góp ngay <ArrowRight size={18}/></Link></ButtonLink>
      <Link className="secondary-action" to="/receiver/needs/new">Tôi cần quần áo</Link></>}</div>
    </div>
    <figure className="hero-figure"><img src="/folded-clothing.jpg" fetchPriority="high" alt="Ảnh minh họa áo sơ mi, áo khoác và quần jean được gấp gọn"/>
      <figcaption><FoldedIllustration/><span><b>REWEAR / SECOND LIFE</b><br/>Một hành trình tái sử dụng</span></figcaption></figure>
    </section>
    <section className="stack"><div className="section-head"><h2>Cộng đồng đang cần gì?</h2><Link to="/community-needs">Xem tất cả nhu cầu <ArrowRight size={16}/></Link></div>
      {needs.value ? <Listing rows={needs.value.slice(0,3)}/> : <Retry message={needs.error!}/>}</section>
    <section className="impact-band"><h2>Kết quả trao nhận</h2>{impact.value ? <dl>{[[impact.value.items,"Món đồ đã trao"],[impact.value.fulfilled,"Nhu cầu đã đáp ứng"],
      [impact.value.beneficiaries ?? "—","Người nhận được hỗ trợ"],[impact.value.handovers,"Lượt trao nhận hoàn tất"]].map(([v,k])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <Retry message={impact.error!}/>}</section>
    <section className="editorial-split"><h2>Đúng món đồ,<br/>đúng người cần.</h2><div className="stack"><p>Một tủ đồ có thể còn nhiều áo khoác cỡ L trong khi người nhận đang chờ áo sơ mi cỡ M. Quần áo còn tốt vẫn có thể bị bỏ phí.</p><p>Bảng nhu cầu cho biết cộng đồng đang thiếu gì. Mỗi món được kiểm tra, ghép theo loại và cỡ rồi theo dõi đến khi trao tận tay.</p></div></section>
    <Process/><section className="stack"><h2>Vì sao ReWear?</h2><div className="process-grid">{
      ([[ListChecks,"Đúng nhu cầu","Người nhận đăng loại đồ, cỡ và số lượng đang thiếu."],[PackageCheck,"Được kiểm duyệt","Tổ chức ghi lại chất lượng và số lượng thực nhận."],[HandHeart,"Phân phối có trách nhiệm","Tổ chức duyệt ghép đúng loại và cỡ. Bạn theo dõi được từng lần bàn giao."]] as const).map(([Icon,title,copy])=><article key={title}><Icon aria-hidden/><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
    <section className="join-band"><h2>Một món đồ nhỏ.<br/>Một thay đổi lớn.</h2>
      <ButtonLink>{session?.role === "ORGANIZATION"
        ? <Link to={dashboard(session.role)}>Không gian của tôi <ArrowRight size={17}/></Link>
        : <Link to={session ? "/activities" : "/register"}>{session ? "Chọn hoạt động" : "Tham gia ReWear"} <ArrowRight size={17}/></Link>}
      </ButtonLink>
    </section>
  </div>;
}
export function Needs() {
  const data=useLoaderData<typeof needsLoader>(),{id}=useParams(),[params,set]=useSearchParams();
  function change(key:string,value:string) {const p=new URLSearchParams(params);p.delete("page");if(value)p.set(key,value);else p.delete(key);set(p,{replace:true});}
  if(!data.value) return <Retry message={data.error!}/>;
  if(id) {
    const row=data.value.find(n=>n.id===id);
    if(!row) return <div className="stack"><Feedback kind="empty">Nhu cầu đã đóng hoặc không tồn tại.</Feedback><Link to="/community-needs">Xem nhu cầu đang mở</Link></div>;
    return <section className="stack detail-page"><Link to="/community-needs">← Nhu cầu cộng đồng</Link><h1>{row.category}</h1>
      <p>{row.group || "Trang phục"} · Cỡ {row.size} · {organizationName}</p><div className="panel stack"><h2>Còn thiếu {row.quantity-row.fulfilled} món</h2>
      <progress aria-label="Tiến độ" value={row.fulfilled} max={row.quantity}/><p>Đã trao {row.fulfilled}/{row.quantity} món. Tổ chức sẽ kiểm tra và duyệt phân bổ sau khi nhận đồ.</p>
      <DemandAction row={row}/></div></section>;
  }
  const q=params.get("q")?.toLocaleLowerCase("vi").trim() ?? "";
  const group=params.get("group"), category=params.get("category"), size=params.get("size"), state=params.get("status");
  const minimum=Number(params.get("remaining")) || 0;
  const rows=data.value.filter(n=>[n.group,n.category,n.size].join(" ").toLocaleLowerCase("vi").includes(q) &&
    (!group || n.group===group) && (!category || n.category===category) && (!size || n.size===size) &&
    n.quantity - n.fulfilled >= minimum &&
    (!state || (state==="partial" ? n.fulfilled>0 : n.fulfilled===0))).sort((a,b)=>params.get("sort")==="name" ? a.category.localeCompare(b.category,"vi") : (b.quantity-b.fulfilled)-(a.quantity-a.fulfilled));
  const limit=Math.max(1,Number(params.get("page")) || 1)*9;
  return <section className="stack"><h1>Nhu cầu cộng đồng</h1><p>Tra cứu loại đồ, cỡ và số lượng còn thiếu trước khi quyên góp.</p>
    <div className="filter-bar"><label><span><Search size={15}/> Tìm theo loại đồ hoặc cỡ</span><input value={params.get("q") || ""} onChange={e=>change("q",e.target.value)}/></label>
      {([["group","Danh mục",data.value.flatMap(r=>r.group ? [r.group] : [])],["category","Loại đồ",data.value.map(r=>r.category)],["size","Cỡ",data.value.map(r=>r.size)]] as const).map(([k,l,values])=><label key={k}>{l}<select value={params.get(k) || ""} onChange={e=>change(k,e.target.value)}><option value="">Tất cả</option>{[...new Set(values)].sort().map(v=><option key={v}>{v}</option>)}</select></label>)}
      <label>Còn thiếu ít nhất<input type="number" min="1" step="1" placeholder="Số món" value={params.get("remaining") || ""} onChange={e=>change("remaining",e.target.value)}/></label>
      <label>Tiến độ<select value={state || ""} onChange={e=>change("status",e.target.value)}><option value="">Tất cả</option><option value="open">Chưa được đáp ứng</option><option value="partial">Đáp ứng một phần</option></select></label>
      <label>Sắp xếp<select value={params.get("sort") || ""} onChange={e=>change("sort",e.target.value)}><option value="">Còn thiếu nhiều nhất</option><option value="name">Tên trang phục</option></select></label></div>
    <div className="actions"><p role="status">{rows.length} nhu cầu phù hợp</p>
      {params.size>0 && <Button variant="secondary" onClick={()=>set({})}>Xóa bộ lọc</Button>}</div>
    <Listing rows={rows.slice(0,limit)}/>
    {rows.length>limit && <Button onClick={()=>{const p=new URLSearchParams(params);p.set("page",String(limit/9+1));set(p);}}>Xem thêm</Button>}</section>;
}
export function About() {
  return <section className="stack sections"><div className="editorial-split"><div className="stack"><h1>Về ReWear</h1><p>ReWear kết nối người tặng, người nhận và tổ chức trong cộng đồng sinh viên. Người nhận cho biết mình cần gì. Tổ chức kiểm tra, ghép nối và theo dõi quần áo đến khi bàn giao.</p><Link to="/community-needs">Khám phá nhu cầu cộng đồng <ArrowRight size={16}/></Link></div><FoldedIllustration/></div><Process/></section>;
}
