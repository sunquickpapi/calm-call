import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Share, Switch, Text, View } from 'react-native';
import { shortcutLink } from '../calls';
import { appLink } from '../links';
import { pickContact } from '../pickContact';
import { hasNative } from '../native';
import { Person, formatMinutes, newId } from '../storage';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Avatar, Button, Card, Chip, Field, SectionTitle, Sheet, Stepper, base, HAIR, Segmented } from '../ui';

export const EMOJIS = [
  '👩', '👨', '👵', '👴', '🧕', '🧔', '👳‍♂️', '👩‍🦳',
  '👧', '👦', '👶', '🧑', '👩‍🎓', '👨‍💼', '👩‍🍳', '👨‍🌾',
  '💛', '❤️', '🌸', '🌙', '⭐', '🏠', '☕', '🐱',
];

/** First letters of the first two words: "Mak Long" → "ML". */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/** Letters become short uppercase initials (max 3); anything else (emoji) is kept as typed. */
export function cleanPicture(v: string): string {
  const t = v.trim();
  if (/^[A-Za-z0-9 .]*$/.test(t)) return t.replace(/[\s.]/g, '').slice(0, 3).toUpperCase();
  return t;
}

/** Add or edit one person. Pass person=null to add a new one. */
export function PersonEditSheet(props: { visible: boolean; person: Person | null; onClose: () => void }) {
  const { data, update } = useStore();
  const t = useTheme();
  const [draft, setDraft] = useState<Person>(blank());

  useEffect(() => {
    if (props.visible) setDraft(props.person ?? blank());
  }, [props.visible, props.person]);

  const isNew = !props.person;

  const save = () => {
    if (!draft.name.trim()) {
      Alert.alert('Add a name first');
      return;
    }
    const clean = {
      ...draft,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      emoji: draft.emoji.trim() || initialsOf(draft.name),
    };
    update((d) => ({
      ...d,
      people: isNew ? [...d.people, clean] : d.people.map((p) => (p.id === clean.id ? clean : p)),
    }));
    props.onClose();
  };

  // calmcall:// in the installed app; Expo Go needs its own exp:// form
  const link = (kind: 'call' | 'log') => (hasNative ? appLink(kind, draft.name) : shortcutLink(kind, draft.name.trim()));

  const remove = () => {
    if (data.people.length <= 1) {
      Alert.alert('Keep at least one person');
      return;
    }
    Alert.alert(`Remove ${draft.name}?`, 'Their call history stays in History.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          update((d) => ({
            ...d,
            people: d.people.filter((p) => p.id !== draft.id),
            topics: d.topics.filter((x) => x.personId !== draft.id),
            dates: d.dates.map((x) => (x.personId === draft.id ? { ...x, personId: null } : x)),
          }));
          props.onClose();
        },
      },
    ]);
  };

  return (
    <Sheet visible={props.visible} title={isNew ? 'Add person' : 'Edit person'} onClose={props.onClose} onAction={save}>
      {Platform.OS !== 'web' ? (
        <Button
          icon="person-add-outline"
          kind="secondary"
          title={isNew ? 'Choose from Contacts' : 'Update from Contacts'}
          onPress={async () => {
            const c = await pickContact();
            if (!c) return;
            setDraft((d) => ({ ...d, name: c.name || d.name, phone: c.phone || d.phone }));
          }}
          style={{ marginTop: 8, marginBottom: 4 }}
        />
      ) : null}
      <Field
        label="Name"
        value={draft.name}
        onChangeText={(name) => setDraft({ ...draft, name })}
        placeholder="e.g. Mak, Abah, Tok"
      />
      <Field
        label="Phone number"
        value={draft.phone}
        onChangeText={(phone) => setDraft({ ...draft, phone })}
        placeholder="+60 12-345 6789"
        keyboardType="phone-pad"
      />

      <Text style={{ color: t.muted, fontSize: 13, marginBottom: 8 }}>How do you usually reach them?</Text>
      <Segmented
        values={['Phone Call', 'WhatsApp']}
        selected={draft.via === 'whatsapp' ? 1 : 0}
        onChange={(i) => setDraft({ ...draft, via: i === 1 ? 'whatsapp' : 'phone' })}
        style={{ marginBottom: 6 }}
      />
      {draft.via === 'whatsapp' ? (
        <Text style={{ color: t.muted, fontSize: 12, marginBottom: 14, lineHeight: 17 }}>
          The call button will open your WhatsApp chat with them. Tap the phone or video icon there to call.
        </Text>
      ) : (
        <View style={{ height: 8 }} />
      )}

      <Text style={{ color: t.muted, fontSize: 13, marginBottom: 8 }}>Picture</Text>
      <Card>
        <View style={[base.row, { gap: 14 }]}>
          <Avatar emoji={draft.emoji || initialsOf(draft.name)} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.muted, fontSize: 12, marginBottom: 6 }}>Custom picture</Text>
            <Field
              value={EMOJIS.includes(draft.emoji) ? '' : draft.emoji}
              onChangeText={(v) => setDraft({ ...draft, emoji: cleanPicture(v) })}
              placeholder="Emoji or initials"
              maxLength={11}
              autoCorrect={false}
              autoCapitalize="characters"
              style={{ textAlign: 'center', fontSize: 22 }}
            />
          </View>
        </View>
        <Text style={{ color: t.muted, fontSize: 12, marginTop: 2, lineHeight: 17 }}>
          This box is only for the picture: one emoji (use the emoji key on your keyboard) or up to 3
          letters. Their name goes in the Name box above.
        </Text>

        <View style={[base.wrap, { marginTop: 12, gap: 6 }]}>
          {EMOJIS.map((e) => {
            const selected = draft.emoji === e;
            return (
              <Pressable
                key={e}
                onPress={() => setDraft({ ...draft, emoji: e })}
                accessibilityLabel={`Use ${e}`}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? t.accentSoft : 'transparent',
                  borderWidth: 2,
                  borderColor: selected ? t.accent : 'transparent',
                }}
              >
                <Text style={{ fontSize: 24 }}>{e}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => setDraft({ ...draft, emoji: initialsOf(draft.name) })}
          disabled={!draft.name.trim()}
          style={{ marginTop: 10, opacity: draft.name.trim() ? 1 : 0.4 }}
          hitSlop={8}
        >
          <Text style={{ color: t.accent, fontWeight: '600' }}>
            Use initials{draft.name.trim() ? ` (${initialsOf(draft.name)})` : ''}
          </Text>
        </Pressable>
      </Card>

      <Card style={{ marginTop: 12, paddingVertical: 4 }}>
        <Stepper
          label="Remind me if I haven't called in"
          value={`${draft.everyDays} day${draft.everyDays > 1 ? 's' : ''}`}
          onMinus={() => setDraft({ ...draft, everyDays: Math.max(1, draft.everyDays - 1) })}
          onPlus={() => setDraft({ ...draft, everyDays: Math.min(60, draft.everyDays + 1) })}
        />
      </Card>
      <Text style={{ color: t.muted, fontSize: 13, marginTop: 8, lineHeight: 18 }}>
        For example: parents every 5 days, grandparents every 14 days.
      </Text>

      <SectionTitle>Best time to call</SectionTitle>
      <Card style={{ paddingVertical: 8 }}>
        <View style={[base.row, { justifyContent: 'space-between', paddingVertical: 6 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: t.text, fontSize: 16 }}>Only remind me when they're free</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
              e.g. after Abah's work, or before Mak sleeps
            </Text>
          </View>
          <Switch
            value={!!draft.window}
            onValueChange={(on) => setDraft({ ...draft, window: on ? { start: 20 * 60, end: 22 * 60 } : null })}
            trackColor={{ true: t.accent, false: t.line }}
          />
        </View>
        {draft.window ? (
          <>
            <View style={{ height: HAIR, backgroundColor: t.line, marginVertical: 4 }} />
            <Stepper
              label="From"
              value={formatMinutes(draft.window.start)}
              onMinus={() => setDraft({ ...draft, window: { ...draft.window!, start: (draft.window!.start + 1410) % 1440 } })}
              onPlus={() => setDraft({ ...draft, window: { ...draft.window!, start: (draft.window!.start + 30) % 1440 } })}
            />
            <Stepper
              label="Until"
              value={formatMinutes(draft.window.end)}
              onMinus={() => setDraft({ ...draft, window: { ...draft.window!, end: (draft.window!.end + 1410) % 1440 } })}
              onPlus={() => setDraft({ ...draft, window: { ...draft.window!, end: (draft.window!.end + 30) % 1440 } })}
            />
          </>
        ) : null}
      </Card>
      {draft.window ? (
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 8, lineHeight: 18 }}>
          Reminders for {draft.name || 'them'} arrive at {formatMinutes(draft.window.start)}, and the app shows
          when it's a good time to call.
        </Text>
      ) : null}

      {!isNew && draft.name.trim() ? (
        <>
          <SectionTitle>Shortcuts app</SectionTitle>
          <Text style={{ color: t.muted, fontSize: 13, marginBottom: 10, lineHeight: 18, paddingHorizontal: 16 }}>
            Copy a link, then in the Shortcuts app make a shortcut with the "Open URLs" action and paste it. Name the
            shortcut (like "Call {draft.name.trim()}") to say it to Siri, or add it to your Home Screen.
          </Text>
          <Button
            icon="call-outline"
            kind="secondary"
            title={`"Call ${draft.name.trim()}" link`}
            onPress={() => Share.share({ message: link('call') })}
          />
          <Button
            icon="checkmark-circle-outline"
            kind="secondary"
            title={`"I called ${draft.name.trim()}" link`}
            onPress={() => Share.share({ message: link('log') })}
            style={{ marginTop: 10 }}
          />
        </>
      ) : null}

      {!isNew && <Button title="Remove person" kind="danger" onPress={remove} style={{ marginTop: 28 }} />}
    </Sheet>
  );
}

function blank(): Person {
  return { id: newId(), name: '', phone: '', everyDays: 7, emoji: '' };
}
