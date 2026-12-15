import { expect, test, type Page } from "@playwright/test";
import axios from "axios";
import { httpPlatform } from "../src/services/http-platform";
import type { Platform } from "../src/services/platform";

const demo="http://127.0.0.1:4180";

test("six public steps and quantity filters lead to the remaining need on mobile",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(demo);
  await expect(page.locator("ol.process-grid h3")).toHaveText([
    "1. Đăng nhu cầu","2. Quyên góp","3. Kiểm duyệt","4. Ghép nối","5. Trao nhận","6. Ghi nhận tác động",
  ]);
  await page.goto(demo+"/community-needs");
  await page.getByLabel("Còn thiếu ít nhất").fill("6");
  await expect(page.getByText("0 nhu cầu phù hợp")).toBeVisible();
  await page.getByRole("button",{name:"Xóa bộ lọc"}).click();
  await expect(page.locator(".need-card")).toHaveCount(2);
  await page.getByLabel("Còn thiếu ít nhất").fill("3");
  await expect(page.locator(".need-card")).toHaveCount(1);
  await page.getByRole("link",{name:/Xem nhu cầu Áo sơ mi/}).click();
  await expect(page.getByRole("heading",{name:"Còn thiếu 5 món"})).toBeVisible();
  await expect(page.getByRole("link",{name:"Tôi có món đồ này"})).toHaveAttribute("href",/donor\/donations\/new\?target=/);
});

test("staff compare submitted and inspected lots, cancel safely and find only compatible inventory",async({page})=>{
  await page.goto(demo+"/about");
  const id=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai");await api.chooseActivity("DONOR");
    const item={group:"Áo",category:"Áo sơ mi",size:"L",quantity:5,condition:"GOOD" as const};
    const lot=await api.execute({type:"donate",item,submitNow:true},"lot");
    const other=String(await api.execute({type:"donate",item,submitNow:true},"other"));
    await api.demoLogin!("club");
    await api.execute({type:"verify",id:other,quantity:5,inspection:{...item,physical:true,storage:"B2",notes:""}},"verify-other");
    return lot;
  });
  await page.goto(demo+"/organization/verification");
  await page.getByRole("link",{name:"Bắt đầu kiểm duyệt"}).click();
  await expect(page).toHaveURL(demo+"/organization/verification/"+id);
  const comparison=page.locator(".inspection-review");
  await expect(comparison.locator(".declared")).toContainText("Cỡ L");
  await expect(page.locator(".timeline")).toContainText("Gửi kiểm duyệt");
  await expect(page.locator(".timeline")).not.toContainText("Tạo bản nháp");
  for(const width of [390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    const positions=await comparison.evaluate(async node=>{
      await document.fonts.ready;
      const [a,b]=Array.from(node.children,child=>child.getBoundingClientRect());
      return {overflow:document.documentElement.scrollWidth>innerWidth,sideBySide:b.left>=a.right,stacked:b.top>=a.bottom};
    });
    expect(positions).toEqual({overflow:false,sideBySide:width>=1024,stacked:width<1024});
  }
  await page.setViewportSize({width:390,height:720});
  const storage=page.getByLabel("Vị trí lưu kho");
  await storage.focus();
  await storage.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().bottom-innerHeight+8));
  expect(await storage.evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return document.elementFromPoint(rect.left+10,rect.bottom-5)===el;
  })).toBe(true);
  await page.getByLabel("Cỡ kiểm duyệt").fill("M");
  await storage.fill("Kệ A1");
  await page.getByLabel("Số món thực tế đạt yêu cầu").fill("4");
  await page.getByLabel("Tôi đã kiểm tra trực tiếp trang phục.").check();
  const dialogs:string[]=[];
  page.on("dialog",async d=>{
    dialogs.push(d.message());
    if(dialogs.length===1) await d.dismiss(); else await d.accept();
  });
  const submit=page.getByRole("button",{name:"Duyệt vào kho"});
  await submit.click();
  expect(dialogs[0]).toContain("Khai báo 5 món · Đạt 4 món · Chưa đạt 1 món");
  expect(dialogs[0]).toContain("Áo sơ mi · Cỡ M · Còn tốt");
  expect(dialogs[0]).toContain("Nhập kho 4 món tại Kệ A1");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByText(/Đã duyệt 4\/5 món/)).toBeVisible();
  await page.goto(demo+"/organization/needs/need-m");
  await page.getByRole("link",{name:"Xem kho phù hợp"}).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("4 có thể phân bổ · 0 đang giữ · 0 đã trao");
  await expect(page.locator(".metrics dd")).toHaveText(["4","4","0","0"]);
  await page.getByRole("button",{name:"Xóa bộ lọc"}).click();
  await expect(page.locator("article")).toHaveCount(2);
  await page.goto(demo+"/organization/inventory/new");
  await expect(page.getByText("Không tìm thấy mục này.")).toBeVisible();
  await expect(page.getByRole("button",{name:"Tiếp tục"})).toHaveCount(0);
});

async function offer(page:Page){
  await page.goto(demo+"/about");
  await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("mai");await api.chooseActivity("DONOR");
    const item={category:"Áo sơ mi",size:"M",quantity:2};
    const id=String(await api.execute({type:"donate",item,submitNow:true},"lot"));
    await api.demoLogin!("club");
    await api.execute({type:"verify",id,quantity:2,inspection:{...item,physical:true,storage:"A",notes:"",condition:"GOOD"}},"verify");
    await api.execute({type:"generate"},"generate");
    const proposal=(await api.workspace("ORGANIZATION")).matches[0];
    await api.execute({type:"approve",id:proposal.id},"hold");
    await api.demoLogin!("lan");await api.chooseActivity("RECEIVER");
  });
  await page.goto(demo+"/receiver/matches");
  await expect(page.getByRole("button",{name:"Đồng ý nhận"})).toBeVisible();
}

test("declining from a receiver card releases stock and returns to the original active need",async({page})=>{
  await offer(page);
  page.on("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Từ chối nhận"}).click();
  await expect(page).toHaveURL(demo+"/receiver/needs/need-m");
  await expect(page.getByText("Còn thiếu 5 món · Chờ bàn giao 0 món")).toBeVisible();
  await expect(page.getByText(/Bạn sẽ nhận thông báo/)).toBeVisible();
  const lot=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("club");
    return (await api.workspace("ORGANIZATION")).donations[0];
  });
  expect(lot).toMatchObject({verifiedQuantity:2,reserved:0,distributed:0});
});

test("receiver HTTP view filters private proposals and stops accepting at the deadline before server cancellation",async({page})=>{
  const start=new Date("2030-01-01T12:00:00Z");
  await page.clock.install({time:start});
  const need={id:"mine",quantity:5,category:"Áo",size:"M",fulfilled:0,status:"OPEN"};
  const m={category:"Áo",size:"M",quantity:2,needId:"mine",donationId:"d"};
  let checks=0;
  await page.route("**/api/v1/auth/me",r=>r.fulfill({json:{id:"lan",role:"RECEIVER"}}));
  await page.route("**/api/v1/notifications",r=>r.fulfill({json:[]}));
  await page.route("**/api/v1/needs",r=>r.fulfill({json:[need]}));
  await page.route("**/api/v1/needs/mine",r=>r.fulfill({json:need}));
  await page.route("**/api/v1/distributions",r=>r.fulfill({json:[]}));
  await page.route("**/api/v1/matches",r=>{
    checks++;
    return r.fulfill({json:[
      {...m,id:"first",status:"SUGGESTED"},{...m,id:"second",status:"REJECTED",reason:"Nội bộ"},
      {...m,id:"hidden",status:"CANCELLED"},{...m,id:"other",status:"APPROVED",needId:"other"},
      {...m,id:"offered",status:"APPROVED",expiresAt:"2030-01-01T12:00:20Z"},
    ]});
  });
  await page.goto("/receiver/matches");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.getByRole("button",{name:"Đồng ý nhận"})).toBeVisible();
  const initial=checks;
  await page.clock.fastForward(21000);
  await expect.poll(()=>checks).toBeGreaterThan(initial);
  await expect(page.getByText(/Đang chờ cập nhật trạng thái giữ kho/)).toBeVisible();
  await expect(page.getByRole("button",{name:/Đồng ý nhận|Từ chối nhận/})).toHaveCount(0);
  await expect(page.getByText(/đã được trả về kho/)).toHaveCount(0);
  await page.getByRole("link",{name:"Chi tiết nhu cầu"}).click();
  await expect(page.getByText("Còn thiếu 5 món · Chờ bàn giao 2 món")).toBeVisible();
  await expect(page.getByRole("link",{name:/Hết hạn xác nhận/})).toBeVisible();
});

test("HTTP rejects active reservations on closed needs and fulfillment without a matching handover",async()=>{
  const item={category:"Áo",size:"M",quantity:2};
  const need={...item,id:"n",status:"CANCELLED",fulfilled:0};
  const match={...item,id:"m",donationId:"d",needId:"n",status:"APPROVED"};
  const rows:Record<string,unknown>={"/needs":[need],"/matches":[match],"/distributions":[]};
  const api=httpPlatform(axios.create({adapter:async config=>({
    config,status:200,statusText:"OK",headers:{},data:rows[config.url!],
  })}));
  await expect(api.workspace("RECEIVER",undefined,"matches")).rejects.toThrow(/nhu cầu/i);
  need.status="FULFILLED";need.fulfilled=2;
  rows["/matches"]=[];
  await expect(api.workspace("RECEIVER",undefined,"needs")).rejects.toThrow(/nhu cầu/i);
  rows["/matches"]=[{...match,status:"COMPLETED"}];
  rows["/distributions"]=[{id:"h",matchId:"m",quantity:2,status:"COMPLETED",location:"A",scheduledAt:"2030-01-01T12:00:00Z"}];
  expect((await api.workspace("RECEIVER",undefined,"needs")).needs[0].fulfilled).toBe(2);
});

test("past appointments remain available for reconciliation and stay out of upcoming schedules",async({page})=>{
  await offer(page);
  await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    const m=(await api.workspace("RECEIVER")).matches[0];
    await api.execute({type:"confirm",id:m.id},"confirm");
    await api.demoLogin!("club");
    await api.execute({type:"schedule",id:m.id,location:"A",scheduledAt:new Date(Date.now()+3600000).toISOString()},"schedule");
  });
  await page.clock.install({time:new Date(Date.now()+7200000)});
  await page.goto(demo+"/organization/dashboard");
  await expect(page.getByText("Chưa có lịch trao nhận.")).toBeVisible();
  await page.getByRole("link",{name:/1 lịch đã quá giờ hẹn/}).click();
  await expect(page.getByText(/Đã qua giờ hẹn/)).toBeVisible();
  await expect(page.getByRole("button",{name:"Xác nhận đã trao"})).toBeEnabled();
  await page.getByLabel("Trạng thái").selectOption("upcoming");
  await expect(page.locator("article")).toHaveCount(0);
});
