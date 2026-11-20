import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useFamily } from '../family/family';
import { CallEntry, formatDay, personLabel } from '../storage';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Button, Chip, Field, SectionTitle, Sheet, base } from '../ui';

/** Fix a logged call from History: who it was with, its note, or delete it. */
export function CallEditSheet(props: { call: CallEntry | null; onClose: () => void }) {
  const { data, update } = useStore();
  const family = useFamily();
  const t = useTheme();
  const [personId, setPersonId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (props.call) {
      setPersonId(props.call.personId);
      setNote(props.call.note ?? '');
    }
  }, [props.call]);

  const call = props.call;
  if (!call) return null;

  const save = () => {
    const cleanNote = note.trim() || undefined;
    const moved = personId !== call.personId;
    // one entry per person per day: if they already have a call that day, merge into it
    const clash = moved ? data.calls.find((c) => c.date === call.date && c.personId === personId && c.id !== call.id) : null;
    update((d) => ({
      ...d,
      calls: clash
        ? d.calls
            .filter((c) => c.id !== call.id)
            .map((c) =>
              c.id === clash.id
                ? { ...c, note: [c.note, cleanNote].filter(Boolean).join('\n') || undefined }
                : c,
            )
        : d.calls.map((c) => (c.id === call.id ? { ...c, personId, note: cleanNote } : c)),
    }));
    if (moved) {
      family.removeCall(call.personId, call.date);
      family.postCall(personId, call.date);
    }
    props.onClose();
  };

  const remove = () =>
    Alert.alert('Delete this call?', formatDay(call.date), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          update((d) => ({ ...d, calls: d.calls.filter((c) => c.id !== call.id) }));
          family.removeCall(call.personId, call.date);
          props.onClose();
        },
      },
    ]);

  return (
    <Sheet visible={!!props.call} title="Edit call" onClose={props.onClose} onAction={save}>
      <Text style={{ color: t.muted, fontSize: 14, marginBottom: 4 }}>{formatDay(call.date, true)}</Text>

      <SectionTitle>Who was it with?</SectionTitle>
      <View style={base.wrap}>
        {data.people.map((p) => (
          <Chip key={p.id} label={personLabel(p)} selected={personId === p.id} onPress={() => setPersonId(p.id)} />
        ))}
        <Chip label="Someone else" selected={personId === null} onPress={() => setPersonId(null)} />
      </View>

      <SectionTitle>Note</SectionTitle>
      <Field
        value={note}
        onChangeText={setNote}
        placeholder="Anything worth remembering?"
        multiline
        style={{ minHeight: 80, textAlignVertical: 'top' }}
      />

      <Button title="Delete call" kind="danger" onPress={remove} style={{ marginTop: 28 }} />
    </Sheet>
  );
}
