/**
 * Calm Call's own iPhone module (modules/calm-call-native): Home Screen quick actions. It only exists in the Xcode build, so every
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
  takePending(): string | null;
  setQuickActions(items: QuickAction[]): Promise<void>;
  addListener(event: 'onPending', listener: () => void): { remove(): void };
};

const native = requireOptionalNativeModule<NativeModuleShape>('CalmCallNative');

/** True in the Xcode build, where quick actions work. */
export const hasNative = native !== null;

/** The action a quick action left for the app, if any (cleared once read). */
export function takePending(): string | null {
  try {
    return native?.takePending() ?? null;
  } catch {
    return null;
  }
}

export function setQuickActions(items: QuickAction[]): void {
  native?.setQuickActions(items).catch(() => {});
}

/** Runs `fn` whenever a quick action leaves something for the app. */
export function onPending(fn: () => void): { remove(): void } {
  try {
    return native?.addListener('onPending', fn) ?? { remove() {} };
  } catch {
    return { remove() {} };
  }
}
