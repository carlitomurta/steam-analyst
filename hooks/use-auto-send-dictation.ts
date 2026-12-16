"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useCallback, useEffect, useRef } from "react";

// Microphone: when the browser detects the end of speech, it sends automatically.
// "Discard" stops dictation and clears the text without sending anything.
export const useAutoSendDictation = () => {
  const aui = useAui();
  const isDictating = useAuiState((s) => s.composer.dictation != null);
  const wasDictating = useRef(false);
  const discarded = useRef(false);

  useEffect(() => {
    const finished = wasDictating.current && !isDictating;
    wasDictating.current = isDictating;
    if (!finished) return;

    if (discarded.current) {
      discarded.current = false;
      aui.composer().setText("");
      return;
    }
    if (aui.composer().getState().text.trim()) aui.composer().send();
  }, [isDictating, aui]);

  const discard = useCallback(() => {
    discarded.current = true;
    aui.composer().stopDictation();
  }, [aui]);

  return { isDictating, discard };
};
