import { STATUS_LABELS, type Parcel } from "@/lib/types";

const STEPS = ["OPEN", "ACCEPTED", "COLLECTED", "DELIVERED"] as const;

export function StatusStepper({ status }: { status: Parcel["status"] }) {
  const cancelled = status === "CANCELLED";
  const currentIdx = STEPS.indexOf(status as (typeof STEPS)[number]);

  return (
    <ol className="flex items-center justify-between gap-1">
      {STEPS.map((step, i) => {
        const done = !cancelled && i < currentIdx;
        const current = !cancelled && i === currentIdx;
        return (
          <li key={step} className="flex flex-1 flex-col items-center gap-1">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? "bg-teal-700 text-white"
                  : current
                    ? "border-2 border-teal-700 bg-white text-teal-700"
                    : "border-2 border-gray-300 bg-white text-gray-400"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span
              className={`text-center text-[11px] font-semibold ${
                current ? "text-teal-700" : done ? "text-gray-700" : "text-gray-400"
              }`}
            >
              {STATUS_LABELS[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
