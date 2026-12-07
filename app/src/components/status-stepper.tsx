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
      {/* dots at 0%, 33.3%, 66.7%, 100% */}
      <div className="flex items-center">
        {STEPS.map((step, i) => {
          const done = !cancelled && i < currentIdx;
          const now = !cancelled && i === currentIdx;
          return (
            <span
              key={step.key}
              className={
                i < STEPS.length - 1
                  ? "flex flex-1 items-center"
                  : "flex flex-none items-center"
              }
            >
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
      {/* labels positioned under their own dots */}
      <div
        className={`relative mt-1 h-4 text-[10.5px] ${
          cancelled ? "text-ink-3" : "text-ink-2"
        }`}
      >
        {STEPS.map((step, i) => {
          const position =
            i === 0
              ? "left-0"
              : i === STEPS.length - 1
                ? "right-0"
                : { 1: "left-[33.333%]", 2: "left-[66.667%]" }[i] ?? "";
          const alignment =
            i === 0 ? "" : i === STEPS.length - 1 ? "" : "-translate-x-1/2";
          return (
            <span
              key={step.key}
              className={`absolute whitespace-nowrap ${position} ${alignment} ${
                !cancelled && i === currentIdx ? "font-bold text-primary" : ""
              }`}
            >
              {step.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
