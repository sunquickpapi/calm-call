/**
 * Connects Calm Call to the rest of the iPhone:
 * - the buttons under a call reminder (Call now · Remind me in 1 hour · Already called)
 * - Home Screen quick actions (long-press the app icon)
 * - Siri & Shortcuts actions (Call someone, Log a call, Who should I call?, Add something to tell)
 * Renders nothing.
 */
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import { useCalls } from './calls';
import { effectiveDays } from './family/effective';
import { useFamily } from './family/family';
import { findLinkPerson, parseAppLink } from './links';
import { hasNative, onPending, QuickAction, setQuickActions, setSnapshot, takeInbox, takePending } from './native';
import { ACTION_CALL, ACTION_CALLED, ACTION_SNOOZE, reminderPersonId } from './reminders';
import { lastCallKey, newId, todayKey } from './storage';
import { useStore } from './store';

const SNOOZE_MS = 60 * 60 * 1000;

export function IosBridge() {
  const { data, update } = useStore();
  const { startCall, logCall, logIncoming } = useCalls();
  const family = useFamily();

  // the handlers below are set up once, so they read the newest values from here
  const latest = useRef({ data, update, startCall, logCall, logIncoming });
  latest.current = { data, update, startCall, logCall, logIncoming };

  // ---- 1. Buttons under a reminder ----
  useEffect(() => {
    const seen = new Set<string>();
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const key = `${r.notification.request.identifier}:${r.actionIdentifier}:${r.notification.date}`;
      if (seen.has(key)) return;
      seen.add(key);
      Notifications.clearLastNotificationResponse?.();
      const personId = reminderPersonId(r.notification.request.content.data?.kind);
      const { data: d, update: up, startCall: call, logCall: log } = latest.current;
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

  // ---- 2 & 3. Quick actions and Siri: act on what they left for the app ----
  useEffect(() => {
    if (!hasNative) return;
    const run = () => {
      const { data: d, update: up, startCall: call, logCall: log, logIncoming: incoming } = latest.current;

      // things saved by Siri ("Add something to tell")
      const inbox = takeInbox();
      const topics = inbox.flatMap((item) => {
        const x = item as { kind?: string; text?: string; personId?: string };
        if (x.kind !== 'topic' || !x.text?.trim()) return [];
        const personId = x.personId && d.people.some((p) => p.id === x.personId) ? x.personId : null;
        return [{ id: newId(), personId, text: x.text.trim(), done: false, createdAt: todayKey() }];
      });
      if (topics.length) up((y) => ({ ...y, topics: [...y.topics, ...topics] }));

      // one action: call, log, or "they called me"
      const url = takePending();
      const link = url ? parseAppLink(url) : null;
      if (!link) return;
      const person = findLinkPerson(d.people, link);
      setTimeout(() => {
        if (link.action === 'incoming') incoming();
        else if (!person) Alert.alert("Couldn't find that person", 'They may have been removed from Calm Call.');
        else if (link.action === 'call') {
          if (person.phone) call(person.id);
          else Alert.alert(`No number for ${person.name}`, 'Add one in Profile → People.');
        } else if (link.action === 'log') log(person.id, true);
      }, 400);
    };
    const sub = onPending(run);
    run(); // anything left before the app finished opening
    const app = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => {
      sub.remove();
      app.remove();
    };
  }, []);

  // ---- Keep Siri's copy of your people, and the quick actions, up to date ----
  const people = data.people;
  const calls = data.calls;
  const sent = useRef({ snapshot: '', actions: '' });
  useEffect(() => {
    if (!hasNative) return;
    const snapshot = JSON.stringify({
      people: people.map((p) => ({
        id: p.id,
        name: p.name,
        emoji: p.emoji,
        everyDays: p.everyDays,
        lastCall: lastCallKey(calls, p.id),
      })),
    });
    if (snapshot !== sent.current.snapshot) {
      sent.current.snapshot = snapshot;
      setSnapshot(snapshot);
    }

    // the two people most due for a call, then "They called me"
    const now = new Date();
    const ranked = people
      .filter((p) => p.phone)
      .map((p) => {
        const days = effectiveDays(calls, p.id, family.infoFor(p.id), now);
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
