import { test, expect } from "@playwright/test";

const make = browser => browser.newPage({ baseURL: "http://127.0.0.1:8471", viewport: { width: 390, height: 844 } });

async function ask(page, name, size = "M") {
  await page.goto("/tu-ao/can/");
  await page.getByLabel(/Tên của bạn/).fill(name);
  await page.getByLabel(/Cỡ \(ví dụ/).fill(size);
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Đăng ký và giữ chỗ" }).click();
  await expect(page.getByRole("heading", { name: "Phiếu của tôi" })).toBeVisible();
}

test("the three-minute interview-closet demo: need board, bag QR, counting, swap, pickup, follow-up", async ({ browser }) => {
  test.setTimeout(60000);
  const [desk, student, donor, room] = [await make(browser), await make(browser), await make(browser), await make(browser)];

  // Volunteer opens a pickup shift.
  await desk.goto("/dang-nhap/");
  await desk.getByLabel("Tên đăng nhập").fill("volunteer");
  await desk.getByLabel("Mật khẩu").fill("local-browser-fixture-only");
  await desk.getByRole("button", { name: "Đăng nhập" }).click();
  await desk.goto("/ban-tu-ao/");
  await desk.getByLabel("Bắt đầu").fill("2026-01-01T08:00");
  await desk.getByLabel("Kết thúc").fill("2030-01-01T18:00");
  await desk.getByLabel("Địa điểm").fill("Phòng câu lạc bộ");
  await desk.getByRole("button", { name: "Mở ca" }).click();
  await expect(desk.getByRole("status")).toContainText("Đã mở ca nhận đồ");

  // Minute 1: five students each need an M shirt; the first one is our "judge".
  await ask(student, "Giám khảo");
  const ticketUrl = student.url();
  for (const name of ["Bình", "Chi", "Dũng", "Em"]) await ask(room, name);
  await room.goto("/tu-ao/");
  await expect(room.getByText("0 bạn đã nhận · 0 bạn có áo chờ thử · 5 bạn còn thiếu áo")).toBeVisible();
  await expect(room.getByText("Còn thiếu 5 áo")).toBeVisible();

  // A donor offers 8 shirts (3 M, 5 L) and gets a QR for the bag.
  await donor.goto("/tu-ao/tang/");
  await donor.getByLabel("Cỡ dòng 1").fill("M");
  await donor.getByLabel("Số lượng dòng 1").fill("3");
  await donor.getByRole("button", { name: "Thêm dòng" }).click();
  await donor.getByLabel("Cỡ dòng 2").fill("L");
  await donor.getByLabel("Số lượng dòng 2").fill("5");
  await donor.getByLabel("Áo cỡ L").check();
  await donor.getByRole("button", { name: "Tạo mã QR cho túi" }).click();
  await expect(donor.locator(".qr svg")).toBeVisible();
  await expect(donor.getByText("Chờ tình nguyện viên kiểm đếm")).toBeVisible();
  const bagUrl = donor.url();

  // Minute 2: the volunteer counts the bag; the three longest-waiting students get a shirt held.
  await desk.goto("/ban-tu-ao/");
  await desk.locator('select[name="bag"]').selectOption({ index: 1 });
  await expect(desk.getByLabel("Số lượng dòng 1")).toHaveValue("3");
  await desk.getByRole("button", { name: "Xác nhận số lượng nhận" }).click();
  await expect(desk.getByRole("status")).toContainText("Đã nhận 8 món");
  await expect(room.getByText("0 bạn đã nhận · 3 bạn có áo chờ thử · 2 bạn còn thiếu áo")).toBeVisible({ timeout: 15000 });

  // Minute 3: the judge-student tries the shirt, swaps to L (keeps the queue spot), M goes to the next person.
  await student.goto(ticketUrl);
  await expect(student.getByRole("heading", { name: "Áo cỡ M" })).toBeVisible();
  await expect(student.locator("output")).toHaveText(/^[A-Z2-9]{10}$/);
  await student.getByLabel("Cỡ mới").fill("L");
  await student.getByRole("button", { name: "Đổi cỡ" }).click();
  await expect(student.getByRole("heading", { name: "Áo cỡ L" })).toBeVisible();
  await expect(room.getByText("0 bạn đã nhận · 4 bạn có áo chờ thử · 1 bạn còn thiếu áo")).toBeVisible({ timeout: 15000 });

  // Pickup with the single-use code.
  const code = await student.locator("output").textContent();
  await desk.goto("/ban-tu-ao/");
  await desk.getByLabel("Mã trên phiếu").fill(code);
  await desk.getByRole("button", { name: "Tra mã" }).click();
  await desk.getByRole("button", { name: "Nhận áo" }).click();
  await expect(desk.getByRole("status")).toContainText("Đã trao áo");
  await desk.goto("/ban-tu-ao/?code=" + code);
  await expect(desk.getByRole("status")).toContainText("Không tìm thấy mã hoặc mã đã dùng");
  await expect(room.getByText("Chưa có phản hồi về độ vừa.")).toBeVisible({ timeout: 15000 });
  await expect(room.getByText("Giám khảo")).toHaveCount(0);

  // Optional follow-up, then the donor's QR page shows counts only.
  await student.reload();
  await expect(student.getByText("Bạn đã nhận áo")).toBeVisible();
  await student.getByRole("button", { name: "Áo vừa", exact: true }).click();
  await expect(room.getByText("1 trong 1 bạn phản hồi rằng áo vừa.")).toBeVisible({ timeout: 15000 });
  await student.getByRole("button", { name: "Đã mặc đi phỏng vấn" }).click();
  await expect(student.getByRole("status")).toContainText("Cảm ơn bạn");
  await donor.goto(bagUrl);
  await expect(donor.getByRole("heading", { name: "Đã tiếp nhận 8 món, đã trao 1 món" })).toBeVisible();
  await expect(donor.getByText("Giám khảo")).toHaveCount(0);
  for (const page of [desk, student, donor, room]) await page.close();
});
