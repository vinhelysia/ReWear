import { test, expect } from "@playwright/test";
import axios from "axios";
import { httpPlatform } from "../src/services/http-platform";
import { canApprove } from "../src/features/workspace/quantities";
import type { Donation, Need, Match } from "../src/services/platform";

test("aggregate public demand over 999, paginate once and reject overlapping pages", async () => {
  const row = {id:"A",category:"Áo",size:"L",quantity:1200,fulfilled:2};
  let duplicate = false;
  const client = axios.create({adapter:async config => ({
    config,headers:{},status:200,statusText:"OK",data:config.params?.cursor ? {items:[{...row,id:duplicate ? "A" : "B"}],nextCursor:null} :
    {items:[row],nextCursor:"next"},
  })});
  expect((await httpPlatform(client).community()).map(n => n.id)).toEqual(["A","B"]);
  duplicate = true;
  await expect(httpPlatform(client).community()).rejects.toThrow(/Danh sách/);
});
test("approval checks the actual verified batch, unfulfilled quantity, size and state", () => {
  const d: Donation = {id:"d",category:"Áo",size:"170",quantity:5,verifiedQuantity:3,status:"APPROVED"};
  const n: Need = {id:"n",category:"Áo",size:"170 cm",quantity:5,fulfilled:2,status:"PARTIALLY_FULFILLED"};
  const m: Match = {id:"m",category:"Áo",size:"170cm",donationId:"d",needId:"n",quantity:3,status:"SUGGESTED"};
  expect(canApprove(m,[d],[n],[m])).toBe(true);
  expect(canApprove(m,[d],[{...n,size:"180"}],[m])).toBe(false);
  expect(canApprove(m,[d],[{...n,status:"CANCELLED"}],[m])).toBe(false);
  expect(canApprove(m,[d],[n],[m,{...m,id:"m2",quantity:1,status:"APPROVED"}])).toBe(false);
});
test("mobile navigation opens community needs and remains within viewport", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("http://127.0.0.1:4180/");
  await page.getByRole("button",{name:"Menu"}).click();
  await page.getByRole("dialog").getByRole("link",{name:"Nhu cầu cộng đồng"}).click();
  await expect(page.getByRole("heading",{name:"Nhu cầu cộng đồng"})).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test("a failed password reset request can be retried without a false success", async ({page}) => {
  await page.route("**/api/v1/auth/me",r => r.fulfill({status:401}));
  let success = false;
  await page.route("**/api/v1/auth/forgot-password", r => r.fulfill(success ? {status:204} : {status:503}));
  await page.goto("/forgot-password");
  await page.getByLabel("Email đã đăng ký").fill("demo@example.org");
  await page.getByRole("button",{name:"Gửi yêu cầu khôi phục"}).click();
  await expect(page.getByRole("alert")).toBeVisible();
  success = true;
  await page.getByRole("button",{name:"Gửi yêu cầu khôi phục"}).click();
  await expect(page.getByText(/Nếu email phù hợp/)).toBeVisible();
});

test("single-form registration leaves activity unset until the member chooses, then allows switching", async ({ page }) => {
  let registered = false;
  let role: string | null = null;
  await page.route("**/api/v1/auth/me", route => registered ? route.fulfill({json:{id:"member-1",role}}) : route.fulfill({status:401}));
  await page.route("**/api/v1/auth/register",route => {
    expect(Object.keys(route.request().postDataJSON()).sort()).toEqual(["email","fullName","password"]);
    registered = true;
    return route.fulfill({status:204});
  });
  await page.route("**/api/v1/auth/activity",route => {
    role = route.request().postDataJSON().activity;
    return route.fulfill({status:204});
  });
  await page.route("**/api/v1/analytics/donor",route => route.fulfill({json:{items:0,handovers:0}}));
  for (const endpoint of ["donations","needs","distributions","matches","notifications","community-needs"]) {
    await page.route("**/api/v1/"+endpoint,route => route.fulfill({json:[]}));
  }
  await page.goto("/register?next=%2Freceiver%2Fneeds%2Fnew");
  await expect(page.getByRole("heading",{name:"Tạo tài khoản"})).toBeVisible();
  await expect(page.locator('main [name="activity"], main [type="radio"], main select')).toHaveCount(0);
  await expect(page.getByText(/Bước \d|Tiếp tục|Tôi muốn quyên góp|Tôi cần quần áo/)).toHaveCount(0);
  await page.getByLabel("Họ và tên").fill("Mai");
  await page.getByLabel("Email",{exact:true}).fill("mai@example.org");
  await page.getByLabel("Mật khẩu",{exact:true}).fill("local-fixture-pass");
  await page.getByLabel("Xác nhận mật khẩu").fill("different-password");
  await page.getByRole("button",{name:"Tạo tài khoản"}).click();
  await expect(page.getByRole("alert")).toContainText("Hai mật khẩu cần giống nhau");
  expect(registered).toBe(false);
  await page.getByLabel("Xác nhận mật khẩu").fill("local-fixture-pass");
  await page.getByRole("button",{name:"Tạo tài khoản"}).click();
  await expect(page.getByRole("heading",{name:"Bạn muốn làm gì?"})).toBeVisible();
  expect(role).toBeNull();
  await page.getByRole("button",{name:"Tôi muốn quyên góp",exact:true}).click();
  await expect(page).toHaveURL(/donor\/dashboard$/);
  expect(role).toBe("DONOR");
  await page.getByLabel("Menu tài khoản").click();
  await page.getByRole("link",{name:"Chọn hoạt động"}).click();
  await page.getByRole("button",{name:"Tôi cần quần áo",exact:true}).click();
  await expect(page).toHaveURL(/receiver\/dashboard$/);
  expect(role).toBe("RECEIVER");
});

test("mobile signup without a session waits for login and keeps the requested activity link", async ({page}) => {
  await page.setViewportSize({width: 360, height: 800});
  let signedIn = false;
  let role = "DONOR";
  let changes = 0;
  await page.route("**/api/v1/auth/me", route => signedIn
    ? route.fulfill({json:{id:"member-2", role}})
    : route.fulfill({status:401}));
  await page.route("**/api/v1/auth/register", route => route.fulfill({status:204}));
  await page.route("**/api/v1/auth/login", route => {
    signedIn = true;
    return route.fulfill({status:204});
  });
  await page.route("**/api/v1/auth/activity", route => {
    changes++;
    role = route.request().postDataJSON().activity;
    return route.fulfill({status:204});
  });
  await page.route("**/api/v1/notifications", route => route.fulfill({json:[]}));

  await page.goto("/receiver/needs/new");
  await page.getByRole("link",{name:"Đăng ký tài khoản"}).click();
  await page.getByLabel("Họ và tên").fill("Lan");
  await page.getByLabel("Email",{exact:true}).fill("lan@example.org");
  await page.getByLabel("Mật khẩu",{exact:true}).fill("local-fixture-pass");
  await page.getByLabel("Xác nhận mật khẩu").fill("local-fixture-pass");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button",{name:"Tạo tài khoản"}).click();
  await expect(page.getByText("Tài khoản đã được tạo. Vui lòng đăng nhập.")).toBeVisible();
  await expect(page.getByRole("button",{name:"Tôi cần quần áo"})).toHaveCount(0);
  await page.getByLabel("Email",{exact:true}).fill("lan@example.org");
  await page.getByLabel("Mật khẩu",{exact:true}).fill("local-fixture-pass");
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
  await expect(page.getByRole("button",{name:"Tôi muốn quyên góp"})).toBeVisible();
  expect(changes).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("button",{name:"Tôi cần quần áo"}).press("Enter");
  await expect(page).toHaveURL(/\/receiver\/needs\/new$/);
  await expect(page.getByRole("heading",{name:"Tạo nhu cầu quần áo"})).toBeVisible();
  expect(changes).toBe(1);
  expect(role).toBe("RECEIVER");
});
