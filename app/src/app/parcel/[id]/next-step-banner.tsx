import type { Parcel } from "@/lib/types";

/** "What to do now" banner — exactly one line per state/viewer. */
export function nextStep(p: Parcel, isOwner: boolean): string | null {
  if (p.status === "CANCELLED") return "This request was cancelled.";
  if (p.status === "DELIVERED") {
    if (isOwner)
      return p.tip_paid || p.tip_rm === 0
        ? "All done. Thanks for tumpang-ing!"
        : "Next: scan your runner's DuitNow QR to tip.";
    return p.tip_paid || p.tip_rm === 0
      ? "All done. Belanja air next time!"
      : "Waiting for the owner to tip you.";
  }
  if (p.status === "COLLECTED") {
    return isOwner
      ? "Next: wait for the drop-off photo."
      : "Next: deliver to the drop-off point and upload a photo.";
  }
  if (p.status === "ACCEPTED") {
    return isOwner
      ? "Next: wait for your runner to collect."
      : "Next: show the Wakil Ambil card to Bilik Parcel staff.";
  }
  // OPEN
  return isOwner
    ? "Waiting for a blockmate to accept."
    : "Next: accept pickups from the board.";
}

export function NextStepBanner({
  parcel,
  isOwner,
  isDemo = false,
}: {
  parcel: Parcel;
  isOwner: boolean;
  isDemo?: boolean;
}) {
  let step = nextStep(parcel, isOwner);
  if (isDemo && parcel.status === "DELIVERED") {
    step = parcel.tip_paid
      ? "Done! That's the whole flow. Tap 'Create my real account' at the top to start for real."
      : "Next: tap Mark tip paid to finish the demo.";
  }
  if (!step) return null;
  return (
    <p
      role="status"
      className="rounded-2xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm"
    >
      {step}
    </p>
  );
}
