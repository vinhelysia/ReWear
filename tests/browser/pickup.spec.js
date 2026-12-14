import { test, expect } from "@playwright/test";

test("a volunteer receives a shirt, a parent reserves it, and the volunteer hands it over", async ({ page, browser }) => {
  await page.goto("/ban-nhan/");
  await page.locator('[name="username"]').fill("volunteer");
  await page.locator('[name="password"]').fill("local-browser-fixture-only");
  await page.locator('[type="submit"]').click();
  const choices = page.getByLabel("Mẫu và cỡ");
  await expect(choices.locator("option")).toHaveCount(12);
  await expect(choices.locator("option").filter({ hasText: "Áo sơ mi trắng" })).toHaveText(
    ["S", "M", "L", "XL"].map(size => "Áo sơ mi trắng · Cỡ " + size));
  await choices.selectOption({ label: "Áo sơ mi trắng · Cỡ XL" });
  await page.getByRole("button", { name: "Thêm vào kho" }).click();
  await expect(page.getByRole("status")).toContainText("Đã thêm 1");

  const parent = await browser.newPage({ baseURL: "http://127.0.0.1:8471", viewport: { width: 390, height: 844 } });
  await parent.goto("/?size=140");
  await expect(parent.locator(".filters button")).toHaveText(["Còn hàng", "S", "M", "L", "XL"]);
  await expect(parent.locator("body")).not.toContainText(/chiều cao|cân nặng|\d+ cm/i);
  await expect(parent).not.toHaveURL(/size=140/);
  await parent.getByRole("button", { name: "M", exact: true }).click();
  await expect(parent.getByText(/chưa có đồng phục cỡ M/)).toBeVisible();
  await parent.getByRole("button", { name: "XL", exact: true }).click();
  await expect(parent).toHaveURL(/size=XL/);
  await parent.reload();
  await expect(parent.getByRole("button", { name: "XL", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(parent.getByRole("article")).toHaveCount(3);
  await parent.getByRole("article").filter({ hasText: "Áo sơ mi trắng" }).getByRole("button").click();
  await expect(parent.getByRole("heading", { name: "Phiếu nhận đồ" })).toBeVisible();
  await expect(parent.getByRole("heading", { name: "Áo sơ mi trắng · Cỡ XL" })).toBeVisible();
  const code = await parent.locator("output").textContent();
  await page.getByLabel("Mã trên phiếu").fill(code);
  await page.getByRole("button", { name: "Tra phiếu" }).click();
  await expect(page.getByRole("heading", { name: "Áo sơ mi trắng · Cỡ XL" })).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận đã trao" }).click();
  await expect(page.getByText("Đã trao 1 chiếc")).toBeVisible();
  await parent.reload();
  await expect(parent.getByText("Đã trao", { exact: true })).toBeVisible();
  await parent.close();
});
