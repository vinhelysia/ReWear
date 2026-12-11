import { Form, Link, useActionData, useLocation, useNavigation, useSearchParams, type ActionFunctionArgs } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import { platform, demo } from "@/services/client";
import { errorMessage } from "@/services/http-platform";

export async function recoverPassword({request}: ActionFunctionArgs) {
  const api = await platform;
  const data = await request.formData();
  const url = new URL(request.url);
  try {
    if (url.pathname === "/forgot-password") {
      const token=await api.requestReset(String(data.get("email") ?? "").trim());
      if(demo) return {message:"Đã kiểm tra hộp thư minh họa của trình duyệt.",demoToken:token};
      return { message:"Nếu email phù hợp với một tài khoản, dịch vụ sẽ gửi hướng dẫn đặt lại mật khẩu." };
    }
    const token = url.searchParams.get("token");
    const password = String(data.get("password") || "");
    if (!token || password.length < 8 || password !== data.get("confirm"))
      return { error:"Kiểm tra liên kết và nhập hai mật khẩu trùng nhau, ít nhất 8 ký tự." };
    await api.resetPassword(token,password);
    return { message:"Mật khẩu đã cập nhật. Bạn có thể đăng nhập lại." };
  } catch (error) { return { error:errorMessage(error) }; }
}
export function PasswordRecovery() {
  const reset = useLocation().pathname === "/reset-password";
  const result = useActionData<typeof recoverPassword>();
  const busy = useNavigation().state !== "idle";
  const [query] = useSearchParams();
  return <section className="panel stack mx-auto max-w-lg"><h1>{reset ? "Đặt lại mật khẩu" : "Khôi phục tài khoản"}</h1>
    {result?.error && <Feedback kind="error">{result.error}</Feedback>}
    {demo && <p>Thử khôi phục tài khoản đã đăng ký trên trình duyệt này qua hộp thư minh họa.</p>}
    {result?.message ? <><Feedback kind="success">{result.message}</Feedback>{demo && result.demoToken && <Link to={"/reset-password?token="+encodeURIComponent(result.demoToken)}>Mở liên kết đặt lại trong hộp thư minh họa</Link>}</> :
      reset && !query.get("token") ? <Link to="/forgot-password">Yêu cầu liên kết khôi phục mới</Link> :
      <Form method="post" className="stack">{reset ? <>
        <Input label="Mật khẩu mới" name="password" type="password" minLength={8} autoComplete="new-password" required/>
        <Input label="Nhập lại mật khẩu" name="confirm" type="password" minLength={8} autoComplete="new-password" required/></> :
        <Input label="Email đã đăng ký" name="email" type="email" autoComplete="email" required/>}
        <Button type="submit" loading={busy}>{reset ? "Cập nhật mật khẩu" : "Gửi yêu cầu khôi phục"}</Button></Form>}
    <Link to="/login">Về đăng nhập</Link></section>;
}
