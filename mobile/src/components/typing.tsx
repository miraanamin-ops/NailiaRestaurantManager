// "Typing…" with three bouncing dots, shared by Chat and setup with Dina. The line
// changes as the wait goes on, so a long job never looks stuck.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { T, usePalette } from '@/components/ui';
import { Space } from '@/constants/theme';

export type WaitLine = { after: number; line: string };

export function TypingBubble({ who, lines }: { who: string; lines: WaitLine[] }) {
  const c = usePalette();
  const [line, setLine] = useState(lines[0]?.line ?? 'Typing');
  useEffect(() => {
    const timers = lines.slice(1).map((w) => setTimeout(() => setLine(w.line), w.after));
    return () => timers.forEach(clearTimeout);
  }, [lines]);
  return (
    <Animated.View
      entering={FadeInUp.duration(220).delay(120)}
      style={[styles.bubble, { backgroundColor: c.card, borderColor: c.border }]}
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${who}: ${line}`}>
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <Dot key={i} delay={i * 150} />
        ))}
      </View>
      <Animated.View key={line} entering={FadeIn.duration(300)}>
        <T kind="small" quiet>
          {line}…
        </T>
      </Animated.View>
    </Animated.View>
  );
}

function Dot({ delay }: { delay: number }) {
  const c = usePalette();
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-5, { duration: 280 }), withTiming(0, { duration: 280 })), -1));
  }, [delay, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: 0.55 + (-y.value / 5) * 0.45 }));
  return <Animated.View style={[styles.dot, { backgroundColor: c.tint }, style]} />;
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '85%', alignSelf: 'flex-start', borderRadius: 18, borderBottomLeftRadius: 6, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: Space.m - 2, paddingVertical: Space.s + 1, flexDirection: 'row', alignItems: 'center', gap: Space.s + 2 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 18 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
