import { redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from "react-router-dom";
import { platform } from "@/services/client";
import { item, requestItem, garment, inspection, priority, type Command, type Role } from "@/services/platform";
import { requireRole } from "@/features/auth/actions";
import { errorMessage } from "@/services/http-platform";

export function loadWorkspace(role: Role) {
  return async ({ request, params }: LoaderFunctionArgs) => {
    const viewer = await requireRole(request,role);
    const api = await platform;
    const url = new URL(request.url);
    const [, ,section,action] = url.pathname.split("/");
    const creating = !params.id && action==="new";
    const target = creating && role === "DONOR" ? url.searchParams.get("target") : null;
    const targetedNeed = target && role === "DONOR" ? (await api.community(request.signal)).find(n => n.id === target) : null;
    const [data,community,notices]=await Promise.all([
      api.workspace(role,request.signal,creating ? "create" : section,params.id),
      section==="dashboard" && role==="DONOR" ? api.community(request.signal).catch(()=>null) : [],
      section==="dashboard" ? api.notices(request.signal).catch(()=>null) : [],
    ]);
    return {role,viewer,data,community,notices,creating,target,targetedNeed,targetClosed:!!target && !targetedNeed};
  };
}
function parse(fields: FormData): Command {
  const value = (name: string) => String(fields.get(name) ?? "").trim();
  const type = value("intent");
  const id = value("id");
  switch (type) {
    case "donate": case "editDraft": case "editNeed": case "request": {
      const result = item.safeParse({ group:value("group") || undefined, category: value("category"), size: value("size"), quantity: Number(value("quantity")) });
      if (!result.success) throw new Error("Kiểm tra loại đồ, cỡ và số lượng từ 1 đến 999.");
      if(type==="request" || type==="editNeed") {
        const fields=requestItem.parse({...result.data,notes:value("notes"),requirements:value("requirements"),area:value("area"),requestedPriority:value("requestedPriority") || undefined});
        return type==="request" ? {type,item:fields} : {type,id,item:fields};
      }
      const details = garment.parse({ ...result.data, title:value("title") || result.data.category,
        description:value("description"), condition:value("condition") || undefined });
      const upload = fields.get("photo");
      const photo = upload instanceof File && upload.size > 0 ? upload : undefined;
      if (photo && (!["image/jpeg","image/png","image/webp"].includes(photo.type) || photo.size > 2*1024*1024))
        throw new Error("Chọn ảnh JPG, PNG hoặc WebP tối đa 2 MB.");
      if(type==="editDraft") return {type,id,item:details,photo,removePhoto:value("removePhoto")==="on"};
      const additional=JSON.parse(value("additional") || "[]") as unknown;
      const lines=garment.array().max(19).parse(additional);
      const linePhotos=lines.flatMap((_,i)=>{
        const file=fields.get("photo-"+(i+1));
        if(!(file instanceof File) || !file.size) return [];
        if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>2*1024*1024) throw new Error("Kiểm tra định dạng và kích thước ảnh.");
        return [{index:i+1,file}];
      });
      return {type,item:details,photo,target:value("target") || undefined,additional:lines,linePhotos,
        submitNow:value("send")==="pending"};
    }
    case "generate": return { type };
    case "priority": return { type,id,priority:priority.parse(value("priority")) };
    case "verify": {
      const quantity = Number(value("quantity"));
      if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error("Số lượng duyệt chưa hợp lệ.");
      if(value("physical")!=="on") throw new Error("Xác nhận đã kiểm tra quần áo trực tiếp.");
      return {type,id,quantity,inspection:inspection.parse({physical:true,category:value("verifiedCategory"),group:value("verifiedGroup") || undefined,
        size:value("verifiedSize"),condition:value("verifiedCondition"),storage:value("storage"),notes:value("inspectionNotes")})};
    }
    case "decline": case "reject": {
      const reason = value("reason");
      if (!reason) throw new Error("Ghi lý do từ chối.");
      if(type==="reject" && value("physical")!=="on") throw new Error("Xác nhận đã kiểm tra trực tiếp trước khi từ chối.");
      return { type,id,reason };
    }
    case "schedule": case "reschedule": {
      const when = new Date(value("when"));
      if (!(when.getTime() > Date.now()) || !value("location")) throw new Error("Chọn thời gian trong tương lai và địa điểm.");
      return { type,id,scheduledAt:when.toISOString(),location:value("location"),instructions:value("instructions") };
    }
    case "submit": return {type,id,general:value("general")==="on"};
    case "deleteDraft": case "approve": case "confirm": case "refuse":
    case "complete": case "cancelDistribution": case "cancelNeed": return { type,id };
    default: throw new Error("Thao tác chưa được hỗ trợ.");
  }
}
const allowed: Record<Role, Command["type"][]> = {
  DONOR: ["donate","editDraft","deleteDraft","submit"], RECEIVER: ["request","editNeed","cancelNeed","confirm","refuse"],
  ORGANIZATION: ["priority","verify","reject","generate","approve","decline","schedule","complete","reschedule","cancelDistribution"],
};
export function updateWorkspace(role: Role) {
  return async ({ request }: ActionFunctionArgs) => {
    await requireRole(request,role);
    const fields = await request.formData();
    try {
      const command = parse(fields);
      if (!allowed[role].includes(command.type)) throw new Error("Bạn không có quyền thực hiện thao tác này.");
      const key = String(fields.get("key") || "");
      if (!key) throw new Error("Thiếu mã yêu cầu.");
      const id=await (await platform).execute(command,key,percent=>window.dispatchEvent(new CustomEvent("rewear-upload",{detail:{key,percent}})));
      if(command.type==="donate" || command.type==="request") {
        const saved=String(fields.get("draftKey") || "");
        if(saved.startsWith("rewear.intake.")) sessionStorage.removeItem(saved);
        const path=command.type==="donate" ? "/donor/donations" : "/receiver/needs";
        return redirect(path+(id ? "/"+encodeURIComponent(id) : "")+"?created=1");
      }
      if(command.type==="deleteDraft") return redirect("/donor/donations");
      if(command.type==="refuse") {
        const need = fields.get("needId");
        if(typeof need==="string" && need) return redirect("/receiver/needs/"+encodeURIComponent(need));
      }
      return { success: true as const };
    } catch (cause) { return { error: errorMessage(cause) }; }
  };
}
