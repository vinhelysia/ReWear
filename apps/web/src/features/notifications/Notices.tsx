import { Form, Link, redirect,useActionData,useLoaderData,useNavigation,type LoaderFunctionArgs,type ActionFunctionArgs } from "react-router-dom";
import { platform } from "@/services/client";
import { errorMessage } from "@/services/http-platform";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
export async function loadNotices({request}:LoaderFunctionArgs) {
  const api=await platform,session=await api.current(request.signal);
  if(!session) throw redirect("/login?next=%2Fnotifications");
  if(!session.role) throw redirect("/activities?next=%2Fnotifications");
  return api.notices(request.signal);
}
export async function readNotices({request}:ActionFunctionArgs) {
  const api=await platform;
  if(!await api.current()) throw redirect("/login?next=%2Fnotifications");
  try {const fields=await request.formData();await api.readNotices(String(fields.get("id") || "") || undefined);return {success:true};}
  catch(error){return {error:errorMessage(error)};}
}
export function Notices() {
  const rows=useLoaderData<typeof loadNotices>(),result=useActionData<typeof readNotices>(),busy=useNavigation().state!=="idle";
  return <section className="detail-page stack"><h1>Thông báo</h1><p>{rows.filter(n=>!n.readAt).length} thông báo chưa đọc</p>
    {rows.some(n=>!n.readAt) && <Form method="post"><Button type="submit" loading={busy}>Đánh dấu tất cả đã đọc</Button></Form>}
    {result?.error && <Feedback kind="error">{result.error}</Feedback>}
    {rows.length ? <ul className="stack">{rows.map(n=><li key={n.id} className="panel stack"><strong>{n.title}</strong>
      <small>{n.readAt ? "Đã đọc" : "Chưa đọc"} · {new Date(n.createdAt).toLocaleString("vi-VN")}</small>
      <div className="actions">{n.href && <Link to={n.href}>Xem chi tiết</Link>}{!n.readAt && <Form method="post"><input type="hidden" name="id" value={n.id}/><Button type="submit" loading={busy} variant="secondary">Đánh dấu đã đọc</Button></Form>}</div></li>)}</ul> :
      <Feedback kind="empty">Chưa có thông báo.</Feedback>}</section>;
}
