"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, RotateCcw } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useChatStore } from "@/store/chat-store";
import { MessageBubble } from "./MessageBubble";

const SUGGESTIONS = [
  "Top 5 brands by exposures in GAS sites",
  "Industry mix in Watthana district",
  "Hourly exposure trend across the day",
  "Profile brand AIS",
];

export function ChatPanel() {
  const panelOpen = useChatStore((s) => s.panelOpen);
  const setPanelOpen = useChatStore((s) => s.setPanelOpen);
  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const send = useChatStore((s) => s.send);
  const resetThread = useChatStore((s) => s.resetThread);
  const threadId = useChatStore((s) => s.threadId);

  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, panelOpen]);

  const submit = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    await send(text);
  };

  return (
    <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
      <SheetContent
        side="right"
        className="flex w-full max-w-md flex-col p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-primary" />
                Adsist analyst
              </SheetTitle>
              <SheetDescription className="mt-0.5 text-xs">
                Powered by watsonx Orchestrate
              </SheetDescription>
            </div>
            {threadId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetThread}
                disabled={isStreaming}
                className="h-8 gap-1.5 text-xs"
              >
                <RotateCcw className="size-3.5" />
                New thread
              </Button>
            )}
          </div>
        </SheetHeader>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-3">
            {messages.length === 0 ? (
              <div className="pt-8 text-center">
                <div className="text-sm text-muted-foreground">
                  Ask about exposures, brands, attention, taps.
                </div>
                <div className="mt-6 flex flex-col gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-left text-xs text-foreground transition hover:border-primary/40 hover:bg-muted"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  streaming={
                    isStreaming &&
                    i === messages.length - 1 &&
                    m.role === "assistant"
                  }
                />
              ))
            )}
            {isStreaming && (
              <div className="pl-1">
                <Badge
                  variant="secondary"
                  className="h-5 text-[10px] font-normal"
                >
                  streaming…
                </Badge>
              </div>
            )}
          </div>
        </div>

        <SheetFooter className="border-t border-border/60 px-4 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex w-full gap-2"
          >
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              placeholder="Ask about brands, exposures, attention…"
              disabled={isStreaming}
              className="min-h-[40px] flex-1 resize-none"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!draft.trim() || isStreaming}
            >
              <Send className="size-4" />
            </Button>
          </form>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
