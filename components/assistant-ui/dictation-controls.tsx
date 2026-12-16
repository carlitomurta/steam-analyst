"use client";

import { XIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useAutoSendDictation } from "@/hooks/use-auto-send-dictation";
import { useI18n } from "@/components/i18n/locale-provider";

// Shown next to the microphone while recording: discards the audio without sending
export const DictationControls = () => {
  const { isDictating, discard } = useAutoSendDictation();
  const { t } = useI18n();
  if (!isDictating) return null;

  return (
    <TooltipIconButton
      tooltip={t.thread.discardRecording}
      side="bottom"
      type="button"
      variant="ghost"
      size="icon"
      onClick={discard}
      className="text-muted-foreground hover:text-destructive size-7 rounded-full"
      aria-label={t.thread.discardRecording}
    >
      <XIcon className="size-4" />
    </TooltipIconButton>
  );
};
