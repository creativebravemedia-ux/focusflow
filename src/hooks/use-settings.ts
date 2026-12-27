"use client";

import { createContext, useContext } from "react";
import type { UserSettings } from "@/types";

export const SettingsContext = createContext<UserSettings | null>(null);

export function useSettings(): UserSettings {
  const settings = useContext(SettingsContext);
  if (!settings) throw new Error("useSettings must be used inside DatabaseGate.");
  return settings;
}
