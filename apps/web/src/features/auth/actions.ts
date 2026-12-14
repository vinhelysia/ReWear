import { redirect, type LoaderFunctionArgs, type ActionFunctionArgs } from "react-router-dom";
import { platform } from "@/services/client";
import { dashboard, type Role } from "@/services/platform";
import { errorMessage } from "@/services/http-platform";

export async function loadViewer({ request }: LoaderFunctionArgs) {
  try { const api=await platform; const session=await api.current(request.signal);
    const unread=session?.role ? await api.notices(request.signal).then(rows=>rows.filter(n=>!n.readAt).length).catch(()=>undefined) : undefined;
    return {session,unread,error:false}; }
  catch { return { session: null, error: true }; }
}
export async function requireRole(request: Request, role: Role) {
  const session = await (await platform).current(request.signal);
  const url = new URL(request.url);
  if (!session) throw redirect("/login?" + new URLSearchParams({ next: url.pathname + url.search }));
  if (!session.role) throw redirect("/activities?" + new URLSearchParams({next:url.pathname + url.search}));
  if (session.role !== role) throw redirect("/403");
  return session;
}
function destination(request: Request, role: Role) {
  const next = new URL(request.url).searchParams.get("next");
  if (next) {
    const url = new URL(next, request.url);
    if (url.origin === new URL(request.url).origin && (["/notifications","/profile","/settings"].includes(url.pathname) || url.pathname.startsWith("/"+role.toLowerCase()+"/"))) {
      return url.pathname + url.search;
    }
  }
  if(next && /^\/(donor|receiver|organization)\//.test(next)) return "/403";
  return dashboard(role);
}
export async function authenticate({ request }: ActionFunctionArgs) {
  const fields = await request.formData();
  const api = await platform;
  try {
    const intent = fields.get("intent");
    if (intent === "demo" && api.demoLogin) {
      const account = fields.get("account");
      if (account !== "mai" && account !== "lan" && account !== "club") return {error:"Chọn tài khoản minh họa."};
      await api.demoLogin(account);
    } else {
      const email = String(fields.get("email") || "").trim();
      const password = String(fields.get("password") || "");
      if (intent === "register") {
        if(password!==fields.get("confirm") || password.length<8) return {error:"Nhập hai mật khẩu giống nhau, ít nhất 8 ký tự."};
        await api.register(email,password,String(fields.get("fullName") || "").trim());
        if (!await api.current()) {
          const url = new URL(request.url);
          url.searchParams.set("registered","1");
          return redirect("/login?" + url.searchParams);
        }
      } else await api.login(email,password);
    }
    const session = await api.current();
    if (!session) return { error: "Chưa xác nhận được phiên đăng nhập." };
    if (session.role && (session.role==="ORGANIZATION" || intent!=="register")) return redirect(destination(request,session.role));
    const selection=fields.get("activity");
    if(intent==="register" && (selection==="DONOR" || selection==="RECEIVER")) {
      await api.chooseActivity(selection);
      const verified=await api.current();
      if(verified?.id===session.id && verified.role===selection) return redirect(destination(request,selection));
    }
    const next = new URL(request.url).searchParams.get("next");
    return redirect("/activities" + (next ? "?" + new URLSearchParams({next}) : ""));
  } catch (error) { return { error: errorMessage(error) }; }
}
async function requireMember(request: Request) {
  const session = await (await platform).current(request.signal);
  if (!session) throw redirect("/login" + new URL(request.url).search);
  if (session.role === "ORGANIZATION") throw redirect(dashboard(session.role));
  return session;
}
export async function loadActivities({request}: LoaderFunctionArgs) {
  await requireMember(request);
  return null;
}
export async function chooseActivity({ request }: ActionFunctionArgs) {
  const api = await platform;
  const member = await requireMember(request);
  const activity = (await request.formData()).get("activity");
  if (activity !== "DONOR" && activity !== "RECEIVER") return {error:"Chọn một hoạt động hợp lệ."};
  try {
    await api.chooseActivity(activity);
    const updated = await api.current();
    if (updated?.id !== member.id || updated.role !== activity) return {error:"Dịch vụ chưa xác nhận hoạt động. Vui lòng thử lại."};
    return redirect(destination(request,activity));
  } catch (error) { return {error:errorMessage(error)}; }
}
export async function logout() {
  await (await platform).logout();
  return redirect("/");
}
