export const KOLEJ_OPTIONS = [
  "KTDI – Kolej Tun Dr Ismail",
  "KC – Kolej Canselor",
  "KOSASS – Kolej Sultan Alaeddin Suleiman Shah",
  "KPZ – Kolej Pendeta Za'ba",
  "K10 – Kolej Sepuluh",
  "K12 – Kolej Dua Belas",
  "KTAG – Kolej Tan Sri Aishah Ghani",
  "K14 – Kolej Empat Belas",
  "KTMB – Kolej Tan Sri Mustaffa Babjee",
  "KSR – Kolej Sri Rajang",
  "KMR – OnePUTRA Residence",
  "Demo Kolej (for judges)",
] as const;

export const DEMO_KOLEJ = "Demo Kolej (for judges)";

export type Profile = {
  id: string;
  name: string;
  kolej: string;
  block: string;
  whatsapp: string;
  duitnow_qr_path: string | null;
  photo_path: string | null;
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
  weight_kg: number | null;
  extra_parcels: ExtraParcel[] | null;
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

export type Notification = {
  id: string;
  user_id: string;
  parcel_id: string | null;
  kind: string;
  message: string;
  read_at: string | null;
  created_at: string;
};

export type BlockedUser = {
  blocked_id: string;
  name: string | null;
  photo_path: string | null;
  blocker_id?: string;
  created_at?: string;
};

export type ExtraParcel = {
  courier: string;
  tracking_last4: string;
  size: "SMALL" | "MEDIUM" | "LARGE";
};

/** Treat a missing/null extra_parcels column as an empty list. */
export function extrasOf(p: { extra_parcels?: ExtraParcel[] | null } | null | undefined): ExtraParcel[] {
  return Array.isArray(p?.extra_parcels) ? p!.extra_parcels! : [];
}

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
  { value: -1, label: "Other" },
] as const;

export const TIP_MIN_CUSTOM = 0.5;
export const TIP_MAX_CUSTOM = 20;

export const STATUS_LABELS: Record<Parcel["status"], string> = {
  OPEN: "Open",
  ACCEPTED: "Accepted",
  COLLECTED: "Collected",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
