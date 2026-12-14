import { platform } from "@/services/client";
import { errorMessage } from "@/services/http-platform";
import type { LoaderFunctionArgs } from "react-router-dom";

async function result<T>(operation: Promise<T>) {
  try { return { value: await operation, error: null }; }
  catch (cause) { return { value: null, error: errorMessage(cause) }; }
}
export async function homeLoader({ request }: LoaderFunctionArgs) {
  const api = await platform;
  const [needs, impact] = await Promise.all([result(api.community(request.signal)), result(api.impact(request.signal))]);
  return { needs, impact };
}
export async function needsLoader({ request }: LoaderFunctionArgs) {
  return result((await platform).community(request.signal));
}
