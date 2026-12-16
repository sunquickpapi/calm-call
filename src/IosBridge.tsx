/**
 * Connects Calm Call to the rest of the iPhone:
 * - the buttons under a call reminder (Call now · Remind me in 1 hour · Already called)
 * - Home Screen quick actions (long-press the app icon)
 * Renders nothing.
 */
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { useCalls } from './calls';
import { hasNative, onPending, QuickAction, setQuickActions, takePending } from './native';
import { exportBackup } from './backup';
import { messageUrl } from './contact';
import { ACTION_CALL, ACTION_CALLED, ACTION_SNOOZE, ACTION_WISH, reminderDayId, reminderPersonId } from './reminders';
import { wishText } from './wishes';
import { daysSince, todayKey } from './storage';
import { useStore } from './store';

const SNOOZE_MS = 60 * 60 * 1000;

export function IosBridge() {
  const { data, update } = useStore();
  const { startCall, logCall, logIncoming, openLink } = useCalls();

  // the handlers below are set up once, so they read the newest values from here
  const latest = useRef({ data, update, startCall, logCall, logIncoming, openLink });
  latest.current = { data, update, startCall, logCall, logIncoming, openLink };

  // ---- 1. Buttons under a reminder ----
  useEffect(() => {
    const seen = new Set<string>();
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const key = `${r.notification.request.identifier}:${r.actionIdentifier}:${r.notification.date}`;
      if (seen.has(key)) return;
      seen.add(key);
      Notifications.clearLastNotificationResponse?.();
      const kind = r.notification.request.content.data?.kind;
      const { data: d, update: up, startCall: call, logCall: log } = latest.current;

      // "Time for a backup": offer to save one right away
      if (kind === 'backup' && r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        setTimeout(
          () =>
            Alert.alert('Save a backup?', 'Saves a copy of your people, calls, notes and dates to Files or iCloud Drive.', [
              { text: 'Not now', style: 'cancel' },
              {
                text: 'Save backup',
                onPress: () =>
                  exportBackup(latest.current.data)
                    .then(() => latest.current.update((x) => ({ ...x, settings: { ...x.settings, lastBackup: todayKey() } })))
                    .catch((e) => Alert.alert("Couldn't make a backup", e instanceof Error ? e.message : String(e))),
              },
            ]),
          500,
        );
        return;
      }

      // on the day: "Send wishes" / "Call now"
      const dayId = reminderDayId(kind);
      if (dayId && r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
        const date = d.dates.find((x) => x.id === dayId);
        const who = date && d.people.find((p) => p.id === date.personId);
        if (!date || !who?.phone) return;
        setTimeout(() => {
          if (r.actionIdentifier === ACTION_WISH) Linking.openURL(messageUrl(who, wishText(date.title, who.name))).catch(() => {});
          else if (r.actionIdentifier === ACTION_CALL) call(who.id);
        }, 500);
        return;
      }

      const personId = reminderPersonId(kind);
      const person = d.people.find((p) => p.id === personId);
      if (!person) return;
      // give the app a moment to come to the front before opening the dialer or a sheet
      setTimeout(() => {
        if (r.actionIdentifier === ACTION_CALL) {
          if (person.phone) call(person.id);
          else Alert.alert(`No number for ${person.name}`, 'Add one in Profile → People.');
        } else if (r.actionIdentifier === ACTION_CALLED) {
          log(person.id);
          Alert.alert('Saved', `Your call with ${person.name} is logged for today.`);
        } else if (r.actionIdentifier === ACTION_SNOOZE) {
          const at = Date.now() + SNOOZE_MS;
          up((x) => ({
            ...x,
            settings: {
              ...x.settings,
              snoozes: [...(x.settings.snoozes ?? []).filter((z) => z.personId !== person.id && z.at > Date.now()), { personId: person.id, at }],
            },
          }));
          const when = new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
          Alert.alert('Okay', `I'll remind you about ${person.name} again at ${when}.`);
        }
      }, 500);
    };
    try {
      handle(Notifications.getLastNotificationResponse?.() ?? null); // the tap that opened the app
    } catch {}
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  // ---- 2. Quick actions: act on the link the chosen one left for the app ----
  useEffect(() => {
    if (!hasNative) return;
    const run = () => {
      const url = takePending();
      if (url) setTimeout(() => latest.current.openLink(url), 400);
    };
    const sub = onPending(run);
    run(); // anything left before the app finished opening
    const app = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => {
      sub.remove();
      app.remove();
    };
  }, []);

  // ---- Keep the quick actions up to date ----
  const people = data.people;
  const calls = data.calls;
  const sent = useRef({ actions: '' });
  useEffect(() => {
    if (!hasNative) return;
    // the two people most due for a call, then "They called me"
    const now = new Date();
    const ranked = people
      .filter((p) => p.phone)
      .map((p) => {
        const days = daysSince(calls, p.id, now);
        return { p, days, dueIn: days === null ? 0 : p.everyDays - days };
      })
      .sort((a, b) => a.dueIn - b.dueIn)
      .slice(0, 2);
    const items: QuickAction[] = ranked.map(({ p, days, dueIn }) => ({
      type: `call:${p.id}`,
      title: `Call ${p.name}`,
      subtitle:
        days === null ? 'No calls yet' : dueIn <= 0 ? `${days} ${days === 1 ? 'day' : 'days'} · due now` : `Due in ${dueIn} ${dueIn === 1 ? 'day' : 'days'}`,
      symbol: p.via === 'whatsapp' ? 'message.fill' : 'phone.fill',
      url: `calmcall://call?id=${encodeURIComponent(p.id)}`,
    }));
    items.push({ type: 'incoming', title: 'They called me', symbol: 'phone.arrow.down.left', url: 'calmcall://incoming' });
    const actions = JSON.stringify(items);
    if (actions !== sent.current.actions) {
      sent.current.actions = actions;
      setQuickActions(items);
    }
  });

  return null;
}
