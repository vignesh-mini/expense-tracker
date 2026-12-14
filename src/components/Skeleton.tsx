import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '@/theme';

/**
 * Skeleton loaders (lesson 26). While a screen waits for its first snapshot
 * it draws grey shapes where the content will be, pulsing softly, instead of
 * a spinner or a flash of "₹0 / nothing yet". The shapes are laid out like
 * the real screen, so nothing jumps when the data lands.
 *
 * Only the first load shows a skeleton: a `cached` slice (lesson 23) already
 * has rows to show, and a live update replaces data in place.
 */

/** One shared pulse so every block on a screen breathes together. */
function usePulse(): Animated.Value {
  const [value] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return value;
}

interface BlockProps {
  width?: number | `${number}%`;
  height?: number;
  round?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The atom: a rounded grey block. */
export function Skeleton({ width = '100%', height = 14, round = false, style }: BlockProps) {
  const opacity = usePulse();
  return (
    <Animated.View
      style={[styles.block, { width, height, borderRadius: round ? radius.full : radius.sm, opacity }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** A list row: tile, two lines, an amount. */
export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <View style={styles.rows}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton width={44} height={44} style={styles.tile} />
          <View style={styles.rowText}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="40%" height={11} />
          </View>
          <Skeleton width={64} height={16} />
        </View>
      ))}
    </View>
  );
}

/** A card: a title line and a few body lines. */
export function SkeletonCard({ lines = 3, height }: { lines?: number; height?: number }) {
  return (
    <View style={[styles.card, height ? { height } : null]}>
      <Skeleton width="45%" height={18} style={styles.cardTitle} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i % 2 === 0 ? '90%' : '70%'} height={12} style={styles.cardLine} />
      ))}
    </View>
  );
}

/** Home's hero: one tall block with three small stats under it. */
export function SkeletonHero() {
  return (
    <View style={styles.hero}>
      <Skeleton width="30%" height={11} />
      <Skeleton width="55%" height={34} style={styles.heroValue} />
      <Skeleton width="40%" height={11} />
      <View style={styles.heroStats}>
        <Skeleton width="28%" height={28} />
        <Skeleton width="28%" height={28} />
        <Skeleton width="28%" height={28} />
      </View>
    </View>
  );
}

/** Two stat tiles side by side, then a chart-sized card. */
export function SkeletonDashboard() {
  return (
    <>
      <SkeletonCard lines={2} />
      <View style={styles.tiles}>
        <Skeleton height={76} style={styles.tileHalf} />
        <Skeleton height={76} style={styles.tileHalf} />
      </View>
      <SkeletonCard lines={0} height={240} />
      <SkeletonCard lines={4} />
    </>
  );
}

/** A form: label + field, repeated. */
export function SkeletonForm({ fields = 4 }: { fields?: number }) {
  return (
    <View style={styles.rows}>
      {Array.from({ length: fields }, (_, i) => (
        <View key={i} style={styles.field}>
          <Skeleton width="30%" height={11} />
          <Skeleton height={50} style={styles.fieldBox} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: colors.surfaceElevated },
  rows: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tile: { borderRadius: 13 },
  rowText: { flex: 1, gap: spacing.xs + 2 },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  cardTitle: { marginBottom: spacing.xs },
  cardLine: {},
  hero: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  heroValue: { borderRadius: radius.md },
  heroStats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tileHalf: { flex: 1, borderRadius: radius.lg },
  field: { gap: spacing.sm, marginBottom: spacing.sm },
  fieldBox: { borderRadius: radius.lg },
});
