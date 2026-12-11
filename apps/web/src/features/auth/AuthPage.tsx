import { useState } from "react";
import { Form,Link,useActionData,useLocation,useNavigation,useSearchParams } from "react-router-dom";
import { ArrowRight,HandHeart,Shirt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Feedback } from "@/components/common/feedback";
import { demo } from "@/services/client";
import type { authenticate } from "./actions";

export function AuthPage() {
  const {pathname,search}=useLocation();
  return <AccountForm key={pathname} register={pathname==="/register"} search={search}/>;
}
function AccountForm({register,search}:{register:boolean;search:string}) {
  const data=useActionData<typeof authenticate>(),[query]=useSearchParams(),busy=useNavigation().state!=="idle";
  const [step,setStep]=useState(0),[activity,setActivity]=useState(query.get("next")?.startsWith("/receiver/") ? "RECEIVER" : "DONOR");
  const [account,setAccount]=useState({fullName:"",email:"",password:"",confirm:""}),[problem,setProblem]=useState("");
  const field=(k:keyof typeof account)=>({name:k,value:account[k],onChange:(e:React.ChangeEvent<HTMLInputElement>)=>{setAccount({...account,[k]:e.target.value});setProblem("");}});
  return <section className="detail-page stack"><h1>{register ? "Tạo tài khoản" : "Đăng nhập"}</h1>
    <div className="panel stack">{query.get("registered")==="1" && !register && <Feedback kind="success">Tài khoản đã được tạo. Vui lòng đăng nhập.</Feedback>}
    {demo && !register && <Form method="post" className="stack demo-login"><input type="hidden" name="intent" value="demo"/>
      <label>Tài khoản minh họa<select name="account"><option value="mai">Mai · Thành viên</option><option value="lan">Lan · Thành viên</option><option value="club">Câu lạc bộ · Tổ chức</option></select></label>
      <Button type="submit" loading={busy}>Vào khu vực thử nghiệm</Button></Form>}
    <Form method="post" className="stack" onSubmit={e=>{
      if(register && step<2) {e.preventDefault();if(step===1 && account.password!==account.confirm) {setProblem("Hai mật khẩu cần giống nhau.");return;}setStep(step+1);}
    }}><input type="hidden" name="intent" value={register ? "register" : "login"}/>
      {register && <><p className="metadata">Bước {step+1}/3 · {["Chọn hoạt động","Thông tin tài khoản","Kiểm tra thông tin"][step]}</p>
      <input name="activity" type="hidden" value={activity}/></>}
      {register && step===0 && <fieldset className="stack"><legend>Bạn muốn tham gia thế nào?</legend>{([["DONOR","Tôi muốn quyên góp",HandHeart],["RECEIVER","Tôi cần quần áo",Shirt]] as const).map(([v,l,Icon])=><label className="radio-card" key={v}><Icon aria-hidden size={22}/>
        <input type="radio" name="choice" checked={v===activity} onChange={()=>setActivity(v)}/>{l}</label>)}</fieldset>}
      {(!register || step===1) && <>{register && <Input {...field("fullName")} label="Họ và tên" required maxLength={100} autoComplete="name"/>}
      <Input {...field("email")} type="email" label="Email" autoComplete="email" required/>
      <Input {...field("password")} type="password" label="Mật khẩu" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : 1}/>
      {register && <><small>Chọn mật khẩu có ít nhất 8 ký tự.</small><Input {...field("confirm")} type="password" label="Xác nhận mật khẩu" autoComplete="new-password" required minLength={8}/></>}</>}
      {register && step===2 && <><p><strong>{account.fullName}</strong><br/>{account.email}</p><p>{activity==="DONOR" ? "Tôi muốn quyên góp" : "Tôi cần quần áo"}</p>
        {Object.entries(account).map(([k,v])=><input type="hidden" key={k} name={k} value={v}/>)}</>}
      {problem && <Feedback kind="error">{problem}</Feedback>}{data?.error && <Feedback kind="error">{data.error}</Feedback>}
      <div className="actions">{register && step>0 && <Button variant="secondary" onClick={()=>setStep(step-1)}>Quay lại</Button>}
      <Button type="submit" loading={busy}>{register ? step<2 ? "Tiếp tục" : "Tạo tài khoản" : "Đăng nhập"} <ArrowRight size={16}/></Button></div>
      {!register && <Link to="/forgot-password">Quên mật khẩu?</Link>}
      <Link to={(register ? "/login" : "/register")+search}>{register ? "Đã có tài khoản? Đăng nhập" : "Đăng ký tài khoản"}</Link>
    </Form></div></section>;
}
