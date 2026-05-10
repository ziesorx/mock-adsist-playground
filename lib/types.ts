export type Infra = "GAS" | "MKT" | "PRK";
export type Tier = "A" | "B" | "C" | "D" | "E" | "F";

export type ExposureRow = {
  site_id: string;
  infra: Infra;
  district: string;
  tier: Tier;
  industry: string;
  brand: string;
  hour: string; // "00".."23"
  exposures: number;
  attention_avg: number;
  dwell_avg: number;
  verified_views: number;
  qr_views: number;
};

export type TapRow = {
  site_id: string;
  infra: Infra;
  district: string;
  tier: Tier;
  industry: string;
  brand: string;
  type: string;
  taps: number;
  form_completed: number;
};

export type SiteRow = {
  site_id: string;
  infra: Infra;
  brand_or_format_or_op: string;
  district: string;
  tier: Tier;
  lat: number;
  lon: number;
  screens: number;
  pumps_or_levels_or_cams: number;
  live_since: string;
};

export type DailyRow = {
  infra: Infra;
  sites: number;
  exposures: number;
  verified_views: number;
  taps: number;
  ctr_pct: number;
};

export type VegaSpec = Record<string, unknown> & { $schema?: string };

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
};

export type StreamEvent =
  | { kind: "message.delta"; text: string }
  | { kind: "message.completed"; text: string }
  | { kind: "tool.chart"; spec: VegaSpec; title?: string }
  | { kind: "thread"; threadId: string }
  | { kind: "done" }
  | { kind: "error"; message: string };
