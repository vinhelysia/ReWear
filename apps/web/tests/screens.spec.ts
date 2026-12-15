import { test, expect } from "@playwright/test";
import type { Platform } from "../src/services/platform";

const base = "http://127.0.0.1:4180";

test("public, account and workspace screens fit four breakpoints and expose named controls", async({page})=>{
  test.setTimeout(120000);
  const issues:string[]=[];
  const widths=[390,768,1024,1440];
  page.on("pageerror",e=>issues.push(e.message));
  const routes = {
    guest:["/","/about","/how-it-works","/community-needs","/login","/register","/forgot-password","/reset-password","/privacy","/terms","/403","/404"],
    mai:["/activities","/profile","/settings","/notifications","/donor/dashboard","/donor/donations","/donor/donations/new","/donor/impact"],
    lan:["/receiver/dashboard","/receiver/needs","/receiver/needs/new","/receiver/needs/need-m","/receiver/matches","/receiver/distributions"],
    club:["dashboard","verification","inventory","needs","matching","distributions","analytics"].map(path=>"/organization/"+path),
  };
  const links=new Set<string>();
  for (const [account,paths] of Object.entries(routes)) {
    if(account!=="guest") await page.evaluate(async(name)=>{
      const path="/src/services/demo/platform.ts",api:Platform=(await import(path)).demoPlatform;
      await api.demoLogin!(name as "mai"|"lan"|"club");
      if(name!=="club") await api.chooseActivity(name==="mai"?"DONOR":"RECEIVER");
    },account);
    for (const path of paths) {
      await page.goto(base+path);
      await expect(page.locator("main h1"),path).toHaveCount(1);
      await expect(page).toHaveURL(base+path);
      await expect(page.getByRole("alert")).toHaveCount(0);
      for (const width of widths) {
        await page.setViewportSize({width,height:844});
        const check=await page.evaluate(async()=>{
          await document.fonts.ready;
          const visible=(el:Element)=>el.getClientRects().length>0;
          const nameless=[...document.querySelectorAll("input, select, textarea, button, a")].filter(el=>
            visible(el) && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") &&
            !("labels" in el && (el as HTMLInputElement).labels?.length) && !el.textContent?.trim());
          const anchors=[...document.querySelectorAll("a")].filter(visible).map(a=>a.getAttribute("href"));
          return {width:document.documentElement.scrollWidth,nameless:nameless.map(el=>el.outerHTML.slice(0,100)),anchors};
        });
        if (check.width>width || check.nameless.length) issues.push(JSON.stringify({path,width,overflow:check.width-width,unnamed:check.nameless}));
        for (const link of check.anchors) {
          if (!link || link==="#" || !/^([/]|#content)/.test(link)) issues.push(path+" → "+link);
          else links.add(link);
        }
      }
    }
  }
  console.log("ReWear screen checks",Object.values(routes).flat().length,widths,links.size,"distinct links");
  expect(issues).toEqual([]);
});

test("mobile account menu traps focus above the sticky navigation and closes on Escape",async({page})=>{
  await page.setViewportSize({width:390,height:600});
  await page.goto(base+"/organization/dashboard");
  await page.getByLabel("Tài khoản minh họa").selectOption("club");
  await page.getByRole("button",{name:"Vào khu vực thử nghiệm"}).click();
  await expect(page.locator(".workspace h1")).toBeVisible();
  const menu=page.getByRole("button",{name:"Menu",exact:true});
  await menu.press("Enter");
  const dialog=page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await dialog.evaluate(d=>d.contains(document.activeElement))).toBe(true);
  const stacked=await dialog.evaluate(d=>{
    const r=d.getBoundingClientRect();
    const el=document.elementFromPoint(r.left+r.width/2,r.bottom-2);
    return !!el && d.contains(el);
  });
  expect(stacked).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});
