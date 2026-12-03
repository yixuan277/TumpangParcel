export const KOLEJ_OPTIONS = [
  "Kolej 10",
  "Demo Kolej (for judges)",
  "Other",
] as const;

export const DEMO_KOLEJ = "Demo Kolej (for judges)";

export type Profile = {
  id: string;
  name: string;
  kolej: string;
  block: string;
  whatsapp: string;
  duitnow_qr_path: string | null;
  created_at: string;
};

export type Parcel = {
  id: string;
  owner_id: string;
  runner_id: string | null;
  kolej: string;
  recipient_name: string;
  courier: string;
  tracking_last4: string;
  size: "SMALL" | "MEDIUM" | "LARGE";
  dropoff_location: string;
  tip_rm: number;
  status: "OPEN" | "ACCEPTED" | "COLLECTED" | "DELIVERED" | "CANCELLED";
  tip_paid: boolean;
  last_not_found_at: string | null;
  is_demo: boolean;
  dropoff_photo_path: string | null;
  created_at: string | null;
  accepted_at: string | null;
  collected_at: string | null;
  delivered_at: string | null;
};

export const COURIER_OPTIONS = [
  "Shopee Express",
  "SPX",
  "J&T",
  "Lazada/LEX",
  "PosLaju",
  "Ninja Van",
  "DHL",
  "Other",
] as const;

export const SIZE_OPTIONS = ["SMALL", "MEDIUM", "LARGE"] as const;

export const TIP_OPTIONS = [
  { value: 0, label: "Free" },
  { value: 1, label: "RM1" },
  { value: 2, label: "RM2" },
  { value: 3, label: "RM3" },
] as const;

export const STATUS_LABELS: Record<Parcel["status"], string> = {
  OPEN: "Open",
  ACCEPTED: "Accepted",
  COLLECTED: "Collected",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
