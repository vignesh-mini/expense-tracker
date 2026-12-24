import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { useToast } from '@/components/toast';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { categoryFill } from '@/features/expenses/categories';
import { colors, spacing, typography } from '@/theme';
import { formatCurrency, formatDateShort, todayISO } from '@/utils/format';
import { sumMoney } from '@/utils/money';
import { useT } from '@/i18n';
import { repeatDismissed } from '../repeatsSlice';
import { selectRepeatSuggestions } from '../selectors';

/**
 * "Looks like it repeats" (lesson 43): payments the detector found that no
 * rule covers yet. A tap opens the rule form already filled in (name, amount,
 * category, account, frequency, and the next expected date as the start); the
 * cross hides one for good on this phone. Renders nothing when there is none.
 */
export function RepeatSuggestions() {
  const t = useT();
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const today = todayISO();
  const suggestions = useAppSelector((state) => selectRepeatSuggestions(state, today));
  const metaMap = useAppSelector(selectCategoryMetaMap);

  if (suggestions.length === 0) return null;

  return (
    <Card title={t.repeats.title} tone="warning">
      <Text style={styles.intro}>{t.repeats.intro}</Text>
      {suggestions.map((item, index) => {
        const meta = getCategoryMeta(metaMap, item.category);
        return (
          <ListRow
            key={item.key}
            first={index === 0}
            icon={meta.icon}
            color={meta.color}
            tint={categoryFill(meta)}
            title={item.title}
            caption={t.repeats.caption(
              formatCurrency(item.amount),
              t.rules.frequency[item.frequency],
              item.count,
              formatDateShort(item.nextDate, today),
            )}
            captionLines={2}
            onPress={() =>
              navigation.navigate('AddEditRecurring', {
                prefill: {
                  kind: 'expense',
                  title: item.title,
                  amount: item.amount,
                  category: item.category,
                  accountId: item.accountId,
                  frequency: item.frequency,
                  startDate: item.nextDate,
                },
              })
            }
            accessibilityLabel={t.repeats.makeRule(item.title)}
            right={
              <Pressable
                onPress={() => {
                  dispatch(repeatDismissed(item.key));
                  toast.show({ title: t.repeats.hidden, detail: item.title, icon: 'eye-off-outline', tint: 'neutral' });
                }}
                style={styles.dismiss}
                accessibilityRole="button"
                accessibilityLabel={t.repeats.dismissLabel(item.title)}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </Pressable>
            }
          />
        );
      })}
      {suggestions.length > 1 ? (
        <Text style={styles.total}>
          {t.repeats.yearlyTotal(formatCurrency(sumMoney(suggestions.map((item) => item.yearlyCost))))}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginBottom: spacing.xs },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
  total: { fontSize: typography.small, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
});
