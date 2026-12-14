import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { formatDay, isAsk, newId, todayKey } from '../storage';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Button, Card, Checkbox, Chip, Field, Footnote, SectionTitle, Segmented, Sheet, base } from '../ui';

/** Everything still to tell (or ask) people, plus a box to save something new. Opened from Home. */
export function TopicsSheet(props: { visible: boolean; onClose: () => void; initialKind?: 'tell' | 'ask' }) {
  const { data, update } = useStore();
  const t = useTheme();
  const [text, setText] = useState('');
  const [forId, setForId] = useState<string | null>(null);
  const [kindPick, setKindPick] = useState<'tell' | 'ask' | null>(null);
  const kind = kindPick ?? (isAsk({ text }) ? 'ask' : 'tell');

  useEffect(() => {
    if (props.visible) {
      setText('');
      setKindPick(props.initialKind ?? null);
    }
  }, [props.visible]);

  const add = () => {
    if (!text.trim()) return;
    update((d) => ({
      ...d,
      topics: [...d.topics, { id: newId(), personId: forId, text: text.trim(), done: false, createdAt: todayKey(), kind }],
    }));
    setText('');
    setKindPick(kind); // stay on the same tab for the next one
  };

  const toggle = (id: string) =>
    update((d) => ({ ...d, topics: d.topics.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));

  // only what belongs to the selected tab: news under "Tell them", questions under "Ask them"
  const open = data.topics.filter((x) => !x.done && (isAsk(x) ? 'ask' : 'tell') === kind);
  // group by person, "Everyone" last
  const groups = [
    ...data.people.map((p) => ({ key: p.id, title: p.name, items: open.filter((x) => x.personId === p.id) })),
    { key: 'all', title: 'Everyone', items: open.filter((x) => x.personId === null) },
  ].filter((g) => g.items.length > 0);

  return (
    <Sheet visible={props.visible} title="Things to tell" onClose={props.onClose}>
      <Segmented values={['Tell them', 'Ask them']} selected={kind === 'ask' ? 1 : 0} onChange={(i) => setKindPick(i === 1 ? 'ask' : 'tell')} />
      <Field
        value={text}
        onChangeText={setText}
        placeholder={kind === 'ask' ? 'e.g. How did the clinic visit go?' : 'e.g. Got the internship!'}
        onSubmitEditing={add}
        returnKeyType="done"
        autoFocus={open.length === 0}
      />
      <View style={base.wrap}>
        <Chip label="Everyone" selected={forId === null} onPress={() => setForId(null)} />
        {data.people.map((p) => (
          <Chip key={p.id} label={p.name} selected={forId === p.id} onPress={() => setForId(p.id)} />
        ))}
      </View>
      <Button title={kind === 'ask' ? 'Add question' : 'Add'} onPress={add} disabled={!text.trim()} style={{ marginTop: 4 }} />

      {groups.length === 0 ? (
        <Footnote style={{ marginTop: 20 }}>
          {kind === 'ask'
            ? "No questions saved yet. Add things to ask, like how an appointment went, and they'll show on each person's page before you call."
            : "Nothing to tell yet. Add news as it happens, and it'll show on each person's page before you call."}
        </Footnote>
      ) : (
        groups.map((g) => (
          <View key={g.key}>
            <SectionTitle>{g.title}</SectionTitle>
            <Card style={{ paddingVertical: 2 }}>
              {g.items.map((x) => (
                <Checkbox
                  key={x.id}
                  checked={x.done}
                  onPress={() => toggle(x.id)}
                  label={x.text}
                  sub={x.dueDate ? `Follow up ${formatDay(x.dueDate)}` : undefined}
                />
              ))}
            </Card>
          </View>
        ))
      )}
      {groups.length > 0 ? (
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 8, paddingHorizontal: 16 }}>
          {kind === 'ask' ? "Tick when you've asked it." : "Tick when you've told them."}
        </Text>
      ) : null}
    </Sheet>
  );
}
