import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "csv-parse/sync";
import type { DailyRow, ExposureRow, SiteRow, TapRow } from "./types";

type Loader<T> = { rows: T[]; len: number } | null;

let expCache: Loader<ExposureRow> = null;
let tapCache: Loader<TapRow> = null;
let siteCache: Loader<SiteRow> = null;
let dailyCache: Loader<DailyRow> = null;

const mockPath = (file: string) =>
  path.join(process.cwd(), "public", "mock", file);

async function readCsv<T>(
  file: string,
  cache: Loader<T>,
  setCache: (c: Loader<T>) => void,
  coerce: (record: Record<string, string>) => T,
): Promise<T[]> {
  const raw = await readFile(mockPath(file), "utf-8");
  if (cache && cache.len === raw.length) return cache.rows;
  const records: Record<string, string>[] = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  const rows = records.map(coerce);
  setCache({ rows, len: raw.length });
  return rows;
}

const num = (v: string) => (v === "" ? 0 : Number(v));
const intish = (v: string) => (v === "" ? 0 : Math.round(Number(v)));

export async function loadExposures(): Promise<ExposureRow[]> {
  return readCsv<ExposureRow>(
    "exposures_rollup.csv",
    expCache,
    (c) => (expCache = c),
    (r) =>
      ({
        site_id: r.site_id,
        infra: r.infra as ExposureRow["infra"],
        district: r.district,
        tier: r.tier as ExposureRow["tier"],
        industry: r.industry,
        brand: r.brand,
        hour: r.hour,
        exposures: intish(r.exposures),
        attention_avg: num(r.attention_avg),
        dwell_avg: num(r.dwell_avg),
        verified_views: intish(r.verified_views),
        qr_views: intish(r.qr_views),
      }) satisfies ExposureRow,
  );
}

export async function loadTaps(): Promise<TapRow[]> {
  return readCsv<TapRow>(
    "taps_rollup.csv",
    tapCache,
    (c) => (tapCache = c),
    (r) =>
      ({
        site_id: r.site_id,
        infra: r.infra as TapRow["infra"],
        district: r.district,
        tier: r.tier as TapRow["tier"],
        industry: r.industry,
        brand: r.brand,
        type: r.type,
        taps: intish(r.taps),
        form_completed: intish(r.form_completed),
      }) satisfies TapRow,
  );
}

export async function loadSites(): Promise<SiteRow[]> {
  return readCsv<SiteRow>(
    "sites.csv",
    siteCache,
    (c) => (siteCache = c),
    (r) =>
      ({
        site_id: r.site_id,
        infra: r.infra as SiteRow["infra"],
        brand_or_format_or_op: r.brand_or_format_or_op,
        district: r.district,
        tier: r.tier as SiteRow["tier"],
        lat: num(r.lat),
        lon: num(r.lon),
        screens: intish(r.screens),
        pumps_or_levels_or_cams: intish(r.pumps_or_levels_or_cams),
        live_since: r.live_since,
      }) satisfies SiteRow,
  );
}

export async function loadDailySummary(): Promise<DailyRow[]> {
  return readCsv<DailyRow>(
    "daily_summary.csv",
    dailyCache,
    (c) => (dailyCache = c),
    (r) =>
      ({
        infra: r.infra as DailyRow["infra"],
        sites: intish(r.sites),
        exposures: intish(r.exposures),
        verified_views: intish(r.verified_views),
        taps: intish(r.taps),
        ctr_pct: num(r.ctr_pct),
      }) satisfies DailyRow,
  );
}
