"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChatStore } from "@/store/chat-store";
import { ChatPanel } from "./ChatPanel";

export function ChatBubble() {
  const router = useRouter();
  const pathname = usePathname();
  const setPanelOpen = useChatStore((s) => s.setPanelOpen);
  const pendingNavigation = useChatStore((s) => s.pendingNavigation);

  useEffect(() => {
    if (!pendingNavigation) return;
    const { consumePendingNavigation } = useChatStore.getState();
    if (pathname === "/explore") {
      consumePendingNavigation();
      return;
    }
    if (consumePendingNavigation()) {
      router.push("/explore");
    }
  }, [pendingNavigation, pathname, router]);

  return (
    <>
      <Button
        size="icon"
        onClick={() => setPanelOpen(true)}
        aria-label="Open adsist chat"
        className="fixed right-6 bottom-6 z-50 size-14 rounded-full shadow-lg transition hover:scale-[1.04]"
      >
        <MessageSquarePlus className="size-6" />
      </Button>
      <ChatPanel />
    </>
  );
}
