/**
 * Calm Call's building blocks, styled after iOS (Human Interface Guidelines):
 * SF Symbols, grouped "inset" sections, system text sizes (17 pt body, 13 pt footnotes),
 * hairline separators, native page sheets, segmented controls and light haptics.
 */
import { Children, ComponentProps, ComponentType, Fragment, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import SegmentedControl from '@react-native-segmented-control/segmented-control';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { SymbolView, SFSymbol } from 'expo-symbols';
import { useTheme } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** iOS separator thickness (one physical pixel). */
export const HAIR = StyleSheet.hairlineWidth;

/** The app's icon names → Apple SF Symbols. Anything not listed (e.g. the WhatsApp logo) stays an Ionicon. */
const SF: Partial<Record<IconName, SFSymbol>> = {
  add: 'plus',
  'add-circle-outline': 'plus.circle',
  remove: 'minus',
  calendar: 'calendar',
  'calendar-outline': 'calendar',
  'flame-outline': 'flame',
  'paper-plane-outline': 'paperplane',
  call: 'phone.fill',
  'call-outline': 'phone',
  'chatbubble-ellipses': 'ellipsis.bubble.fill',
  'chatbubble-ellipses-outline': 'ellipsis.bubble',
  checkmark: 'checkmark',
  'checkmark-circle': 'checkmark.circle.fill',
  'checkmark-circle-outline': 'checkmark.circle',
  'chevron-back': 'chevron.backward',
  'chevron-forward': 'chevron.forward',
  'close-circle-outline': 'xmark.circle',
  'cloud-download-outline': 'icloud.and.arrow.down',
  'cloud-upload-outline': 'icloud.and.arrow.up',
  'create-outline': 'square.and.pencil',
  'document-text-outline': 'doc.text',
  'enter-outline': 'arrow.forward.circle',
  gift: 'gift.fill',
  'gift-outline': 'gift',
  'help-circle-outline': 'questionmark.circle',
  home: 'house.fill',
  'home-outline': 'house',
  'mic-outline': 'mic',
  'moon-outline': 'moon',
  'notifications-outline': 'bell',
  people: 'person.2.fill',
  'people-outline': 'person.2',
  'person-circle': 'person.crop.circle.fill',
  'person-circle-outline': 'person.crop.circle',
  notifications: 'bell.fill',
  moon: 'moon.fill',
  location: 'location.fill',
  'paper-plane': 'paperplane.fill',
  list: 'list.bullet',
  'cloud-upload': 'icloud.and.arrow.up.fill',
  'cloud-download': 'icloud.and.arrow.down.fill',
  'information-circle': 'info.circle.fill',
  'add-circle': 'plus.circle.fill',
  'person-add-outline': 'person.badge.plus',
  'refresh-outline': 'arrow.clockwise',
  repeat: 'repeat',
  'send-outline': 'paperplane',
  'settings-outline': 'gearshape',
  'sunny-outline': 'sun.max',
  'share-outline': 'square.and.arrow.up',
  sparkles: 'sparkles',
  'sparkles-outline': 'sparkles',
  time: 'clock.fill',
  'time-outline': 'clock',
};

/** One place for every icon: SF Symbols on iPhone, Ionicons as the fallback. */
export function Icon(props: { name: IconName; size?: number; color?: string; weight?: 'regular' | 'medium' | 'semibold' }) {
  const t = useTheme();
  const size = props.size ?? 20;
  const color = props.color ?? t.text;
  const fallback = <Ionicons name={props.name} size={size} color={color} />;
  const sf = SF[props.name];
  if (!sf || Platform.OS !== 'ios') return fallback;
  return (
    <SymbolView
      name={sf}
      size={size}
      tintColor={color}
      weight={props.weight ?? 'regular'}
      resizeMode="scaleAspectFit"
      style={{ width: size, height: size }}
      fallback={fallback}
    />
  );
}

/** Light taps like iOS: selection for toggles, impact for calls, success for saves. Never throws. */
export const haptic = {
  select: () => void Haptics.selectionAsync().catch(() => {}),
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  call: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  warning: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};

export function Chevron() {
  const t = useTheme();
  return <Icon name="chevron-forward" size={14} color={t.muted} weight="semibold" />;
}

/** A person's picture: their emoji (or initials) in a circle, like Contacts. */
export function Avatar(props: { emoji: string; size?: number }) {
  const t = useTheme();
  const size = props.size ?? 48;
  const isLetters = /^[A-Za-z0-9 .]+$/.test(props.emoji); // initials like "MK"
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: isLetters ? t.accentSoft : t.fill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: isLetters ? size * 0.4 : size * 0.56,
          fontWeight: isLetters ? '600' : '400',
          color: t.accent,
        }}
        numberOfLines={1}
      >
        {props.emoji || '?'}
      </Text>
    </View>
  );
}

/** An inset grouped section (the white rounded block of iOS Settings). */
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.card, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 }, style]}>
      {children}
    </View>
  );
}

/** A grouped-section header: small uppercase grey text, aligned with the rows below. */
export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        marginTop: 28,
        marginBottom: 7,
        paddingHorizontal: 16,
      }}
    >
      <Text style={{ fontSize: 13, color: t.muted, textTransform: 'uppercase', letterSpacing: -0.08 }}>{children}</Text>
      {right}
    </View>
  );
}

/** Small grey explanation under a section, like iOS footers. */
export function Footnote({ children, style }: { children: ReactNode; style?: object }) {
  const t = useTheme();
  return (
    <Text style={[{ fontSize: 13, color: t.muted, lineHeight: 18, marginTop: 7, paddingHorizontal: 16 }, style]}>
      {children}
    </Text>
  );
}

/** A screen's big bold title, like the large titles in Mail or Settings. */
export function LargeTitle({ children, right, left }: { children: ReactNode; right?: ReactNode; left?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
        {left}
        <Text style={{ fontSize: 34, fontWeight: '700', color: t.text, letterSpacing: 0.37 }} numberOfLines={1}>
          {children}
        </Text>
      </View>
      {right}
    </View>
  );
}

/**
 * iOS buttons: primary = filled tint, secondary = tinted (light tint background),
 * danger = red text on a grouped row.
 */
export function Button(props: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  style?: ViewStyle;
  disabled?: boolean;
  icon?: IconName;
}) {
  const t = useTheme();
  const kind = props.kind ?? 'primary';
  const bg = kind === 'primary' ? t.accent : kind === 'secondary' ? t.accentSoft : t.card;
  const fg = kind === 'primary' ? t.onAccent : kind === 'danger' ? t.bad : t.accent;
  return (
    <Pressable
      onPress={() => {
        if (kind === 'primary') haptic.tap();
        props.onPress();
      }}
      disabled={props.disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: 12,
          minHeight: 50,
          paddingHorizontal: 16,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          opacity: props.disabled ? 0.35 : pressed ? 0.7 : 1,
        },
        props.style,
      ]}
    >
      {props.icon ? <Icon name={props.icon} size={18} color={fg} weight="medium" /> : null}
      <Text style={{ color: fg, fontSize: 17, fontWeight: '600' }}>{props.title}</Text>
    </Pressable>
  );
}

/** A text field on a grouped background (white rounded field, 17 pt text). */
export function Field(props: TextInputProps & { label?: string }) {
  const t = useTheme();
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? (
        <Text style={{ color: t.muted, fontSize: 13, marginBottom: 7, paddingHorizontal: 16, textTransform: 'uppercase' }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={t.muted}
        selectionColor={t.accent}
        clearButtonMode="while-editing"
        {...rest}
        style={[
          {
            backgroundColor: t.card,
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 13,
            fontSize: 17,
            color: t.text,
          },
          style,
        ]}
      />
    </View>
  );
}

/** A row with a label, its value and an iOS-style − | + stepper. */
export function Stepper(props: {
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  const t = useTheme();
  const half: ViewStyle = { width: 46, height: 32, alignItems: 'center', justifyContent: 'center' };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, color: t.muted }}>{props.label}</Text>
        <Text style={{ fontSize: 17, color: t.text, marginTop: 2 }}>{props.value}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.fill, borderRadius: 8 }}>
        <Pressable
          onPress={() => {
            haptic.select();
            props.onMinus();
          }}
          style={({ pressed }) => [half, { opacity: pressed ? 0.4 : 1 }]}
          hitSlop={6}
          accessibilityLabel={`Decrease ${props.label}`}
        >
          <Icon name="remove" size={17} weight="medium" />
        </Pressable>
        <View style={{ width: HAIR * 2, height: 18, backgroundColor: t.line }} />
        <Pressable
          onPress={() => {
            haptic.select();
            props.onPlus();
          }}
          style={({ pressed }) => [half, { opacity: pressed ? 0.4 : 1 }]}
          hitSlop={6}
          accessibilityLabel={`Increase ${props.label}`}
        >
          <Icon name="add" size={17} weight="medium" />
        </Pressable>
      </View>
    </View>
  );
}

// The package's types predate React 19's JSX types; this keeps TypeScript happy without changing behaviour.
const NativeSegmented = SegmentedControl as unknown as ComponentType<{
  values: string[];
  selectedIndex: number;
  onChange: (e: { nativeEvent: { selectedSegmentIndex: number } }) => void;
  appearance?: 'dark' | 'light';
  style?: ViewStyle | ViewStyle[];
}>;

/** A native iOS segmented control (for 2–4 exclusive choices). */
export function Segmented(props: { values: string[]; selected: number; onChange: (index: number) => void; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <NativeSegmented
      values={props.values}
      selectedIndex={props.selected}
      onChange={(e) => {
        haptic.select();
        props.onChange(e.nativeEvent.selectedSegmentIndex);
      }}
      appearance={t.dark ? 'dark' : 'light'}
      style={[{ height: 32, marginBottom: 12 }, props.style ?? {}]}
    />
  );
}

/** A filter pill (for picking one person out of many, like the filter capsules in iOS apps). */
export function Chip(props: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        props.onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      style={({ pressed }) => ({
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: props.selected ? t.accent : t.card,
        marginRight: 8,
        marginBottom: 8,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: props.selected ? t.onAccent : t.text, fontWeight: props.selected ? '600' : '400', fontSize: 15 }}>
        {props.label}
      </Text>
    </Pressable>
  );
}

/** A Reminders-style round checkbox. */
export function Checkbox(props: {
  checked: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  label: string;
  sub?: string;
  /** Cross out ticked items (to-do style). Turn off for plain selection lists. */
  strike?: boolean;
}) {
  const strike = props.strike ?? true;
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        props.onPress();
      }}
      onLongPress={props.onLongPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, gap: 12, opacity: pressed ? 0.6 : 1 })}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: props.checked }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: props.checked ? 0 : 1.5,
          borderColor: t.muted,
          backgroundColor: props.checked ? t.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 1,
        }}
      >
        {props.checked ? <Icon name="checkmark" size={12} color="#FFFFFF" weight="semibold" /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 17,
            color: props.checked && strike ? t.muted : t.text,
            textDecorationLine: props.checked && strike ? 'line-through' : 'none',
          }}
        >
          {props.label}
        </Text>
        {props.sub ? <Text style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>{props.sub}</Text> : null}
      </View>
    </Pressable>
  );
}

/** A native iOS page sheet with a navigation bar: Cancel · title · Save. Swipe down to close. */
export function Sheet(props: {
  visible: boolean;
  title: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  const t = useTheme();
  return (
    <Modal visible={props.visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ alignItems: 'center', paddingTop: 6 }}>
          <View style={{ width: 36, height: 5, borderRadius: 2.5, backgroundColor: t.line }} />
        </View>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: 10,
          }}
        >
          <Pressable onPress={props.onClose} hitSlop={12} style={{ minWidth: 70 }}>
            <Text style={{ fontSize: 17, color: t.accent }}>{props.onAction ? 'Cancel' : 'Done'}</Text>
          </Pressable>
          <Text style={{ fontSize: 17, fontWeight: '600', color: t.text, flexShrink: 1 }} numberOfLines={1}>
            {props.title}
          </Text>
          <Pressable
            onPress={() => {
              if (props.onAction) {
                haptic.success();
                props.onAction();
              }
            }}
            hitSlop={12}
            style={{ minWidth: 70, alignItems: 'flex-end' }}
          >
            {props.onAction ? (
              <Text style={{ fontSize: 17, fontWeight: '600', color: t.accent }}>{props.actionLabel ?? 'Save'}</Text>
            ) : null}
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 60 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {props.children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A rounded square with a white symbol in it, like the icons down the side of iOS Settings. */
export function IconTile(props: { name: IconName; color: string; size?: number }) {
  const size = props.size ?? 29;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.24,
        backgroundColor: props.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={props.name} size={size * 0.6} color="#FFFFFF" weight="medium" />
    </View>
  );
}

/**
 * An inset grouped list. Puts a hairline between rows, starting where the row text starts
 * (inset = 16 + tile 29 + gap 12 = 57 when the rows have icons).
 */
export function Group(props: { children: ReactNode; inset?: number }) {
  const t = useTheme();
  const rows = Children.toArray(props.children).filter(Boolean);
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 12, overflow: 'hidden' }}>
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={{ height: HAIR, backgroundColor: t.line, marginLeft: props.inset ?? 57 }} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

/**
 * One row of a grouped list: [tile] Title / subtitle ... value  >
 * Pass `right` for a switch or picker, `onPress` for a tappable row (shows a chevron unless `chevron={false}`).
 */
export function Row(props: {
  title: string;
  sub?: string;
  icon?: IconName;
  tint?: string;
  left?: ReactNode;
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  /** Blue-style action text (uses the app tint), like "Add someone". */
  action?: boolean;
  destructive?: boolean;
}) {
  const t = useTheme();
  const titleColor = props.destructive ? t.bad : props.action ? t.accent : t.text;
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingVertical: 8, paddingHorizontal: 16, gap: 12 }}>
      {props.left ?? (props.icon ? <IconTile name={props.icon} color={props.tint ?? t.accent} /> : null)}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 17, color: titleColor }} numberOfLines={1}>
          {props.title}
        </Text>
        {props.sub ? (
          <Text style={{ fontSize: 13, color: t.muted, marginTop: 1 }} numberOfLines={2}>
            {props.sub}
          </Text>
        ) : null}
      </View>
      {props.value ? (
        <Text style={{ fontSize: 17, color: t.muted, maxWidth: '45%' }} numberOfLines={1}>
          {props.value}
        </Text>
      ) : null}
      {props.right}
      {props.onPress && props.chevron !== false && !props.action && !props.destructive ? <Chevron /> : null}
    </View>
  );
  if (!props.onPress) return body;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        props.onPress?.();
      }}
      style={({ pressed }) => ({ backgroundColor: pressed ? t.fill : 'transparent' })}
      accessibilityRole="button"
    >
      {body}
    </Pressable>
  );
}

export const base = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});

/** A short list of icon + text lines (used for "Before you call" talking points). */
export function PointList(props: { points: { icon: IconName; text: string }[]; color: string; textColor: string }) {
  return (
    <View style={{ gap: 10 }}>
      {props.points.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ marginTop: 1 }}>
            <Icon name={p.icon} size={17} color={props.color} />
          </View>
          <Text style={{ flex: 1, color: props.textColor, fontSize: 15, lineHeight: 20 }} numberOfLines={3}>
            {p.text}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * A person's picture inside a progress ring (like Activity rings): the ring fills as the
 * days since the last call approach their "every N days", and turns orange when it's time.
 */
export function RingAvatar(props: { emoji: string; progress: number | null; due: boolean; size?: number }) {
  const t = useTheme();
  const size = props.size ?? 48;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = props.progress === null ? 0 : Math.max(0, Math.min(1, props.progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.fill} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={props.due ? t.warn : t.accent}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c * p} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <Avatar emoji={props.emoji} size={size - 10} />
    </View>
  );
}
