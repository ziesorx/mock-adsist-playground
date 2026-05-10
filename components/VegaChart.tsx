"use client";

import { useEffect, useRef } from "react";
import embed, { type VisualizationSpec } from "vega-embed";
import type { VegaSpec } from "@/lib/types";

type Props = {
  spec: VegaSpec;
  className?: string;
};

export function VegaChart({ spec, className }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    let cancelled = false;
    let viewInstance: Awaited<ReturnType<typeof embed>>["view"] | null = null;

    const normalized =
      spec &&
      typeof spec === "object" &&
      typeof (spec as { $schema?: string }).$schema === "string"
        ? {
            ...spec,
            $schema: (spec as { $schema: string }).$schema.replace(
              "/vega-lite/v5.json",
              "/vega-lite/v6.json",
            ),
          }
        : spec;

    embed(ref.current, normalized as VisualizationSpec, {
      actions: false,
      renderer: "canvas",
    })
      .then(({ view }) => {
        if (cancelled) {
          view.finalize();
          return;
        }
        viewInstance = view;
      })
      .catch(() => {
        if (ref.current && !cancelled) {
          ref.current.textContent = "Chart render failed.";
        }
      });

    return () => {
      cancelled = true;
      viewInstance?.finalize();
    };
  }, [spec]);

  return <div ref={ref} className={className} />;
}
