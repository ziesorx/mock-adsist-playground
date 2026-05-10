import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadExposures, loadTaps } from "@/lib/csv";
import {
  attentionAvg,
  canonicalCharts,
  ctrPct,
  exposuresByInfra,
  hourlyTrend,
  industryMix,
  topBrands,
  totalExposures,
  totalTaps,
} from "@/lib/kpis";
import { VegaChart } from "./VegaChart";

function formatCompact(n: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
}

export async function LandingDashboard() {
  let exp;
  let taps;
  try {
    [exp, taps] = await Promise.all([loadExposures(), loadTaps()]);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return (
      <section className="mx-auto max-w-3xl pt-24 text-center">
        <h1 className="text-2xl font-semibold">Mock data missing</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Run <code>bun run seed</code> from the repo root to materialize the
          adsist rollups.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          Loader said: {message}
        </p>
      </section>
    );
  }

  const exposures = totalExposures(exp);
  const tapsTotal = totalTaps(taps);
  const ctr = ctrPct(exp, taps);
  const attention = attentionAvg(exp);

  const charts = JSON.parse(
    JSON.stringify([
      canonicalCharts.topBrands(topBrands(exp, 10)),
      canonicalCharts.exposuresByInfra(exposuresByInfra(exp)),
      canonicalCharts.industryMix(industryMix(exp)),
      canonicalCharts.hourlyTrend(hourlyTrend(exp)),
    ]),
  ) as ReturnType<(typeof canonicalCharts)[keyof typeof canonicalCharts]>[];

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8 lg:px-10">
      <header className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Adsist DOOH · 1-day baseline
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Adsist Ad-Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bangkok DOOH network — exposures, attention, and engagement across
            155 sites. Ask the agent for any cut.
          </p>
        </div>
        <Link
          href="/explore"
          className="inline-flex items-center gap-1 self-start rounded-md border border-border/70 bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-muted sm:self-auto"
        >
          AI chart feed
          <ArrowUpRight className="size-3.5" />
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiTile label="Exposures" value={formatCompact(exposures)} />
        <KpiTile label="Taps" value={formatCompact(tapsTotal)} />
        <KpiTile label="CTR" value={`${ctr.toFixed(2)}%`} />
        <KpiTile label="Avg attention" value={attention.toFixed(2)} />
      </section>

      <section className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {charts.map((spec, i) => (
          <Card key={i} className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {(spec.title as string) ?? "Chart"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <VegaChart
                spec={{ ...spec, title: undefined }}
                className="w-full"
              />
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}

function KpiTile({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="py-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="mt-1.5 text-2xl font-semibold tracking-tight">
          {value}
        </div>
      </CardContent>
    </Card>
  );
}
