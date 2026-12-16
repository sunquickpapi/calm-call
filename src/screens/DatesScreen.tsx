import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { DateSheet } from '../sheets/DateSheet';
import { DateRule, ImportantDate, formatDay, isEstimate, upcomingDates, yearsLabel } from '../storage';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { TAB_BAR_SPACE } from '../TabBar';
import { Linking } from 'react-native';
import { messageUrl } from '../contact';
import { DateTile, DaysCount, Tile, TileLabel } from '../tiles';
import { Button, Card, Chip, Footnote, Group, Icon, LargeTitle, Row, SectionTitle, base, haptic } from '../ui';
import { wishText } from '../wishes';
import { Person } from '../storage';

export type Suggestion = { title: string; yearly: boolean; personId?: string | null; rule?: DateRule };

const EXTRA_SUGGESTIONS: Suggestion[] = [
  { title: "Parents' anniversary", yearly: true },
  { title: 'Hari Raya', yearly: true, rule: 'hari-raya' },
  { title: "Mother's Day", yearly: true, rule: 'mothers-day' },
  { title: "Father's Day", yearly: true, rule: 'fathers-day' },
];

type Editing = { item: ImportantDate | null; suggestion?: Suggestion } | null;

export function DatesScreen(props: { now: Date }) {
  const { data } = useStore();
  const t = useTheme();
  const [editing, setEditing] = useState<Editing>(null);

  const upcoming = upcomingDates(data.dates, props.now);
  const past = data.dates.filter((d) => !upcoming.some((u) => u.item.id === d.id));
  const suggestions = [
    ...data.people.map((p): Suggestion => ({ title: `${p.name}'s birthday`, yearly: true, personId: p.id })),
    ...EXTRA_SUGGESTIONS,
  ];
  const unused = suggestions.filter((s) => !data.dates.some((d) => d.title === s.title));
  const nameOf = (id: string | null) => data.people.find((p) => p.id === id)?.name;

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE }}>
      <LargeTitle
        right={
          <Pressable onPress={() => setEditing({ item: null })} hitSlop={12} accessibilityLabel="Add a date">
            <Icon name="add" size={24} color={t.accent} weight="medium" />
          </Pressable>
        }
      >
        Dates
      </LargeTitle>

      {upcoming.length === 0 ? (
        <Card>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>Never miss a special day</Text>
          <Text style={{ color: t.muted, marginTop: 6, lineHeight: 20 }}>
            Add birthdays and celebrations. You'll get a heads-up a few days before, plus a reminder to call on
            the day.
          </Text>
          <Button title="Add a date" onPress={() => setEditing({ item: null })} style={{ marginTop: 14 }} />
        </Card>
      ) : (
        <>
          {/* the next one, big */}
          <NextUp
            title={upcoming[0].item.title}
            on={upcoming[0].on}
            inDays={upcoming[0].inDays}
            soon={upcoming[0].inDays <= upcoming[0].item.remindDaysBefore}
            detail={detailOf(upcoming[0].item, upcoming[0].on)}
            person={data.people.find((p) => p.id === upcoming[0].item.personId) ?? null}
            onPress={() => setEditing({ item: upcoming[0].item })}
          />

          {upcoming.length > 1 ? (
            <>
              <SectionTitle>Later</SectionTitle>
              <View style={{ gap: 12 }}>
                {pairs(upcoming.slice(1)).map((row, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                    {row.map(({ item, on, inDays }) => (
                      <DateTile
                        key={item.id}
                        title={item.title}
                        on={on}
                        inDays={inDays}
                        soon={inDays <= item.remindDaysBefore}
                        extra={yearsLabel(item, on) ?? undefined}
                        onPress={() => setEditing({ item })}
                      />
                    ))}
                    {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
                  </View>
                ))}
              </View>
            </>
          ) : null}
          <Footnote>Dates turn orange when their heads-up is due. Tap one to change it.</Footnote>
        </>
      )}

      {unused.length > 0 && (
        <>
          <SectionTitle>Quick add</SectionTitle>
          <View style={base.wrap}>
            {unused.map((s) => (
              <Chip key={s.title} label={`+ ${s.title}`} selected={false} onPress={() => setEditing({ item: null, suggestion: s })} />
            ))}
          </View>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 4, lineHeight: 18 }}>
            Hari Raya, Mother's Day and Father's Day move each year. Calm Call works out the date for you.
          </Text>
        </>
      )}

      {past.length > 0 && (
        <>
          <SectionTitle>Passed</SectionTitle>
          <Group inset={16}>
            {past.map((d) => (
              <Row key={d.id} title={d.title} sub={`${formatDay(d.date, true)} · tap to set next year's date`} onPress={() => setEditing({ item: d })} />
            ))}
          </Group>
        </>
      )}

      <DateSheet
        visible={editing !== null}
        item={editing?.item ?? null}
        suggestion={editing?.suggestion}
        onClose={() => setEditing(null)}
      />
    </ScrollView>
  );
}

/** Splits a list into rows of two, for the tile grid. */
function pairs<T>(list: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += 2) out.push(list.slice(i, i + 2));
  return out;
}

/** "Fri, 25 Dec 2026 · turns 60 · every year" */
function detailOf(item: ImportantDate, on: string): string {
  return [
    formatDay(on, true) + (isEstimate(item, on) ? ' (expected)' : ''),
    yearsLabel(item, on),
    item.rule ? 'set automatically' : item.yearly ? 'every year' : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The next date, big, with a "Send wishes" button on the day (when it's someone's with a number). */
function NextUp(props: {
  title: string;
  on: string;
  inDays: number;
  soon: boolean;
  detail: string;
  person: Person | null;
  onPress: () => void;
}) {
  const t = useTheme();
  const canWish = props.inDays === 0 && !!props.person?.phone;
  return (
    <Tile onPress={props.onPress} label={`Next: ${props.title}`} grow={false} style={{ padding: 18 }}>
      <TileLabel icon="gift-outline" text="Next up" color={props.soon ? t.warn : t.accent} />
      <View style={{ marginTop: 6 }}>
        <DaysCount inDays={props.inDays} soon={props.soon} size={48} />
      </View>
      <Text style={{ fontSize: 22, fontWeight: '700', color: t.text, marginTop: 6 }}>{props.title}</Text>
      <Text style={{ fontSize: 15, color: t.muted, marginTop: 3 }}>
        {props.detail}
        {props.person ? ` · ${props.person.name}` : ''}
      </Text>
      {canWish && props.person ? (
        <Pressable
          onPress={() => {
            haptic.tap();
            Linking.openURL(messageUrl(props.person!, wishText(props.title, props.person!.name))).catch(() => {});
          }}
          accessibilityRole="button"
          style={({ pressed }) => ({
            marginTop: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingVertical: 12,
            borderRadius: 12,
            backgroundColor: t.accent,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Icon name="paper-plane-outline" size={18} color={t.onAccent} weight="medium" />
          <Text style={{ fontSize: 17, fontWeight: '600', color: t.onAccent }}>Send wishes to {props.person.name}</Text>
        </Pressable>
      ) : null}
    </Tile>
  );
}
