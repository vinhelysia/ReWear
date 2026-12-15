import axios, { type AxiosInstance } from "axios";
import { z } from "zod";
import { httpSession } from "./http-session";
import { consistentDemand, consistentHandovers, consistentStock } from "../features/workspace/quantities";
import { donation, donorView, receiverAllocations, need, match, distribution, communityNeed, impact, contribution, notice, type Platform, type Command } from "./platform";

function endpoint(cmd: Command): [string, object] {
  const id = "id" in cmd ? encodeURIComponent(cmd.id) : "";
  switch (cmd.type) {
    case "donate": return ["/donations", { ...cmd.item, targetedNeedId: cmd.target, additional:cmd.additional,submitNow:cmd.submitNow }];
    case "editDraft": return [`/donations/${id}`, {...cmd.item,removePhoto:cmd.removePhoto}];
    case "deleteDraft": return [`/donations/${id}/delete`,{}];
    case "editNeed": return [`/needs/${id}`,cmd.item];
    case "request": return ["/needs", cmd.item];
    case "priority": return [`/needs/${id}`, {priority:cmd.priority}];
    case "generate": return ["/matching/generate", {}];
    case "verify": return [`/verification/${id}/approve`, { verifiedQuantity:cmd.quantity,inspection:cmd.inspection }];
    case "reject": return [`/verification/${id}/reject`, { reason: cmd.reason }];
    case "submit": return [`/donations/${id}/submit`, {general:cmd.general}];
    case "schedule": return ["/distributions", { matchId: cmd.id, scheduledAt: cmd.scheduledAt, pickupLocation: cmd.location,instructions:cmd.instructions }];
    case "reschedule": return [`/distributions/${id}/reschedule`, { scheduledAt: cmd.scheduledAt, pickupLocation: cmd.location,instructions:cmd.instructions }];
    case "complete": return [`/distributions/${id}/complete`, {}];
    case "cancelDistribution": return [`/distributions/${id}/cancel`, {}];
    case "cancelNeed": return [`/needs/${id}/cancel`, {}];
    case "approve": return [`/matches/${id}/approve`, {}];
    case "decline": return [`/matches/${id}/reject`, {reason:cmd.reason}];
    case "confirm": return [`/matches/${id}/confirm`, {}];
    case "refuse": return [`/matches/${id}/decline`, {}];
  }
}
export function httpPlatform(client: AxiosInstance): Platform {
  async function list<T extends {id:string}>(path: string, schema: z.ZodType<T>, signal?: AbortSignal) {
    const rows: T[] = [];
    const visited = new Set<string>();
    let cursor: string | undefined;
    do {
      const response = await client.get<unknown>(path, { signal, params: cursor ? { cursor } : undefined });
      if (Array.isArray(response.data)) {
        rows.push(...z.array(schema).parse(response.data));
        break;
      }
      const page = z.object({ items:z.array(schema), nextCursor:z.string().min(1).nullable() }).parse(response.data);
      rows.push(...page.items);
      cursor = page.nextCursor ?? undefined;
      if (cursor && visited.has(cursor)) throw new Error("Dịch vụ trả lại trang dữ liệu trùng lặp.");
      if (cursor) visited.add(cursor);
    } while (cursor);
    if (new Set(rows.map(row => row.id)).size !== rows.length)
      throw new Error("Danh sách đã thay đổi trong lúc tải. Hãy thử lại để đối chiếu số lượng.");
    return rows;
  }
  async function post(path: string, body: object, key?: string, method: "post" | "patch" = "post", progress?:(percent:number)=>void) {
    const result = await client.request({ url:path, method, data:body, onUploadProgress:progress ? e=>{if(e.total)progress(Math.min(100,Math.floor(e.loaded*100/e.total)));} : undefined, headers: key ? { "Idempotency-Key": key } : {} });
    if (result.status === 204) return undefined;
    const receipt = z.union([z.object({ok:z.literal(true)}), z.object({id:z.string().min(1),ok:z.literal(true).optional()})]);
    if (result.status === 202 || !String(result.headers["content-type"]).includes("application/json") || !receipt.safeParse(result.data).success)
      throw new Error("Dịch vụ chưa xác nhận thao tác. Hãy tải lại để đối chiếu trạng thái.");
    return typeof result.data?.id==="string" ? result.data.id as string : undefined;
  }
  const ack=async(path:string,body:object)=>{await post(path,body);};
  return {
    ...httpSession(client),
    login: (email,password) => ack("/auth/login", { email,password }),
    register: (email,password,fullName) => ack("/auth/register", { email,password,fullName }),
    chooseActivity: activity => ack("/auth/activity", { activity }),
    updateProfile: name=>ack("/auth/profile",{name}),
    logout: () => ack("/auth/logout", {}),
    requestReset: email => ack("/auth/forgot-password", {email}),
    resetPassword: (token,password) => ack("/auth/reset-password", {token,password}),
    notices: signal => list("/notifications", notice, signal),
    readNotices:async id=>{
      if (id) await post("/notifications/"+encodeURIComponent(id)+"/read",{},undefined,"patch");
      else await ack("/notifications/read-all",{});
    },
    community: signal => list("/community-needs", communityNeed, signal),
    async impact(signal) { return impact.parse((await client.get<unknown>("/analytics/public", { signal })).data); },
    async workspace(role, signal, section = "dashboard", id) {
      const org = role === "ORGANIZATION";
      const needsSection = (...sections: string[]) => section === "dashboard" || sections.includes(section);
      async function detail<T>(path:string,schema:z.ZodType<T>) {
        return [schema.parse((await client.get<unknown>(path+"/"+encodeURIComponent(id!),{signal})).data)];
      }
      const [donations, needs, matches, distributions, summary] = await Promise.all([
        id && section === "donations" ? detail("/donations",donation) :
          role !== "RECEIVER" && needsSection("donations","verification","inventory","matching","impact","analytics") ? list("/donations", donation, signal) : [],
        id && section === "needs" ? detail("/needs",need) :
          role !== "DONOR" && needsSection("needs","matching","matches","inventory","analytics","distributions") ? list("/needs", need, signal) : [],
        role !== "DONOR" && needsSection("inventory","needs","matching","matches","analytics","distributions") ? list("/matches", match, signal) : [],
        (role === "RECEIVER" || org) && needsSection("matching","distributions","analytics","needs","inventory","matches") ? list("/distributions", distribution, signal) : [],
        role === "DONOR" && needsSection("impact") ? client.get<unknown>("/analytics/donor", { signal }).then(r => contribution.parse(r.data)) : undefined,
      ]);
      if (org && needsSection("matching","inventory","analytics") && donations.some(d=>!consistentStock(d,matches))) {
        throw new Error("Số liệu kho chưa khớp với các phân bổ. Hãy tải lại để đối chiếu.");
      }
      if (role !== "DONOR" && needsSection("inventory","needs","matching","matches","analytics","distributions") && !consistentHandovers(matches,distributions)) {
        throw new Error("Phiếu bàn giao chưa khớp với phân bổ. Hãy tải lại để đối chiếu.");
      }
      if (!consistentDemand(needs,matches)) throw new Error("Số lượng đang giữ hoặc đã trao chưa khớp với nhu cầu. Hãy tải lại để đối chiếu.");
      if (role==="RECEIVER") return {donations:[],needs,...receiverAllocations(needs,matches,distributions)};
      return { donations:role==="DONOR" ? donations.map(donorView) : donations, needs, matches, distributions, contribution: summary };
    },
    async execute(command, key, progress) {
      const [path, body] = endpoint(command);
      let payload = body;
      if (("photo" in command && command.photo) || (command.type==="donate" && command.linePhotos?.length)) {
        const form = new FormData();
        form.set("metadata",JSON.stringify(body));
        if(command.photo) form.set("photo",command.photo);
        if(command.type==="donate") for(const p of command.linePhotos ?? []) form.set("photo-"+p.index,p.file);
        payload = form;
      }
      return post(path, payload, key, command.type === "editDraft" || command.type === "editNeed" || command.type === "priority" ? "patch" : "post",progress);
    },
  };
}
export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401) return "Phiên đăng nhập đã hết hoặc thông tin đăng nhập chưa đúng.";
    if (status === 403 && error.response?.data?.code==="ACCOUNT_DISABLED") return "Tài khoản đã bị khóa. Liên hệ tổ chức phụ trách tài khoản.";
    if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
    if (status === 409) return "Dữ liệu đã thay đổi. Hãy tải lại trước khi tiếp tục.";
    if (!status || status >= 500) return "Không thể kết nối dịch vụ. Vui lòng thử lại.";
    return "Dịch vụ chưa chấp nhận yêu cầu. Vui lòng kiểm tra thông tin.";
  }
  if (error instanceof z.ZodError) return "Dữ liệu dịch vụ chưa đúng định dạng.";
  return error instanceof Error ? error.message : "Không thể xử lý yêu cầu.";
}
