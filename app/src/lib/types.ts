export type Profile = {
  id: string;
  name: string;
  kolej: string;
  block: string;
  whatsapp: string;
  duitnow_qr_path: string | null;
  created_at: string;
};

export const KOLEJ_OPTIONS = ["Kolej 10", "Other"] as const;
