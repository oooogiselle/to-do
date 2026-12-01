"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSendAssistant } from "@tt/client";

type AssistantContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  /** The open chat: an id, or `null` for a new chat. */
  chatId: string | null;
  /** Opens a saved chat. */
  openChat: (chatId: string) => void;
  /** Starts a new chat; nothing is saved until the first message. */
  newChat: () => void;
  /** Sends a message to the open chat. */
  sendMessage: (text: string) => void;
  /** Asks again for the open chat's failed reply. */
  retry: () => void;
  /** Opens the panel and sends a message in a new chat, optionally about one task. */
  ask: (text: string, opts?: { taskId?: string | null }) => void;
  /** The one send mutation, so the panel shows errors from "Ask tt." buttons too. */
  send: ReturnType<typeof useSendAssistant>;
};

const AssistantContext = createContext<AssistantContextValue | null>(null);

/** Ask tt.'s open state, the open chat, and the ⌘J shortcut, for the panel and the "Ask tt." buttons. */
export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const chatIdRef = useRef(chatId);
  const openRef = useRef(open);
  useEffect(() => {
    chatIdRef.current = chatId;
    openRef.current = open;
  });
  const send = useSendAssistant();

  const { mutate, reset } = send;
  const switchTo = useCallback(
    (id: string | null) => {
      if (id !== chatIdRef.current) reset();
      setChatId(id);
    },
    [reset],
  );

  // Every open starts a new chat; saved chats are a click away in the history.
  const toggle = useCallback(() => {
    if (openRef.current) return setOpen(false);
    switchTo(null);
    setOpen(true);
  }, [switchTo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
  const openChat = useCallback((id: string) => switchTo(id), [switchTo]);
  const newChat = useCallback(() => switchTo(null), [switchTo]);

  const sendTo = useCallback(
    (target: string | null, text: string, focusTaskId: string | null = null) => {
      mutate(
        { chatId: target, text, focusTaskId },
        {
          // A new chat gets its id from the server; follow it unless another chat was opened since.
          onSuccess: (messages) => {
            const id = messages[0]?.chat_id;
            if (target === null && id && chatIdRef.current === null) setChatId(id);
          },
        },
      );
    },
    [mutate],
  );

  const sendMessage = useCallback((text: string) => sendTo(chatIdRef.current ?? null, text), [sendTo]);
  const retry = useCallback(() => {
    const id = chatIdRef.current;
    if (id) mutate({ chatId: id, retry: true });
  }, [mutate]);
  const ask = useCallback(
    (text: string, opts?: { taskId?: string | null }) => {
      setOpen(true);
      switchTo(null);
      sendTo(null, text, opts?.taskId ?? null);
    },
    [switchTo, sendTo],
  );

  const value = useMemo(
    () => ({ open, setOpen, toggle, chatId, openChat, newChat, sendMessage, retry, ask, send }),
    [open, toggle, chatId, openChat, newChat, sendMessage, retry, ask, send],
  );
  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant(): AssistantContextValue {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used inside AssistantProvider");
  return ctx;
}
