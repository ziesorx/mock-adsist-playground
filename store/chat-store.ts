import { create } from "zustand";
import type { ChatMessage, VegaSpec } from "@/lib/types";
import { parseOrchestrateStream } from "@/lib/stream-parser";

type AiChart = {
  id: string;
  spec: VegaSpec;
  createdAt: number;
  promptId: string;
};

type ChatStore = {
  threadId: string | null;
  messages: ChatMessage[];
  aiCharts: AiChart[];
  isStreaming: boolean;
  panelOpen: boolean;
  pendingNavigation: boolean;
  send: (text: string) => Promise<void>;
  clearAiCharts: () => void;
  setPanelOpen: (open: boolean) => void;
  consumePendingNavigation: () => boolean;
  resetThread: () => void;
};

function cryptoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return Math.random().toString(36).slice(2);
}

export const useChatStore = create<ChatStore>((set, get) => ({
  threadId: null,
  messages: [],
  aiCharts: [],
  isStreaming: false,
  panelOpen: false,
  pendingNavigation: false,

  setPanelOpen: (open) => set({ panelOpen: open }),
  clearAiCharts: () => set({ aiCharts: [] }),
  consumePendingNavigation: () => {
    const pending = get().pendingNavigation;
    if (pending) set({ pendingNavigation: false });
    return pending;
  },
  resetThread: () => set({ threadId: null, messages: [], aiCharts: [] }),

  send: async (text: string) => {
    const prompt = text.trim();
    if (!prompt || get().isStreaming) return;

    const userMsg: ChatMessage = {
      id: cryptoId(),
      role: "user",
      content: prompt,
      createdAt: Date.now(),
    };
    const assistantMsg: ChatMessage = {
      id: cryptoId(),
      role: "assistant",
      content: "",
      createdAt: Date.now(),
    };

    set((state) => ({
      messages: [...state.messages, userMsg, assistantMsg],
      isStreaming: true,
    }));

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt, thread_id: get().threadId }),
      });

      if (!response.ok || !response.body) {
        const detail = await response.text().catch(() => "");
        throw new Error(detail || `Chat request failed (${response.status})`);
      }

      for await (const event of parseOrchestrateStream(response.body)) {
        if (event.kind === "message.delta") {
          appendAssistantText(set, assistantMsg.id, event.text);
        } else if (event.kind === "message.completed" && event.text) {
          replaceAssistantText(set, assistantMsg.id, event.text);
        } else if (event.kind === "tool.chart") {
          pushChart(set, event.spec, assistantMsg.id);
        } else if (event.kind === "thread") {
          set({ threadId: event.threadId });
        } else if (event.kind === "error") {
          appendAssistantText(set, assistantMsg.id, `\n\n⚠︎ ${event.message}`);
        } else if (event.kind === "done") {
          break;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed";
      appendAssistantText(set, assistantMsg.id, `\n\n⚠︎ ${message}`);
    } finally {
      set({ isStreaming: false });
    }
  },
}));

type SetFn = (
  partial: Partial<ChatStore> | ((state: ChatStore) => Partial<ChatStore>),
) => void;

function appendAssistantText(set: SetFn, id: string, text: string) {
  set((state) => ({
    messages: state.messages.map((m) =>
      m.id === id ? { ...m, content: m.content + text } : m,
    ),
  }));
}

function replaceAssistantText(set: SetFn, id: string, text: string) {
  set((state) => ({
    messages: state.messages.map((m) =>
      m.id === id ? { ...m, content: text } : m,
    ),
  }));
}

function pushChart(set: SetFn, spec: VegaSpec, promptId: string) {
  set((state) => ({
    aiCharts: [
      { id: cryptoId(), spec, createdAt: Date.now(), promptId },
      ...state.aiCharts,
    ],
    pendingNavigation: true,
  }));
}
