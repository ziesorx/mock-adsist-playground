"use client";

import Link from "next/link";
import { ArrowLeft, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChatStore } from "@/store/chat-store";
import { VegaChart } from "./VegaChart";

export function ExploreFeed() {
  const aiCharts = useChatStore((s) => s.aiCharts);
  const clearAiCharts = useChatStore((s) => s.clearAiCharts);
  const setPanelOpen = useChatStore((s) => s.setPanelOpen);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8 lg:px-10">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            AI chart feed
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Charts the adsist agent generated this session. Newest on top.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPanelOpen(true)}
          >
            <Sparkles className="size-3.5" />
            Ask
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearAiCharts}
            disabled={aiCharts.length === 0}
          >
            <Trash2 className="size-3.5" />
            Clear
          </Button>
        </div>
      </header>

      {aiCharts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Sparkles className="size-6 text-muted-foreground" />
            <div className="text-sm text-muted-foreground">
              No AI charts yet. Open the chat and ask a question like{" "}
              <span className="font-medium text-foreground">
                &ldquo;Top 5 brands by exposures&rdquo;
              </span>
              .
            </div>
            <Button
              size="sm"
              className="mt-2"
              onClick={() => setPanelOpen(true)}
            >
              <Sparkles className="size-3.5" />
              Open chat
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {aiCharts.map((chart) => (
            <Card key={chart.id} className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {(chart.spec.title as string) ?? "Agent chart"}
                </CardTitle>
                <span className="text-[11px] text-muted-foreground">
                  {new Date(chart.createdAt).toLocaleTimeString()}
                </span>
              </CardHeader>
              <CardContent>
                <VegaChart
                  spec={{ ...chart.spec, title: undefined }}
                  className="w-full"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
