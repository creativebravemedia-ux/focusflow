"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { attempt } from "@/lib/attempt";
import { updateSettings } from "@/lib/database/settings";

export function ThemeToggle() {
  const toggle = () => {
    const isDark = document.documentElement.classList.contains("dark");
    void attempt(
      () => updateSettings({ theme: isDark ? "light" : "dark" }),
      "Could not save the theme",
    );
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Switch between light and dark">
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
    </Button>
  );
}
