import { useState } from 'react';
import { ActionSheetIOS, Alert, Pressable, Text, View } from 'react-native';
import { useCalls } from '../calls';
import { effectiveDays } from '../family/effective';
import { laterDay } from '../family/turns';
import { useFamily } from '../family/family';
import { callVerb } from '../contact';
import { Topic, formatDay, isAsk, lastCallKey, newId, openTopics, personStatus, todayKey, upcomingDates, yearsLabel } from '../storage';
import { learnedTime } from '../smart';
import { useStore } from '../store';
import { statusColor, useTheme } from '../theme';
import { Avatar, Button, Card, Checkbox, Chip, Field, Icon, SectionTitle, Sheet, base, HAIR, Segmented, haptic } from '../ui';
import { PersonEditSheet } from './PersonEditSheet';

/** Everything about one person: status, things to tell them, call button. */
export function PersonSheet(props: { personId: string | null; onClose: () => void }) {
  const { data, update } = useStore();
  const { startCall, logCall } = useCalls();
  const family = useFamily();
  const t = useTheme();
  const [text, setText] = useState('');
  /** null = decide from the text ("ask…" → Ask), until you tap Tell or Ask yourself */
  const [kindPick, setKindPick] = useState<'tell' | 'ask' | null>(null);
  const kind = kindPick ?? (isAsk({ text }) ? 'ask' : 'tell');
  const [editing, setEditing] = useState(false);
  const [allNotes, setAllNotes] = useState(false);

  const person = data.people.find((p) => p.id === props.personId);
  const visible = !!person;

  const famInfo = person ? family.infoFor(person.id) : null;
  const days = person ? effectiveDays(data.calls, person.id, famInfo) : null;
  const status = person ? personStatus(days, person.everyDays) : 'none';
  const topics = person ? openTopics(data.topics, person.id) : [];
  const followUps = topics.filter((x) => isAsk(x));
  const toTell = topics.filter((x) => !isAsk(x));
  const pastNotes = person
    ? data.calls
        .filter((c) => c.personId === person.id && c.note)
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const addTopic = () => {
    if (!person || !text.trim()) return;
    update((d) => ({
      ...d,
      topics: [
        ...d.topics,
        { id: newId(), personId: person.id, text: text.trim(), done: false, createdAt: todayKey(), kind },
      ],
    }));
    setText('');
    setKindPick(null);
  };

  const toggle = (id: string) =>
    update((d) => ({ ...d, topics: d.topics.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));

  if (!person) return null;
  // their dates (and family-wide ones) in the next 2 weeks
  const soonDates = upcomingDates(data.dates).filter(
    (d) => d.inDays <= 14 && (d.item.personId === null || d.item.personId === person.id),
  );

  /** Press and hold an item: edit it, move it between "everyone" and this person, or delete it. */
  const itemMenu = (x: Topic) => {
    const patch = (fn: (t: Topic) => Topic | null) =>
      update((d) => ({
        ...d,
        topics: d.topics.flatMap((y) => (y.id === x.id ? (fn(y) ? [fn(y) as Topic] : []) : [y])),
      }));
    // a native iOS action sheet (slides up from the bottom)
    const actions: { label: string; run: () => void }[] = [
      {
        label: 'Edit',
        run: () =>
          Alert.prompt('Edit', undefined, (v) => v.trim() && patch((y) => ({ ...y, text: v.trim() })), 'plain-text', x.text),
      },
      {
        label: isAsk(x) ? 'Make It News to Tell' : 'Make It a Question to Ask',
        run: () => patch((y) => ({ ...y, kind: isAsk(y) ? 'tell' : 'ask', dueDate: isAsk(y) ? undefined : y.dueDate })),
      },
      {
        label: x.personId === null ? `Only for ${person.name}` : 'For Everyone',
        run: () => patch((y) => ({ ...y, personId: y.personId === null ? person.id : null })),
      },
      { label: 'Delete', run: () => patch(() => null) },
    ];
    haptic.tap();
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: x.text,
        options: [...actions.map((a) => a.label), 'Cancel'],
        destructiveButtonIndex: actions.length - 1,
        cancelButtonIndex: actions.length,
        tintColor: t.accent,
      },
      (i) => actions[i]?.run(),
    );
  };
  const usual = learnedTime(data.calls, person.id);
  const useUsualTime = () =>
    usual &&
    update((d) => ({
      ...d,
      people: d.people.map((p) => (p.id === person.id ? { ...p, window: { start: usual.start, end: usual.end } } : p)),
    }));
  const mine = lastCallKey(data.calls, person.id);
  const last = laterDay(mine, famInfo?.lastDay);
  const lastBy = famInfo && famInfo.lastDay && famInfo.lastDay === last && !famInfo.lastByMe && famInfo.lastDay !== mine ? famInfo.lastBy : null;

  return (
    <Sheet visible={visible} title={person.name} onClose={props.onClose}>
        <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
          <Avatar emoji={person.emoji} size={64} />
          <Text style={{ fontSize: 56, fontWeight: '700', color: statusColor(t, status) }}>{days ?? '–'}</Text>
          <Text style={{ fontSize: 16, color: t.text, fontWeight: '600' }}>
            {days === null ? 'No calls logged yet' : days === 0 ? 'Called today' : `day${days > 1 ? 's' : ''} since your last call`}
          </Text>
          <Text style={{ fontSize: 13, color: t.muted, marginTop: 6 }}>
            {last ? `Last call ${formatDay(last)}${lastBy ? ` by ${lastBy}` : ''} · ` : ''}reminder after {person.everyDays} days
          </Text>
          {famInfo && famInfo.memberCount > 1 ? (
            <Text style={{ fontSize: 13, color: famInfo.myTurn ? t.accent : t.muted, marginTop: 4, fontWeight: '600' }}>
              {famInfo.myTurn ? "It's your turn to call next" : `${famInfo.turnName}'s turn to call next`}
            </Text>
          ) : null}
        </Card>

        <SectionTitle>Before you call</SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {followUps.length + toTell.length + soonDates.length === 0 ? (
            <Text style={{ color: t.muted, paddingVertical: 12 }}>
              Nothing yet. Save news and questions as they come up, so you never run out of things to say.
            </Text>
          ) : null}
          {followUps.map((x) => (
            <Checkbox
              key={x.id}
              checked={x.done}
              onPress={() => toggle(x.id)}
              onLongPress={() => itemMenu(x)}
              label={x.text}
              sub={[x.dueDate ? `Ask · follow up ${formatDay(x.dueDate)}` : 'Ask', x.personId === null ? 'for everyone' : null]
                .filter(Boolean)
                .join(' · ')}
            />
          ))}
          {toTell.map((x) => (
            <Checkbox
              key={x.id}
              checked={x.done}
              onPress={() => toggle(x.id)}
              onLongPress={() => itemMenu(x)}
              label={x.text}
              sub={x.personId === null ? 'Tell · for everyone' : 'Tell'}
            />
          ))}
          {soonDates.map((d, i) => (
            <View
              key={d.item.id}
              style={{ flexDirection: 'row', gap: 10, paddingVertical: 12, borderTopWidth: followUps.length + toTell.length + i ? HAIR : 0, borderTopColor: t.line }}
            >
              <Icon name="gift-outline" size={20} color={t.accent} />
              <Text style={{ flex: 1, color: t.text, fontSize: 16 }}>
                {d.item.title} {d.inDays === 0 ? 'is today' : d.inDays === 1 ? 'is tomorrow' : `in ${d.inDays} days`}
                {yearsLabel(d.item, d.on) ? ` (${yearsLabel(d.item, d.on)})` : ''}
              </Text>
            </View>
          ))}
        </Card>
        {followUps.length + toTell.length > 0 ? (
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 6 }}>Tick when you've mentioned it. Press and hold to edit, move or delete.</Text>
        ) : null}
        <View style={{ marginTop: 12 }}>
          <Segmented
            values={['Tell them', 'Ask them']}
            selected={kind === 'ask' ? 1 : 0}
            onChange={(i) => setKindPick(i === 1 ? 'ask' : 'tell')}
          />
          <Field
            value={text}
            onChangeText={setText}
            placeholder={kind === 'ask' ? 'e.g. How did the clinic visit go?' : 'e.g. Got my exam result, A for Calculus'}
            onSubmitEditing={addTopic}
            returnKeyType="done"
          />
          <Button title={kind === 'ask' ? 'Add question' : 'Add'} kind="secondary" onPress={addTopic} disabled={!text.trim()} />
        </View>


        {usual && (
          <Card style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <View style={{ marginTop: 1 }}>
                <Icon name="sparkles-outline" size={17} color={t.accent} />
              </View>
              <Text style={{ flex: 1, color: t.text, fontSize: 15, lineHeight: 20 }}>
                You usually reach {person.name} around {usual.label} ({usual.hits} of your last {usual.total} calls).
              </Text>
            </View>
            {!person.window || person.window.start !== usual.start || person.window.end !== usual.end ? (
              <Pressable onPress={useUsualTime} hitSlop={8} style={{ marginTop: 10, marginLeft: 25 }}>
                <Text style={{ color: t.accent, fontWeight: '600' }}>Use as their best time</Text>
              </Pressable>
            ) : null}
          </Card>
        )}

        <Button
          icon={!person.phone ? 'create-outline' : person.via === 'whatsapp' ? 'logo-whatsapp' : 'call'}
          title={person.phone ? callVerb(person) : 'Add a phone number to call'}
          onPress={() => {
            if (!person.phone) return setEditing(true);
            props.onClose();
            startCall(person.id);
          }}
          style={{ marginTop: 16 }}
        />
        <Button
          icon="checkmark-circle-outline"
          title="Log a call (they called me)"
          kind="secondary"
          onPress={() => {
            props.onClose();
            logCall(person.id, true);
          }}
          style={{ marginTop: 10 }}
        />

        {pastNotes.length > 0 && (
          <>
            <SectionTitle
              right={
                pastNotes.length > 3 ? (
                  <Pressable onPress={() => setAllNotes((v) => !v)} hitSlop={8}>
                    <Text style={{ color: t.accent, fontWeight: '600' }}>
                      {allNotes ? 'Show less' : `See all ${pastNotes.length}`}
                    </Text>
                  </Pressable>
                ) : undefined
              }
            >
              From recent calls
            </SectionTitle>
            <Card style={{ paddingVertical: 4 }}>
              {(allNotes ? pastNotes : pastNotes.slice(0, 3)).map((c, i) => (
                <View
                  key={c.id}
                  style={{ paddingVertical: 10, borderTopWidth: i ? HAIR : 0, borderTopColor: t.line }}
                >
                  <Text style={{ color: t.muted, fontSize: 13 }}>{formatDay(c.date)}</Text>
                  <Text style={{ color: t.text, fontSize: 15, marginTop: 2 }}>{c.note}</Text>
                </View>
              ))}
            </Card>
          </>
        )}

        <Pressable onPress={() => setEditing(true)} style={{ marginTop: 28, alignItems: 'center' }} hitSlop={8}>
          <Text style={{ color: t.accent, fontSize: 16, fontWeight: '600' }}>Edit {person.name}</Text>
        </Pressable>

      <PersonEditSheet visible={visible && editing} person={person} onClose={() => setEditing(false)} />
    </Sheet>
  );
}
