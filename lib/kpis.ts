import type { ExposureRow, TapRow, VegaSpec } from "./types";

const vegaBase = (title: string, data: unknown[]): Partial<VegaSpec> => ({
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  title,
  data: { values: data },
  width: "container",
  height: 260,
});

export function totalExposures(rows: ExposureRow[]): number {
  return rows.reduce((s, r) => s + (r.exposures || 0), 0);
}

export function totalVerified(rows: ExposureRow[]): number {
  return rows.reduce((s, r) => s + (r.verified_views || 0), 0);
}

export function totalTaps(rows: TapRow[]): number {
  return rows.reduce((s, r) => s + (r.taps || 0), 0);
}

export function ctrPct(exp: ExposureRow[], taps: TapRow[]): number {
  const e = totalExposures(exp);
  const t = totalTaps(taps);
  if (e === 0) return 0;
  return (100 * t) / e;
}

export function attentionAvg(rows: ExposureRow[]): number {
  let weighted = 0;
  let weight = 0;
  for (const r of rows) {
    const w = r.exposures || 0;
    if (w > 0) {
      weighted += (r.attention_avg || 0) * w;
      weight += w;
    }
  }
  return weight === 0 ? 0 : weighted / weight;
}

export function topBrands(
  rows: ExposureRow[],
  n = 10,
): { brand: string; exposures: number }[] {
  const totals = new Map<string, number>();
  for (const r of rows)
    totals.set(r.brand, (totals.get(r.brand) ?? 0) + (r.exposures || 0));
  return Array.from(totals.entries())
    .map(([brand, exposures]) => ({ brand, exposures }))
    .sort((a, b) => b.exposures - a.exposures)
    .slice(0, n);
}

export function exposuresByInfra(
  rows: ExposureRow[],
): { infra: string; exposures: number }[] {
  const totals = new Map<string, number>();
  for (const r of rows)
    totals.set(r.infra, (totals.get(r.infra) ?? 0) + (r.exposures || 0));
  return Array.from(totals.entries())
    .map(([infra, exposures]) => ({ infra, exposures }))
    .sort((a, b) => b.exposures - a.exposures);
}

export function industryMix(
  rows: ExposureRow[],
): { industry: string; exposures: number }[] {
  const totals = new Map<string, number>();
  for (const r of rows)
    totals.set(r.industry, (totals.get(r.industry) ?? 0) + (r.exposures || 0));
  return Array.from(totals.entries())
    .map(([industry, exposures]) => ({ industry, exposures }))
    .sort((a, b) => b.exposures - a.exposures);
}

export function hourlyTrend(
  rows: ExposureRow[],
): { hour: string; exposures: number }[] {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const h = r.hour || "";
    if (!h) continue;
    totals.set(h, (totals.get(h) ?? 0) + (r.exposures || 0));
  }
  return Array.from(totals.entries())
    .map(([hour, exposures]) => ({ hour, exposures }))
    .sort((a, b) => a.hour.localeCompare(b.hour));
}

export function tierMix(
  rows: ExposureRow[],
): { tier: string; exposures: number }[] {
  const totals = new Map<string, number>();
  for (const r of rows)
    totals.set(r.tier, (totals.get(r.tier) ?? 0) + (r.exposures || 0));
  return Array.from(totals.entries())
    .map(([tier, exposures]) => ({ tier, exposures }))
    .sort((a, b) => a.tier.localeCompare(b.tier));
}

export const canonicalCharts = {
  topBrands: (data: ReturnType<typeof topBrands>): VegaSpec => ({
    ...vegaBase("Top 10 brands by exposures", data),
    mark: { type: "bar", tooltip: true, cornerRadiusEnd: 2 },
    encoding: {
      y: { field: "brand", type: "nominal", sort: "-x", title: null },
      x: {
        field: "exposures",
        type: "quantitative",
        title: "Exposures",
        axis: { format: "~s" },
      },
      color: {
        field: "exposures",
        type: "quantitative",
        legend: null,
        scale: { scheme: "blues" },
      },
    },
  }),

  exposuresByInfra: (data: ReturnType<typeof exposuresByInfra>): VegaSpec => ({
    ...vegaBase("Exposures by infra", data),
    mark: { type: "arc", tooltip: true, innerRadius: 60 },
    encoding: {
      theta: { field: "exposures", type: "quantitative", stack: true },
      color: {
        field: "infra",
        type: "nominal",
        scale: { scheme: "tableau10" },
      },
    },
    view: { stroke: null },
  }),

  industryMix: (data: ReturnType<typeof industryMix>): VegaSpec => ({
    ...vegaBase("Industry mix (exposures)", data),
    mark: { type: "bar", tooltip: true, cornerRadiusEnd: 2 },
    encoding: {
      x: { field: "industry", type: "nominal", title: null, sort: "-y" },
      y: {
        field: "exposures",
        type: "quantitative",
        title: "Exposures",
        axis: { format: "~s" },
      },
      color: {
        field: "industry",
        type: "nominal",
        scale: { scheme: "set2" },
        legend: null,
      },
    },
  }),

  hourlyTrend: (data: ReturnType<typeof hourlyTrend>): VegaSpec => ({
    ...vegaBase("Hourly exposure trend", data),
    mark: { type: "line", tooltip: true, point: true, interpolate: "monotone" },
    encoding: {
      x: { field: "hour", type: "ordinal", title: "Hour of day" },
      y: {
        field: "exposures",
        type: "quantitative",
        title: "Exposures",
        axis: { format: "~s" },
      },
    },
  }),
};
