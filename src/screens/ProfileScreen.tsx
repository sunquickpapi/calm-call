import DateTimePicker from '@react-native-community/datetimepicker';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import appJson from '../../app.json';
import { exportBackup, pickBackup } from '../backup';
import { LogoMark } from '../logo';
import { cityOf, maghribAt } from '../prayer';
import { PendingReminder, listPending, sendTestReminder } from '../reminders';
import { CitySheet } from '../sheets/CitySheet';
import { PersonEditSheet, initialsOf } from '../sheets/PersonEditSheet';
import { ProfileEditSheet } from '../sheets/ProfileEditSheet';
import { RemindersSheet } from '../sheets/RemindersSheet';
import { callsInMonth, weeklyStreak } from '../stats';
import { Person, formatDay, keyToDate, todayKey } from '../storage';
import { useStore } from '../store';
import { TAB_BAR_SPACE } from '../TabBar';
import { useTheme } from '../theme';
import { Avatar, Footnote, Group, HAIR, LargeTitle, Row, SectionTitle, Segmented } from '../ui';

/** iOS system colours for the icon tiles, as in the Settings app. */
const TILE = {
  red: '#FF3B30',
  orange: '#FF9500',
  indigo: '#5856D6',
  blue: '#007AFF',
  teal: '#30B0C7',
  green: '#34C759',
  gray: '#8E8E93',
};

const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/**
 * Profile: you at the top, a glance at your calling, then everything you can set,
 * grouped the way the iPhone's Settings app groups things.
 */
export function ProfileScreen(props: { now: Date }) {
  const { data, update } = useStore();
  const t = useTheme();
  const [editingMe, setEditingMe] = useState(false);
  const [editing, setEditing] = useState<Person | null | 'new'>(null);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [pending, setPending] = useState<PendingReminder[] | null>(null);

  const s = data.settings;
  const remindersOn = !s.remindersOff;
  const setSettings = (patch: Partial<typeof s>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  // reminders re-plan shortly after any change, so read the queue a moment later
  const refreshPending = useCallback(() => {
    listPending()
      .then(setPending)
      .catch(() => setPending([]));
  }, []);
  useEffect(() => {
    const id = setTimeout(refreshPending, 900);
    return () => clearTimeout(id);
  }, [data, refreshPending]);

  // ---- you ----
  const myName = s.myName ?? data.family?.myName ?? '';
  const myPicture = s.myEmoji || initialsOf(myName) || '🙂';
  const firstCall = data.calls.reduce<string | null>((min, c) => (!min || c.date < min ? c.date : min), null);
  const since = firstCall
    ? keyToDate(firstCall).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : null;
  const n = data.people.length;
  const subline =
    n === 0
      ? 'Add the people you want to call'
      : `${n} ${n === 1 ? 'person' : 'people'}${since ? ` · calling since ${since}` : ''}`;

  // ---- numbers ----
  const thisMonth = callsInMonth(data.calls, props.now.getFullYear(), props.now.getMonth()).length;
  const streak = weeklyStreak(data.calls, props.now);

  // ---- reminder time ----
  const reminderAt = new Date(2000, 0, 1, s.hour, s.minute);
  const bump = (delta: number) => {
    const total = (s.hour * 60 + s.minute + delta + 1440) % 1440;
    setSettings({ hour: Math.floor(total / 60), minute: total % 60 });
  };

  // ---- backup ----
  const doExport = async () => {
    try {
      await exportBackup(data);
      setSettings({ lastBackup: todayKey() });
    } catch (e) {
      Alert.alert("Couldn't make a backup", e instanceof Error ? e.message : String(e));
    }
  };
  const doRestore = async () => {
    try {
      const b = await pickBackup();
      if (!b) return;
      const when = b.exportedAt
        ? new Date(b.exportedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
        : 'an earlier date';
      Alert.alert(
        'Restore this backup?',
        `From ${when}: ${b.data.people.length} people, ${b.data.calls.length} calls, ${b.data.dates.length} dates.\n\nThis replaces everything on this phone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          // keep this phone's own Family Circle link: circle access belongs to the phone, not the file
          { text: 'Restore', style: 'destructive', onPress: () => update((d) => ({ ...b.data, family: d.family ?? null })) },
        ],
      );
    } catch (e) {
      Alert.alert("Couldn't restore", e instanceof Error ? e.message : String(e));
    }
  };

  const toggle = (value: boolean, onChange: (v: boolean) => void) => (
    <Switch value={value} onValueChange={onChange} trackColor={{ true: t.good, false: t.fill }} />
  );

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE }}>
      <LargeTitle>Profile</LargeTitle>

      {/* you */}
      <Pressable
        onPress={() => setEditingMe(true)}
        accessibilityRole="button"
        accessibilityLabel="Edit your name and picture"
        style={({ pressed }) => ({ alignItems: 'center', paddingTop: 8, opacity: pressed ? 0.7 : 1 })}
      >
        <Avatar emoji={myPicture} size={88} />
        <Text style={{ fontSize: 24, fontWeight: '700', color: myName ? t.text : t.muted, marginTop: 12 }}>
          {myName || 'Your name'}
        </Text>
        <Text style={{ fontSize: 15, color: t.muted, marginTop: 3 }}>{subline}</Text>
        <View style={{ marginTop: 12, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: t.accentSoft }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: t.accent }}>Edit profile</Text>
        </View>
      </Pressable>

      {/* numbers */}
      <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 12, marginTop: 24, paddingVertical: 14 }}>
        <Stat value={thisMonth} label="This month" />
        <View style={{ width: HAIR, backgroundColor: t.line, marginVertical: 4 }} />
        <Stat value={streak} label={streak === 1 ? 'Week in a row' : 'Weeks in a row'} />
        <View style={{ width: HAIR, backgroundColor: t.line, marginVertical: 4 }} />
        <Stat value={data.calls.length} label="All calls" />
      </View>

      {/* people */}
      <SectionTitle>People</SectionTitle>
      <Group inset={16 + 36 + 12}>
        {data.people.map((p) => (
          <Row
            key={p.id}
            left={<Avatar emoji={p.emoji} size={36} />}
            title={p.name}
            sub={`Every ${p.everyDays} ${p.everyDays === 1 ? 'day' : 'days'} · ${
              p.via === 'whatsapp' ? 'WhatsApp' : p.phone ? 'Phone' : 'No number yet'
            }`}
            onPress={() => setEditing(p)}
          />
        ))}
        <Row title="Add someone" action onPress={() => setEditing('new')} />
      </Group>

      {/* reminders */}
      <SectionTitle>Reminders</SectionTitle>
      <Group>
        <Row
          icon="notifications"
          tint={TILE.red}
          title="Send reminders"
          right={toggle(remindersOn, (on) => setSettings({ remindersOff: !on }))}
        />
        {remindersOn ? (
          <Row
            icon="time"
            tint={TILE.orange}
            title="Reminder time"
            value={Platform.OS === 'ios' ? undefined : time(reminderAt)}
            onPress={Platform.OS === 'ios' ? undefined : () => bump(30)}
            chevron={false}
            right={
              Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={reminderAt}
                  mode="time"
                  display="compact"
                  minuteInterval={5}
                  accentColor={t.accent}
                  themeVariant={t.dark ? 'dark' : 'light'}
                  onValueChange={(_e, d) => setSettings({ hour: d.getHours(), minute: d.getMinutes() })}
                />
              ) : undefined
            }
          />
        ) : null}
        <Row
          icon="list"
          tint={TILE.indigo}
          title="Coming up"
          value={pending === null ? '…' : String(pending.length)}
          onPress={() => setRemindersOpen(true)}
        />
        <Row
          icon="paper-plane"
          tint={TILE.blue}
          title="Send a test reminder"
          onPress={() => {
            sendTestReminder(data.people[0]);
            Alert.alert('Test reminder on its way', 'Go to your home screen. It arrives in about 5 seconds.');
          }}
          chevron={false}
        />
      </Group>
      <Footnote>
        {remindersOn
          ? 'Call reminders, date heads-ups and follow-ups arrive at this time. Logging a call quiets that person until they’re due again.'
          : 'Every reminder from Calm Call is paused.'}
      </Footnote>

      {/* prayer times */}
      <SectionTitle>Prayer times</SectionTitle>
      <Group>
        <Row
          icon="moon"
          tint={TILE.teal}
          title="Quiet during Maghrib"
          right={toggle(s.avoidMaghrib, (avoidMaghrib) => setSettings({ avoidMaghrib }))}
        />
        {s.avoidMaghrib ? (
          <Row icon="location" tint={TILE.green} title="Area" value={cityOf(s.city).name} onPress={() => setCityOpen(true)} />
        ) : null}
      </Group>
      <Footnote>
        {s.avoidMaghrib
          ? `Maghrib today in ${cityOf(s.city).name} is at ${time(maghribAt(props.now, s.city))}. Reminders due from 10 minutes before until 30 minutes after it wait until it’s over.`
          : 'Reminders may arrive during Maghrib.'}
      </Footnote>

      {/* appearance */}
      <SectionTitle>Appearance</SectionTitle>
      <Segmented
        values={['System', 'Light', 'Dark']}
        selected={s.appearance === 'light' ? 1 : s.appearance === 'dark' ? 2 : 0}
        onChange={(i) => setSettings({ appearance: i === 1 ? 'light' : i === 2 ? 'dark' : undefined })}
        style={{ marginBottom: 0 }}
      />
      <Footnote>System matches your iPhone's Light or Dark setting. The button on Home switches between them.</Footnote>

      {/* backup */}
      <SectionTitle>Backup</SectionTitle>
      <Group>
        <Row
          icon="cloud-upload"
          tint={TILE.blue}
          title="Save a backup"
          sub={s.lastBackup ? `Last saved ${formatDay(s.lastBackup)}` : 'No backup yet'}
          onPress={doExport}
        />
        <Row icon="cloud-download" tint={TILE.gray} title="Restore from a backup" onPress={doRestore} />
      </Group>
      <Footnote>
        Your people, calls, notes and dates are kept only on this phone. Save a backup to Files or iCloud Drive so nothing is
        lost if you change phones.
      </Footnote>

      {/* about */}
      <SectionTitle>About</SectionTitle>
      <Group>
        <Row left={<LogoMark size={29} />} title="Calm Call" value={`Version ${appJson.expo.version}`} />
      </Group>

      <ProfileEditSheet visible={editingMe} onClose={() => setEditingMe(false)} />
      <PersonEditSheet visible={editing !== null} person={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      <RemindersSheet visible={remindersOpen} onClose={() => setRemindersOpen(false)} pending={pending} refresh={refreshPending} />
      <CitySheet visible={cityOpen} onClose={() => setCityOpen(false)} />
    </ScrollView>
  );
}

function Stat(props: { value: number; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: t.text, fontVariant: ['tabular-nums'] }}>{props.value}</Text>
      <Text style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{props.label}</Text>
    </View>
  );
}
