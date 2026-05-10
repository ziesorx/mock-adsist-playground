import type { StreamEvent, VegaSpec } from "./types";

// Parses Orchestrate SSE frames into StreamEvent records the UI can consume.
// Orchestrate RunEvent shape: { id, event: EventType, data: object }.
// We care about:
//   * message.delta / message.completed  → assistant text stream
//   * run.step.completed                 → tool responses; harvest Vega specs
//   * done / error                       → terminators
// Unknown events are dropped.

export async function* parseOrchestrateStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const state: FrameState = {
    accumulatedText: new Map(),
    emittedChartKeys: new Set(),
  };

  // Orchestrate emits line-delimited JSON envelopes: each `\n`-terminated line
  // is a full `{id,event,data}` object. We also fall back to SSE framing
  // (`event:`/`data:` + blank-line separator) if we ever see those prefixes.
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIdx: number;
    while ((newlineIdx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newlineIdx);
      buffer = buffer.slice(newlineIdx + 1);
      for (const ev of parseLine(line, state)) yield ev;
    }
  }

  const tail = buffer.trim();
  if (tail) {
    for (const ev of parseLine(tail, state)) yield ev;
  }

  yield { kind: "done" };
}

function parseLine(raw: string, state: FrameState): StreamEvent[] {
  const line = raw.trim();
  if (!line) return [];

  // NDJSON envelope: `{"id":"...","event":"...","data":{...}}`
  if (line.startsWith("{")) {
    try {
      const envelope = JSON.parse(line) as {
        event?: string;
        data?: unknown;
      };
      return dispatchEnvelope(
        envelope.event ?? "",
        envelope.data ?? envelope,
        state,
      );
    } catch {
      return [];
    }
  }

  // SSE `data:` line — treat each as a full frame (upstream emits one event per
  // record; we don't accumulate multi-line `data:` since Orchestrate doesn't).
  if (line.startsWith("data:")) {
    const payloadStr = line.slice(5).trim();
    if (!payloadStr || payloadStr === "[DONE]") return [];
    try {
      const envelope = JSON.parse(payloadStr) as {
        event?: string;
        data?: unknown;
      };
      return dispatchEnvelope(
        envelope.event ?? "",
        envelope.data ?? envelope,
        state,
      );
    } catch {
      return [];
    }
  }

  // `event:` lines without accompanying `data:` carry no payload; ignore.
  return [];
}

type FrameState = {
  // Per run_id: total text emitted so far. Used to suppress `message.created`
  // duplication when deltas already covered the whole message.
  accumulatedText: Map<string, number>;
  // Fingerprints of Vega specs already emitted this run, so
  // message.created's step_history doesn't re-emit charts already surfaced
  // via run.step.delta.
  emittedChartKeys: Set<string>;
};

function dispatchEnvelope(
  evt: string,
  data: unknown,
  state: FrameState,
): StreamEvent[] {
  const runId = extractRunId(data) ?? "";
  const out: StreamEvent[] = [];

  if (evt === "message.delta") {
    const text = extractText(data);
    if (text) {
      state.accumulatedText.set(
        runId,
        (state.accumulatedText.get(runId) ?? 0) + text.length,
      );
      out.push({ kind: "message.delta", text });
    }
    pushChartIfNew(out, state, extractChartSpec(data));
  } else if (evt === "message.created") {
    // Final assembled message. If deltas already delivered text, skip to avoid
    // duplication; otherwise emit full text as a single delta.
    const already = state.accumulatedText.get(runId) ?? 0;
    const text = extractText(data);
    if (text && already === 0) {
      out.push({ kind: "message.delta", text });
    }
    pushChartIfNew(out, state, extractChartSpec(data));
  } else if (evt === "message.completed") {
    const text = extractText(data);
    out.push({ kind: "message.completed", text: text ?? "" });
  } else if (evt === "run.step.completed" || evt === "run.step.delta") {
    pushChartIfNew(out, state, extractChartSpec(data));
  } else if (evt === "run.started") {
    const threadId = extractThreadId(data);
    if (threadId) out.push({ kind: "thread", threadId });
  } else if (evt === "error" || evt === "run.failed") {
    out.push({
      kind: "error",
      message: extractErrorMessage(data) ?? "Orchestrate error",
    });
  } else if (evt === "done" || evt === "run.completed") {
    out.push({ kind: "done" });
  }

  return out;
}

function extractText(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.delta === "string") return d.delta;
  if (typeof d.text === "string") return d.text;
  if (typeof d.content === "string") return d.content;
  if (Array.isArray(d.content)) {
    const joined = joinTextItems(d.content);
    if (joined) return joined;
  }
  // Orchestrate message.delta: { delta: { role, content: [{response_type,text}] } }
  if (d.delta && typeof d.delta === "object" && !Array.isArray(d.delta)) {
    const inner = d.delta as Record<string, unknown>;
    if (typeof inner.text === "string") return inner.text;
    if (Array.isArray(inner.content)) {
      const joined = joinTextItems(inner.content);
      if (joined) return joined;
    }
  }
  // Orchestrate message.created: { message: { content: [{response_type,text}] } }
  const message = d.message as Record<string, unknown> | undefined;
  if (message) {
    if (typeof message.content === "string") return message.content;
    if (Array.isArray(message.content)) {
      const joined = joinTextItems(message.content);
      if (joined) return joined;
    }
  }
  return null;
}

function joinTextItems(items: unknown[]): string {
  return items
    .map((c) => {
      if (typeof c === "string") return c;
      if (!c || typeof c !== "object") return "";
      const item = c as { text?: string; response_type?: string };
      if (item.response_type && item.response_type !== "text") return "";
      return item.text ?? "";
    })
    .filter(Boolean)
    .join("");
}

function pushChartIfNew(
  out: StreamEvent[],
  state: FrameState,
  spec: VegaSpec | null,
): void {
  if (!spec) return;
  const key = chartKey(spec);
  if (state.emittedChartKeys.has(key)) return;
  state.emittedChartKeys.add(key);
  out.push({ kind: "tool.chart", spec });
}

function chartKey(spec: VegaSpec): string {
  // Cheap structural fingerprint: title + data values length + first value.
  // Robust to object-key reordering between run.step.delta and message.created.
  const title =
    typeof (spec as { title?: unknown }).title === "string"
      ? (spec as { title: string }).title
      : "";
  const dataValues = (spec as { data?: { values?: unknown[] } }).data?.values;
  const len = Array.isArray(dataValues) ? dataValues.length : 0;
  const first =
    Array.isArray(dataValues) && dataValues.length
      ? JSON.stringify(dataValues[0])
      : "";
  return `${title}::${len}::${first}`;
}

function extractRunId(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.run_id === "string") return d.run_id;
  const run = d.run as Record<string, unknown> | undefined;
  if (run && typeof run.id === "string") return run.id;
  return null;
}

function extractChartSpec(data: unknown): VegaSpec | null {
  if (!data || typeof data !== "object") return null;
  const stack: unknown[] = [data];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    // Tool responses often embed the spec as a JSON-encoded string in
    // `content` — parse and recurse so the deep walk can spot it.
    if (typeof node === "string") {
      const trimmed = node.trim();
      if (trimmed.startsWith("{") && trimmed.includes("vega")) {
        try {
          stack.push(JSON.parse(trimmed));
        } catch {
          /* not JSON — skip */
        }
      }
      continue;
    }
    if (typeof node !== "object") continue;
    const rec = node as Record<string, unknown>;
    if (
      typeof rec["$schema"] === "string" &&
      String(rec["$schema"]).includes("vega")
    ) {
      return rec as VegaSpec;
    }
    for (const v of Object.values(rec)) {
      if (v && (typeof v === "object" || typeof v === "string")) stack.push(v);
    }
  }
  return null;
}

function extractThreadId(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.thread_id === "string") return d.thread_id;
  const thread = d.thread as Record<string, unknown> | undefined;
  if (thread && typeof thread.id === "string") return thread.id;
  return null;
}

function extractErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.message === "string") return d.message;
  if (typeof d.error === "string") return d.error;
  return null;
}
