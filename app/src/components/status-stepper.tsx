import type { Parcel } from "@/lib/types";

const STEPS = [
  { key: "OPEN", label: "Open" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "COLLECTED", label: "Collected" },
  { key: "DELIVERED", label: "Delivered" },
] as const;

/** Progress-line stepper matching the home hero (dark-on-light variant). */
export function StatusStepper({ status }: { status: Parcel["status"] }) {
  const cancelled = status === "CANCELLED";
  const currentIdx = STEPS.findIndex((s) => s.key === status);

  return (
    <div className="flex flex-col">
      <div className="mx-[2px] flex items-center">
        {STEPS.map((step, i) => {
          const done = !cancelled && i < currentIdx;
          const now = !cancelled && i === currentIdx;
          return (
            <span key={step.key} className="flex flex-1 items-center">
              <span
                className={`h-3.5 w-3.5 flex-none rounded-full border-2 ${
                  now
                    ? "border-amber-soft bg-amber-soft shadow-[0_0_0_4px_rgba(251,191,36,0.3)]"
                    : done
                      ? "border-primary bg-primary"
                      : "border-ink-3 bg-transparent"
                }`}
              />
              {i < STEPS.length - 1 && (
                <span className={`h-0.5 flex-1 ${done ? "bg-primary" : "bg-card-line"}`} />
              )}
            </span>
          );
        })}
      </div>
      <div
        className={`flex justify-between text-[10.5px] ${
          cancelled ? "text-ink-3" : "text-ink-2"
        }`}
      >
        {STEPS.map((step, i) => (
          <span
            key={step.key}
            className={
              !cancelled && i === currentIdx ? "font-bold text-primary" : ""
            }
          >
            {step.label}
          </span>
        ))}
      </div>
    </div>
  );
}
