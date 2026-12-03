import { Package } from "lucide-react";

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex items-center justify-center rounded-xl bg-teal-700 text-white"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Package size={size * 0.62} strokeWidth={2.2} />
      {/* little arrow = a blockmate carrying it */}
      <svg
        viewBox="0 0 24 24"
        className="absolute -right-1 -bottom-1 rounded-full bg-amber-400 text-gray-900"
        style={{ width: size * 0.5, height: size * 0.5 }}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    </span>
  );
}
