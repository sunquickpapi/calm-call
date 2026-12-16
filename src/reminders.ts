/**
 * iPhone apps can't run in the background, so every reminder is scheduled in
 * advance. Whenever anything changes (a call, a new date, a follow-up) the whole
 * plan is rebuilt: all pending reminders are cancelled and the nearest ones
 * re-scheduled. iOS keeps at most 64 pending local notifications, so we keep
 * the soonest MAX_PENDING of them; the rest get scheduled on a later app open.
 */
import * as Notifications from 'expo-notifications';
import { nudgeMessage, planReminders } from './plan';
import { AppData, Person } from './storage';

let lastData: AppData | null = null;

/** Person ids a reminder is about, from the kind tag (e.g. "nudge:abc+date:xyz"). */
function personIdsOf(kind: unknown): string[] {
  if (typeof kind !== 'string') return [];
  return kind
    .split('+')
    .filter((k) => k.startsWith('nudge:'))
    .map((k) => k.slice('nudge:'.length));
}

/** True when a reminder only concerns people who have since been removed. */
function isStale(kind: unknown, data: AppData | null): boolean {
  if (!data) return false;
  const ids = personIdsOf(kind);
  if (ids.length === 0 || typeof kind !== 'string' || kind.includes('date:') || kind.includes('topic:')) return false;
  return ids.every((id) => !data.people.some((p) => p.id === id));
}

/** The buttons under a call reminder (long-press it, or pull it down). */
export const CALL_REMINDER = 'call-reminder';
export const ACTION_CALL = 'call';
export const ACTION_SNOOZE = 'snooze';
export const ACTION_CALLED = 'called';
/** On the day of a date that's someone's: Send wishes · Call now. */
export const DAY_REMINDER = 'day-reminder';
export const ACTION_WISH = 'wish';
try {
  Notifications.setNotificationCategoryAsync(DAY_REMINDER, [
    { identifier: ACTION_WISH, buttonTitle: 'Send wishes', options: { opensAppToForeground: true } },
    { identifier: ACTION_CALL, buttonTitle: 'Call now', options: { opensAppToForeground: true } },
  ]).catch(() => {});
} catch {
  // not available here (web preview)
}
try {
  Notifications.setNotificationCategoryAsync(CALL_REMINDER, [
    { identifier: ACTION_CALL, buttonTitle: 'Call now', options: { opensAppToForeground: true } },
    // these open the app too: iOS drops button taps for a closed app unless it comes to the front
    { identifier: ACTION_SNOOZE, buttonTitle: 'Remind me in 1 hour', options: { opensAppToForeground: true } },
    { identifier: ACTION_CALLED, buttonTitle: 'Already called', options: { opensAppToForeground: true } },
  ]).catch(() => {});
} catch {
  // not available here (web preview)
}

/** The date an on-the-day reminder is about ("day:abc"), when it isn't merged with others. */
export function reminderDayId(kind: unknown): string | null {
  return typeof kind === 'string' && /^day:[^+]+$/.test(kind) ? kind.slice('day:'.length) : null;
}

/** The buttons (if any) a planned reminder gets. */
function categoryFor(kind: string, data: AppData): string | undefined {
  if (reminderPersonId(kind)) return CALL_REMINDER;
  const dayId = reminderDayId(kind);
  if (dayId) {
    const date = data.dates.find((d) => d.id === dayId);
    const who = date && data.people.find((p) => p.id === date.personId);
    if (who?.phone) return DAY_REMINDER;
  }
  return undefined;
}

/** The one person a reminder is about, when it's a plain "call X" reminder (not a merged one). */
export function reminderPersonId(kind: unknown): string | null {
  return typeof kind === 'string' && /^nudge:[^+]+$/.test(kind) ? kind.slice('nudge:'.length) : null;
}

Notifications.setNotificationHandler({
  // While the app is open, quietly drop any reminder for someone who was removed
  handleNotification: async (n) => {
    const show = !isStale(n.request.content.data?.kind, lastData) && !lastData?.settings.remindersOff;
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

let running: Promise<void> = Promise.resolve();

/** Cancel everything and schedule the current plan. Calls are queued so they never overlap. */
export function rescheduleAll(data: AppData): Promise<void> {
  lastData = data;
  running = running
    .catch(() => {})
    .then(async () => {
      await cancelEverything();
      if (data.settings.remindersOff) return;
      for (const r of planReminders(data, new Date())) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: r.title,
            body: r.body,
            sound: true,
            data: { kind: r.kind, at: r.at.getTime() },
            ...(categoryFor(r.kind, data) ? { categoryIdentifier: categoryFor(r.kind, data) } : {}),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
        });
      }
    });
  return running;
}

/** Cancel all pending reminders: the bulk call, then one by one for anything it missed. */
async function cancelEverything(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const left = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  for (const n of left) await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {});
}

export type PendingReminder = { id: string; title: string; body: string; at: Date | null };

/** What this copy of the app has queued with iOS, soonest first (for Profile → Coming up). */
export async function listPending(): Promise<PendingReminder[]> {
  await running.catch(() => {});
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all
    .map((n) => {
      // iOS only keeps "N seconds after it was scheduled", so the time is stored in the reminder itself
      const at = n.content.data?.at;
      return {
        id: n.identifier,
        title: n.content.title ?? '',
        body: n.content.body ?? '',
        at: typeof at === 'number' ? new Date(at) : null,
      };
    })
    .sort((a, b) => (a.at?.getTime() ?? Infinity) - (b.at?.getTime() ?? Infinity));
}

export async function sendTestReminder(person: Person | undefined): Promise<void> {
  const p = person ?? { id: 'x', name: 'Mum', phone: '', everyDays: 5, emoji: '👩' };
  const { title, body } = nudgeMessage(p, p.everyDays, 1);
  await Notifications.scheduleNotificationAsync({
    // with buttons, so you can try them (long-press the banner)
    content: { title, body, sound: true, data: { kind: `nudge:${p.id}` }, categoryIdentifier: CALL_REMINDER },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
}
