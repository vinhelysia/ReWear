import { test, expect } from "@playwright/test";

const make = browser => browser.newPage({ baseURL: "http://127.0.0.1:8471", viewport: { width: 390, height: 844 } });

async function ask(page, name, size = "M") {
  await page.goto("/tu-ao/can/");
  await page.getByLabel(/Tên của bạn/).fill(name);
  await page.getByRole("radio", { name: size, exact: true }).check();
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Đăng ký nhận áo" }).click();
  await expect(page.getByRole("heading", { name: "Phiếu của tôi" })).toBeVisible();
}

test("small screens keep the guide and demo steady with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const top = selector => page.locator(selector).evaluate(el => el.getBoundingClientRect().top + scrollY);
  const headingY = await top("h1");
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
  expect(await top("h1")).toBe(headingY);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Mở menu" })).toBeFocused();
  const guideY = await top(".how .text-link");
  await page.getByRole("button", { name: "Tặng áo", exact: true }).click();
  await expect(page.locator(".journey[aria-hidden=false]")).toContainText("Tạo mã cho túi áo");
  expect(await top(".how .text-link")).toBe(guideY);
  await page.locator(".how .text-link").click();
  await expect(page).toHaveURL(/\/dung-thu\/$/);
  const boardY = await top(".scene-board");
  for (let step = 0; step < 5; step++) {
    await page.locator(".scene-actions button").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await top(".scene-board")).toBe(boardY);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
});

test("a first-time visitor can try both outcomes without a shift or a write to inventory", async ({ page }) => {
  const writes = [];
  page.on("request", req => { if (req.method() !== "GET") writes.push(req.url()); });
  const data = async () => (await page.request.get("/tu-ao/bang.json")).json();
  const initial = await data();
  await page.goto("/");
  await page.getByRole("button", { name: "Tặng áo", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Tạo mã cho túi áo/ })).toBeVisible();
  await page.getByRole("link", { name: "Tôi cần áo" }).click();
  if (!initial.shifts.length) {
    await expect(page.getByRole("heading", { name: "Chưa có ca nhận áo" })).toBeVisible();
    await page.locator("main").getByRole("link", { name: "Dùng thử" }).click();
  } else {
    await page.getByRole("link", { name: "Dùng thử", exact: true }).click();
  }
  await expect(page).toHaveURL(/\/dung-thu\/$/);
  await expect(page.getByText("Dữ liệu minh họa", { exact: true })).toBeVisible();
  await expect(page.locator("form, .saved-panel")).toHaveCount(0);
  const numbers = page.locator(".demo-counts strong");
  const choose = name => page.getByRole("button", { name, exact: true }).click();
  await choose("Hẹn tặng 8 áo");
  await expect(numbers).toHaveText(["5", "0", "0"]);
  await choose("Xác nhận đã đếm đủ 8 áo");
  await expect(numbers).toHaveText(["2", "3", "0"]);
  await choose("Đổi M sang L");
  await expect(numbers).toHaveText(["1", "4", "0"]);
  await expect(page.locator(".students li").nth(3)).toContainText("Chờ thử");
  await choose("Xác nhận đã trao áo");
  await expect(numbers).toHaveText(["1", "3", "1"]);
  await choose("Thử lựa chọn khác");
  await choose("Giữ cỡ M");
  await choose("Xác nhận đã trao áo");
  await expect(numbers).toHaveText(["2", "2", "1"]);
  await choose("Thử lại từ đầu");
  await expect(numbers).toHaveText(["5", "0", "0"]);
  await page.getByText("Gợi ý cho người thuyết trình").click();
  await expect(page.getByText(/Phút 3 · Mời giám khảo/)).toBeVisible();
  await page.getByText("Gợi ý cho người phụ trách kỹ thuật").click();
  await expect(page.getByText("Chạy thử nhiều máy")).toBeVisible();
  expect(writes).toEqual([]);
  expect(await data()).toEqual(initial);
});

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
  await donor.getByRole("button", { name: "Thêm 1 áo cỡ M vào túi" }).click();
  await expect(donor.getByLabel("Cỡ dòng 1")).toHaveValue("M");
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
  await student.getByLabel("Cỡ mới").fill("XL");
  await expect(student.getByText("Cỡ XL hiện chưa có sẵn.")).toBeVisible();
  const oldCode = await student.locator("output").innerText();
  await student.getByRole("button", { name: "Đổi cỡ" }).click();
  await expect(student.getByText(/Phiếu vẫn giữ cỡ M, mã và ca nhận cũ/)).toBeVisible();
  await expect(student.getByRole("heading", { name: "Áo cỡ M" })).toBeVisible();
  await expect(student.locator("output")).toHaveText(oldCode);
  await student.getByLabel("Cỡ mới").fill("L");
  await expect(student.getByText("Hiện có 5 món cỡ L trong kho.")).toBeVisible();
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
  await expect(room.getByText("Đã trao áo cho 1 trong 5 lượt đăng ký")).toBeVisible({ timeout: 15000 });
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

test("stage demo isolates sample counts, recovers after a missed poll and prevents duplicate intake", async ({ browser }) => {
  test.setTimeout(60000);
  const anon = await make(browser);
  const volunteers = await browser.newContext({ baseURL: "http://127.0.0.1:8471", viewport: { width: 390, height: 844 } });
  const desk = await volunteers.newPage();

  // Anonymous visitor sees unified hub without the staff uniform desk link.
  await anon.goto("/");
  await expect(anon.getByRole("heading", { name: /Mai đi phỏng vấn,/ })).toBeVisible();
  await expect(anon.getByRole("link", { name: "Bàn đồng phục" })).toHaveCount(0);

  // Staff signs in and uses the 3-minute stage demo panel.
  await desk.goto("/dang-nhap/");
  await desk.getByLabel("Tên đăng nhập").fill("volunteer");
  await desk.getByLabel("Mật khẩu").fill("local-browser-fixture-only");
  await desk.getByRole("button", { name: "Đăng nhập" }).click();
  await desk.goto("/ban-tu-ao/");
  await desk.locator(".demo-panel summary").click();
  await desk.getByRole("button", { name: "Nạp kịch bản Demo 3 phút" }).click();
  await expect(desk.getByRole("status")).toContainText("Đã nạp kịch bản Demo 3 phút");
  await expect(desk.getByText("Phiếu SV #1 (Minh Anh)")).toBeVisible();
  await expect(desk.locator(".demo-qr-card .qr svg")).toHaveCount(3);

  // The projector must work even when the real inventory already has shirts.
  await anon.goto("/tu-ao/");
  await expect(anon.locator(".pledge-banner")).toHaveCount(0);
  const projector = await desk.getByRole("link", { name: "Mở bảng trực tiếp" }).getAttribute("href");
  await anon.setViewportSize({ width: 1280, height: 720 });
  await anon.goto(projector);
  await expect(anon.getByText("Dữ liệu minh họa")).toBeVisible();
  await expect(anon.locator(".stage-numbers strong")).toHaveText(["5", "0", "0"]);
  await expect(anon.locator(".saved-panel, nav")).toHaveCount(0);
  await expect(anon.locator(".pledge-banner")).toContainText("1 túi đang mang tới (8 món chờ kiểm đếm tại bàn)");
  await expect(anon.getByText(/Còn thiếu 2 áo/)).toBeInViewport();
  await anon.route("**/tu-ao/bang.json?demo=1", route => route.abort(), { times: 1 });
  await expect(anon.getByRole("alert")).toContainText("Chưa cập nhật được");
  await expect(anon.getByRole("alert")).toHaveCount(0);

  // Scanning the bag QR as staff provides a direct intake link into /ban-tu-ao/?bag=<token>.
  await desk.getByRole("link", { name: "Mở trang túi QR" }).click();
  await desk.getByRole("link", { name: /Kiểm đếm & tiếp nhận túi này tại bàn/ }).click();
  await expect(desk).toHaveURL(/\/ban-tu-ao\/\?bag=/);
  await expect(desk.getByLabel("Số lượng dòng 1")).toHaveValue("3");
  const otherDesk = await desk.context().newPage();
  await otherDesk.goto(desk.url());
  await desk.getByRole("button", { name: "Xác nhận số lượng nhận" }).click();
  await expect(anon.locator(".stage-numbers strong")).toHaveText(["2", "3", "0"]);
  await expect(otherDesk.getByRole("alert")).toContainText("Túi đã được xử lý");
  await expect(otherDesk.getByRole("button", { name: "Xác nhận số lượng nhận" })).toHaveCount(0);
  await otherDesk.close();

  const judge = await make(browser);
  await judge.goto(await desk.getByRole("link", { name: "Mở phiếu giám khảo" }).getAttribute("href"));
  await judge.getByLabel("Cỡ mới").fill("L");
  await expect(judge.getByText("Hiện có 5 món cỡ L trong kho.")).toBeVisible();
  await judge.getByRole("button", { name: "Đổi cỡ" }).click();
  await expect(anon.locator(".stage-numbers strong")).toHaveText(["1", "4", "0"]);
  await desk.goto("/ban-tu-ao/?code=" + await judge.locator("output").textContent());
  await desk.getByRole("button", { name: "Nhận áo" }).click();
  await expect(anon.locator(".stage-numbers strong")).toHaveText(["1", "3", "1"]);
  await expect(anon.getByText("Đã trao áo cho 1 trong 5 lượt đăng ký")).toBeVisible();
  await judge.close();

  // Clean up demo rows via the UI reset button.
  await desk.getByRole("button", { name: "Xóa dữ liệu Demo" }).click();
  await expect(desk.getByRole("status")).toContainText("Đã xóa toàn bộ dữ liệu Demo");
  await expect(anon.getByText(/Đang chờ nạp kịch bản/)).toBeVisible();

  await anon.close();
  await volunteers.close();
});

test("retrying a pledge or walk-in form reuses its receipt, not its quantity", async ({ browser }) => {
  const desk = await make(browser);
  const donor = await make(browser);
  const readForm = form => form.evaluate(node => Object.fromEntries(new FormData(node)));
  const boardRow = async () => {
    const board = await (await donor.request.get("/tu-ao/bang.json")).json();
    return board.rows.find(row => row.kind === "shirt" && row.size === "XS");
  };
  await donor.goto("/tu-ao/tang/");
  await donor.getByLabel("Cỡ dòng 1").fill("XS");
  await donor.getByLabel("Số lượng dòng 1").fill("3");
  const pledge = await readForm(donor.locator("form").filter({ hasText: "Tạo mã QR cho túi" }));
  await donor.getByRole("button", { name: "Tạo mã QR cho túi" }).click();
  await expect(donor.getByText("Chờ tình nguyện viên kiểm đếm")).toBeVisible();
  const retry = await donor.request.post("/tu-ao/tang/", { form: pledge });
  expect(retry.url()).toBe(donor.url());
  expect((await boardRow()).pledged).toBe(3);

  await desk.goto("/ban-tu-ao/");
  await desk.getByLabel("Tên đăng nhập").fill("volunteer");
  await desk.getByLabel("Mật khẩu").fill("local-browser-fixture-only");
  await desk.getByRole("button", { name: "Đăng nhập" }).click();
  await desk.getByLabel("Cỡ dòng 1").fill("XS");
  const intakeForm = desk.locator('form[action="/ban-tu-ao/nhan-tui/"]');
  const intake = await readForm(intakeForm);
  expect(intake.bag).toBe("");
  expect(intake.request_id).toBeTruthy();
  await desk.getByRole("button", { name: "Xác nhận số lượng nhận" }).click();
  await expect(desk.getByText(/Đã nhận 1 món/)).toBeVisible();
  expect((await readForm(intakeForm)).request_id).not.toBe(intake.request_id);
  await desk.request.post("/ban-tu-ao/nhan-tui/", { form: intake });
  expect(await boardRow()).toMatchObject({ available: 1, pledged: 3 });
  await desk.close();
  await donor.close();
});
