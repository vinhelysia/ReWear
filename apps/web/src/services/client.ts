import axios from "axios";
import { httpPlatform } from "./http-platform";
import type { Platform } from "./platform";

export const demo = import.meta.env.DEV && (import.meta.env.MODE === "demo" || import.meta.env.VITE_SERVICE_MODE === "mock");
const client = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true, timeout: 10000, xsrfCookieName: "csrftoken", xsrfHeaderName: "X-CSRFToken" });
export const platform: Promise<Platform> = demo
  ? import("./demo/platform").then(module => module.demoPlatform)
  : Promise.resolve(httpPlatform(client));
