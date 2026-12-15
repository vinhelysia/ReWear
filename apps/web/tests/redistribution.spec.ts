import { test, expect, type Page } from "@playwright/test";
import { applyCommand } from "../src/services/demo/workflow";
import { demoIdentity, type DemoState } from "../src/services/demo/store";
import { inventory } from "../src/features/workspace/quantities";
import type { Platform } from "../src/services/platform";

const demo = "http://127.0.0.1:4180";
async function signIn(page: Page, role: string, path: string) {
  await page.goto(demo+path);
  await expect(page).toHaveURL(/\/login\?/);
  await page.getByLabel("Tài khoản minh họa").selectOption(role === "DONOR" ? "mai" : role === "RECEIVER" ? "lan" : "club");
  await page.getByRole("button",{ name:"Vào khu vực thử nghiệm" }).click();
  if (role !== "ORGANIZATION") await page.getByRole("button",{name: role === "DONOR" ? "Tôi muốn quyên góp" : "Tôi cần quần áo"}).click();
  await expect(page).toHaveURL(demo+path);
  page.on("dialog", dialog => dialog.accept());
}
test("three roles verify actual quantity, reserve, accept, schedule and count only completed handovers", async ({ context }) => {
  test.setTimeout(90000);
  const [donor,receiver,org] = await Promise.all([context.newPage(),context.newPage(),context.newPage()]);
  await signIn(donor,"DONOR","/donor/donations/new");
  await donor.getByLabel("Loại đồ").fill("Áo sơ mi");
  await donor.getByLabel("Cỡ",{exact:true}).fill("M");
  await donor.getByLabel("Tình trạng tự đánh giá").selectOption("GOOD");
  await donor.getByLabel("Số lượng",{exact:true}).fill("5");
  await donor.getByRole("button",{name:"Tiếp tục"}).click();
  await donor.getByLabel(/Ảnh trang phục/).setInputFiles("public/rewear-192.png");
  await donor.getByRole("button",{name:"Tiếp tục"}).click();
  await donor.getByRole("button",{name:"Tiếp tục"}).click();
  await donor.getByRole("button",{name:"Lưu bản nháp"}).click();
  await donor.getByRole("button",{name:"Gửi kiểm duyệt"}).click();
  await expect(donor.getByText("Chờ kiểm duyệt",{exact:true})).toBeVisible();
  await signIn(org,"ORGANIZATION","/organization/verification");
  await expect(org.getByRole("img",{name:"Áo sơ mi"})).toBeVisible();
  await org.getByLabel("Số món thực tế đạt yêu cầu").fill("3");
  await expect(org.getByLabel("Vị trí lưu kho")).toHaveValue("");
  await org.getByLabel("Vị trí lưu kho").fill("Kệ A1");
  await org.getByLabel("Tôi đã kiểm tra trực tiếp trang phục.").check();
  await org.getByRole("button",{name:"Duyệt vào kho"}).click();
  await expect(org.getByText("Danh sách hiện đang trống.")).toBeVisible();
  await org.goto(demo+"/organization/matching");
  await org.getByRole("button",{name:"Tạo đề xuất ghép đôi"}).click();
  await expect(org.getByText("3 món · Chờ tổ chức duyệt")).toBeVisible();
  await org.goto(demo+"/organization/inventory");
  await expect(org.getByText("3 có thể phân bổ · 0 đang giữ · 0 đã trao")).toBeVisible();
  await org.goto(demo+"/organization/matching");
  await org.getByRole("button",{name:"Duyệt giữ 3 món"}).click();
  await expect(org.getByText("3 món · Đã giữ đồ")).toBeVisible();
  await signIn(receiver,"RECEIVER","/receiver/matches");
  await receiver.getByRole("button",{name:"Đồng ý nhận"}).click();
  await expect(receiver.getByText("3 món · Người nhận đã đồng ý")).toBeVisible();
  await org.reload();
  await org.getByLabel("Thời gian nhận").fill("2035-10-10T10:00");
  await org.getByLabel("Điểm nhận").fill("Phòng CLB");
  await org.getByRole("button",{name:"Hẹn lịch nhận"}).click();
  await expect(org.getByRole("button",{name:"Hẹn lịch nhận"})).toHaveCount(0);
  await donor.goto(demo+"/donor/impact");
  await expect(donor.getByText("0 món đã trao",{exact:true})).toBeVisible();
  await org.goto(demo+"/organization/distributions");
  await org.getByRole("button",{name:"Xác nhận đã trao"}).click();
  await expect(org.getByText(/3 món · Đã bàn giao/)).toBeVisible();
  await donor.reload();
  await expect(donor.getByText("3 món đã trao",{exact:true})).toBeVisible();
  await donor.goto(demo+"/notifications");
  await expect(donor.getByText("3 món bạn quyên góp đã được trao.")).toBeVisible();
  await donor.getByRole("button",{name:"Đánh dấu tất cả đã đọc"}).click();
  await expect(donor.getByRole("button",{name:"Đánh dấu tất cả đã đọc"})).toHaveCount(0);
  await receiver.goto(demo+"/receiver/needs");
  await expect(receiver.getByText("Đáp ứng một phần · Đã trao 3/5 món")).toBeVisible();
  await receiver.goto(demo+"/organization/inventory");
  await expect(receiver.getByRole("heading",{name:"Bạn không có quyền truy cập"})).toBeVisible();
});
test("competing suggestions, refusal, cancelled distribution and duplicate completion", () => {
  const org = demoIdentity("ORGANIZATION"), owner = demoIdentity("RECEIVER");
  const d = { id:"d",owner:"a",status:"APPROVED" as const,category:"Áo",size:"L",quantity:2,verifiedQuantity:1 };
  const s: DemoState = { donations:[d], needs:["1","2","3"].map(id => ({ id,owner:owner.id,status:"OPEN",category:"Áo",size:"L",quantity:1,fulfilled:0 })),matches:[],distributions:[],receipts:{} };
  applyCommand(s,org,{type:"generate"});
  const [a,b,c] = s.matches;
  applyCommand(s,org,{type:"approve",id:a.id});
  expect(() => applyCommand(s,org,{type:"approve",id:b.id})).toThrow();
  expect(() => applyCommand(s,{id:"someone",role:"RECEIVER"},{type:"confirm",id:a.id})).toThrow();
  applyCommand(s,owner,{type:"refuse",id:a.id});
  applyCommand(s,org,{type:"approve",id:b.id});
  applyCommand(s,owner,{type:"confirm",id:b.id});
  const schedule = {type:"schedule" as const,location:"CLB",scheduledAt:"2035-10-10T10:00:00Z"};
  applyCommand(s,org,{...schedule,id:b.id});
  applyCommand(s,org,{type:"cancelDistribution",id:s.distributions[0].id});
  expect(inventory(d,s.matches)).toEqual({available:1,reserved:0,distributed:0});
  applyCommand(s,org,{type:"approve",id:c.id});
  applyCommand(s,owner,{type:"confirm",id:c.id});
  applyCommand(s,org,{...schedule,id:c.id});
  const finish = {type:"complete" as const,id:s.distributions[1].id};
  applyCommand(s,org,finish);
  expect(() => applyCommand(s,org,finish)).toThrow();
  expect(s.needs[2].status).toBe("FULFILLED");
  expect(inventory(d,s.matches)).toEqual({available:0,reserved:0,distributed:1});
});
test("HTTP mode shows failure without demo fallback and retries public needs", async ({ page }) => {
  await page.route("**/api/v1/auth/me",route => route.fulfill({status:401}));
  let unavailable = true;
  await page.route("**/api/v1/community-needs", route => unavailable ? route.fulfill({status:503}) :
    route.fulfill({json:[{id:"a",category:"Áo khoác",size:"L",quantity:4,fulfilled:1,privateNote:"PRIVATE"}]}));
  await page.goto("/community-needs");
  await expect(page.getByRole("alert")).toBeVisible();
  unavailable = false;
  await page.getByRole("button",{name:"Thử tải lại"}).click();
  await expect(page.getByRole("heading",{name:"Áo khoác"})).toBeVisible();
  await expect(page.getByText("PRIVATE")).toHaveCount(0);
  await page.getByRole("link",{name:"Xem nhu cầu"}).click();
  await page.getByRole("link",{name:"Tôi có món đồ này"}).click();
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("two tabs racing for one unit and retries of the same creation", async ({ context }) => {
  const [a,b] = await Promise.all([context.newPage(),context.newPage()]);
  await Promise.all([a.goto(demo+"/about"), b.goto(demo+"/about")]);
  const modulePath = "/src/services/demo/platform.ts";
  await a.evaluate(async path => {
    const api: Platform = (await import(path)).demoPlatform;
    await api.demoLogin!("mai");
    await api.chooseActivity("DONOR");
    const command = { type:"donate" as const, item:{category:"Áo sơ mi",size:"M",quantity:1} };
    await Promise.all([api.execute(command,"repeat-key"),api.execute(command,"repeat-key")]);
    const { donations } = await api.workspace("DONOR");
    if (donations.length !== 1) throw new Error("Duplicate donation");
    await api.execute({type:"submit",id:donations[0].id},"submit");
    await api.demoLogin!("lan");
    await api.chooseActivity("RECEIVER");
    await api.execute({type:"request",item:command.item},"another-request");
    await api.demoLogin!("club");
    await api.execute({type:"verify",id:donations[0].id,quantity:1,inspection:{physical:true,category:"Áo sơ mi",size:"M",condition:"GOOD",storage:"CLB",notes:""}},"verify");
    await api.execute({type:"generate"},"generate");
  }, modulePath);
  const results = await Promise.all([a,b].map((page,index) => page.evaluate(async ({path,index}) => {
    const api: Platform = (await import(path)).demoPlatform;
    await api.demoLogin!("club");
    const { matches } = await api.workspace("ORGANIZATION");
    try { await api.execute({type:"approve",id:matches[index].id},"approve-"+index); return true; }
    catch { return false; }
  }, {path:modulePath,index})));
  expect(results.sort()).toEqual([false,true]);
  await a.goto(demo+"/organization/inventory");
  await expect(a.getByText("0 có thể phân bổ · 1 đang giữ · 0 đã trao")).toBeVisible();
});

test("unconfirmed HTTP mutations show an error and retries reuse the idempotency key", async ({page}) => {
  await page.route("**/api/v1/auth/me",route => route.fulfill({json:{id:"1",role:"RECEIVER"}}));
  const keys: string[] = [];
  await page.route("**/api/v1/needs",route => {
    keys.push(route.request().headers()["idempotency-key"]);
    return route.fulfill({status:200,json:{ok:false}});
  });
  await page.goto("/receiver/needs/new");
  await page.getByLabel("Loại đồ").fill("Áo");
  await page.getByLabel("Cỡ",{exact:true}).fill("M");
  await page.getByRole("button",{name:"Tiếp tục"}).click();
  await page.getByRole("button",{name:"Tiếp tục"}).click();
  for (let i=0;i<2;i++) {
    await page.getByRole("button",{name:"Gửi nhu cầu"}).click();
    await expect(page.getByRole("alert")).toContainText("chưa xác nhận");
  }
  await expect.poll(() => keys.length).toBe(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await expect(page).toHaveURL(/needs\/new$/);
});
