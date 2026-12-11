import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { Feedback, type FeedbackKind } from "@/components/common/feedback";
import { DonationStatusBadge, type DonationStatus } from "@/components/common/status-badge";

const feedback: Record<FeedbackKind, string> = {
  loading: "Đang tải danh sách…", empty: "Danh sách hiện đang trống.",
  error: "Không thể tải danh sách. Vui lòng thử lại.", success: "Đã lưu thay đổi.",
};
const palette = [
  ["Xanh rừng", "#234B3B", "bg-primary"], ["Xanh xô thơm", "#64866C", "bg-sage"],
  ["Bạc hà", "#DCE9DC", "bg-secondary"], ["Kem", "#F7F6EF", "bg-background"],
];
const panel = "grid content-start gap-5 rounded-card border border-border bg-card p-5 md:p-8";

export function DesignSystem() {
  const [kind, setKind] = useState<FeedbackKind>("empty");
  const [name, setName] = useState("");
  const [checked, setChecked] = useState(false);
  return <main className="mx-auto max-w-7xl px-4 py-8 md:px-10 lg:py-16">
    <header className="mb-8 border-b border-border pb-8">
      <p className="mb-4 font-semibold text-primary">ReWear</p>
      <h1 className="text-title font-semibold">Hệ thống giao diện</h1>
    </header>
    <div className="grid gap-6 md:grid-cols-2">
      <section className={panel}><h2 className="text-heading font-semibold">Bảng màu</h2>
        <ul className="grid grid-cols-2 gap-4">{palette.map(([label, hex, color]) =>
          <li key={hex}><div className={`mb-2 h-14 rounded-sm border border-border ${color}`}/>
            <strong>{label}</strong><small className="block text-muted-foreground">{hex}</small></li>)}</ul>
      </section>
      <section className={panel}><h2 className="text-heading font-semibold">Trạng thái quyên góp</h2>
        <div className="flex flex-wrap gap-3">{(["DRAFT","PENDING","APPROVED","REJECTED"] satisfies DonationStatus[]).map(s =>
          <DonationStatusBadge key={s} status={s}/>)}</div>
        <Modal title="Trạng thái quyên góp" description="Tổ chức kiểm tra quần áo trước khi đưa vào kho."
          trigger={<Button variant="secondary">Xem giải thích <ArrowUpRight size={18} aria-hidden/></Button>}>
          <p>Người tặng có thể theo dõi kết quả duyệt và lý do từ chối.</p>
        </Modal>
      </section>
      <section className={panel}><h2 className="text-heading font-semibold">Trường nhập liệu</h2>
        <form noValidate className="grid gap-4" onSubmit={e => { e.preventDefault(); setChecked(true); }}>
          <Input label="Tên hiển thị" value={name} required onChange={e => {setName(e.target.value); setChecked(false);}}
            error={checked && !name.trim() ? "Vui lòng nhập tên hiển thị." : undefined}/>
          <Button type="submit">Kiểm tra trường nhập</Button>
          {checked && name.trim() && <Feedback kind="success">Tên hiển thị hợp lệ.</Feedback>}
        </form>
      </section>
      <section className={panel}><h2 className="text-heading font-semibold">Phản hồi giao diện</h2>
        <label className="grid gap-2 font-semibold">Trạng thái mẫu
          <select value={kind} className="min-h-11 rounded-control border border-muted-foreground bg-card px-3"
            onChange={e => setKind(e.target.value as FeedbackKind)}>
            <option value="empty">Trống</option><option value="loading">Đang tải</option>
            <option value="error">Lỗi</option><option value="success">Thành công</option>
          </select></label>
        <Feedback kind={kind}>{feedback[kind]}</Feedback>
      </section>
    </div>
  </main>;
}
