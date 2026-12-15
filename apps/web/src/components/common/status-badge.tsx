const donations = {
  DRAFT: ["Bản nháp", "text-foreground bg-background"],
  PENDING: ["Chờ kiểm duyệt", "text-warning bg-card"],
  APPROVED: ["Đã phê duyệt", "text-success bg-card"],
  REJECTED: ["Đã từ chối", "text-destructive bg-card"],
} as const;
export type DonationStatus = keyof typeof donations;
export const donationLabels=Object.fromEntries(Object.entries(donations).map(([status,[label]])=>[status,label]));
export function DonationStatusBadge({ status }: { status: DonationStatus }) {
  const [label, style] = donations[status];
  return <span className={`inline-flex rounded-full border border-current px-3 py-1 text-caption font-semibold ${style}`}>{label}</span>;
}
