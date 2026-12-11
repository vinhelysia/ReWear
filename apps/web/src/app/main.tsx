import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router-dom";
import { Layout, Problem } from "./Layout";
import { loadViewer, authenticate, logout, loadActivities, chooseActivity } from "@/features/auth/actions";
import { AccountPage, InfoPage, loadAccount, saveAccount } from "@/features/auth/AccountPage";
import { Activities } from "@/features/auth/Activities";
import { AuthPage } from "@/features/auth/AuthPage";
import { PasswordRecovery, recoverPassword } from "@/features/auth/PasswordRecovery";
import { loadNotices, readNotices, Notices } from "@/features/notifications/Notices";
import { About, Home, Needs, Process } from "@/features/public/PublicPages";
import { homeLoader, needsLoader } from "@/features/public/data";
import { loadWorkspace, updateWorkspace } from "@/features/workspace/data";
import { pages } from "@/features/workspace/pages";
import type { Role } from "@/services/platform";
import "@/styles/theme.css";
import "@/styles/site.css";
import "@/styles/editorial.css";

const privatePages: RouteObject[] = [];
for (const role of Object.keys(pages) as Role[]) {
  const base = role.toLowerCase()+"/";
  const paths = Object.keys(pages[role]);
  if (role === "DONOR") paths.push("donations/new","donations/:id");
  if (role === "RECEIVER") paths.push("needs/new","needs/:id","matches/:id","distributions/:id");
  if (role === "ORGANIZATION") paths.push("needs/:id","inventory/:id","matching/:id","verification/:id","distributions/:id");
  for (const path of paths) privatePages.push({ path: base+path,
    loader: loadWorkspace(role), action: updateWorkspace(role),
    lazy: async () => ({ Component: (await import("@/features/workspace/Workspace")).WorkspacePage }) });
}
const router = createBrowserRouter([
  { path: "/design-system", HydrateFallback: () => <p role="status">Đang tải…</p>, lazy: async () => ({ Component: (await import("@/features/design-system/DesignSystem")).DesignSystem }) },
  { id: "root", path: "/", loader: loadViewer, Component: Layout, ErrorBoundary: Problem,
    HydrateFallback: () => <p role="status">Đang tải ReWear…</p>,
    children: [{ ErrorBoundary: Problem, children: [
      { index:true, loader:homeLoader, Component:Home },
      { path:"about", Component:About }, { path:"how-it-works", element:<><h1>Quy trình trao nhận</h1><Process/></> },
      { path:"community-needs", loader:needsLoader, Component:Needs }, { path:"community-needs/:id", loader:needsLoader, Component:Needs },
      ...["login","register"].map(path => ({ path, Component:AuthPage, action:authenticate })),
      { path:"activities", loader:loadActivities, action:chooseActivity, Component:Activities },
      ...["forgot-password","reset-password"].map(path => ({path, Component:PasswordRecovery, action:recoverPassword})),
      ...["privacy","terms"].map(path=>({path,Component:InfoPage})),
      ...["profile","settings"].map(path=>({path,loader:loadAccount,action:saveAccount,Component:AccountPage})),
      { path:"logout", action:logout, Component:Problem },
      { path:"notifications", loader:loadNotices, action:readNotices, Component:Notices }, ...privatePages,
      { path:"403", element:<Problem forbidden/> }, { path:"*", Component:Problem },
    ] }] },
]);
createRoot(document.getElementById("root")!).render(<StrictMode><RouterProvider router={router}/></StrictMode>);
