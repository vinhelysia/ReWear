import { test, expect } from "@playwright/test";

test("a volunteer receives a shirt, a parent reserves it, and the volunteer hands it over", async ({ page, browser }) => {
  await page.goto("/ban-nhan/");
  await page.locator('[name="username"]').fill("volunteer");
  await page.locator('[name="password"]').fill("local-browser-fixture-only");
  await page.locator('[type="submit"]').click();
  await page.getByLabel("Mẫu và cỡ").selectOption({ label: "Áo sơ mi trắng · 140 cm" });
  await page.getByRole("button", { name: "Thêm vào kho" }).click();
  await expect(page.getByRole("status")).toContainText("Đã thêm 1");

  const parent = await browser.newPage({ baseURL: "http://127.0.0.1:8471", viewport: { width: 390, height: 844 } });
  await parent.goto("/dong-phuc/");
  await parent.getByRole("button", { name: "140 cm" }).click();
  await expect(parent.getByRole("article")).toHaveCount(3);
  await parent.getByRole("article").filter({ hasText: "Áo sơ mi trắng" }).getByRole("button").click();
  await expect(parent.getByRole("heading", { name: "Phiếu nhận đồ" })).toBeVisible();
  const code = await parent.locator("output").textContent();
  await page.getByLabel("Mã trên phiếu").fill(code);
  await page.getByRole("button", { name: "Tra phiếu" }).click();
  await page.getByRole("button", { name: "Xác nhận đã trao" }).click();
  await expect(page.getByText("Đã trao 1 chiếc")).toBeVisible();
  await parent.reload();
  await expect(parent.getByText("Đã trao", { exact: true })).toBeVisible();
  await parent.close();
});
