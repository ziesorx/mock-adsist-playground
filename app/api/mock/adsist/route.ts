import { NextResponse } from "next/server";
import {
  loadDailySummary,
  loadExposures,
  loadSites,
  loadTaps,
} from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [exposures, taps, sites, daily] = await Promise.all([
      loadExposures(),
      loadTaps(),
      loadSites(),
      loadDailySummary(),
    ]);
    return NextResponse.json(
      { exposures, taps, sites, daily },
      { headers: { "Cache-Control": "public, max-age=30" } },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load adsist mock data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
