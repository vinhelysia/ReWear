import { Form, Link, useActionData, useLocation, useMatch, useNavigation, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Feedback } from "@/components/common/feedback";
import { demo } from "@/services/client";
import type { authenticate } from "./actions";

export function AuthPage() {
  const { pathname, search } = useLocation();
  const register = useMatch("/register") !== null;
  const [query] = useSearchParams();
  const data = useActionData<typeof authenticate>();
  const busy = useNavigation().state !== "idle";
  const title = register ? "Tạo tài khoản" : "Đăng nhập";

  return <section className="stack mx-auto max-w-xl">
    <h1>{title}</h1>
    <div className="panel stack">
      {!register && query.get("registered") === "1" &&
        <Feedback kind="success">Tài khoản đã được tạo. Vui lòng đăng nhập.</Feedback>}
      {demo && !register && <Form method="post" className="stack demo-login">
        <input type="hidden" name="intent" value="demo"/>
        <label>Tài khoản minh họa
          <select name="account">
            <option value="mai">Mai · Thành viên</option>
            <option value="lan">Lan · Thành viên</option>
            <option value="club">Câu lạc bộ · Tổ chức</option>
          </select>
        </label>
        <Button type="submit" loading={busy}>Vào khu vực thử nghiệm</Button>
      </Form>}
      <Form key={pathname} method="post" className="stack">
        <input type="hidden" name="intent" value={register ? "register" : "login"}/>
        {register && <Input name="fullName" label="Họ và tên" required maxLength={100} autoComplete="name"/>}
        <Input name="email" type="email" label="Email" autoComplete="email" required/>
        <div className="grid gap-1">
          <Input name="password" type="password" label="Mật khẩu" required minLength={register ? 8 : 1}
            autoComplete={register ? "new-password" : "current-password"}
            aria-describedby={register ? "password-hint" : undefined}/>
          {register && <small id="password-hint">Dùng ít nhất 8 ký tự.</small>}
        </div>
        {register && <Input name="confirm" type="password" label="Xác nhận mật khẩu" autoComplete="new-password" required minLength={8}/>}
        {data?.error && <Feedback kind="error">{data.error}</Feedback>}
        <Button type="submit" loading={busy}>{title} <ArrowRight size={16} aria-hidden/></Button>
        {!register && <Link to="/forgot-password">Quên mật khẩu?</Link>}
        <Link className="justify-self-center" to={(register ? "/login" : "/register") + search}>
          {register ? "Đã có tài khoản? Đăng nhập" : "Đăng ký tài khoản"}
        </Link>
      </Form>
    </div>
  </section>;
}
