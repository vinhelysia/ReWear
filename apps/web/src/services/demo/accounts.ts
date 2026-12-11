import { access } from "./store";
import { sessionSchema, type Session } from "../../features/auth/session";

const key="rewear.demo.session";
export function current() {
  try {
    const saved=JSON.parse(sessionStorage.getItem(key) || "null");
    if(saved?.expiresAt && saved.expiresAt<Date.now()) { sessionStorage.removeItem(key); return null; }
    const result=sessionSchema.safeParse(saved);
    return result.success ? result.data : null;
  } catch { return null; }
}
export function setSession(user:Session|null) {
  if(user) sessionStorage.setItem(key,JSON.stringify({...user,expiresAt:Date.now()+8*3600000}));
  else sessionStorage.removeItem(key);
}
async function hash(password:string,salt:string) {
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  const result=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:encoder.encode(salt),iterations:150000},key,256);
  return Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,"0")).join("");
}
export async function register(email:string,password:string,fullName:string) {
  const id=crypto.randomUUID(), salt=crypto.randomUUID(), name=fullName.trim();
  if(!name || name.length>100 || !/^\S+@\S+\.\S+$/.test(email) || password.length<8) throw new Error("Kiểm tra tên, email và mật khẩu (ít nhất 8 ký tự).");
  const address=email.toLowerCase().trim(), digest=await hash(password,salt);
  await access("readwrite",s=>{
    if(s.accounts?.some(a=>a.email===address)) throw new Error("Email đã được đăng ký.");
    (s.accounts??=[]).push({id,salt,name,email:address,hash:digest});
  });
  setSession({id,name,email:address,role:null});
}
export async function login(email:string,password:string) {
  const user=await access("readonly",s=>s.accounts?.find(a=>a.email===email.toLowerCase().trim()));
  if(!user || await hash(password,user.salt)!==user.hash) throw new Error("Email hoặc mật khẩu chưa đúng.");
  setSession({id:user.id,name:user.name,email:user.email,role:null});
}
export async function requestReset(email:string) {
  return access("readwrite",s=>{
    const user=s.accounts?.find(a=>a.email===email.toLowerCase().trim());
    if(!user) return;
    const token=crypto.randomUUID();
    user.reset={token,expires:Date.now()+15*60000};
    return token;
  });
}
export async function resetPassword(token:string,password:string) {
  if(password.length<8) throw new Error("Chọn mật khẩu có ít nhất 8 ký tự.");
  const salt=crypto.randomUUID(), digest=await hash(password,salt);
  await access("readwrite",s=>{
    const user=s.accounts?.find(a=>a.reset?.token===token && a.reset.expires>Date.now());
    if(!user) throw new Error("Liên kết đã hết hạn hoặc đã được sử dụng.");
    user.hash=digest;user.salt=salt;delete user.reset;
  });
  setSession(null);
}
