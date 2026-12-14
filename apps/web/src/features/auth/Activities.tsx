import { Form, useActionData, useNavigation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/common/feedback";
import type { chooseActivity } from "./actions";

export function Activities() {
  const result = useActionData<typeof chooseActivity>();
  const busy = useNavigation().state !== "idle";
  return <section className="panel stack mx-auto max-w-xl">
    <h1>Bạn muốn làm gì?</h1><p>Bạn có thể đổi hoạt động bất cứ lúc nào trong menu.</p>
    <Form method="post" className="stack">
      <Button type="submit" name="activity" value="DONOR" disabled={busy}>Quyên góp quần áo</Button>
      <Button type="submit" name="activity" value="RECEIVER" variant="secondary" disabled={busy}>Đăng nhu cầu nhận đồ</Button>
    </Form>{result?.error && <Feedback kind="error">{result.error}</Feedback>}
  </section>;
}
