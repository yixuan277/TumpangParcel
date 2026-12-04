import { STATUS_LABELS, type Parcel } from "@/lib/types";

const PILL_STYLES: Record<Parcel["status"], string> = {
  DELIVERED: "bg-pill-green-bg text-pill-green-text",
  OPEN: "bg-pill-amber-bg text-pill-amber-text",
  ACCEPTED: "bg-pill-teal-bg text-pill-teal-text",
  COLLECTED: "bg-pill-teal-bg text-pill-teal-text",
  CANCELLED: "bg-pill-grey-bg text-pill-grey-text",
};

export function StatusBadge({ status }: { status: Parcel["status"] }) {
  return (
    <span
      className={`flex-none rounded-full px-2.5 py-[5px] text-[11px] font-bold ${PILL_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
