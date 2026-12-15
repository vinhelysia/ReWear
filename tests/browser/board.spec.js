import { test, expect } from "@playwright/test";

const password = "browser-fixture-pass-1";

async function register(page, name, role) {
  await page.goto("/dang-ky/");
  await page.getByLabel("Họ và tên").fill(name);
  await expect(page.locator('select[name="role"]')).toHaveCount(0);
  await page.getByLabel("Tên đăng nhập").fill(name.toLowerCase().replace(/ /g, "-"));
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByLabel("Nhập lại mật khẩu").fill(password);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.getByRole("heading", { name: "Bạn muốn làm gì?" })).toBeVisible();
  await page.getByRole("button", { name: role === "donor" ? "Quyên góp quần áo" : "Đăng nhu cầu nhận đồ" }).click();
}

test("donation is verified, matched, accepted, scheduled and handed over by three separate sessions", async ({ browser }) => {
  const make = () => browser.newPage({ baseURL: "http://127.0.0.1:8471", viewport: { width: 390, height: 844 } });
  const [donor, receiver, org] = [await make(), await make(), await make()];

  await register(donor, "Mai Donor", "donor");
  await expect(donor.getByRole("heading", { name: "Quyên góp của tôi" })).toBeVisible();
  await donor.getByRole("radio", { name: "Khác" }).check();
  await donor.getByLabel("Cỡ khác trên nhãn").fill("XXL");
  await donor.getByRole("radio", { name: "L", exact: true }).check();
  await expect(donor.getByLabel("Cỡ khác trên nhãn")).toHaveCount(0);
  await donor.getByLabel("Số lượng").fill("2");
  await donor.getByRole("button", { name: "Gửi quyên góp" }).click();
  await expect(donor.getByRole("status")).toContainText("Đã gửi quyên góp");
  await expect(donor.getByText("Chờ kiểm tra")).toBeVisible();

  await register(receiver, "Lan Receiver", "receiver");
  await receiver.goto("/?size=L#dong-phuc");
  await receiver.getByRole("link", { name: "gửi nhu cầu qua tổ chức" }).click();
  await expect(receiver.getByRole("radio", { name: "L", exact: true })).toBeChecked();
  await expect(receiver.locator("body")).not.toContainText(/chiều cao|cân nặng/i);
  await receiver.getByLabel("Số lượng").fill("2");
  await receiver.getByRole("button", { name: "Gửi nhu cầu" }).click();
  await expect(receiver.getByText("Đang chờ ghép")).toBeVisible();
  await receiver.goto("/to-chuc/");
  await expect(receiver).toHaveURL(/\/nhu-cau\/$/);

  await org.goto("/dang-nhap/");
  await org.getByLabel("Tên đăng nhập").fill("volunteer");
  await org.getByLabel("Mật khẩu").fill("local-browser-fixture-only");
  await org.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(org.getByRole("heading", { name: "Bảng điều khiển tổ chức" })).toBeVisible();
  await org.getByRole("button", { name: "Đạt, vào kho" }).click();
  await expect(org.getByText("Chờ tổ chức duyệt")).toBeVisible();
  await org.getByRole("button", { name: "Duyệt và giữ kho" }).click();

  await receiver.reload();
  await expect(receiver.getByRole("heading", { name: "Đồ phù hợp đang giữ cho bạn" })).toBeVisible();
  await receiver.getByRole("button", { name: "Đồng ý nhận" }).click();

  await org.reload();
  await org.getByLabel("Thời điểm").fill("2030-01-15T09:00");
  await org.getByLabel("Điểm nhận").fill("Cổng trường THCS A");
  await org.getByRole("button", { name: "Lên lịch bàn giao" }).click();
  await receiver.reload();
  await expect(receiver.getByText("15/01/2030 09:00 · Cổng trường THCS A")).toBeVisible();
  const reference = await receiver.locator(".match-ref strong").innerText();
  await expect(org.locator(".match-ref strong")).toHaveText(reference);
  await expect(org.getByRole("button", { name: "Đã bàn giao" })).toBeDisabled();
  await org.getByLabel("Mã đối chiếu từ phiếu người nhận").fill(reference + "0");
  await expect(org.getByRole("alert")).toContainText("Mã chưa khớp");
  await expect(org.getByRole("button", { name: "Đã bàn giao" })).toBeDisabled();
  await org.getByLabel("Mã đối chiếu từ phiếu người nhận").fill(reference);
  await org.getByRole("button", { name: "Đã bàn giao" }).click();
  await expect(org.getByText("2 món đã trao")).toBeVisible();

  await receiver.reload();
  await expect(receiver.getByText("Đã đủ")).toBeVisible();
  await donor.goto("/thong-bao/");
  await expect(donor.getByText("đã đến tay người nhận")).toBeVisible();
  for (const page of [donor, receiver, org]) await page.close();
});
