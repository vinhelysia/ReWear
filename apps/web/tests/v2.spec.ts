import { expect,test,type Page } from "@playwright/test";

import type { Platform } from "../src/services/platform";

const demo="http://127.0.0.1:4180";
async function enter(page:Page,account:"mai"|"lan"|"club",path:string) {
  page.on("dialog",dialog=>dialog.accept());
  await page.goto(demo+path);
  await page.getByLabel("Tài khoản minh họa").selectOption(account);
  await page.getByRole("button",{name:"Vào khu vực thử nghiệm"}).click();
  if(account!=="club") await page.getByRole("button",{name:account==="mai" ? "Tôi muốn quyên góp" : "Tôi cần quần áo"}).click();
  await expect(page).toHaveURL(demo+path);
}
const next=(page:Page)=>page.getByRole("button",{name:"Tiếp tục",exact:true}).click();
test("demand-first 3/5/4 allocation updates every role only after handover",async({context})=>{
  test.setTimeout(90000);
  const [receiver,donor,org,guest]=await Promise.all(Array.from({length:4},()=>context.newPage()));
  await enter(receiver,"lan","/receiver/needs/new");
  await receiver.getByLabel("Loại đồ",{exact:true}).fill("Áo sơ mi trắng");
  await receiver.getByLabel("Cỡ",{exact:true}).fill("M");
  await receiver.getByLabel("Số lượng",{exact:true}).fill("3");
  await next(receiver);
  await receiver.getByLabel(/Ghi chú/).fill("Ghi chú riêng của người nhận");
  await next(receiver);await receiver.getByRole("button",{name:"Gửi nhu cầu"}).click();
  await expect(receiver.getByText("Đang tìm quần áo · Đã trao 0/3 món")).toBeVisible();
  const requestPath=new URL(receiver.url()).pathname;
  await guest.goto(demo+"/community-needs");
  await guest.getByRole("link",{name:"Xem nhu cầu Áo sơ mi trắng"}).click();
  await expect(guest.getByRole("heading",{name:"Còn thiếu 3 món"})).toBeVisible();
  await expect(guest.getByText("Ghi chú riêng của người nhận")).toHaveCount(0);
  const to=await guest.getByRole("link",{name:"Tôi có món đồ này"}).getAttribute("href");
  await enter(donor,"mai",to!);
  await expect(donor.getByLabel("Loại đồ",{exact:true})).toHaveValue("Áo sơ mi trắng");
  await donor.getByLabel("Số lượng",{exact:true}).fill("5");
  await next(donor);await next(donor);await next(donor);
  await donor.getByRole("button",{name:"Gửi quyên góp"}).click();
  await expect(donor.getByText("Chờ kiểm duyệt",{exact:true})).toBeVisible();
  const donationPath=new URL(donor.url()).pathname;
  await enter(org,"club","/organization/verification");
  await org.getByLabel("Số món thực tế đạt yêu cầu").fill("4");
  await expect(org.getByLabel("Vị trí lưu kho")).toHaveValue("");
  await org.getByLabel("Vị trí lưu kho").fill("Kệ A1");
  await org.getByRole("button",{name:"Duyệt vào kho"}).click();
  await expect(org.getByText("Nhập kho 4 món · Chưa đạt 1 món.")).toBeVisible();
  await org.getByLabel("Tôi đã kiểm tra trực tiếp trang phục.").check();
  await org.getByRole("button",{name:"Duyệt vào kho"}).click();
  await expect(donor.getByText(/Đã duyệt 4\/5 món/)).toBeVisible();
  await org.goto(demo+"/organization/matching");
  await org.getByRole("button",{name:"Tạo đề xuất ghép đôi"}).click();
  await expect(org.getByText(/Sau khi duyệt · Kho còn 1 món/)).toBeVisible();
  await expect(org.getByText("3 món · Chờ tổ chức duyệt")).toBeVisible();
  await expect(org.getByText(/4 món sẵn có/)).toBeVisible();
  await expect(receiver.getByText(/Phân bổ /)).toHaveCount(0);
  await org.getByRole("button",{name:"Duyệt giữ 3 món"}).click();
  await expect(org.getByText("3 món · Đã giữ đồ")).toBeVisible();
  await org.goto(demo+"/organization/inventory");
  await expect(org.getByText("1 có thể phân bổ · 3 đang giữ · 0 đã trao")).toBeVisible();
  await receiver.goto(demo+"/receiver/matches");
  await receiver.getByRole("button",{name:"Đồng ý nhận"}).click();
  await expect(receiver.getByText("Đã xác nhận. Tổ chức đang chuẩn bị lịch nhận.")).toBeVisible();
  await org.goto(demo+"/organization/matching");
  await org.getByLabel("Thời gian nhận").fill("2035-10-11T10:00");
  await org.getByLabel("Điểm nhận").fill("Điểm tiếp nhận A");
  await org.getByRole("button",{name:"Hẹn lịch nhận"}).click();
  await expect(org.getByRole("button",{name:"Hẹn lịch nhận"})).toHaveCount(0);
  await receiver.goto(demo+requestPath);await expect(receiver.getByText("Đang tìm quần áo · Đã trao 0/3 món")).toBeVisible();
  await guest.goto(demo+"/");const publicImpact=guest.locator(".impact-band");
  await expect(publicImpact.locator("dd")).toHaveText(["0","0","0","0"]);
  await org.goto(demo+"/organization/distributions");
  await org.getByRole("button",{name:"Xác nhận đã trao"}).click();
  await expect(receiver.getByText("Đã đáp ứng đầy đủ · Đã trao 3/3 món")).toBeVisible();
  await expect(publicImpact.locator("dd")).toHaveText(["3","1","1","1"]);
  await donor.goto(demo+"/donor/impact");await expect(donor.getByText("3 món đã trao",{exact:true})).toBeVisible();
  await donor.goto(demo+donationPath);await expect(donor.getByText("Hoàn tất bàn giao",{exact:true})).toBeVisible();
  await org.goto(demo+"/organization/inventory");await expect(org.getByText("1 có thể phân bổ · 0 đang giữ · 3 đã trao")).toBeVisible();
  const outcome=await org.evaluate(async({needId,donationId})=>{
    const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
    const rows=await api.workspace("ORGANIZATION");
    const lot=rows.donations.find(d=>d.id===donationId)!;
    const n=rows.needs.find(n=>n.id===needId)!;
    const matches=rows.matches.filter(m=>m.needId===needId && m.donationId===donationId);
    const delivered=rows.distributions.filter(d=>matches.some(m=>m.id===d.matchId));
    const impact=await api.impact();
    return {submitted:lot.quantity,verified:lot.verifiedQuantity,available:lot.verifiedQuantity-lot.reserved!-lot.distributed!,
      reserved:lot.reserved,distributed:lot.distributed,fulfilled:n.fulfilled,remaining:n.quantity-n.fulfilled,
      need:n.status, matches:matches.map(m=>m.status),distributions:delivered.map(d=>[d.status,d.quantity]),
      impact,publicDemand:(await api.community()).filter(row=>row.category===n.category && row.size===n.size).length};
  },{needId:requestPath.split("/").pop(),donationId:donationPath.split("/").pop()});
  console.log("ReWear E2E",JSON.stringify(outcome));
  expect(outcome).toEqual({submitted:5,verified:4,available:1,reserved:0,distributed:3,fulfilled:3,remaining:0,
    need:"FULFILLED",matches:["COMPLETED"],distributions:[["COMPLETED",3]],publicDemand:0,
    impact:{items:3,handovers:1,fulfilled:1,beneficiaries:1}});
  await org.goto(demo+"/organization/analytics");await expect(org.locator(".metrics").first().locator("dd")).toHaveText(["3","1","1","0.0"]);
});
test("public landing and garment intake fit mobile, tablet and desktop",async({page})=>{
  for(const width of [390,768,1024,1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto(demo+"/");await expect(page.getByRole("heading",{level:1})).toContainText("Cũ với bạn");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.locator(".hero-figure>img").evaluate(e=>(e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.setViewportSize({width:390,height:844});
  await enter(page,"mai","/donor/donations/new");
  await page.getByLabel("Loại đồ",{exact:true}).fill("Áo test");await page.getByLabel("Cỡ",{exact:true}).fill("S");
  await page.getByRole("button",{name:"Thêm loại hoặc cỡ khác"}).click();
  await page.getByLabel("Loại đồ",{exact:true}).nth(1).fill("Áo len");await page.getByLabel("Cỡ",{exact:true}).nth(1).fill("L");
  await next(page);await page.getByLabel(/Ảnh trang phục/).first().setInputFiles({name:"test.txt",mimeType:"text/plain",buffer:Buffer.from("fixture")});
  await expect(page.getByRole("alert")).toContainText("JPG");await page.getByRole("button",{name:"Tiếp tục không kèm ảnh"}).click();
  await next(page);await next(page);await page.getByRole("button",{name:"Lưu bản nháp"}).click();
  await page.getByRole("link",{name:"Quay lại danh sách"}).click();
  await expect(page.getByText("Bản nháp",{exact:true}).filter({visible:true})).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
