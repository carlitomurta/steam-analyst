"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useI18n } from "@/components/i18n/locale-provider";

// Toggles the .dark class on <html> and remembers the choice (the script in app/layout.tsx reapplies it on load)
const toggleTheme = () => {
  const isDark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("theme", isDark ? "dark" : "light");
  } catch {}
};

export const ThemeToggle = () => {
  const { t } = useI18n();
  return (
    <TooltipIconButton
      tooltip={t.header.theme}
      side="bottom"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className="size-8"
    >
      {/* both icons stay in the DOM and CSS picks one: nothing depends on server state */}
      <SunIcon className="size-4 dark:hidden" />
      <MoonIcon className="hidden size-4 dark:block" />
    </TooltipIconButton>
  );
};
