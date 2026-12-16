"use client";

import { Menu } from "@base-ui/react/menu";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { useI18n } from "@/components/i18n/locale-provider";
import { config } from "@/config.ts";
import { modelLabel } from "@/lib/model-label.ts";

const STORAGE_KEY = "model";
const models = config.llm.models.map(modelLabel);

// The model picked in the composer; it travels with every message (app/assistant.tsx).
// The server puts it first and keeps the others from config.ts as fallback.
export const useModelChoice = create<{
  model: string;
  setModel: (model: string) => void;
}>((set) => ({
  model: config.llm.models[0] ?? "",
  setModel: (model) => {
    set({ model });
    try {
      localStorage.setItem(STORAGE_KEY, model);
    } catch {}
  },
}));

// Like the model picker in Claude / ChatGPT desktop apps, at the bottom of the composer
export const ModelPicker = () => {
  const { t } = useI18n();
  const { model, setModel } = useModelChoice();
  const current = models.find((m) => m.id === model) ?? models[0];

  // the saved choice is read only in the browser, after hydration
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && config.llm.models.includes(saved))
        useModelChoice.setState({ model: saved });
    } catch {}
  }, []);

  if (!current) return null;
  return (
    <Menu.Root>
      <Menu.Trigger
        className="text-muted-foreground hover:text-foreground hover:bg-accent data-[popup-open]:bg-accent data-[popup-open]:text-foreground flex h-7 items-center gap-1 rounded-md px-2 text-sm transition-colors outline-none"
        aria-label={`${t.header.model}: ${current.name}`}
      >
        <span className="text-foreground font-medium">{current.name}</span>
        {current.free && <span>{t.header.free}</span>}
        <ChevronDownIcon className="size-3.5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="top" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="bg-popover text-popover-foreground w-72 rounded-xl border p-1 shadow-lg outline-none">
            <p className="text-muted-foreground px-2 pt-1.5 pb-1 text-xs">
              {t.header.model}
            </p>
            <Menu.RadioGroup value={current.id} onValueChange={setModel}>
              {models.map((m) => (
                <Menu.RadioItem
                  key={m.id}
                  value={m.id}
                  closeOnClick
                  className="data-[highlighted]:bg-accent flex cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none select-none"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {m.name}
                      {m.free && (
                        <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                          {t.header.free}
                        </span>
                      )}
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {m.id}
                    </p>
                  </div>
                  <Menu.RadioItemIndicator>
                    <CheckIcon className="size-4" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <p className="text-muted-foreground mt-1 border-t px-2 pt-1.5 pb-1 text-xs">
              {t.header.fallbackHint}
            </p>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
};
