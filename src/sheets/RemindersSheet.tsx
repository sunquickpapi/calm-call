import { useState } from 'react';
import { Text, View } from 'react-native';
import { PendingReminder, rescheduleAll } from '../reminders';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Footnote, Group, HAIR, Row, SectionTitle, Sheet } from '../ui';

const fmtWhen = (d: Date | null) =>
  d
    ? d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : 'Time not recorded';

/** Everything this copy of the app has asked the iPhone to show, plus a way to rebuild it. */
export function RemindersSheet(props: {
  visible: boolean;
  onClose: () => void;
  pending: PendingReminder[] | null;
  refresh: () => void;
}) {
  const { data } = useStore();
  const t = useTheme();
  const [rebuilding, setRebuilding] = useState(false);
  const remindersOn = !data.settings.remindersOff;
  const list = props.pending;

  const rebuild = async () => {
    setRebuilding(true);
    await rescheduleAll(data).catch(() => {});
    props.refresh();
    setRebuilding(false);
  };

  return (
    <Sheet visible={props.visible} title="Coming up" onClose={props.onClose}>
      <SectionTitle>{list && list.length ? `${list.length} scheduled on this phone` : 'On this phone'}</SectionTitle>
      <View style={{ backgroundColor: t.card, borderRadius: 12, overflow: 'hidden' }}>
        {list === null ? (
          <Text style={{ color: t.muted, padding: 16 }}>Checking…</Text>
        ) : list.length === 0 ? (
          <Text style={{ color: t.muted, padding: 16 }}>
            {remindersOn ? 'Nothing scheduled right now.' : 'Reminders are turned off.'}
          </Text>
        ) : (
          list.map((r, i) => (
            <View key={r.id}>
              {i > 0 ? <View style={{ height: HAIR, backgroundColor: t.line, marginLeft: 16 }} /> : null}
              <View style={{ paddingVertical: 10, paddingHorizontal: 16 }}>
                <Text style={{ color: t.muted, fontSize: 13 }}>{fmtWhen(r.at)}</Text>
                <Text style={{ color: t.text, fontSize: 17, marginTop: 2 }} numberOfLines={1}>
                  {r.title}
                </Text>
                <Text style={{ color: t.muted, fontSize: 15, marginTop: 1 }} numberOfLines={2}>
                  {r.body}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
      <Footnote>
        This is everything Calm Call has asked your iPhone to show. A reminder that isn't listed here comes from another copy
        of the app, such as an old one in Expo Go.
      </Footnote>

      <View style={{ marginTop: 28 }}>
        <Group inset={16}>
          <Row title={rebuilding ? 'Rebuilding…' : 'Clear and rebuild reminders'} action onPress={rebuilding ? undefined : rebuild} />
        </Group>
      </View>
      <Footnote>Use this if a reminder looks wrong or out of date.</Footnote>
    </Sheet>
  );
}
