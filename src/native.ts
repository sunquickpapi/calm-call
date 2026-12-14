/**
 * Calm Call's own iPhone module (modules/calm-call-native): Home Screen quick actions
 * and the hand-off from Siri & Shortcuts. It only exists in the Xcode build, so every
 * function here quietly does nothing in Expo Go or the web preview.
 */
import { requireOptionalNativeModule } from 'expo';

export type QuickAction = {
  type: string;
  title: string;
  subtitle?: string;
  /** An SF Symbol name, e.g. "phone.fill" */
  symbol?: string;
  /** The Calm Call link to act on, e.g. calmcall://call?id=abc */
  url: string;
};

type NativeModuleShape = {
  setSnapshot(json: string): void;
  takePending(): string | null;
  takeInbox(): string[];
  setQuickActions(items: QuickAction[]): Promise<void>;
  addListener(event: 'onPending', listener: () => void): { remove(): void };
};

const native = requireOptionalNativeModule<NativeModuleShape>('CalmCallNative');

/** True in the Xcode build, where quick actions and Siri work. */
export const hasNative = native !== null;

export function setSnapshot(json: string): void {
  try {
    native?.setSnapshot(json);
  } catch {}
}

/** The action Siri or a quick action left for the app, if any (cleared once read). */
export function takePending(): string | null {
  try {
    return native?.takePending() ?? null;
  } catch {
    return null;
  }
}

/** Things Siri saved while the app was closed (cleared once read). */
export function takeInbox(): unknown[] {
  try {
    return (native?.takeInbox() ?? []).flatMap((s) => {
      try {
        return [JSON.parse(s)];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

export function setQuickActions(items: QuickAction[]): void {
  native?.setQuickActions(items).catch(() => {});
}

/** Runs `fn` whenever Siri or a quick action leaves something for the app. */
export function onPending(fn: () => void): { remove(): void } {
  try {
    return native?.addListener('onPending', fn) ?? { remove() {} };
  } catch {
    return { remove() {} };
  }
}
