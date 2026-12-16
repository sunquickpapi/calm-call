import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import * as ExpoLinking from 'expo-linking';
import { findLinkPerson, mostDue, parseAppLink } from './links';
import { contactUrl } from './contact';
import { AfterCallSheet } from './sheets/AfterCallSheet';
import { haptic } from './ui';
import { CallEntry, newId, personLabel, todayKey } from './storage';
import { useStore } from './store';

type Calls = {
  /** Logs today's call, opens the dialer, and asks "How was the call?" when you come back. */
  startCall: (personId: string) => void;
  /** Logs a call without dialing. askAfter=true opens the "How was the call?" sheet. */
  logCall: (personId: string | null, askAfter?: boolean) => void;
  /** Asks who called you, then logs it. */
  logIncoming: () => void;
  /** Acts on a Calm Call link (calmcall://call?who=Mum and friends). */
  openLink: (url: string | null | undefined) => void;
};

const Ctx = createContext<Calls | null>(null);

export function CallsProvider({ children }: { children: ReactNode }) {
  const { data, update } = useStore();
  /** The after-call sheet: which entry, whether you dialled, and whether that entry is new today. */
  const [afterCall, setAfterCall] = useState<{
    id: string;
    personId: string | null;
    date: string;
    dialed: boolean;
    fresh: boolean;
  } | null>(null);
  const pending = useRef<{ callId: string; personId: string; date: string; fresh: boolean; leftAt: number } | null>(null);

  /** One entry per person per day; returns today's entry and whether it was just created. */
  const record = useCallback(
    (personId: string | null): { id: string; fresh: boolean } => {
      const date = todayKey();
      const existing = data.calls.find((c) => c.date === date && c.personId === personId);
      if (existing) return { id: existing.id, fresh: false };
      const now = new Date();
      const entry: CallEntry = { id: newId(), date, personId, time: now.getHours() * 60 + now.getMinutes() };
      update((d) => ({ ...d, calls: [...d.calls, entry] }));
      return { id: entry.id, fresh: true };
    },
    [data.calls, update],
  );

  /** Takes back a call that didn't happen (only if it was created by this dial, never an earlier real call). */
  const unlog = useCallback(
    (callId: string, personId: string | null, date: string) => {
      update((d) => ({ ...d, calls: d.calls.filter((x) => x.id !== callId) }));
    },
    [update],
  );
  const latestUnlog = useRef(unlog);
  latestUnlog.current = unlog;

  // When you come back from the Phone app, show the after-call sheet
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !pending.current) return;
      const { callId, personId, date, fresh, leftAt } = pending.current;
      pending.current = null;
      if (Date.now() - leftAt > 3000) setAfterCall({ id: callId, personId, date, dialed: true, fresh });
      else if (fresh) latestUnlog.current(callId, personId, date); // they cancelled the "Call Mum?" prompt
    });
    return () => sub.remove();
  }, []);

  const startCall = useCallback(
    (personId: string) => {
      const person = data.people.find((p) => p.id === personId);
      if (!person?.phone) return;
      haptic.call();
      const { id: callId, fresh } = record(personId);
      const date = todayKey();
      pending.current = { callId, personId, date, fresh, leftAt: Date.now() };
      Linking.openURL(contactUrl(person)).catch(() => {
        pending.current = null;
        if (fresh) unlog(callId, personId, date);
        Alert.alert(
          person.via === 'whatsapp' ? "Couldn't open WhatsApp" : "Couldn't open the dialer",
          'Check the phone number in Profile → People.',
        );
      });
    },
    [data.people, record, unlog],
  );

  const logCall = useCallback(
    (personId: string | null, askAfter = false) => {
      const { id, fresh } = record(personId);
      // small delay lets any closing sheet finish its animation first
      if (askAfter) setTimeout(() => setAfterCall({ id, personId, date: todayKey(), dialed: false, fresh }), 600);
    },
    [record],
  );

  const logIncoming = useCallback(() => {
    Alert.alert('Who did you talk to?', undefined, [
      ...data.people.map((p) => ({ text: personLabel(p), onPress: () => logCall(p.id, true) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }, [data.people, logCall]);

  // ---- Calm Call links (Shortcuts app, quick actions, the widget):
  //      calmcall://call?who=Mum · calmcall://log?who=Dad · calmcall://incoming · calmcall://next ----
  const latest = useRef({ people: data.people, calls: data.calls, startCall, logCall, logIncoming });
  latest.current = { people: data.people, calls: data.calls, startCall, logCall, logIncoming };

  const openLink = useCallback((url: string | null | undefined) => {
    const link = parseAppLink(url);
    if (!link) return;
    const { people, calls, startCall: call, logCall: log, logIncoming: incoming } = latest.current;
    if (link.action === 'incoming') {
      incoming();
      return;
    }
    if (link.action === 'next') {
      const next = mostDue(people, calls);
      if (next) call(next.id);
      else Alert.alert('No one to call yet', 'Add someone with a phone number in Profile → People.');
      return;
    }
    const person = findLinkPerson(people, link);
    if (!person) {
      Alert.alert(
        link.who ? `No one called "${link.who}"` : 'Who is this for?',
        link.who ? 'Check the name in the shortcut matches the name in Calm Call.' : 'Add ?who= and their name to the end of the link.',
      );
      return;
    }
    if (link.action === 'call') {
      if (person.phone) call(person.id);
      else Alert.alert(`No number for ${person.name}`, 'Add one in Profile → People.');
    } else {
      log(person.id);
      Alert.alert('Logged', `Call with ${person.name} saved for today.`);
    }
  }, []);

  useEffect(() => {
    ExpoLinking.getInitialURL().then(openLink);
    const sub = ExpoLinking.addEventListener('url', (e) => openLink(e.url));
    return () => sub.remove();
  }, [openLink]);

  return (
    <Ctx.Provider value={{ startCall, logCall, logIncoming, openLink }}>
      {children}
      <AfterCallSheet
        callId={afterCall?.id ?? null}
        dialed={!!afterCall?.dialed}
        onNoAnswer={() => {
          if (afterCall?.fresh) unlog(afterCall.id, afterCall.personId, afterCall.date);
          setAfterCall(null);
        }}
        onClose={() => setAfterCall(null)}
      />
    </Ctx.Provider>
  );
}

export function useCalls(): Calls {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCalls must be used inside CallsProvider');
  return c;
}

/** The link a Shortcut opens to log (or start) a call with this person. */
export function shortcutLink(kind: 'log' | 'call', name: string): string {
  return ExpoLinking.createURL(kind, { queryParams: { who: name } });
}
