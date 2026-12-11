import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import { ImportantDate, formatDay, isEstimate, keyToDate, newId, nextOccurrence, personLabel, todayKey, yearsLabel } from '../storage';
import type { Suggestion } from '../screens/DatesScreen';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Button, Card, Chip, Field, Sheet, Stepper, base, HAIR } from '../ui';

/** Add or edit an important date. Pass item=null to add (optionally with a suggested title). */
export function DateSheet(props: {
  visible: boolean;
  item: ImportantDate | null;
  suggestion?: Suggestion;
  onClose: () => void;
}) {
  const { data, update } = useStore();
  const t = useTheme();
  const [draft, setDraft] = useState<ImportantDate>(blank());

  useEffect(() => {
    if (!props.visible) return;
    if (props.item) setDraft(props.item);
    else
      setDraft({
        ...blank(),
        title: props.suggestion?.title ?? '',
        yearly: props.suggestion?.yearly ?? true,
        personId: props.suggestion?.personId ?? null,
        rule: props.suggestion?.rule,
      });
  }, [props.visible, props.item, props.suggestion]);

  const isNew = !props.item;

  const save = () => {
    if (!draft.title.trim()) {
      Alert.alert('Give it a name first');
      return;
    }
    const clean = { ...draft, title: draft.title.trim() };
    update((d) => ({
      ...d,
      dates: isNew ? [...d.dates, clean] : d.dates.map((x) => (x.id === clean.id ? clean : x)),
    }));
    props.onClose();
  };

  const remove = () =>
    Alert.alert(`Delete "${draft.title}"?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          update((d) => ({ ...d, dates: d.dates.filter((x) => x.id !== draft.id) }));
          props.onClose();
        },
      },
    ]);

  return (
    <Sheet visible={props.visible} title={isNew ? 'Add date' : 'Edit date'} onClose={props.onClose} onAction={save}>
      <Field
        label="What is it?"
        value={draft.title}
        onChangeText={(title) => setDraft({ ...draft, title })}
        placeholder="e.g. Mak's birthday"
      />

      <Text style={{ color: t.muted, fontSize: 13, marginBottom: 8 }}>Who is it for?</Text>
      <View style={base.wrap}>
        <Chip label="Everyone" selected={draft.personId === null} onPress={() => setDraft({ ...draft, personId: null })} />
        {data.people.map((p) => (
          <Chip
            key={p.id}
            label={personLabel(p)}
            selected={draft.personId === p.id}
            onPress={() => setDraft({ ...draft, personId: p.id })}
          />
        ))}
      </View>

      <Card style={{ marginTop: 8 }}>
        {draft.rule ? (
          <AutoDate draft={draft} onManual={() => setDraft({ ...draft, rule: undefined, date: nextOccurrence(draft) ?? draft.date, yearly: draft.rule !== 'hari-raya' })} />
        ) : (
        <>
        <View style={[base.row, { justifyContent: 'space-between' }]}>
          <Text style={{ color: t.text, fontSize: 16 }}>Date</Text>
          <DateTimePicker
            value={keyToDate(draft.date)}
            mode="date"
            display="compact"
            accentColor={t.accent}
            themeVariant={t.dark ? 'dark' : 'light'}
            onValueChange={(_e, d) => setDraft({ ...draft, date: todayKey(d) })}
          />
        </View>
        <View style={{ height: HAIR, backgroundColor: t.line, marginVertical: 12 }} />
        <View style={[base.row, { justifyContent: 'space-between' }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: t.text, fontSize: 16 }}>Repeats every year</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
              On for birthdays. Off for Hari Raya, which moves each year.
            </Text>
          </View>
          <Switch
            value={draft.yearly}
            onValueChange={(yearly) => setDraft({ ...draft, yearly })}
            trackColor={{ true: t.accent, false: t.line }}
          />
        </View>
        {draft.yearly ? (
          <>
            <View style={{ height: HAIR, backgroundColor: t.line, marginVertical: 12 }} />
            <View style={[base.row, { justifyContent: 'space-between' }]}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ color: t.text, fontSize: 16 }}>The year is the real one</Text>
                <Text style={{ color: t.muted, fontSize: 13, marginTop: 2, lineHeight: 18 }}>
                  {draft.yearKnown
                    ? yearsLabel(draft, nextOccurrence(draft) ?? draft.date)
                      ? `Shows "${yearsLabel(draft, nextOccurrence(draft) ?? draft.date)}" next time.`
                      : 'Pick the year they were born (or married) above.'
                    : 'Turn on and pick the birth year to show their age, e.g. "turns 60".'}
                </Text>
              </View>
              <Switch
                value={!!draft.yearKnown}
                onValueChange={(yearKnown) => setDraft({ ...draft, yearKnown })}
                trackColor={{ true: t.accent, false: t.line }}
              />
            </View>
          </>
        ) : null}
        </>
        )}
        <View style={{ height: HAIR, backgroundColor: t.line, marginTop: 12 }} />
        <Stepper
          label="Heads-up before"
          value={draft.remindDaysBefore === 0 ? 'Only on the day' : `${draft.remindDaysBefore} days before`}
          onMinus={() => setDraft({ ...draft, remindDaysBefore: Math.max(0, draft.remindDaysBefore - 1) })}
          onPlus={() => setDraft({ ...draft, remindDaysBefore: Math.min(30, draft.remindDaysBefore + 1) })}
        />
      </Card>
      <Text style={{ color: t.muted, fontSize: 13, marginTop: 8, lineHeight: 18 }}>
        You'll also get a reminder at 9am on the day itself.
      </Text>

      {!isNew && <Button title="Delete date" kind="danger" onPress={remove} style={{ marginTop: 28 }} />}
    </Sheet>
  );
}

/** For Mother's Day, Father's Day and Hari Raya: shows the date the app worked out. */
function AutoDate(props: { draft: ImportantDate; onManual: () => void }) {
  const t = useTheme();
  const on = nextOccurrence(props.draft);
  return (
    <View>
      <Text style={{ color: t.text, fontSize: 16 }}>Date</Text>
      <Text style={{ color: t.accent, fontSize: 17, fontWeight: '700', marginTop: 4 }}>
        {on ? formatDay(on, true) : 'Not known yet'}
        {on && isEstimate(props.draft, on) ? ' (expected)' : ''}
      </Text>
      <Text style={{ color: t.muted, fontSize: 13, marginTop: 4, lineHeight: 18 }}>
        {props.draft.rule === 'hari-raya'
          ? on && isEstimate(props.draft, on)
            ? 'Worked out by Calm Call. The official date is confirmed by moon sighting and may move by a day.'
            : on
              ? 'From the official Malaysian public holiday list. Calm Call moves it every year.'
              : "Calm Call doesn't know this year's date yet. Set it yourself for now."
          : 'Worked out by Calm Call every year.'}
      </Text>
      <Pressable onPress={props.onManual} hitSlop={8} style={{ marginTop: 10 }}>
        <Text style={{ color: t.accent, fontWeight: '600' }}>Set the date myself instead</Text>
      </Pressable>
    </View>
  );
}

function blank(): ImportantDate {
  return { id: newId(), title: '', personId: null, date: todayKey(), yearly: true, remindDaysBefore: 3 };
}
