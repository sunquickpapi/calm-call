import { TAB_BAR_SPACE } from '../TabBar';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useCalls } from '../calls';
import { effectiveDays } from '../family/effective';
import { useFamily } from '../family/family';
import { callVerb } from '../contact';
import { isMaghribNow, maghribWindow } from '../prayer';
import { PersonSheet } from '../sheets/PersonSheet';
import { PersonEditSheet } from '../sheets/PersonEditSheet';
import { TopicsSheet } from '../sheets/TopicsSheet';
import { formatDay, inWindow, isAsk, upcomingDates } from '../storage';
import { useStore } from '../store';
import { talkingPoints } from '../smart';
import { useTheme } from '../theme';
import { Chevron, Footnote, HAIR, Icon, IconName, LargeTitle, RingAvatar, SectionTitle, base, haptic } from '../ui';

/**
 * Home, "Glance list": one line that says where you stand, then everyone in one list.
 * Each picture sits in a ring that fills as the days pass and turns orange when it's time.
 */
export function HomeScreen(props: { now: Date; onOpenDates: () => void }) {
  const { data, update } = useStore();
  const { startCall, logIncoming } = useCalls();
  const family = useFamily();
  const t = useTheme();
  const [openPerson, setOpenPerson] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState<'tell' | 'ask' | null>(null);
  const openTopics = (k: 'tell' | 'ask') => setTopicsOpen(k);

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
  // open things to tell / ask, with who they're for (newest last)
  const topicItems = data.topics
    .filter((x) => !x.done)
    .map((x) => ({ x, who: data.people.find((p) => p.id === x.personId) }));
  const tellItems = topicItems.filter(({ x }) => !isAsk(x));
  const askItems = topicItems.filter(({ x }) => isAsk(x));
  const nextDates = upcomingDates(data.dates, props.now).slice(0, 2);

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE }}>
      <LargeTitle
        right={
          <Pressable
            onPress={() => {
              haptic.tap();
              update((d) => ({ ...d, settings: { ...d.settings, appearance: t.dark ? 'light' : 'dark' } }));
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t.dark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: t.fill,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name={t.dark ? 'sunny-outline' : 'moon-outline'} size={19} color={t.text} />
          </Pressable>
        }
      >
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

      {people.length > 0 ? (
        <>
          <SectionTitle>Before you call</SectionTitle>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TopicTile
              label="To tell"
              icon="chatbubble-ellipses-outline"
              items={tellItems}
              empty="News to share"
              onPress={() => openTopics('tell')}
            />
            <TopicTile
              label="To ask"
              icon="help-circle-outline"
              items={askItems}
              empty="Questions to ask"
              onPress={() => openTopics('ask')}
            />
          </View>
        </>
      ) : null}

      <SectionTitle>Coming up</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {nextDates.map((d) => (
          <DateTile key={d.item.id} title={d.item.title} on={d.on} inDays={d.inDays} soon={d.inDays <= d.item.remindDaysBefore} onPress={props.onOpenDates} />
        ))}
        {nextDates.length < 2 ? (
          <Pressable
            onPress={props.onOpenDates}
            accessibilityRole="button"
            accessibilityLabel="Add a date"
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 112,
              borderRadius: 16,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: t.line,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name="add" size={22} color={t.muted} />
            <Text style={{ fontSize: 15, color: t.muted }}>Add a date</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={() => {
          haptic.tap();
          logIncoming();
        }}
        accessibilityRole="button"
        style={({ pressed }) => ({
          marginTop: 24,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 14,
          borderRadius: 14,
          backgroundColor: t.accentSoft,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon name="call-outline" size={19} color={t.accent} weight="medium" />
        <Text style={{ fontSize: 17, fontWeight: '600', color: t.accent }}>They called me</Text>
      </Pressable>
      <Footnote>Logs a call someone made to you, so their reminder resets too.</Footnote>

      <PersonSheet personId={openPerson} onClose={() => setOpenPerson(null)} />
      <PersonEditSheet visible={adding} person={null} onClose={() => setAdding(false)} />
      <TopicsSheet visible={topicsOpen !== null} initialKind={topicsOpen ?? undefined} onClose={() => setTopicsOpen(null)} />
    </ScrollView>
  );
}

type TopicItem = { x: { id: string; text: string }; who?: { name: string; emoji: string } };

/** A big count with the first thing on the list, e.g. "2 To tell · Mum: Got the internship". */
function TopicTile(props: { label: string; icon: IconName; items: TopicItem[]; empty: string; onPress: () => void }) {
  const t = useTheme();
  const n = props.items.length;
  const first = props.items[0];
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        props.onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${n} ${props.label.toLowerCase()}`}
      style={({ pressed }) => ({ flex: 1, minHeight: 112, backgroundColor: t.card, borderRadius: 16, padding: 14, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={props.icon} size={16} color={n ? t.accent : t.muted} weight="medium" />
        <Text style={{ fontSize: 13, fontWeight: '600', color: n ? t.accent : t.muted, letterSpacing: 0.2 }}>{props.label.toUpperCase()}</Text>
      </View>
      <Text style={{ fontSize: 34, fontWeight: '700', color: n ? t.text : t.muted, marginTop: 4, fontVariant: ['tabular-nums'] }}>{n}</Text>
      <Text style={{ fontSize: 13, color: t.muted, lineHeight: 17, marginTop: 2 }} numberOfLines={2}>
        {first ? `${first.who ? `${first.who.name}: ` : ''}${first.x.text}` : props.empty}
      </Text>
    </Pressable>
  );
}

/** "12 days / Mum's birthday / Fri, 25 Dec" as a tile; orange once it's close. */
function DateTile(props: { title: string; on: string; inDays: number; soon: boolean; onPress: () => void }) {
  const t = useTheme();
  const color = props.soon ? t.warn : t.accent;
  const big = props.inDays === 0 ? 'Today' : props.inDays === 1 ? 'Tomorrow' : String(props.inDays);
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        props.onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${props.title}, ${props.inDays <= 1 ? big : `in ${props.inDays} days`}`}
      style={({ pressed }) => ({ flex: 1, minHeight: 112, backgroundColor: t.card, borderRadius: 16, padding: 14, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <Text style={{ fontSize: props.inDays <= 1 ? 26 : 34, fontWeight: '700', color, fontVariant: ['tabular-nums'] }}>{big}</Text>
        {props.inDays > 1 ? <Text style={{ fontSize: 15, fontWeight: '600', color }}>days</Text> : null}
      </View>
      <Text style={{ fontSize: 15, fontWeight: '600', color: t.text, marginTop: 6 }} numberOfLines={2}>
        {props.title}
      </Text>
      <Text style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>{formatDay(props.on)}</Text>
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
