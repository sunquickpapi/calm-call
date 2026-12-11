/**
 * Floating "Liquid Glass" tab bar, like iOS 26's own apps: a glossy capsule that hovers
 * above the content, with a soft pill sliding behind the selected tab.
 * iOS 26+ uses Apple's real glass material (expo-glass-effect); older iOS gets a
 * frosted blur (expo-blur) with the same shape.
 */
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './theme';
import { HAIR, Icon, IconName, haptic } from './ui';

export type TabItem<K extends string> = { key: K; label: string; icon: IconName; iconActive: IconName };

const HEIGHT = 64;
const SIDE = 22;

/** Space to leave at the bottom of scrolling screens so the last row isn't hidden behind the bar. */
export const TAB_BAR_SPACE = HEIGHT + 56;

let glassOK: boolean | null = null;
function canUseGlass(): boolean {
  if (glassOK === null) {
    try {
      glassOK = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
    } catch {
      glassOK = false;
    }
  }
  return glassOK;
}

export function GlassTabBar<K extends string>(props: { tabs: TabItem<K>[]; active: K; onChange: (k: K) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, props.tabs.findIndex((x) => x.key === props.active));
  const slide = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    Animated.spring(slide, { toValue: index, useNativeDriver: true, friction: 9, tension: 90 }).start();
  }, [index, slide]);

  const tabW = width > 0 ? (width - 12) / props.tabs.length : 0;
  const glass = canUseGlass();
  const shape = { borderRadius: HEIGHT / 2 };

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: SIDE, right: SIDE, bottom: Math.max(insets.bottom - 6, 14) }}
    >
      {/* soft shadow under the capsule */}
      <View
        style={[
          StyleSheet.absoluteFill,
          shape,
          {
            backgroundColor: t.dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.01)',
            shadowColor: '#000',
            shadowOpacity: t.dark ? 0.5 : 0.14,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 8 },
          },
        ]}
      />

      {/* the glass itself */}
      {glass ? (
        <GlassView glassEffectStyle="regular" isInteractive style={[StyleSheet.absoluteFill, shape]} />
      ) : (
        <View style={[StyleSheet.absoluteFill, shape, { overflow: 'hidden' }]}>
          <BlurView tint="systemChromeMaterial" intensity={90} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.dark ? 'rgba(28,28,30,0.72)' : 'rgba(255,255,255,0.45)' }]} />
        </View>
      )}
      {/* glossy rim: a bright hairline edge like the reference */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          shape,
          { borderWidth: HAIR * 2, borderColor: t.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.10)' },
        ]}
      />

      <View onLayout={onLayout} style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 }}>
        {/* the pill behind the selected tab */}
        {width > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 6,
              top: 6,
              width: (width - 12) / props.tabs.length,
              height: HEIGHT - 12,
              borderRadius: (HEIGHT - 12) / 2,
              backgroundColor: t.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)',
              transform: [{ translateX: Animated.multiply(slide, (width - 12) / props.tabs.length) }],
            }}
          />
        ) : null}

        {props.tabs.map((x) => {
          const active = x.key === props.active;
          const color = active ? t.accent : t.text;
          return (
            <Pressable
              key={x.key}
              onPress={() => {
                if (!active) haptic.select();
                props.onChange(x.key);
              }}
              style={{ width: tabW || undefined, flex: tabW ? undefined : 1, height: HEIGHT, alignItems: 'center', justifyContent: 'center' }}
              accessibilityRole="tab"
              accessibilityLabel={x.label}
              accessibilityState={{ selected: active }}
            >
              <Icon name={x.iconActive} size={23} color={color} weight={active ? 'semibold' : 'regular'} />
              <Text style={{ fontSize: 11, marginTop: 3, fontWeight: active ? '600' : '500', color }}>{x.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
