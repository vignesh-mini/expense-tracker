import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, spacing, tints, type, type TintName } from '@/theme';
import { IconTile } from './IconTile';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** The colour of the amount on the right: ink by default, green coming in, red for a debt, grey for a transfer. */
export type ListRowValueTone = 'default' | 'in' | 'danger' | 'muted';

interface ListRowProps {
  icon: IoniconName;
  /** the chip's icon colour; with no `tint` the chip is a pale wash of it */
  color?: string;
  /** the chip's pale fill: a category's `categoryFill(meta)`, a tint pair's `.fill` */
  tint?: string;
  title: string;
  /** one line under the title: "Bank · in ₹12k · out ₹8k" */
  caption?: string;
  /** how many lines the caption may take; 1 keeps the row at the spec's height */
  captionLines?: number;
  /** a small tinted pill after the title: "Paused", "Owed" */
  badge?: { label: string; tint: TintName };
  /** a thin bar under the caption, filled to `percent`; goals and loans */
  progress?: { percent: number; color?: string };
  /** the amount on the right, in tabular figures */
  value?: string;
  valueTone?: ListRowValueTone;
  /** a muted line under the value: "of ₹1,00,000" */
  valueNote?: string;
  /** anything else on the right (a small button, a time); replaces the value and the chevron */
  right?: ReactNode;
  /** a chevron on the right; by default only when the row is tappable and shows no amount */
  chevron?: boolean;
  onPress?: () => void;
  /** the first row in a card draws no divider above it (spec 8.6) */
  first?: boolean;
  /** paused, settled, reached: the row fades but stays readable */
  dim?: boolean;
  /** what a screen reader says; defaults to the title, badge, caption and value */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const VALUE_COLOR: Record<ListRowValueTone, string> = {
  default: colors.text,
  in: colors.primaryLight,
  danger: colors.danger,
  muted: colors.textMuted,
};

/**
 * The app's list row (spec 8.6, release audit M15). Before it, the app had
 * three row recipes: bordered boxes on Accounts, Loans, Recurring and Goals,
 * borderless shadowed cards on Home and Settings, and an edge-highlight box
 * on Notifications. Now every list is the same shape: a 34px icon chip, a
 * 14/700 title, an 11.5 caption, and on the right either an amount or a
 * chevron, never both.
 *
 * Rows STACK INSIDE ONE WHITE CARD with a hairline divider between them (the
 * way Home's Recent and Settings read), not one bordered box per row. The
 * negative horizontal margin undoes the Card's padding so the pressed tint
 * reaches the card's edges, and the divider is drawn ABOVE each row except
 * the first, so a card header never gets a line under it.
 *
 * Extras are opt-in and sit in fixed places: a `badge` after the title, a
 * `progress` bar under the caption, a `valueNote` under the amount. A screen
 * that needs something else on the right passes `right` and gives up the
 * chevron, so the right slot still holds one thing.
 */
export function ListRow({
  icon,
  color,
  tint,
  title,
  caption,
  captionLines = 1,
  badge,
  progress,
  value,
  valueTone = 'default',
  valueNote,
  right,
  chevron,
  onPress,
  first = false,
  dim = false,
  accessibilityLabel,
  style,
}: ListRowProps) {
  const showChevron = chevron ?? (Boolean(onPress) && !value && !right);
  const label = accessibilityLabel ?? [title, badge?.label, caption, value, valueNote].filter(Boolean).join(', ');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        !first && styles.divider,
        pressed && styles.pressed,
        dim && styles.dim,
        style,
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
    >
      <IconTile icon={icon} color={color} tint={tint} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: tints[badge.tint].fill }]}>
              <Text style={[styles.badgeText, { color: tints[badge.tint].text }]}>{badge.label}</Text>
            </View>
          ) : null}
        </View>
        {caption ? (
          <Text style={styles.caption} numberOfLines={captionLines}>
            {caption}
          </Text>
        ) : null}
        {progress ? (
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                // Clamped: a goal past its target or a loan paid ahead must not spill out of the track.
                {
                  width: `${Math.min(100, Math.max(0, progress.percent))}%`,
                  backgroundColor: progress.color ?? colors.primary,
                },
              ]}
            />
          </View>
        ) : null}
      </View>
      {right ??
        (value ? (
          <View style={styles.valueBox}>
            <Text style={[styles.value, { color: VALUE_COLOR[valueTone] }]}>{value}</Text>
            {valueNote ? <Text style={styles.valueNote}>{valueNote}</Text> : null}
          </View>
        ) : null)}
      {showChevron ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Spec 8.6: 50px rows; the -16 margins let the pressed tint reach the card's edges.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    minHeight: 50,
    paddingVertical: spacing.sm,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  pressed: { backgroundColor: colors.pressed },
  dim: { opacity: 0.6 },
  body: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // flexShrink: the title yields to the badge, never the other way round.
  title: { ...type.listTitle, color: colors.text, flexShrink: 1 },
  badge: { paddingVertical: 2, paddingHorizontal: spacing.sm, borderRadius: radius.full },
  badgeText: { fontSize: 11, fontWeight: '800' },
  caption: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  track: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    overflow: 'hidden',
    marginTop: spacing.xs + 2,
  },
  fill: { height: '100%', borderRadius: radius.full },
  valueBox: { alignItems: 'flex-end' },
  value: { ...type.listAmount, textAlign: 'right' },
  valueNote: { ...type.rowCaption, color: colors.textMuted, marginTop: 1 },
});
