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
  if (session.role === role) return session;
  if (request.method === "GET" && role !== "ORGANIZATION" && session.role !== "ORGANIZATION") {
    throw redirect("/activities?" + new URLSearchParams({next:url.pathname + url.search}));
  }
  throw redirect("/403");
}
function destination(request: Request, role: Role) {
  const current = new URL(request.url);
  const next = current.searchParams.get("next");
  if (!next) return dashboard(role);
  let target: URL;
  try { target = new URL(next, current); }
  catch { return dashboard(role); }
  if (target.origin !== current.origin) return dashboard(role);
  const { pathname, search } = target;
  if (["/notifications","/profile","/settings"].includes(pathname) || pathname.startsWith("/" + role.toLowerCase() + "/")) {
    return pathname + search;
  }
  if (pathname.startsWith("/organization/") || (role === "ORGANIZATION" && /^\/(donor|receiver)\//.test(pathname))) return "/403";
  // A member can choose a different activity from the one that prompted login.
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
        const fullName = String(fields.get("fullName") || "").trim();
        if (!fullName || fullName.length > 100) return {error:"Nhập họ và tên, tối đa 100 ký tự."};
        if (password.length < 8) return {error:"Mật khẩu cần có ít nhất 8 ký tự."};
        if (password !== fields.get("confirm")) return {error:"Hai mật khẩu cần giống nhau."};
        await api.register(email, password, fullName);
      } else await api.login(email,password);
    }
    const session = await api.current();
    if (!session && intent === "register") {
      const url = new URL(request.url);
      url.searchParams.set("registered", "1");
      return redirect("/login?" + url.searchParams);
    }
    if (!session) return { error: "Chưa xác nhận được phiên đăng nhập." };
    if (session.role === "ORGANIZATION") return redirect(destination(request, session.role));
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
