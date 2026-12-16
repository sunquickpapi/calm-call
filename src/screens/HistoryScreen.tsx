import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { bestWeeklyStreak, callsInMonth, monthGrid, personStats, weeklyStreak } from '../stats';
import { CallEditSheet } from '../sheets/CallEditSheet';
import { CallEntry, formatDay, keyToDate, personLabel, todayKey } from '../storage';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { TAB_BAR_SPACE } from '../TabBar';
import { Avatar, Card, Footnote, Group, Icon, LargeTitle, Row, SectionTitle, base } from '../ui';
import { StatTile } from '../tiles';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function HistoryScreen(props: { now: Date }) {
  const { data, update } = useStore();
  const t = useTheme();
  const [month, setMonth] = useState({ y: props.now.getFullYear(), m: props.now.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);
  const [shown, setShown] = useState(15);
  const [editingCall, setEditingCall] = useState<CallEntry | null>(null);

  const streak = weeklyStreak(data.calls, props.now);
  const best = bestWeeklyStreak(data.calls);
  const firstCall = data.calls.reduce<string | null>((min, c) => (!min || c.date < min ? c.date : min), null);
  const since = firstCall
    ? keyToDate(firstCall).toLocaleDateString(undefined,
        keyToDate(firstCall).getFullYear() === props.now.getFullYear() ? { month: 'short' } : { month: 'short', year: '2-digit' })
    : null;
  const inMonth = callsInMonth(data.calls, month.y, month.m);
  const byDay = new Map<string, CallEntry[]>();
  for (const c of inMonth) byDay.set(c.date, [...(byDay.get(c.date) ?? []), c]);
  const today = todayKey(props.now);
  const isCurrentMonth = month.y === props.now.getFullYear() && month.m === props.now.getMonth();

  const shift = (delta: number) => {
    const d = new Date(month.y, month.m + delta, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(null);
  };

  const nameOf = (id: string | null) => {
    const p = data.people.find((x) => x.id === id);
    return p ? personLabel(p) : 'Someone';
  };

  const remove = (c: CallEntry) =>
    Alert.alert('Delete this call?', `${nameOf(c.personId)} · ${formatDay(c.date)}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        update((d) => ({ ...d, calls: d.calls.filter((x) => x.id !== c.id) }));
      } },
    ]);

  const all = (selected ? byDay.get(selected) ?? [] : [...data.calls]).sort((a, b) => b.date.localeCompare(a.date));
  const list = selected ? all : all.slice(0, shown);

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE }}>
      <LargeTitle>History</LargeTitle>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <StatTile
          icon="calendar-outline"
          label="Month"
          value={inMonth.length}
          sub={`${inMonth.length === 1 ? 'call' : 'calls'} in ${new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'short' })}`}
        />
        <StatTile
          icon="flame-outline"
          label="In a row"
          value={streak}
          sub={`${streak === 1 ? 'week' : 'weeks'} · best ${best}`}
          color={streak > 0 ? t.warn : undefined}
        />
        <StatTile icon="call-outline" label="All calls" value={data.calls.length} sub={since ? `since ${since}` : undefined} />
      </View>
      <Footnote>A week counts toward your streak when you call anyone at least once.</Footnote>

      <SectionTitle>Calendar</SectionTitle>
      <Card style={{ borderRadius: 16 }}>
        <View style={[base.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
          <Pressable onPress={() => shift(-1)} hitSlop={12} accessibilityLabel="Previous month">
            <Icon name="chevron-back" size={22} color={t.accent} />
          </Pressable>
          <Text style={{ fontSize: 17, fontWeight: '700', color: t.text }}>
            {new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </Text>
          <Pressable
            onPress={() => !isCurrentMonth && shift(1)}
            hitSlop={12}
            accessibilityLabel="Next month"
            style={{ opacity: isCurrentMonth ? 0.25 : 1 }}
          >
            <Icon name="chevron-forward" size={22} color={t.accent} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 12, fontWeight: '600' }}>
              {w}
            </Text>
          ))}
        </View>
        {monthGrid(month.y, month.m).map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row', marginTop: 6 }}>
            {row.map((key, ci) => {
              if (!key) return <View key={ci} style={{ flex: 1 }} />;
              const n = byDay.get(key)?.length ?? 0;
              const isSel = selected === key;
              return (
                <Pressable
                  key={ci}
                  onPress={() => setSelected(isSel ? null : key)}
                  style={{ flex: 1, alignItems: 'center' }}
                  accessibilityLabel={`${formatDay(key)}, ${n} calls`}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: n > 0 ? t.accent : 'transparent',
                      borderWidth: isSel || key === today ? 2 : 0,
                      borderColor: isSel ? t.warn : t.muted,
                      opacity: key > today ? 0.35 : 1,
                    }}
                  >
                    <Text style={{ color: n > 0 ? t.onAccent : t.text, fontWeight: n > 0 ? '800' : '400' }}>
                      {Number(key.slice(8))}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>

      {data.people.length > 0 && (
        <>
          <SectionTitle>Per person</SectionTitle>
          <Group inset={16 + 36 + 12}>
            {data.people.map((p) => {
              const st = personStats(data.calls, p.id, props.now);
              const inThisMonth = inMonth.filter((c) => c.personId === p.id).length;
              return (
                <Row
                  key={p.id}
                  left={<Avatar emoji={p.emoji} size={36} />}
                  title={p.name}
                  sub={
                    st.total === 0
                      ? 'No calls yet'
                      : [
                          st.usualGap !== null ? `Usually every ${st.usualGap} day${st.usualGap === 1 ? '' : 's'}` : null,
                          st.longestGap !== null ? `longest gap ${st.longestGap} days` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || `${st.total} call${st.total === 1 ? '' : 's'}`
                  }
                  value={String(inThisMonth)}
                />
              );
            })}
          </Group>
          <Footnote>The number is how many calls this month{isCurrentMonth ? '' : ' (the month shown above)'}.</Footnote>
        </>
      )}

      <SectionTitle>{selected ? formatDay(selected) : 'Recent calls'}</SectionTitle>
      {list.length === 0 ? (
        <Group inset={16}>
          <Row title={selected ? 'No calls this day.' : 'Your calls will show up here.'} />
        </Group>
      ) : (
        <Group inset={16 + 30 + 12}>
          {list.map((c) => {
            const who = data.people.find((p) => p.id === c.personId);
            return (
              <Pressable
                key={c.id}
                onPress={() => setEditingCall(c)}
                onLongPress={() => remove(c)}
                accessibilityRole="button"
                style={({ pressed }) => ({ backgroundColor: pressed ? t.fill : 'transparent' })}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 16, minHeight: 52 }}>
                  {who ? <Avatar emoji={who.emoji} size={30} /> : <Icon name="call-outline" size={20} color={t.muted} />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontSize: 17 }} numberOfLines={1}>
                      {who?.name ?? 'Someone'}
                    </Text>
                    {c.note ? (
                      <Text style={{ color: t.muted, fontSize: 13, marginTop: 1 }} numberOfLines={2}>
                        {c.note}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ color: t.muted, fontSize: 15 }}>{formatDay(c.date)}</Text>
                </View>
              </Pressable>
            );
          })}
        </Group>
      )}
      {!selected && all.length > shown ? (
        <Pressable onPress={() => setShown((n) => n + 20)} hitSlop={8} style={{ marginTop: 12, alignItems: 'center' }}>
          <Text style={{ color: t.accent, fontWeight: '600', fontSize: 15 }}>See more ({all.length - shown} older)</Text>
        </Pressable>
      ) : null}
      <Footnote>Tap a call to change who it was with or its note. Touch and hold to delete it.</Footnote>
      <CallEditSheet call={editingCall} onClose={() => setEditingCall(null)} />
    </ScrollView>
  );
}
