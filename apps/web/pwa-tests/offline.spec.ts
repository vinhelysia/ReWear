import { test, expect } from "@playwright/test";
test("static shell works offline and caches contain no API responses", async ({ page,context }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading",{name:"Về ReWear"})).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener("controllerchange",resolve,{once:true}));
    }
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading",{name:"Về ReWear"})).toBeVisible();
  await expect(page.getByText(/Đang ngoại tuyến/)).toBeVisible();
  const cached = await page.evaluate(async () => {
    const requests = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return requests.flat().map(r => new URL(r.url).pathname);
  });
  expect(cached).toContain("/index.html");
  expect(cached.some(path => path.startsWith("/api/"))).toBeFalsy();
});
