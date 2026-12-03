import { STATUS_LABELS, type Parcel } from "@/lib/types";

const STATUS_STYLES: Record<Parcel["status"], string> = {
  OPEN: "bg-teal-50 text-teal-700",
  ACCEPTED: "bg-blue-50 text-blue-700",
  COLLECTED: "bg-amber-50 text-amber-700",
  DELIVERED: "bg-green-50 text-green-700",
  CANCELLED: "bg-gray-100 text-gray-500",
};

export function StatusBadge({ status }: { status: Parcel["status"] }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
