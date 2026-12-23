import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { Text } from '@/components/Text';
import { displayTitle, getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { useT } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';
import { formatCurrency } from '@/utils/format';
import { categoryFill } from '../categories';
import type { QuickPick } from '../quickPicks';

/**
 * "You often add": the entries you make again and again as one-tap chips
 * (lesson 39). A tap FILLS the form (name, amount, category, account); it
 * never saves, so the day and anything else can still change before Save.
 *
 * One scrolling row, not a wrapping grid: six chips must not push the form's
 * real fields below the keyboard.
 */
export function QuickPickChips({ picks, onPick }: { picks: QuickPick[]; onPick: (pick: QuickPick) => void }) {
  const t = useT();
  const metaMap = useAppSelector(selectCategoryMetaMap);
  if (picks.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t.form.quickAdd}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        keyboardShouldPersistTaps="handled"
      >
        {picks.map((pick) => {
          const meta = getCategoryMeta(metaMap, pick.category);
          const title = displayTitle(pick.title, pick.category, meta);
          const amount = formatCurrency(pick.amount);
          return (
            <Pressable
              key={pick.key}
              onPress={() => onPick(pick)}
              style={({ pressed }) => [styles.chip, { backgroundColor: categoryFill(meta) }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t.form.quickPick(title, amount)}
            >
              <Ionicons name={meta.icon} size={15} color={meta.color} />
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              <Text style={styles.amount}>{amount}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: { ...type.label, color: colors.textMuted, marginBottom: spacing.xs + 2 },
  row: { gap: spacing.sm, paddingRight: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 40,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.full,
  },
  pressed: { opacity: 0.7 },
  title: { ...type.caption, fontWeight: '700', color: colors.text, maxWidth: 140 },
  amount: { ...type.caption, color: colors.textMuted },
});
