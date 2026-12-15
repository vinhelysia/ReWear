import { z } from "zod";
import type { Session } from "@/features/auth/session";

const count = z.number().int().nonnegative();
const shortText = z.string().trim().max(600);
export const priority = z.enum(["LOW","MEDIUM","HIGH"]);
export const quality = z.enum(["NEW","GOOD","WORN"]);
export const item = z.object({ category:z.string().trim().min(1).max(80), size:z.string().trim().min(1).max(15),
  group:z.string().trim().max(40).optional(), quantity:count.positive().max(999) });
export const requestItem = item.extend({ notes:shortText.optional(), requirements:shortText.optional(),
  area:shortText.optional(), requestedPriority:priority.optional() });
export const garment = item.extend({ title:z.string().trim().min(1).max(100).optional(), description:shortText.optional(), condition:quality.optional() });
export const inspection = z.object({ physical:z.literal(true), category:item.shape.category, group:item.shape.group, size:item.shape.size,
  condition:quality, notes:shortText, storage:z.string().trim().min(1).max(120) });
const time = z.iso.datetime({offset:true});
const history = z.array(z.object({label:z.string(),at:time,role:z.enum(["DONOR","RECEIVER","ORGANIZATION"])})).optional();
export const donation = garment.extend({ id:z.string(),history,photoUrl:z.string().optional(),createdAt:time.optional(),target:z.string().optional(),
  groupId:z.string().optional(), groupItems:z.array(z.object({id:z.string(),category:z.string(),size:z.string(),quantity:count.positive()})).optional(), donorRef:z.string().optional(), inspection:inspection.partial({notes:true,storage:true}).optional(), reserved:count.optional(), distributed:count.optional(),
  status:z.enum(["DRAFT","PENDING","APPROVED","REJECTED"]),verifiedQuantity:count,reason:z.string().optional() })
  .refine(v=>v.verifiedQuantity<=v.quantity && (v.status==="APPROVED" ? v.verifiedQuantity>0 : v.verifiedQuantity===0)
    && (v.distributed ?? 0) + (v.reserved ?? 0) <= v.verifiedQuantity);
export const need = requestItem.extend({ id:z.string(),receiverRef:z.string().optional(),history,fulfilled:count,priority:priority.optional(),createdAt:time.optional(),
  status:z.enum(["OPEN","PARTIALLY_FULFILLED","FULFILLED","CANCELLED"]) }).refine(v=>v.fulfilled<=v.quantity &&
  (v.status!=="OPEN" || v.fulfilled===0) && (v.status!=="PARTIALLY_FULFILLED" || (v.fulfilled>0 && v.fulfilled<v.quantity)) &&
  (v.status!=="FULFILLED" || v.fulfilled===v.quantity));
export const communityNeed = item.extend({ id:z.string(),quantity:count.positive(),fulfilled:count }).refine(v=>v.fulfilled<v.quantity);
export const match = z.object({ id:z.string(),donationId:z.string(),needId:z.string(),category:z.string(),size:z.string(),quantity:count.positive(),
  condition:quality.optional(), photoUrl:z.string().optional(), explanation:z.array(z.string()).optional(), score:z.number().int().min(0).max(100).optional(),
  expiresAt:time.optional(), expired:z.boolean().optional(), reason:shortText.optional(), status:z.enum(["SUGGESTED","APPROVED","CONFIRMED","REJECTED","CANCELLED","COMPLETED"]) });
export const distribution = z.object({ id:z.string(),matchId:z.string(),quantity:count.positive(),location:z.string().default(""),scheduledAt:time.optional(),
  history,instructions:shortText.optional(), completedAt:time.optional(),status:z.enum(["PENDING","SCHEDULED","RESCHEDULED","COMPLETED","CANCELLED"]) }).refine(d=>d.status==="PENDING" || d.status==="CANCELLED" || (!!d.scheduledAt && !!d.location.trim()));
export const impact = z.object({items:count,handovers:count,fulfilled:count,beneficiaries:count.optional(),members:count.optional()});
export const notice = z.object({ id:z.string(),title:z.string(),createdAt:time,readAt:time.nullable(),href:z.string().regex(/^\/(donor|receiver|organization)\//).optional() });
export type Notice = z.infer<typeof notice>;
export type Item = z.infer<typeof item>;
export type Need = z.infer<typeof need>;
export type CommunityNeed = z.infer<typeof communityNeed>;
export type Donation = z.infer<typeof donation>;
export function donorView(row: Donation): Donation {
  if (!row.inspection) return row;
  const { physical, category, group, size, condition } = row.inspection;
  return {...row, inspection:{physical, category, group, size, condition}};
}
export type Match = z.infer<typeof match>;
export type Distribution = z.infer<typeof distribution>;
export function receiverAllocations(needs:Need[], matches:Match[], distributions:Distribution[]) {
  const ownNeeds = new Set(needs.map(n=>n.id));
  const handedOff = new Set(distributions.map(d=>d.matchId));
  const visible = matches.filter(m=>ownNeeds.has(m.needId) && m.status!=="SUGGESTED" && m.status!=="REJECTED"
    && (m.status!=="CANCELLED" || m.expiresAt || m.expired || handedOff.has(m.id)));
  const ids = new Set(visible.map(m=>m.id));
  return {matches:visible, distributions:distributions.filter(d=>ids.has(d.matchId))};
}
export type Impact = z.infer<typeof impact>;
export type Role = NonNullable<Session["role"]>;
export type Activity = Exclude<Role,"ORGANIZATION">;
export const contribution = impact.pick({items:true,handovers:true});
export type Workspace = { donations:Donation[];needs:Need[];matches:Match[];distributions:Distribution[];contribution?:z.infer<typeof contribution>; beneficiaries?:number };
export type Garment = z.infer<typeof garment>;
type ById<Action extends string, Fields = object> = { [K in Action]: {type:K;id:string} & Fields }[Action];
export type Command =
  | {type:"donate";item:Garment;target?:string;photo?:File;additional?:Garment[];linePhotos?:{index:number;file:File}[];submitNow?:boolean}
  | {type:"editDraft";id:string;item:Garment;photo?:File;removePhoto?:boolean}
  | {type:"request";item:z.infer<typeof requestItem>}
  | {type:"editNeed";id:string;item:z.infer<typeof requestItem>}
  | {type:"priority";id:string;priority:z.infer<typeof priority>}
  | {type:"verify";id:string;quantity:number;inspection:z.infer<typeof inspection>}
  | {type:"reject";id:string;reason:string}
  | {type:"generate"}
  | ById<"decline",{reason:string}>
  | ById<"deleteDraft"|"approve"|"confirm"|"refuse"|"cancelNeed"|"complete"|"cancelDistribution">
  | ById<"submit",{general?:boolean}>
  | ById<"schedule"|"reschedule",{scheduledAt:string;location:string;instructions?:string}>;
export interface Platform {
  demoLogin?(account:"mai"|"lan"|"club"):Promise<void>;
  current(signal?:AbortSignal):Promise<Session|null>;
  login(email:string,password:string):Promise<void>;
  register(email:string,password:string,fullName:string):Promise<void>;
  chooseActivity(activity:Activity):Promise<void>;
  logout():Promise<void>;
  updateProfile(name:string):Promise<void>;
  requestReset(email:string):Promise<string|void>;
  resetPassword(token:string,password:string):Promise<void>;
  notices(signal?:AbortSignal):Promise<Notice[]>;
  readNotices(id?:string):Promise<void>;
  community(signal?:AbortSignal):Promise<CommunityNeed[]>;
  impact(signal?:AbortSignal):Promise<Impact>;
  workspace(role:Role,signal?:AbortSignal,section?:string,id?:string):Promise<Workspace>;
  execute(command:Command,requestId:string,progress?:(percent:number)=>void):Promise<string|void>;
}
export const dashboard = (role:Role)=>"/"+role.toLowerCase()+"/dashboard";
export const organizationName = import.meta.env?.DEV && (import.meta.env.MODE==="demo" || import.meta.env.VITE_SERVICE_MODE==="mock") ? "CLB ReWear" : "Tổ chức tiếp nhận";
export const reference = (id:string)=>id.slice(0,8).toUpperCase();
