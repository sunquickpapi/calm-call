import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Avatar, Field, Footnote, SectionTitle, Sheet } from '../ui';
import { EMOJIS, cleanPicture, initialsOf } from './PersonEditSheet';

/** Edit your own name and picture (shown at the top of the Profile tab). */
export function ProfileEditSheet(props: { visible: boolean; onClose: () => void }) {
  const { data, update } = useStore();
  const t = useTheme();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');

  useEffect(() => {
    if (!props.visible) return;
    setName(data.settings.myName ?? data.family?.myName ?? '');
    setEmoji(data.settings.myEmoji ?? '');
  }, [props.visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const picture = emoji.trim() || initialsOf(name) || '🙂';

  const save = () => {
    update((d) => ({
      ...d,
      settings: { ...d.settings, myName: name.trim() || undefined, myEmoji: emoji.trim() || undefined },
    }));
    props.onClose();
  };

  return (
    <Sheet visible={props.visible} title="Edit profile" onClose={props.onClose} actionLabel="Done" onAction={save}>
      <View style={{ alignItems: 'center', marginTop: 12 }}>
        <Avatar emoji={picture} size={96} />
      </View>

      <SectionTitle>Name</SectionTitle>
      <Field value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words" returnKeyType="done" />

      <SectionTitle>Picture</SectionTitle>
      <View style={{ backgroundColor: t.card, borderRadius: 12, padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {EMOJIS.map((e) => {
          const selected = emoji === e;
          return (
            <Pressable
              key={e}
              onPress={() => setEmoji(selected ? '' : e)}
              accessibilityLabel={`Use ${e}`}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? t.accentSoft : 'transparent',
                borderWidth: selected ? 2 : 0,
                borderColor: t.accent,
              }}
            >
              <Text style={{ fontSize: 24 }}>{e}</Text>
            </Pressable>
          );
        })}
      </View>
      <Field
        value={EMOJIS.includes(emoji) ? '' : emoji}
        onChangeText={(v) => setEmoji(cleanPicture(v))}
        placeholder="Or type an emoji or initials"
        maxLength={11}
        autoCorrect={false}
        autoCapitalize="characters"
        style={{ marginTop: 12 }}
      />
      <Footnote>Leave the picture empty to use your initials.</Footnote>
    </Sheet>
  );
}
