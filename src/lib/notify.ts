export type NotificationState = "unsupported" | NotificationPermission;

export function notificationState(): NotificationState {
  return typeof window !== "undefined" && "Notification" in window
    ? Notification.permission
    : "unsupported";
}

/** Must be called from a click: browsers ignore unprompted requests. */
export async function requestNotifications(): Promise<NotificationState> {
  return notificationState() === "unsupported" ? "unsupported" : Notification.requestPermission();
}

/** Returns false where the browser will not show it, e.g. Chrome on Android. */
export function showNotification(title: string, body: string): boolean {
  if (notificationState() !== "granted") return false;
  try {
    const notification = new Notification(title, { body, tag: "focusflow-timer" });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

/** Two soft notes, synthesised so there is no audio file to download. */
export function playChime(): void {
  try {
    const audio = new AudioContext();
    [659.25, 880].forEach((frequency, i) => {
      const startAt = audio.currentTime + i * 0.22;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0, startAt);
      gain.gain.linearRampToValueAtTime(0.18, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.9);
      tone.connect(gain).connect(audio.destination);
      tone.start(startAt);
      tone.stop(startAt + 0.9);
    });
    setTimeout(() => void audio.close(), 2000);
  } catch {
    // No audio output available.
  }
}
