import { STATUS_CONFIG, type PaymentStatus } from "@/lib/utils";

export function StatusBadge({ status }: { status: string }) {
  const key = (
    ["VERIFIED", "PENDING", "UNPAID", "REJECTED"].includes(status) ? status : "UNPAID"
  ) as PaymentStatus;
  const cfg = STATUS_CONFIG[key];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${cfg.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  );
}
