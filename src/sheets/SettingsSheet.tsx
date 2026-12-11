import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { exportBackup, pickBackup } from '../backup';
import { CITIES, cityOf, maghribAt } from '../prayer';
import { PendingReminder, listPending, rescheduleAll, sendTestReminder } from '../reminders';
import { Person, formatDay, todayKey } from '../storage';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Avatar, Button, Card, Chevron, Chip, SectionTitle, Sheet, Stepper, HAIR } from '../ui';
import { PersonEditSheet } from './PersonEditSheet';

export function SettingsSheet(props: { visible: boolean; onClose: () => void }) {
  const { data, update } = useStore();
  const t = useTheme();
  const [editing, setEditing] = useState<Person | null | 'new'>(null);
  const [pending, setPending] = useState<PendingReminder[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);

  const refreshPending = useCallback(() => {
    listPending()
      .then(setPending)
      .catch(() => setPending([]));
  }, []);
  // refresh the list when Settings opens, and shortly after any change (reminders re-plan 0.4 s after a change)
  useEffect(() => {
    if (!props.visible) return;
    const t = setTimeout(refreshPending, 900);
    return () => clearTimeout(t);
  }, [props.visible, data, refreshPending]);

  const rebuild = async () => {
    setRebuilding(true);
    await rescheduleAll(data).catch(() => {});
    refreshPending();
    setRebuilding(false);
  };
  const remindersOn = !data.settings.remindersOff;

  const doExport = async () => {
    try {
      await exportBackup(data);
      update((d) => ({ ...d, settings: { ...d.settings, lastBackup: todayKey() } }));
    } catch (e) {
      Alert.alert("Couldn't make a backup", e instanceof Error ? e.message : String(e));
    }
  };

  const doRestore = async () => {
    try {
      const b = await pickBackup();
      if (!b) return;
      const when = b.exportedAt ? new Date(b.exportedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'an earlier date';
      Alert.alert(
        'Restore this backup?',
        `From ${when}: ${b.data.people.length} people, ${b.data.calls.length} calls, ${b.data.dates.length} dates.\n\nThis replaces everything on this phone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            // keep this phone's own Family Circle link: circle access belongs to the phone, not the file
            onPress: () => update((d) => ({ ...b.data, family: d.family ?? null })),
          },
        ],
      );
    } catch (e) {
      Alert.alert("Couldn't restore", e instanceof Error ? e.message : String(e));
    }
  };
  const fmtWhen = (d: Date | null) =>
    d
      ? d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
      : 'Time not recorded';

  const { hour, minute } = data.settings;
  const timeLabel = new Date(2000, 0, 1, hour, minute).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const bump = (delta: number) => {
    const total = (hour * 60 + minute + delta + 1440) % 1440;
    update((d) => ({ ...d, settings: { ...d.settings, hour: Math.floor(total / 60), minute: total % 60 } }));
  };

  return (
    <Sheet visible={props.visible} title="Settings" onClose={props.onClose}>
        <SectionTitle>People</SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {data.people.map((p, i) => (
            <Pressable
              key={p.id}
              onPress={() => setEditing(p)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 12,
                borderTopWidth: i ? HAIR : 0,
                borderTopColor: t.line,
                gap: 12,
              }}
            >
              <Avatar emoji={p.emoji} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{p.name}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>
                  {p.phone || 'No number yet'} · every {p.everyDays} days
                </Text>
              </View>
              <Chevron />
            </Pressable>
          ))}
        </Card>
        <Button icon="person-add-outline"
          title="Add someone" kind="secondary" onPress={() => setEditing('new')} style={{ marginTop: 12 }} />

        <SectionTitle>Reminders</SectionTitle>
        <Card style={{ paddingVertical: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: t.text, fontSize: 16 }}>Send reminders</Text>
              <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
                Turn off to pause every reminder from this app.
              </Text>
            </View>
            <Switch
              value={remindersOn}
              onValueChange={(on) => update((d) => ({ ...d, settings: { ...d.settings, remindersOff: !on } }))}
              trackColor={{ true: t.accent, false: t.line }}
            />
          </View>
          {remindersOn ? (
            <>
              <View style={{ height: HAIR, backgroundColor: t.line, marginVertical: 4 }} />
              <Stepper label="Evening reminder time" value={timeLabel} onMinus={() => bump(-30)} onPlus={() => bump(30)} />
            </>
          ) : null}
        </Card>

        <SectionTitle
          right={
            pending && pending.length > 5 ? (
              <Pressable onPress={() => setShowAll((v) => !v)} hitSlop={8}>
                <Text style={{ color: t.accent, fontWeight: '600' }}>{showAll ? 'Show less' : `See all ${pending.length}`}</Text>
              </Pressable>
            ) : undefined
          }
        >
          Coming up on this phone
        </SectionTitle>
        <Card style={{ paddingVertical: 4 }}>
          {pending === null ? (
            <Text style={{ color: t.muted, paddingVertical: 12 }}>Checking…</Text>
          ) : pending.length === 0 ? (
            <Text style={{ color: t.muted, paddingVertical: 12 }}>
              {remindersOn ? 'Nothing scheduled right now.' : 'Reminders are paused.'}
            </Text>
          ) : (
            (showAll ? pending : pending.slice(0, 5)).map((r, i) => (
              <View key={r.id} style={{ paddingVertical: 10, borderTopWidth: i ? HAIR : 0, borderTopColor: t.line }}>
                <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>{fmtWhen(r.at)}</Text>
                <Text style={{ color: t.text, fontSize: 15, fontWeight: '600', marginTop: 2 }} numberOfLines={1}>
                  {r.title}
                </Text>
                <Text style={{ color: t.muted, fontSize: 13, marginTop: 1 }} numberOfLines={2}>
                  {r.body}
                </Text>
              </View>
            ))
          )}
        </Card>
        <Button
          icon="refresh-outline"
          title={rebuilding ? 'Rebuilding…' : 'Clear & rebuild reminders'}
          kind="secondary"
          onPress={rebuild}
          disabled={rebuilding}
          style={{ marginTop: 12 }}
        />
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 8, lineHeight: 18 }}>
          This list is everything this app has asked your iPhone to show. A reminder that isn't listed here
          comes from another copy of the app in Expo Go.
        </Text>

        <SectionTitle>Backup</SectionTitle>
        <Card>
          <Text style={{ color: t.text, fontSize: 15, lineHeight: 21 }}>
            Your people, calls, notes and dates live only on this phone. Save a backup to Files or iCloud Drive so
            nothing is lost if you delete Expo Go or change phones.
          </Text>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 6 }}>
            {data.settings.lastBackup ? `Last backup: ${formatDay(data.settings.lastBackup, true)}` : 'No backup yet'}
          </Text>
        </Card>
        <Button icon="cloud-upload-outline" title="Save a backup" kind="secondary" onPress={doExport} style={{ marginTop: 12 }} />
        <Button icon="cloud-download-outline" title="Restore from a backup" kind="secondary" onPress={doRestore} style={{ marginTop: 10 }} />

        <SectionTitle>Prayer times</SectionTitle>
        <Card style={{ paddingVertical: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: t.text, fontSize: 16 }}>Don't remind me during Maghrib</Text>
              <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
                Today in {cityOf(data.settings.city).name}: Maghrib{' '}
                {maghribAt(new Date(), data.settings.city).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </Text>
            </View>
            <Switch
              value={data.settings.avoidMaghrib}
              onValueChange={(avoidMaghrib) => update((d) => ({ ...d, settings: { ...d.settings, avoidMaghrib } }))}
              trackColor={{ true: t.accent, false: t.line }}
            />
          </View>
        </Card>
        {data.settings.avoidMaghrib ? (
          <>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 10, marginBottom: 8 }}>
              Your parents' area (for prayer times)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {CITIES.map((c) => (
                <Chip
                  key={c.key}
                  label={c.name}
                  selected={data.settings.city === c.key}
                  onPress={() => update((d) => ({ ...d, settings: { ...d.settings, city: c.key } }))}
                />
              ))}
            </ScrollView>
            <Text style={{ color: t.muted, fontSize: 12, marginTop: 4, lineHeight: 17 }}>
              Reminders that land between 10 minutes before and 30 minutes after Maghrib move to just after.
              Times are calculated on your phone and may differ from JAKIM by a minute or two.
            </Text>
          </>
        ) : null}
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 8, lineHeight: 18 }}>
          Call reminders, date heads-ups and follow-ups arrive at this time. Logging a call cancels that
          person's reminders until they're due again.
        </Text>
        <Button
          icon="notifications-outline"
          title="Send a test reminder (in 5 seconds)"
          kind="secondary"
          onPress={() => sendTestReminder(data.people[0])}
          style={{ marginTop: 16 }}
        />
        <Text style={{ color: t.muted, fontSize: 13, marginTop: 8 }}>
          Go to your home screen after tapping to see it.
        </Text>

      <PersonEditSheet
        visible={props.visible && editing !== null}
        person={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
      />
    </Sheet>
  );
}
