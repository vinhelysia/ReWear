import { current, setSession, login, register, requestReset, resetPassword } from "./accounts";
import { inventory } from "../../features/workspace/quantities";
import { type Platform, type CommunityNeed, donation, donorView, receiverAllocations, need, notice } from "../platform";
import { notifyChanges, recordChange } from "./notices";
import { access, demandId, demoIdentity } from "./store";
import { applyCommand } from "./workflow";

function changes() { localStorage.setItem("rewear.demo.changed",crypto.randomUUID()); }
function actor() {
  const user = current();
  if (!user?.role) throw new Error("Vui lòng đăng nhập và chọn hoạt động.");
  return { id:user.id, role:user.role };
}
export const demoPlatform: Platform = {
  async current() {
    const user=current();
    return user ? access("readonly",s=>({...user,name:s.profiles?.[user.id] ?? user.name})) : null;
  },
  async demoLogin(account) {
    const accounts = { mai:"DONOR",lan:"RECEIVER",club:"ORGANIZATION" } as const;
    const identity = demoIdentity(accounts[account]);
    setSession({ ...identity,name:{mai:"Mai",lan:"Lan",club:"CLB ReWear"}[account],role:account==="club" ? identity.role : null });
  },
  async chooseActivity(activity) {
    const user = current();
    if (!user || user.role === "ORGANIZATION" || !["DONOR","RECEIVER"].includes(activity)) throw new Error("Hoạt động không hợp lệ.");
    setSession({...user,role:activity});
  },
  login, register,
  requestReset,resetPassword,
  async logout() { setSession(null); },
  async updateProfile(name) {
    const user=current();
    if(!user || !name.trim() || name.trim().length>100) throw new Error("Nhập tên hiển thị hợp lệ.");
    await access("readwrite",s=>{(s.profiles??={})[user.id]=name.trim();});
    changes();
  },
  async notices() {
    const user = actor();
    return access("readonly", s => (s.notices ?? []).filter(n => n.owner === user.id).map(n => notice.parse(n)).reverse());
  },
  async readNotices(id) {
    const user = actor();
    await access("readwrite", s => {
      for (const n of s.notices ?? []) if (n.owner === user.id && (!id || id===n.id) && !n.readAt) n.readAt = new Date().toISOString();
    });
    changes();
  },
  async community() {
    return access("readonly", s => {
      const groups = new Map<string,CommunityNeed>();
      for (const n of s.needs.filter(n => n.status !== "CANCELLED" && n.status !== "FULFILLED")) {
        const id = demandId(n.category,n.size,n.group);
        const row = groups.get(id) ?? { id, group:n.group, category: n.category, size: n.size, quantity: 0, fulfilled: 0 };
        row.quantity += n.quantity; row.fulfilled += n.fulfilled; groups.set(id,row);
      }
      return [...groups.values()];
    });
  },
  async impact() {
    return access("readonly", s => {
      const done = s.distributions.filter(row => row.status === "COMPLETED");
      return { handovers: done.length, items: done.reduce((n,d) => n+d.quantity,0),
        fulfilled:s.needs.filter(n=>n.status==="FULFILLED").length, beneficiaries:new Set(s.needs.filter(n=>n.fulfilled>0).map(n=>n.owner)).size };
    });
  },
  async workspace(role) {
    const user = actor();
    if (user.role !== role) throw new Error("Bạn không có quyền truy cập.");
    return access("readonly", s => {
      const org = role === "ORGANIZATION";
      const needs = s.needs.filter(n => org || (role === "RECEIVER" && n.owner === user.id)).map(n => need.parse({...n,receiverRef:org ? n.owner : undefined}));
      if (role==="RECEIVER") return {needs,donations:[],...receiverAllocations(needs,s.matches,s.distributions)};
      const matches = org ? [...s.matches] : [];
      if (org) {
        const ranked = { LOW:0, MEDIUM:1, HIGH:2 };
        const byId = new Map(needs.map(n => [n.id,n]));
        matches.sort((a,b) => {
          const left = byId.get(a.needId), right = byId.get(b.needId);
          return (b.score ?? 0)-(a.score ?? 0) || ranked[right?.priority ?? "LOW"]-ranked[left?.priority ?? "LOW"]
            || (left?.createdAt ?? "").localeCompare(right?.createdAt ?? "") || a.id.localeCompare(b.id);
        });
      }
      const given = s.matches.filter(m => m.status === "COMPLETED" && s.donations.some(d => d.id === m.donationId && d.owner === user.id));
      return { needs, matches, beneficiaries:org ? new Set(s.needs.filter(n=>n.fulfilled>0).map(n=>n.owner)).size : undefined,
        contribution: role === "DONOR" ? { items: given.reduce((n,m) => n+m.quantity,0), handovers: given.length } : undefined,
        donations: s.donations.filter(d => org ? d.status !== "DRAFT" : role === "DONOR" && d.owner === user.id).map(d => donation.parse({...d,donorRef:org ? d.owner : undefined,...inventory(d,s.matches),
          groupItems:d.groupId ? s.donations.filter(other=>other.groupId===d.groupId && other.id!==d.id && other.owner===d.owner && (!org || other.status!=="DRAFT"))
            .map(({id,category,size,quantity})=>({id,category,size,quantity})) : undefined})).map(d=>org ? d : donorView(d)),
        distributions: s.distributions.filter(d => matches.some(m => m.id === d.matchId)) };
    });
  },
  async execute(command, requestId, progress) {
    const user = actor();
    const photo = "photo" in command ? command.photo : undefined;
    const files=[...(photo ? [{index:0,file:photo}] : []),...(command.type==="donate" ? command.linePhotos ?? [] : [])];
    const photos:{index:number;url:string;digest:string}[]=[];
    const bytes=files.reduce((sum,f)=>sum+f.file.size,0);
    let done=0;
    for(const {index,file} of files) {
      if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>2*1024*1024) throw new Error("Ảnh phải là JPG, PNG hoặc WebP tối đa 2 MB.");
      const url=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(new Error("Không đọc được ảnh."));
        reader.onprogress=e=>progress?.(Math.floor((done+e.loaded)*100/bytes));
        reader.readAsDataURL(file);
      });
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()))).join(".");
      photos.push({index,url,digest});done+=file.size;progress?.(Math.floor(done*100/bytes));
    }
    const fingerprint=photos.map(p=>p.index+"-"+p.digest).join(":");
    const result=await access("readwrite", s => {
      const receipt = user.id + ":" + requestId;
      const payload = JSON.stringify(command) + fingerprint;
      if (s.receipts[receipt] === payload) return s.results?.[receipt];
      if (s.receipts[receipt]) throw new Error("Mã yêu cầu đã được dùng cho dữ liệu khác.");
      const first=s.donations.length;
      applyCommand(s,user,command);
      for(const p of photos) {
        const draft=command.type==="editDraft" ? s.donations.find(d=>d.id===command.id) : s.donations[first+p.index];
        if(!draft) throw new Error("Ảnh chưa có nhóm trang phục tương ứng.");
        draft.photoUrl=p.url;
      }
      notifyChanges(s,user.id,command);
      recordChange(s,user.role,command);
      s.receipts[receipt] = payload;
      const id=command.type==="donate" ? s.donations[first]?.id : command.type==="request" ? s.needs.at(-1)?.id : undefined;
      if(id) (s.results??={})[receipt]=id;
      return id;
    });
    changes();
    return result;
  },
};
