import { useEffect, useRef } from "react";
import { Form,Link,NavLink,Outlet,useLocation,useNavigation,useRouteLoaderData,useRouteError,isRouteErrorResponse,useRevalidator } from "react-router-dom";
import { ArrowUpRight,Bell,ChevronDown,Menu,RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { demo } from "@/services/client";
import { dashboard } from "@/services/platform";
import { errorMessage } from "@/services/http-platform";
import type { loadViewer } from "@/features/auth/actions";
import { pages as workspacePages } from "@/features/workspace/pages";
import { Connectivity } from "./Connectivity";

export function Problem({forbidden=false}:{forbidden?:boolean}) {
  const err=useRouteError(),{revalidate,state}=useRevalidator();
  return <section className="stack panel"><h1>{forbidden ? "Bạn không có quyền truy cập" : err && !isRouteErrorResponse(err) ? "Không thể tải trang" : "Không tìm thấy trang"}</h1>
    {forbidden && <><p>Thao tác này thuộc một vai trò khác. Thành viên có thể chọn hoạt động phù hợp để tiếp tục.</p><Link to="/activities">Chọn hoạt động</Link></>}
    {err && !isRouteErrorResponse(err) ? <><p role="alert">{errorMessage(err)}</p><Button loading={state!=="idle"} onClick={()=>void revalidate()}>Thử lại</Button></> : null}<Link to="/">Về trang chủ</Link></section>;
}
export function Layout() {
  const viewer=useRouteLoaderData<typeof loadViewer>("root"),nav=useNavigation(),{pathname,search}=useLocation();
  const lastPath = useRef(pathname);
  useEffect(()=>{
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    document.getElementById("content")?.focus({preventScroll:true});
    window.scrollTo(0,0);
  },[pathname]);
  const {revalidate}=useRevalidator(),session=viewer?.session,role=session?.role;
  useEffect(()=>{
    document.documentElement.classList.toggle("large-text",localStorage.getItem("rewear.text.large")==="true");
    const refresh=()=>{if(document.visibilityState==="visible") void revalidate();};
    const storage=(e:StorageEvent)=>{if(e.key==="rewear.demo.changed") void revalidate();};
    window.addEventListener("storage",storage);window.addEventListener("focus",refresh);window.addEventListener("online",refresh);
    const timer=role ? window.setInterval(refresh,60000) : undefined;
    return ()=>{window.removeEventListener("storage",storage);window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);clearInterval(timer);};
  },[revalidate,role]);
  const pages=<><NavLink end to="/">Trang chủ</NavLink><NavLink to="/how-it-works">Cách hoạt động</NavLink><NavLink to="/community-needs">Nhu cầu cộng đồng</NavLink><NavLink to="/about">Giới thiệu</NavLink></>;
  const account=<><NavLink to="/profile">Hồ sơ cá nhân</NavLink><NavLink to="/settings">Cài đặt tài khoản</NavLink>
    {role!=="ORGANIZATION" && <NavLink to="/activities">Chọn hoạt động</NavLink>}
    <Form method="post" action="/logout"><Button variant="secondary" type="submit" disabled={nav.state!=="idle"}>Đăng xuất</Button></Form></>;
  const auth=session ? <><NavLink to={role ? dashboard(role) : "/activities"}>Không gian của tôi</NavLink><NavLink className="notice-link" aria-label={"Thông báo"+(viewer?.unread ? " · "+viewer.unread+" chưa đọc" : "")} to="/notifications"><Bell aria-hidden size={18}/><span className="lg:sr-only">Thông báo</span>{!!viewer?.unread && <b>{viewer.unread}</b>}</NavLink></> :
    <><NavLink to="/login">Đăng nhập</NavLink><NavLink className="join-link" to="/register">Tham gia ngay <ArrowUpRight size={16}/></NavLink></>;
  const brand=<Link className="brand" to="/" aria-label="ReWear – Trang chủ">ReWear<span>.</span></Link>;
  return <div className="site"><a className="skip-content" href="#content">Đến nội dung chính</a>
    <header className="site-head"><div className="container-row">{brand}<nav aria-label="Điều hướng chính" className="desktop-nav">{pages}</nav>
      <div className="desktop-nav top-auth">{auth}{session && <details key={pathname} className="account-menu"><summary aria-label="Menu tài khoản">{(session.name || "R").slice(0,1)} <ChevronDown size={14}/></summary><nav>{account}</nav></details>}</div>
      <div key={pathname+search} className="mobile-nav"><Modal trigger={<Button variant="secondary"><Menu aria-hidden size={18}/>Menu</Button>} title="Điều hướng" description="Chọn trang để tiếp tục."><nav className="stack mobile-links">{pages}{auth}{role && <div className="stack"><strong>Không gian làm việc</strong>{Object.entries(workspacePages[role]).map(([path,label])=><NavLink key={path} to={"/"+role.toLowerCase()+"/"+path}>{label}</NavLink>)}{role!=="ORGANIZATION" && <NavLink to={role==="DONOR" ? "/donor/donations/new" : "/receiver/needs/new"}>{role==="DONOR" ? "Quyên góp mới" : "Tạo nhu cầu"}</NavLink>}</div>}{session && account}</nav></Modal></div>
    </div></header><Connectivity/>
    {demo && <aside className="demo-note"><RefreshCw size={13}/> Chế độ minh họa · Dữ liệu thử trên trình duyệt</aside>}
    {viewer?.error && <aside className="session-error" role="status">Chưa thể kiểm tra phiên đăng nhập. <button type="button" onClick={()=>void revalidate()}>Thử lại</button></aside>}
    {nav.state!=="idle" && <div role="status" className="loading-notice">Đang xử lý…</div>}
    <main id="content" tabIndex={-1} className="content"><Outlet/></main>
    <footer><div className="container-row"><div>{brand}<p className="metadata">© ReWear · Trao quần áo theo nhu cầu cộng đồng.</p></div><nav aria-label="Chân trang"><Link to="/about">Về dự án</Link><Link to="/privacy">Quyền riêng tư</Link><Link to="/terms">Điều khoản</Link></nav></div></footer>
    {role && pathname.startsWith("/"+role.toLowerCase()+"/") && <nav className="bottom-nav" aria-label="Truy cập nhanh"><Link to={dashboard(role)}>Tổng quan</Link><Link to={role==="DONOR" ? "/donor/donations/new" : role==="RECEIVER" ? "/receiver/matches" : "/organization/verification"}>{role==="DONOR" ? "Quyên góp mới" : role==="RECEIVER" ? "Đề xuất" : "Kiểm duyệt"}</Link><Link to="/notifications">Thông báo</Link></nav>}
  </div>;
}
