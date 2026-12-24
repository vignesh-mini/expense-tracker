import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, tints, typography } from '@/theme';
import { formatCurrency, formatDateShort, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { selectAllTags } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Tags'>;

/** Every tag with what it cost and when, the most recent first (lesson 49). */
export function TagsScreen({ navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const tags = useAppSelector(selectAllTags);
  const loading = useAppSelector(selectExpensesLoading);

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>{t.tags.intro}</Text>
      {tags.length === 0 ? (
        <EmptyState icon="pricetag-outline" title={t.tags.emptyTitle} message={t.tags.emptyMessage} />
      ) : (
        <Card>
          {tags.map((tag, index) => (
            <ListRow
              key={tag.key}
              first={index === 0}
              icon="pricetag-outline"
              color={tints.lavender.text}
              tint={tints.lavender.fill}
              title={tag.name}
              caption={t.tags.caption(tag.count, formatDateShort(tag.from, today), formatDateShort(tag.to, today))}
              value={formatCurrency(tag.spent)}
              onPress={() => navigation.navigate('TagDetail', { tagKey: tag.key })}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
});
