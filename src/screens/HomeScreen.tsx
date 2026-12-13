import { TAB_BAR_SPACE } from '../TabBar';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useCalls } from '../calls';
import { effectiveDays } from '../family/effective';
import { useFamily } from '../family/family';
import { callVerb } from '../contact';
import { isMaghribNow, maghribWindow } from '../prayer';
import { LogoMark } from '../logo';
import { PersonSheet } from '../sheets/PersonSheet';
import { PersonEditSheet } from '../sheets/PersonEditSheet';
import { TopicsSheet } from '../sheets/TopicsSheet';
import { inWindow, upcomingDates } from '../storage';
import { useStore } from '../store';
import { talkingPoints } from '../smart';
import { useTheme } from '../theme';
import { Chevron, Footnote, HAIR, Icon, IconName, LargeTitle, RingAvatar, SectionTitle, base } from '../ui';

/**
 * Home, "Glance list": one line that says where you stand, then everyone in one list.
 * Each picture sits in a ring that fills as the days pass and turns orange when it's time.
 */
export function HomeScreen(props: { now: Date; onOpenDates: () => void }) {
  const { data } = useStore();
  const { startCall, logIncoming } = useCalls();
  const family = useFamily();
  const t = useTheme();
  const [openPerson, setOpenPerson] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);

  const people = data.people
    .map((p) => {
      const days = effectiveDays(data.calls, p.id, family.infoFor(p.id), props.now);
      const dueIn = days === null ? null : p.everyDays - days; // ≤ 0 means it's time
      const due = days === null || (dueIn !== null && dueIn <= 0);
      const point = due ? talkingPoints(data, p.id, props.now)[0]?.text : undefined;
      return { p, days, dueIn, due, point, urgency: days === null ? 999 : days - p.everyDays };
    })
    .sort((a, b) => b.urgency - a.urgency);

  const maghribNow = data.settings.avoidMaghrib && isMaghribNow(props.now, data.settings.city);
  const afterMaghrib = maghribWindow(props.now, data.settings.city).end;
  const openTopics = data.topics.filter((x) => !x.done).length;
  const nextDate = upcomingDates(data.dates, props.now)[0];

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE }}>
      <LargeTitle left={<LogoMark size={32} />}>
        Calm Call
      </LargeTitle>
      <Text style={{ fontSize: 17, color: t.muted, marginTop: -6, lineHeight: 22 }}>{summaryLine(people)}</Text>
      {maghribNow && people.some((x) => x.due) ? (
        <View style={[base.row, { gap: 6, marginTop: 8 }]}>
          <Icon name="moon-outline" size={15} color={t.warn} />
          <Text style={{ flex: 1, fontSize: 15, color: t.warn }}>
            It's Maghrib now. Better to call after{' '}
            {afterMaghrib.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}.
          </Text>
        </View>
      ) : null}

      <SectionTitle>Your people</SectionTitle>
      <View style={{ backgroundColor: t.card, borderRadius: 12, overflow: 'hidden' }}>
        {people.length === 0 ? (
          <Pressable onPress={() => setAdding(true)} style={{ padding: 16 }}>
            <Text style={{ fontSize: 17, color: t.accent }}>Add someone to call</Text>
          </Pressable>
        ) : null}
        {people.map(({ p, days, dueIn, due, point }, i) => (
          <View key={p.id}>
            {i > 0 ? <View style={{ height: HAIR, backgroundColor: t.line, marginLeft: 16 + 48 + 12 }} /> : null}
            <Pressable
              onPress={() => setOpenPerson(p.id)}
              style={({ pressed }) => ({ backgroundColor: pressed ? t.fill : 'transparent' })}
              accessibilityLabel={`${p.name}, ${statusLine(days, dueIn)}`}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
                <RingAvatar emoji={p.emoji} progress={days === null ? null : days / p.everyDays} due={due} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '600', color: t.text }}>{p.name}</Text>
                  <Text style={{ fontSize: 13, marginTop: 2, color: due ? t.warn : t.muted, fontWeight: due ? '500' : '400' }}>
                    {statusLine(days, dueIn)}
                  </Text>
                  {point ? (
                    <Text style={{ fontSize: 13, color: t.muted, marginTop: 2 }} numberOfLines={1}>
                      {point}
                    </Text>
                  ) : p.window && inWindow(p, props.now) && !maghribNow ? (
                    <Text style={{ fontSize: 13, color: t.accent, marginTop: 2 }}>Free now</Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => (p.phone ? startCall(p.id) : setOpenPerson(p.id))}
                  hitSlop={8}
                  accessibilityLabel={callVerb(p)}
                  style={({ pressed }) => ({
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: due ? t.accent : t.accentSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Icon name={p.via === 'whatsapp' ? 'logo-whatsapp' : 'call'} size={18} color={due ? t.onAccent : t.accent} />
                </Pressable>
              </View>
            </Pressable>
          </View>
        ))}
      </View>
      {people.length > 0 ? <Footnote>The ring fills as the days pass. Orange means it's time.</Footnote> : null}

      <SectionTitle>Shortcuts</SectionTitle>
      <View style={{ backgroundColor: t.card, borderRadius: 12, overflow: 'hidden' }}>
        <ShortcutRow icon="chatbubble-ellipses-outline" label="Things to tell" value={openTopics ? String(openTopics) : undefined} onPress={() => setTopicsOpen(true)} />
        <View style={{ height: HAIR, backgroundColor: t.line, marginLeft: 48 }} />
        <ShortcutRow
          icon="gift-outline"
          label={nextDate ? nextDate.item.title : 'Add a date'}
          value={nextDate ? (nextDate.inDays === 0 ? 'Today' : nextDate.inDays === 1 ? 'Tomorrow' : `${nextDate.inDays} days`) : undefined}
          onPress={props.onOpenDates}
        />
        <View style={{ height: HAIR, backgroundColor: t.line, marginLeft: 48 }} />
        <ShortcutRow icon="checkmark-circle-outline" label="They called me" onPress={logIncoming} />
      </View>

      <PersonSheet personId={openPerson} onClose={() => setOpenPerson(null)} />
      <PersonEditSheet visible={adding} person={null} onClose={() => setAdding(false)} />
      <TopicsSheet visible={topicsOpen} onClose={() => setTopicsOpen(false)} />
    </ScrollView>
  );
}

function ShortcutRow(props: { icon: IconName; label: string; value?: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={props.onPress}
      style={({ pressed }) => ({ backgroundColor: pressed ? t.fill : 'transparent' })}
      accessibilityRole="button"
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
        <Icon name={props.icon} size={20} color={t.accent} />
        <Text style={{ flex: 1, fontSize: 17, color: t.text }} numberOfLines={1}>
          {props.label}
        </Text>
        {props.value ? <Text style={{ fontSize: 17, color: t.muted }}>{props.value}</Text> : null}
        <Chevron />
      </View>
    </Pressable>
  );
}

/** "6 days · due yesterday", "2 days · due in 3 days", "Not called yet". */
export function statusLine(days: number | null, dueIn: number | null): string {
  if (days === null || dueIn === null) return 'Not called yet';
  const since = days === 0 ? 'Called today' : `${days} day${days === 1 ? '' : 's'}`;
  const due =
    dueIn > 1
      ? `due in ${dueIn} days`
      : dueIn === 1
        ? 'due tomorrow'
        : dueIn === 0
          ? 'due today'
          : dueIn === -1
            ? 'due yesterday'
            : `due ${-dueIn} days ago`;
  return `${since} · ${due}`;
}

/** The line under the title: "1 call due today · next, Dad in 3 days". */
export function summaryLine(
  people: { p: { name: string }; due: boolean; dueIn: number | null }[],
): string {
  if (people.length === 0) return 'Add the people you want to keep in touch with.';
  const dueCount = people.filter((x) => x.due).length;
  const next = people
    .filter((x) => !x.due && x.dueIn !== null)
    .sort((a, b) => (a.dueIn ?? 0) - (b.dueIn ?? 0))[0];
  const nextText = next ? `${next.p.name} ${next.dueIn === 1 ? 'tomorrow' : `in ${next.dueIn} days`}` : null;
  if (dueCount === 0) return nextText ? `You're all caught up · next, ${nextText}` : "You're all caught up";
  const head = `${dueCount} call${dueCount === 1 ? '' : 's'} due today`;
  return nextText ? `${head} · next, ${nextText}` : head;
}
