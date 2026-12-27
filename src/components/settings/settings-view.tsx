"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { DataSettings } from "@/components/settings/data-settings";
import { PageHeader, Section } from "@/components/shared/basics";
import { NumberField } from "@/components/shared/number-field";
import { Segmented } from "@/components/shared/segmented";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useSettings } from "@/hooks/use-settings";
import { attempt } from "@/lib/attempt";
import { updateSettings } from "@/lib/database/settings";
import { notificationState, requestNotifications } from "@/lib/notify";
import { LIMITS, userSettingsSchema } from "@/lib/validation/schemas";
import type { UserSettings } from "@/types";

type NumberKey =
  | "focusMinutes"
  | "shortBreakMinutes"
  | "longBreakMinutes"
  | "longBreakEvery"
  | "dailyGoalMinutes"
  | "weeklyGoalMinutes";

const save = (change: Partial<Omit<UserSettings, "id">>) =>
  void attempt(() => updateSettings(change), "Could not save the setting");

function Row({ children }: { children: ReactNode }) {
  return <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">{children}</div>;
}

function NumberSetting({ name, label }: { name: NumberKey; label: string }) {
  const settings = useSettings();
  return (
    <NumberField
      label={label}
      value={settings[name]}
      schema={userSettingsSchema.shape[name]}
      onSave={(value) => save({ [name]: value })}
    />
  );
}

export function SettingsView() {
  const settings = useSettings();
  const [name, setName] = useState(settings.name);
  const [permission, setPermission] = useState(notificationState);

  async function toggleNotifications(enabled: boolean) {
    if (!enabled) return save({ notifications: false });
    const answer = await requestNotifications();
    setPermission(answer);
    if (answer === "granted") save({ notifications: true });
    else toast("Notifications stay off", { description: "Your browser did not allow them." });
  }

  return (
    <div className="max-w-2xl space-y-10">
      <PageHeader title="Settings" description="Changes are saved as you make them." />

      <Section title="General">
        <div className="space-y-3">
          <Row>
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              autoComplete="given-name"
              maxLength={LIMITS.name}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => name !== settings.name && save({ name })}
              onKeyDown={(event) => event.key === "Enter" && save({ name })}
              className="w-56 pointer-coarse:h-10"
            />
          </Row>
          <Row>
            <span className="font-medium">Theme</span>
            <Segmented
              legend="Theme"
              options={[
                { value: "system", label: "System" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              value={settings.theme}
              onChange={(theme) => save({ theme })}
            />
          </Row>
          <Row>
            <span className="font-medium">Week starts on</span>
            <Segmented
              legend="Week starts on"
              options={[
                { value: "1", label: "Monday" },
                { value: "0", label: "Sunday" },
              ]}
              value={settings.weekStart === 1 ? "1" : "0"}
              onChange={(value) => save({ weekStart: value === "1" ? 1 : 0 })}
            />
          </Row>
        </div>
      </Section>

      <Section title="Timer">
        <div className="space-y-3">
          <NumberSetting name="focusMinutes" label="Focus session (minutes)" />
          <NumberSetting name="shortBreakMinutes" label="Short break (minutes)" />
          <NumberSetting name="longBreakMinutes" label="Long break (minutes)" />
          <NumberSetting name="longBreakEvery" label="Focus sessions before a long break" />
        </div>
      </Section>

      <Section title="Goals">
        <div className="space-y-3">
          <NumberSetting name="dailyGoalMinutes" label="Daily focus goal (minutes)" />
          <NumberSetting name="weeklyGoalMinutes" label="Weekly focus goal (minutes)" />
        </div>
      </Section>

      <Section title="When a session ends">
        <div className="space-y-3">
          <Row>
            <Label htmlFor="sound">Play a sound</Label>
            <Switch id="sound" checked={settings.sound} onCheckedChange={(sound) => save({ sound })} />
          </Row>
          <Row>
            <div>
              <Label htmlFor="notifications">Show a browser notification</Label>
              <p className="mt-1 text-muted-foreground">
                {permission === "denied"
                  ? "Blocked for this site. Allow notifications in your browser's site settings first."
                  : permission === "unsupported"
                    ? "This browser does not support notifications."
                    : "Your browser will ask for permission. FocusFlow must stay open in a tab."}
              </p>
            </div>
            <Switch
              id="notifications"
              checked={settings.notifications && permission === "granted"}
              disabled={permission === "denied" || permission === "unsupported"}
              onCheckedChange={(checked) => void toggleNotifications(checked)}
            />
          </Row>
        </div>
      </Section>

      <DataSettings />
    </div>
  );
}
