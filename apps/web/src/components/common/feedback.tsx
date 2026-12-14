import { CheckCircle, CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
export type FeedbackKind = "loading" | "empty" | "error" | "success";
const icons = { loading: LoaderCircle, empty: Inbox, error: CircleAlert, success: CheckCircle };
export function Feedback({ kind, children }: { kind: FeedbackKind; children: React.ReactNode }) {
  const Icon = icons[kind];
  return <div role={kind === "error" ? "alert" : "status"} className="flex items-start gap-3 rounded-control border border-border bg-card p-4">
    <Icon size={20} aria-hidden className={kind === "loading" ? "mt-1 shrink-0 animate-spin" : "mt-1 shrink-0"}/>
    <div className="flex-1">{children}{kind === "loading" && <Skeleton className="mt-3 w-2/3"/>}</div></div>;
}
