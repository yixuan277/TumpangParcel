"use client";

/** Sticky thumb-zone bar: one primary action, secondary actions above it. */
export function StickyBar({
  primary,
  secondary,
}: {
  primary: React.ReactNode;
  secondary?: React.ReactNode;
}) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-4 border-t border-gray-100 bg-paper/95 px-4 pb-4 pt-3 backdrop-blur">
      {secondary}
      <div className="mt-2">{primary}</div>
    </div>
  );
}
