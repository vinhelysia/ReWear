import axios from "axios";
import { httpPlatform } from "../src/services/http-platform";
import { expect, test } from "@playwright/test";
import { applyCommand } from "../src/services/demo/workflow";
import { demoIdentity, type DemoState } from "../src/services/demo/store";
import { canApprove, consistentHandovers, inventory } from "../src/features/workspace/quantities";
import type { Platform } from "../src/services/platform";

const base = "http://127.0.0.1:4180";
const org = demoIdentity("ORGANIZATION"), receiver = demoIdentity("RECEIVER"), donor = demoIdentity("DONOR");
function fixture(): DemoState {
  const item = {category:"Áo sơ mi trắng", group:"Áo", size:"M"};
  return {
    donations:[{...item,id:"lot",owner:donor.id,status:"APPROVED",quantity:5,verifiedQuantity:4}],
    needs:[3,2].map((quantity,i) => ({...item,id:"need"+i,owner:receiver.id,status:"OPEN",quantity,fulfilled:0})),
    matches:[], distributions:[], receipts:{},
  };
}

test("changing a proposal quantity invalidates the old approval, even across tabs", () => {
  const state=fixture();
  applyCommand(state,org,{type:"generate"});
  const [large,small]=state.matches;
  const oldId=large.id;
  expect(large.quantity).toBe(3);
  applyCommand(state,org,{type:"approve",id:small.id});
  expect(canApprove(large,state.donations,state.needs,state.matches)).toBe(false);
  applyCommand(state,org,{type:"generate"});
  expect(() => applyCommand(state,org,{type:"approve",id:oldId})).toThrow();
  const fresh=state.matches.find(m=>m.status==="SUGGESTED")!;
  expect(fresh).toMatchObject({quantity:2,needId:"need0"});
  applyCommand(state,org,{type:"approve",id:fresh.id});
  expect(inventory(state.donations[0],state.matches)).toEqual({reserved:4,distributed:0,available:0});
});

test("invalid or contradictory stock, unverified goods and cancelled requests cannot be allocated", () => {
  const {donations:[d],needs:[n]}=fixture();
  const match={id:"m",needId:n.id,donationId:d.id,category:d.category,size:d.size,status:"SUGGESTED" as const,quantity:2};
  expect(canApprove(match,[d],[n],[match])).toBe(true);
  expect(canApprove(match,[{...d,reserved:3,distributed:0}],[n],[match])).toBe(false);
  expect(canApprove(match,[{...d,group:"Quần"}],[n],[match])).toBe(false);
  expect(canApprove(match,[{...d,status:"REJECTED"}],[n],[match])).toBe(false);
  expect(canApprove(match,[d],[{...n,status:"CANCELLED"}],[match])).toBe(false);
  expect(canApprove({...match,quantity:0},[d],[n],[match])).toBe(false);
});

test("no self matching or role crossover, confirmed stock blocks cancellation until released", () => {
  const s=fixture();
  s.needs[1].owner=donor.id;
  expect(()=>applyCommand(s,donor,{type:"generate"})).toThrow();
  applyCommand(s,org,{type:"generate"});
  expect(s.matches).toHaveLength(1);
  const id=s.matches[0].id;
  expect(()=>applyCommand(s,receiver,{type:"approve",id})).toThrow();
  applyCommand(s,org,{type:"approve",id});
  expect(()=>applyCommand(s,receiver,{type:"cancelNeed",id:"need0"})).toThrow();
  applyCommand(s,receiver,{type:"confirm",id});
  const dist=s.distributions[0];
  expect(()=>applyCommand(s,receiver,{type:"complete",id:dist.id})).toThrow();
  expect(()=>applyCommand(s,org,{type:"complete",id:dist.id})).toThrow();
  applyCommand(s,org,{type:"cancelDistribution",id:dist.id});
  applyCommand(s,receiver,{type:"cancelNeed",id:"need0"});
  applyCommand(s,org,{type:"generate"});
  expect(s.matches.every(m=>m.status==="CANCELLED")).toBe(true);
  expect(inventory(s.donations[0],s.matches)).toEqual({available:4,reserved:0,distributed:0});
});

test("a donor can edit a targeted draft without changing its garment identity", async({page})=>{
  await page.goto(base+"/about");
  const id=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai"); await api.chooseActivity("DONOR");
    const n=(await api.community())[0];
    return api.execute({type:"donate",target:n.id,item:{category:n.category,size:n.size,quantity:2,condition:"GOOD"}},"draft");
  });
  await page.goto(base+"/donor/donations/"+id);
  await page.getByText("Chỉnh sửa bản nháp").click();
  await expect(page.getByLabel("Cỡ",{exact:true})).toHaveJSProperty("readOnly",true);
  await expect(page.getByLabel("Loại đồ",{exact:true})).toHaveJSProperty("readOnly",true);
  await page.getByLabel("Số lượng",{exact:true}).fill("4");
  await page.getByRole("button",{name:"Lưu chỉnh sửa"}).click();
  await expect(page.getByText(/4 món khai báo/)).toBeVisible();
});

test("internal inspection notes and storage are restricted to the organization", async({page})=>{
  await page.goto(base+"/about");
  const info=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai"); await api.chooseActivity("DONOR");
    const item={category:"Áo len",size:"L",quantity:3};
    const id=String(await api.execute({type:"donate",item,submitNow:true},"donate"));
    await api.demoLogin!("club");
    await api.execute({type:"verify",id,quantity:2,inspection:{category:"Áo len",size:"M",storage:"Kệ kín X",physical:true,condition:"GOOD",notes:"Ghi chú nội bộ X"}},"verify");
    const org=(await api.workspace("ORGANIZATION")).donations[0];
    await api.demoLogin!("mai"); await api.chooseActivity("DONOR");
    return {id,notes:org.inspection?.notes,donation:(await api.workspace("DONOR")).donations[0]};
  });
  expect(info.notes).toBe("Ghi chú nội bộ X");
  expect(JSON.stringify(info.donation)).not.toMatch(/Ghi chú nội bộ X|Kệ kín X/);
  await page.goto(base+"/donor/donations/"+info.id);
  await expect(page.getByText(/Kiểm duyệt · Áo len · Cỡ M/)).toBeVisible();
  await expect(page.getByText(/Ghi chú nội bộ X|Kệ kín X/)).toHaveCount(0);
});

test("match rejection records the reason, keeps stock free and permits other receivers",async({page})=>{
  page.on("dialog",dialog=>dialog.accept());
  await page.goto(base+"/about");
  await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai"); await api.chooseActivity("DONOR");
    const item={category:"Áo sơ mi",size:"M",quantity:2};
    const id=String(await api.execute({type:"donate",item,submitNow:true},"lot"));
    await api.demoLogin!("club");
    await api.execute({type:"verify",id,quantity:2,inspection:{category:item.category,size:"M",storage:"C",physical:true,condition:"GOOD",notes:""}},"verify");
    await api.execute({type:"generate"},"generate");
  });
  await page.goto(base+"/organization/matching");
  const reject=page.getByRole("button",{name:"Bỏ đề xuất"});
  await reject.click();
  await expect(page.getByLabel("Lý do bỏ đề xuất")).toBeFocused();
  await page.getByLabel("Lý do bỏ đề xuất").fill("Cần áo dài tay");
  await reject.click();
  await expect(page.getByText("Lý do bỏ đề xuất · Cần áo dài tay")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Lý do bỏ đề xuất · Cần áo dài tay")).toBeVisible();
  const result=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.register("other@example.test","demo-password","An"); await api.chooseActivity("RECEIVER");
    const id=await api.execute({type:"request",item:{category:"Áo sơ mi",size:"M",quantity:2}},"other");
    await api.demoLogin!("club");
    await api.execute({type:"generate"},"rerun");
    const rows=await api.workspace("ORGANIZATION");
    return {free:rows.donations[0].reserved,other:rows.matches.filter(m=>m.status==="SUGGESTED").map(m=>m.needId===id)};
  });
  expect(result).toEqual({free:0,other:[true]});
});

test("failed handover and duplicate commands leave impact and stock intact",async({page})=>{
  await page.goto(base+"/about");
  const result=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai"); await api.chooseActivity("DONOR");
    const item={category:"Áo sơ mi",size:"M",quantity:2};
    const id=String(await api.execute({type:"donate",item,submitNow:true},"lot"));
    await api.demoLogin!("club");
    await api.execute({type:"verify",id,quantity:2,inspection:{category:item.category,size:"M",storage:"C",physical:true,condition:"GOOD",notes:""}},"verify");
    await api.execute({type:"generate"},"generate");
    const m=(await api.workspace("ORGANIZATION")).matches[0];
    await api.execute({type:"approve",id:m.id},"hold");
    await api.demoLogin!("lan"); await api.chooseActivity("RECEIVER");
    await api.execute({type:"confirm",id:m.id},"confirm");
    await api.demoLogin!("club");
    const d=(await api.workspace("ORGANIZATION")).distributions[0];
    const cmd={type:"complete" as const,id:d.id};
    const before=await api.execute(cmd,"early").then(()=>true,()=>false);
    await api.execute({type:"schedule",id:m.id,scheduledAt:"2035-11-12T10:00:00Z",location:"A"},"schedule");
    await Promise.all([api.execute(cmd,"deliver"),api.execute(cmd,"deliver")]);
    const after=await api.execute(cmd,"deliver-again").then(()=>true,()=>false);
    const rows=await api.workspace("ORGANIZATION");
    return {before,after,impact:await api.impact(),partial:rows.needs.find(n=>n.id===m.needId)?.status,
      open:(await api.community()).find(n=>n.category===item.category)?.fulfilled,
      notices:(await api.notices()).filter(n=>n.title.includes("hoàn tất bàn giao")).length};
  });
  expect(result).toEqual({before:false,after:false,impact:{items:2,handovers:1,beneficiaries:1,fulfilled:0},
    partial:"PARTIALLY_FULFILLED",open:2,notices:1});
});

test("HTTP adapter rejects mismatched stock and sends explicit rejection and notice operations",async()=>{
  const calls:{url?:string;method?:string;body?:string}[]=[];
  const client=axios.create({adapter:async config=>{
    if(config.method!=="get") calls.push({url:config.url,method:config.method,body:config.data});
    const data=config.url==="/donations" ? [{...fixture().donations[0],reserved:3,distributed:0}] : [];
    return {config,headers:{},status:config.method==="get"?200:204,statusText:"OK",data};
  }});
  const api=httpPlatform(client);
  await expect(api.workspace("ORGANIZATION",undefined,"matching")).rejects.toThrow(/kho chưa khớp/);
  await api.readNotices("one");
  await api.readNotices();
  await api.execute({type:"decline",id:"m",reason:"Sai loại"},"decline");
  expect(calls).toEqual([
    {method:"patch",url:"/notifications/one/read",body:"{}"},
    {method:"post",url:"/notifications/read-all",body:"{}"},
    {method:"post",url:"/matches/m/reject",body:JSON.stringify({reason:"Sai loại"})},
  ]);
});

test("duplicated, missing and mismatched receipts cannot inflate analytics",()=>{
  const m={id:"m",status:"COMPLETED" as const,category:"Áo",size:"M",quantity:3,donationId:"d",needId:"n"};
  const receipt={id:"handover",status:"COMPLETED" as const,matchId:m.id,quantity:3,location:"A"};
  expect(consistentHandovers([m],[receipt])).toBe(true);
  expect(consistentHandovers([m],[receipt,{...receipt,id:"duplicate"}])).toBe(false);
  expect(consistentHandovers([m],[])).toBe(false);
  expect(consistentHandovers([m],[{...receipt,quantity:4}])).toBe(false);
  expect(consistentHandovers([{...m,status:"CANCELLED"}],[receipt])).toBe(false);
});

test("dashboard survives failed optional requests, with distinct loading and error feedback",async({page})=>{
  let resume!:()=>void;
  const wait=new Promise<void>(resolve=>{resume=resolve});
  await page.route("**/api/v1/auth/me",r=>r.fulfill({json:{id:"member",role:"DONOR"}}));
  await page.route("**/api/v1/notifications",r=>r.fulfill({status:503}));
  await page.route("**/api/v1/community-needs",r=>r.fulfill({status:503}));
  await page.route("**/api/v1/analytics/donor",r=>r.fulfill({json:{items:0,handovers:0}}));
  await page.route("**/api/v1/donations",async r=>{await wait;await r.fulfill({json:[]})});
  await page.goto("/donor/dashboard",{waitUntil:"domcontentloaded"});
  await expect(page.getByRole("status").filter({hasText:"Đang tải"})).toBeVisible();
  resume();
  await expect(page.getByText("Bạn chưa có quyên góp nào.")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(2);
  await page.getByRole("link",{name:"Bắt đầu quyên góp"}).click();
  await expect(page.getByRole("heading",{name:"Quyên góp quần áo"})).toBeVisible();
  await page.getByLabel("Loại đồ",{exact:true}).fill("    ");
  await page.getByLabel("Cỡ",{exact:true}).fill("M");
  await page.getByRole("button",{name:"Tiếp tục"}).click();
  await expect(page.getByRole("alert")).toContainText("Nhập loại đồ và cỡ");
  await page.getByLabel("Loại đồ",{exact:true}).fill("Áo khoác");
  await page.getByRole("button",{name:"Tiếp tục"}).click();
  await expect(page.getByRole("heading",{name:"Hình ảnh"})).toBeFocused();
});

test("a rejected donation never enters inventory and the owner gets the reason",async({page})=>{
  await page.goto(base+"/about");
  const id=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai");await api.chooseActivity("DONOR");
    const id=await api.execute({type:"donate",item:{category:"Áo sơ mi",group:"Áo",size:"M",quantity:4},submitNow:true},"lot");
    await api.demoLogin!("club");
    return id;
  });
  page.on("dialog",dialog=>dialog.accept());
  await page.goto(base+"/organization/verification/"+id);
  await page.getByText("Từ chối quyên góp",{exact:true}).click();
  await page.getByLabel(/Tôi đã đối chiếu/).check();
  await page.getByRole("button",{name:"Xác nhận từ chối"}).click();
  await expect(page.getByLabel("Lý do từ chối")).toBeFocused();
  await page.getByLabel("Lý do từ chối").fill("Vải bị rách");
  await page.getByRole("button",{name:"Xác nhận từ chối"}).click();
  await expect(page.getByText("Lý do từ chối · Vải bị rách")).toBeVisible();
  await page.goto(base+"/organization/inventory");
  await expect(page.locator(".metrics dd")).toHaveText(["0","0","0","0"]);
  await page.goto(base+"/organization/matching");
  await page.getByRole("button",{name:"Tạo đề xuất ghép đôi"}).click();
  await expect(page.getByText("Đã ghi nhận.")).toBeVisible();
  await expect(page.getByText("Chưa có đề xuất phù hợp.")).toBeVisible();
  await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai");await api.chooseActivity("DONOR");
  });
  await page.goto(base+"/notifications");
  await page.getByRole("link",{name:"Xem chi tiết"}).click();
  await expect(page).toHaveURL(base+"/donor/donations/"+id);
  await expect(page.getByText("Lý do từ chối · Vải bị rách")).toBeVisible();
});

test("public demand groups by garment family as well as type and size",async({page})=>{
  await page.goto(base+"/about");
  const groups=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("lan"); await api.chooseActivity("RECEIVER");
    for(const group of ["Áo","Quần","Quần"]) {
      await api.execute({type:"request",item:{group,category:"Thể thao",size:"M",quantity:2}},crypto.randomUUID());
    }
    const needs=(await api.community()).filter(n=>n.category==="Thể thao");
    await api.demoLogin!("mai"); await api.chooseActivity("DONOR");
    return needs.map(n=>[n.group,n.quantity]);
  });
  expect(groups).toEqual([["Áo",2],["Quần",4]]);
  await page.goto(base+"/community-needs");
  const pants=page.locator(".need-card").filter({hasText:"Quần · Cỡ M"});
  await pants.getByRole("link",{name:"Tôi có món đồ này"}).click();
  const family=page.getByRole("combobox",{name:"Danh mục",exact:true});
  await expect(family).toHaveValue("Quần");
  await expect(family).toBeDisabled();
  await expect(page.getByText(/Còn thiếu 4 món/)).toBeVisible();
  for(let i=0;i<3;i++) await page.getByRole("button",{name:"Tiếp tục"}).click();
  await page.getByRole("button",{name:"Gửi quyên góp"}).click();
  await expect(page.getByText("Chờ kiểm duyệt",{exact:true})).toBeVisible();
  const target=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("club");
    const row=(await api.workspace("ORGANIZATION")).donations[0];
    await api.execute({type:"verify",id:row.id,quantity:1,inspection:{category:row.category,group:row.group,size:row.size,storage:"C",physical:true,condition:"GOOD",notes:""}},"verify");
    await api.execute({type:"generate"},"generate");
    const {needs,matches}=await api.workspace("ORGANIZATION");
    return matches.map(m=>needs.find(n=>n.id===m.needId)?.group);
  });
  expect(target).toEqual(["Quần","Quần"]);
});
