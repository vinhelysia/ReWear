import { Form, useActionData, useNavigation } from "react-router-dom";
import { ArrowRight, HandHeart, Shirt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import type { Activity } from "@/services/platform";
import type { chooseActivity } from "./actions";

const activities = [
  { value: "DONOR", label: "Tôi muốn quyên góp", Icon: HandHeart,
    description: "Đăng quần áo còn tốt và theo dõi từng lần trao tặng." },
  { value: "RECEIVER", label: "Tôi cần quần áo", Icon: Shirt,
    description: "Đăng nhu cầu, xem đề xuất và theo dõi lịch nhận đồ." },
] satisfies { value: Activity; label: string; Icon: typeof Shirt; description: string }[];

export function Activities() {
  const result = useActionData<typeof chooseActivity>();
  const busy = useNavigation().state !== "idle";
  return <section className="stack mx-auto max-w-xl">
    <h1>Bạn muốn làm gì?</h1>
    <p>Bạn có thể đổi hoạt động trong menu tài khoản bất cứ lúc nào.</p>
    <Form method="post" className="stack">
      {activities.map(({ value, label, Icon, description }) =>
        <Button key={value} type="submit" name="activity" value={value} variant="secondary" disabled={busy}
          aria-labelledby={value + "-label"} aria-describedby={value + "-description"}
          className="gap-3 rounded-card border border-border bg-card p-4 text-left hover:border-primary hover:bg-card sm:gap-5 sm:p-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary">
            <Icon aria-hidden size={24}/>
          </span>
          <span className="grid flex-1 gap-1">
            <span id={value + "-label"} className="sm:text-lead">{label}</span>
            <span id={value + "-description"} className="text-sm font-normal text-muted-foreground">{description}</span>
          </span>
          <ArrowRight aria-hidden size={20} className="shrink-0"/>
        </Button>
      )}
    </Form>
    {result?.error && <Feedback kind="error">{result.error}</Feedback>}
  </section>;
}
