/** The big-number tiles used on Home, History and Dates, so the three screens look alike. */
import { ReactNode } from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import { formatDay } from './storage';
import { useTheme } from './theme';
import { haptic, Icon, IconName } from './ui';

/** A rounded card that can be tapped. */
export function Tile(props: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
  style?: ViewStyle;
  /** Share a row's width with the tiles beside it (default). Off for a full-width tile. */
  grow?: boolean;
}) {
  const t = useTheme();
  const box: ViewStyle = {
    ...(props.grow === false ? {} : { flex: 1 }),
    minHeight: 112,
    backgroundColor: t.card,
    borderRadius: 16,
    padding: 14,
  };
  if (!props.onPress) return <View style={[box, props.style]}>{props.children}</View>;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        props.onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      style={({ pressed }) => [box, props.style, { opacity: pressed ? 0.7 : 1 }]}
    >
      {props.children}
    </Pressable>
  );
}

/** Small capitals above a tile's number, with an icon: "💬 TO TELL". */
export function TileLabel(props: { icon?: IconName; text: string; color?: string }) {
  const t = useTheme();
  const color = props.color ?? t.muted;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {props.icon ? <Icon name={props.icon} size={15} color={color} weight="medium" /> : null}
      <Text style={{ fontSize: 12, fontWeight: '600', color, letterSpacing: 0.3 }} numberOfLines={1}>
        {props.text.toUpperCase()}
      </Text>
    </View>
  );
}

/** A number with what it counts: "3 / This month". */
export function StatTile(props: { icon: IconName; label: string; value: string | number; sub?: string; color?: string }) {
  const t = useTheme();
  return (
    <Tile style={{ minHeight: 104, padding: 12 }} label={`${props.label}: ${props.value}`}>
      <TileLabel icon={props.icon} text={props.label} color={props.color ?? t.muted} />
      <Text style={{ fontSize: 30, fontWeight: '700', color: props.color ?? t.text, marginTop: 6, fontVariant: ['tabular-nums'] }}>
        {props.value}
      </Text>
      {props.sub ? (
        <Text style={{ fontSize: 12, color: t.muted, marginTop: 2 }} numberOfLines={1}>
          {props.sub}
        </Text>
      ) : null}
    </Tile>
  );
}

/** "12 days" or "Tomorrow", big; turns orange once it's close (`soon`). */
export function DaysCount(props: { inDays: number; soon: boolean; size?: number }) {
  const t = useTheme();
  const color = props.soon ? t.warn : t.accent;
  const size = props.size ?? 34;
  if (props.inDays <= 1) {
    return (
      <Text style={{ fontSize: size * 0.78, fontWeight: '700', color }}>{props.inDays === 0 ? 'Today' : 'Tomorrow'}</Text>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
      <Text style={{ fontSize: size, fontWeight: '700', color, fontVariant: ['tabular-nums'] }}>{props.inDays}</Text>
      <Text style={{ fontSize: size * 0.44, fontWeight: '600', color }}>days</Text>
    </View>
  );
}

/** One upcoming date: count, name, and the day it falls on. */
export function DateTile(props: {
  title: string;
  on: string;
  inDays: number;
  soon: boolean;
  extra?: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Tile
      onPress={props.onPress}
      label={`${props.title}, ${props.inDays === 0 ? 'today' : props.inDays === 1 ? 'tomorrow' : `in ${props.inDays} days`}`}
    >
      <DaysCount inDays={props.inDays} soon={props.soon} />
      <Text style={{ fontSize: 15, fontWeight: '600', color: t.text, marginTop: 6 }} numberOfLines={2}>
        {props.title}
      </Text>
      <Text style={{ fontSize: 13, color: t.muted, marginTop: 2 }} numberOfLines={1}>
        {formatDay(props.on)}
        {props.extra ? ` · ${props.extra}` : ''}
      </Text>
    </Tile>
  );
}
