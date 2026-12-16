"use client";

import { useMemo, useRef } from "react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Suggestions,
  Tools,
  WebSpeechDictationAdapter,
  type DictationAdapter,
} from "@assistant-ui/react";
import { useChatRuntime, AssistantChatTransport } from "@assistant-ui/ai-sdk";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { ThreadListSidebar } from "@/components/assistant-ui/elements/threadlist-sidebar.aui";
import { DictationControls } from "@/components/assistant-ui/dictation-controls";
import { LanguageSelect } from "@/components/i18n/language-select";
import { ModelPicker, useModelChoice } from "@/components/model-picker";
import { useUiContext } from "@/components/tools/drilldown/ui-context";
import { useI18n } from "@/components/i18n/locale-provider";
import { toolkit } from "@/components/tools/toolkit";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

// keeps the latest value without recreating the chat runtime on every language change
const useLatest = <T,>(value: T) => {
  const ref = useRef(value);
  ref.current = value;
  return ref;
};

// The browser's own speech-to-text (Chrome, Edge, Safari), in the selected language.
// Firefox doesn't have the API, so the mic button is hidden.
const useDictationAdapter = (language: string) => {
  const languageRef = useLatest(language);
  return useMemo<DictationAdapter | undefined>(
    () =>
      typeof window !== "undefined" && WebSpeechDictationAdapter.isSupported()
        ? {
            listen: () =>
              new WebSpeechDictationAdapter({
                language: languageRef.current,
                continuous: false,
                interimResults: true,
              }).listen(),
          }
        : undefined,
    [languageRef],
  );
};

export const Assistant = () => {
  const { locale, t } = useI18n();
  const localeRef = useLatest(locale);
  const dictation = useDictationAdapter(t.meta.speech);

  // every message carries the current locale: the model answers and titles charts in it
  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        // the clicks (drill-downs) travel with the next message: follow-ups know what is on screen
        body: () => ({
          locale: localeRef.current,
          uiContext: useUiContext.getState().entries,
          // the model picked in the composer (the server validates it against config.ts)
          model: useModelChoice.getState().model,
        }),
      }),
    [localeRef],
  );
  const runtime = useChatRuntime({ transport, adapters: { dictation } });
  const config = AuiConfig({
    tools: Tools({ toolkit }),
    suggestions: Suggestions(t.suggestions),
  });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <SidebarProvider>
        <div className="flex h-dvh w-full pr-0.5">
          <ThreadListSidebar />
          <SidebarInset>
            <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
              <SidebarTrigger />
              <Separator orientation="vertical" className="mr-2 h-4" />
              <h1 className="text-sm font-medium">🎮 {t.header.title}</h1>
              <div className="ml-auto flex items-center gap-1">
                <LanguageSelect />
                <ThemeToggle />
              </div>
            </header>
            <div className="flex-1 overflow-hidden">
              <Thread
                components={{
                  ComposerExtra: DictationControls,
                  ComposerModel: ModelPicker,
                }}
              />
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </AssistantRuntimeProvider>
  );
};
