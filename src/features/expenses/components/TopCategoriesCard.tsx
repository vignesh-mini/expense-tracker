import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { IconTile } from '@/components/IconTile';
import { categoryFill } from '@/features/expenses/categories';
import { getCategoryMeta, type CategoryMetaMap } from '@/features/categories/selectors';
import { colors, radius, shadow, spacing, tints, type } from '@/theme';
import { formatCurrency } from '@/utils/format';
import type { CategoryTotal } from '../selectors';
import { useT } from '@/i18n';

interface TopCategoriesCardProps {
  /** already ranked biggest first and cut to three by `selectPeriodTopCategories` (or `selectMonthTopCategories`) */
  categories: CategoryTotal[];
  metaMap: CategoryMetaMap;
  /** tapping a row opens that category's detail screen (every entry of the month) */
  onSelect: (category: string) => void;
}

/**
 * "Top spending": the month's three biggest spending categories, ranked.
 * The #1 row is the highlighted one: a wash of its own category tint and a
 * "Most spent" pill, so the eye lands on where the money went. Every row has a
 * bar showing its share of the month's spending (the `percent` the selector
 * already computed), so nothing is calculated here.
 */
export function TopCategoriesCard({ categories, metaMap, onSelect }: TopCategoriesCardProps) {
  const t = useT();
  if (categories.length === 0) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t.expenses.topSpending}</Text>
      {categories.map((item, index) => {
        const meta = getCategoryMeta(metaMap, item.category);
        const first = index === 0;
        return (
          <Pressable
            key={item.category}
            onPress={() => onSelect(item.category)}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}, rank ${index + 1}, ${formatCurrency(item.total)}, ${item.percent} percent of spending`}
            style={[styles.row, first && { backgroundColor: categoryFill(meta) }]}
          >
            <Text style={[styles.rank, first && { color: meta.color }]}>{index + 1}</Text>
            <IconTile icon={meta.icon} color={meta.color} tint={first ? colors.surface : categoryFill(meta)} />
            <View style={styles.body}>
              <View style={styles.line}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.label}
                </Text>
                {first ? (
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>{t.expenses.mostSpent}</Text>
                  </View>
                ) : null}
              </View>
              <View style={[styles.track, first && { backgroundColor: colors.surface }]}>
                <View style={[styles.bar, { width: `${Math.max(item.percent, 4)}%`, backgroundColor: meta.color }]} />
              </View>
            </View>
            <View style={styles.amounts}>
              <Text style={styles.amount} numberOfLines={1}>
                {formatCurrency(item.total)}
              </Text>
              <Text style={styles.percent}>{item.percent}%</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.sm,
    marginBottom: 14,
    ...shadow.card,
  },
  title: {
    ...type.cardTitle,
    color: colors.text,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: spacing.sm,
    borderRadius: radius.tile,
  },
  rank: { ...type.stat, color: colors.textMuted, width: 14, textAlign: 'center' },
  body: { flex: 1, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { ...type.listTitle, color: colors.text, flexShrink: 1 },
  // The pill reuses the sand tint pair ("set aside" / highlight), no new colour.
  pill: { backgroundColor: tints.sand.fill, borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 2 },
  pillText: { ...type.axis, color: tints.sand.text },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceElevated, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  amounts: { alignItems: 'flex-end' },
  amount: { ...type.listAmount, color: colors.text },
  percent: { ...type.rowCaption, color: colors.textMuted },
});
