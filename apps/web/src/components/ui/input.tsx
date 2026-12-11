import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ label, error, id, className, ...props }: ComponentProps<"input"> & { label: string; error?: string }) {
  const generated = useId();
  const inputId = id ?? generated;
  const describedBy = [props["aria-describedby"], error && inputId + "-error"].filter(Boolean).join(" ");
  return <div className="grid gap-2">
    <label className="font-semibold" htmlFor={inputId}>{label}</label>
    <input {...props} id={inputId} aria-invalid={error ? true : undefined} aria-describedby={describedBy || undefined}
      className={cn("min-h-11 w-full rounded-control border border-muted-foreground bg-card px-3 disabled:opacity-50 aria-invalid:border-destructive", className)}/>
    {error && <span id={inputId + "-error"} role="alert" className="text-destructive">{error}</span>}
  </div>;
}
