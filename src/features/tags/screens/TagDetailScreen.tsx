import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { categoryFill } from '@/features/expenses/categories';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDateShort, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { selectTagDetail } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'TagDetail'>;

/**
 * One tag in full (lesson 49): what it cost (your share), over how many days,
 * by category, and every entry. "Add entry" opens the form with the tag
 * already on it. All numbers come from tagDetail through selectTagDetail.
 */
export function TagDetailScreen({ route, navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const { tagKey } = route.params;
  const detail = useAppSelector((state) => selectTagDetail(state, tagKey));
  const metaMap = useAppSelector(selectCategoryMetaMap);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: detail?.name ?? t.nav.tag,
      headerRight: () =>
        detail ? (
          <Button
            title={t.tags.addEntry}
            icon="add"
            iconPosition="left"
            size="xs"
            onPress={() => navigation.navigate('AddEditExpense', { tag: detail.name })}
          />
        ) : null,
    });
  }, [navigation, detail, t]);

  const openEntry = useCallback((id: string) => navigation.navigate('AddEditExpense', { expenseId: id }), [navigation]);

  // Its last entry was untagged or deleted while this screen was open.
  if (!detail) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState icon="pricetag-outline" title={t.tags.notFound} message={t.tags.notFoundMessage} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.tags.spent}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(detail.spent)}
        </Text>
        <Text style={styles.heroMeta}>
          {formatDateShort(detail.from, today)}
          {detail.from !== detail.to ? ` – ${formatDateShort(detail.to, today)}` : ''} ·{' '}
          {t.tags.heroMeta(detail.days, detail.count)}
        </Text>
        {detail.income > 0 ? (
          <Text style={styles.heroMeta}>{t.tags.cameBack(formatCurrency(detail.income))}</Text>
        ) : null}
      </PrimaryGradient>

      {detail.byCategory.length > 0 ? (
        <Card title={t.tags.byCategory}>
          {detail.byCategory.map((row, index) => {
            const meta = getCategoryMeta(metaMap, row.category);
            return (
              <ListRow
                key={row.category}
                first={index === 0}
                icon={meta.icon}
                color={meta.color}
                tint={categoryFill(meta)}
                title={meta.label}
                caption={`${row.percent}%`}
                progress={{ percent: row.percent, color: meta.color }}
                value={formatCurrency(row.total)}
              />
            );
          })}
        </Card>
      ) : null}

      <Card title={t.tags.entries}>
        <View style={styles.list}>
          {detail.entries.map((item) => (
            <ExpenseItem key={item.id} expense={item} onPress={openEntry} />
          ))}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  list: { gap: spacing.sm },
});
