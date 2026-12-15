import { useEffect, useState, type ReactNode } from "react";
import { useFetcher } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import type { Command } from "@/services/platform";

export function WorkflowForm({ intent, id, label, children, confirm, disabled }: {
  intent: Command["type"]; id?: string; label: string; children?: ReactNode; confirm?: string | ((fields:FormData)=>string); disabled?: boolean;
}) {
  const fetcher = useFetcher<{ error?: string; success?: boolean }>();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const busy = fetcher.state !== "idle";
  useEffect(() => {
    if (fetcher.data?.success) setKey(crypto.randomUUID());
  }, [fetcher.data]);
  return <fetcher.Form method="post" encType="multipart/form-data" className="stack" onChange={() => setKey(crypto.randomUUID())}
    onSubmit={event => {
      const prompt=typeof confirm==="function" ? confirm(new FormData(event.currentTarget)) : confirm;
      if (disabled || busy || (prompt && !window.confirm(prompt))) event.preventDefault();
    }}>
    <input type="hidden" name="intent" value={intent}/><input type="hidden" name="id" value={id || ""}/>
    <input type="hidden" name="key" value={key}/>{children}
    <Button type="submit" disabled={disabled} loading={busy}>{label}</Button>
    {fetcher.data?.error && <Feedback kind="error">{fetcher.data.error}</Feedback>}
    {fetcher.data?.success && !busy && <Feedback kind="success">Đã ghi nhận.</Feedback>}
  </fetcher.Form>;
}
