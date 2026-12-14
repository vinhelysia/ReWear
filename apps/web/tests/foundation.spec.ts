import { test, expect } from "@playwright/test";
import axios, { AxiosError, AxiosHeaders } from "axios";
import { httpSession } from "../src/services/http-session";

for (const width of [390, 768, 1024, 1440]) {
  test(`component interactions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/design-system");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hệ thống giao diện");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const trigger = page.getByRole("button", { name: "Xem giải thích" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await page.getByRole("button", { name: "Kiểm tra trường nhập" }).click();
    await expect(page.getByRole("alert")).toContainText("Vui lòng nhập");
    await page.getByLabel("Tên hiển thị").fill("Minh");
    await page.getByRole("button", { name: "Kiểm tra trường nhập" }).click();
    await expect(page.getByText("Tên hiển thị hợp lệ.")).toBeVisible();
    await page.getByLabel("Trạng thái mẫu").selectOption("error");
    await expect(page.getByRole("alert")).toContainText("Không thể tải");
  });
}
test("session adapter validates responses and distinguishes guests from errors", async () => {
  const session = { id: "1", role: "DONOR" };
  function service(data: unknown, status = 200) {
    return httpSession(axios.create({ adapter: async config => {
      const response = { data, status, statusText: "", config, headers: new AxiosHeaders() };
      if (status >= 400) throw new AxiosError("Request failed", undefined, config, undefined, response);
      return response;
    } }));
  }
  expect(await service(session).current()).toEqual(session);
  expect(await service(null, 401).current()).toBeNull();
  await expect(service(null, 500).current()).rejects.toThrow();
  await expect(service({ role: "ADMIN" }).current()).rejects.toThrow();
});
