import { expect,test } from "@playwright/test";
import type { Platform } from "../src/services/platform";
const base="http://127.0.0.1:4180";

test("workspace routes, notification links and pickup changes work at phone width",async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+"/about");
  const refs=await page.evaluate(async()=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    await api.demoLogin!("lan");await api.chooseActivity("RECEIVER");
    const need=String(await api.execute({type:"request",item:{category:"Quần vải",size:"S",quantity:1}},"new-need"));
    await api.demoLogin!("mai");await api.chooseActivity("DONOR");
    const item={category:"Quần vải",size:"S",quantity:1};
    const donation=String(await api.execute({type:"donate",item,submitNow:true},"new-lot"));
    const rejected=String(await api.execute({type:"donate",item,submitNow:true},"another-lot"));
    await api.demoLogin!("club");
    await api.execute({type:"reject",id:rejected,reason:"Vải rách ở vai."},"reject");
    await api.execute({type:"verify",id:donation,quantity:1,inspection:{category:item.category,size:item.size,physical:true,condition:"GOOD",storage:"A1",notes:"Đã đối chiếu"}},"verify");
    await api.execute({type:"generate"},"generate");
    const match=(await api.workspace("ORGANIZATION")).matches.find(m=>m.needId===need)!.id;
    await api.execute({type:"approve",id:match},"approve");await api.demoLogin!("lan");await api.chooseActivity("RECEIVER");
    await api.execute({type:"confirm",id:match},"confirm");
    const distribution=(await api.workspace("RECEIVER")).distributions.find(d=>d.matchId===match)!.id;
    await api.demoLogin!("club");return {need,donation,match,distribution,rejected};
  });
  page.on("dialog",dialog=>dialog.accept());
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  for(const route of ["dashboard","verification","verification/"+refs.rejected,"needs","needs/"+refs.need,"inventory","inventory/"+refs.donation,"matching/"+refs.match,"distributions","analytics"]) {
    await page.goto(base+"/organization/"+route);
    await expect(page.locator(".workspace h1")).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),route).toBeLessThanOrEqual(390);
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await page.goto(base+"/organization/distributions/"+refs.distribution);
  await expect(page.locator(".status-label")).toHaveText("Chờ lên lịch");
  await page.getByLabel("Thời gian nhận").fill("2035-12-10T11:00");await page.getByLabel("Điểm nhận").fill("Bàn A");
  await page.getByRole("button",{name:"Hẹn lịch nhận"}).click();await expect(page.locator(".status-label")).toHaveText("Đã lên lịch");
  await page.getByText("Đổi lịch",{exact:true}).click();await page.getByLabel("Thời gian nhận").fill("2035-12-11T12:00");
  await page.getByLabel("Điểm nhận").fill("Bàn B");await page.getByRole("button",{name:"Lưu lịch mới"}).click();
  await expect(page.locator(".status-label")).toHaveText("Đã đổi lịch");await expect(page.getByText(/Lịch trước · Bàn A/)).toBeVisible();
  await page.getByRole("button",{name:"Hủy lịch"}).click();await expect(page.locator(".status-label")).toHaveText("Đã hủy");
  await page.goto(base+"/organization/inventory/"+refs.donation);
  await expect(page.getByText("1 có thể phân bổ · 0 đang giữ · 0 đã trao")).toBeVisible();
  await page.evaluate(async()=>{const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;await api.demoLogin!("lan");await api.chooseActivity("RECEIVER");});
  await page.goto(base+"/notifications");
  const message=page.getByRole("listitem").filter({hasText:"Lịch bàn giao đã hủy."});
  await message.getByRole("button",{name:"Đánh dấu đã đọc",exact:true}).click();
  await expect(message.locator("small")).toContainText("Đã đọc");await message.getByRole("link",{name:"Xem chi tiết"}).click();
  await expect(page).toHaveURL(base+"/receiver/distributions/"+refs.distribution);
  await expect(page.locator(".status-label")).toHaveText("Đã hủy");
  expect(errors).toEqual([]);
});
