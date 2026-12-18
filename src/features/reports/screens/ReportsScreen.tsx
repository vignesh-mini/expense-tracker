import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { FlowChart } from '@/components/charts/FlowChart';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { SkeletonDashboard } from '@/components/Skeleton';
import { Segmented } from '@/components/Segmented';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { categoryFill } from '@/features/expenses/categories';
import { selectAllTransactions, selectTransactionsForMonth } from '@/features/expenses/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { toErrorMessage } from '@/services/firebaseErrors';
import { colors, spacing, typography } from '@/theme';
import { MINUS, currentMonthKey, formatCurrencyShort, formatMonth, formatMonthShort } from '@/utils/format';
import { csvFileName, toCsv } from '../csv';
import { shareTextFile } from '../exportService';
import { selectCategoryTrends, selectCsvNames, selectMonthlyFlows } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Reports'>;

const RANGE_OPTIONS = [
  { key: '6', label: '6 months' },
  { key: '12', label: '12 months' },
] as const;
type RangeKey = (typeof RANGE_OPTIONS)[number]['key'];

/**
 * The longer view (lesson 22): how each month went, which categories are
 * drifting, and a CSV for the spreadsheet people. Every number comes from a
 * pure function in trends.ts through one selector; this screen only lays
 * them out and kicks off the share sheet.
 */
export function ReportsScreen(_props: Props) {
  const dialog = useDialog();
  const month = currentMonthKey();
  const [range, setRange] = useState<RangeKey>('6');
  const flows = useAppSelector((state) => selectMonthlyFlows(state, month, Number(range)));
  const trends = useAppSelector((state) => selectCategoryTrends(state, month));
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const csvNames = useAppSelector(selectCsvNames);
  const everything = useAppSelector(selectAllTransactions);
  const thisMonth = useAppSelector((state) => selectTransactionsForMonth(state, month));
  const [sharing, setSharing] = useState<'month' | 'all' | null>(null);

  const chartData = flows.map((flow) => ({
    key: flow.month,
    label: formatMonthShort(flow.month).split(' ')[0],
    title: formatMonth(flow.month),
    income: flow.income,
    spent: flow.spent,
    setAside: flow.setAside,
  }));
  // Rows read newest first and skip months with nothing in them.
  const monthRows = [...flows].reverse().filter((flow) => flow.income > 0 || flow.spent > 0 || flow.setAside > 0);
  const hasHistory = trends.some((trend) => trend.average > 0);

  async function share(scope: 'month' | 'all') {
    const items = scope === 'month' ? thisMonth : everything;
    if (items.length === 0) {
      await dialog.alert('Nothing to export', 'There are no transactions in that range yet.', { tone: 'info' });
      return;
    }
    setSharing(scope);
    try {
      const outcome = await shareTextFile(csvFileName(scope === 'month' ? month : 'all'), toCsv(items, csvNames));
      if (outcome === 'unavailable') {
        await dialog.alert('Sharing not available', 'This device cannot open a share sheet.', { tone: 'warning' });
      }
    } catch (error) {
      await dialog.alert('Export failed', toErrorMessage(error), { tone: 'danger' });
    } finally {
      setSharing(null);
    }
  }

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
  const loading = useAppSelector(selectExpensesLoading);
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonDashboard />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.centered}>
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} />
      </View>

      <Card title="Cash flow by month">
        <FlowChart data={chartData} highlightKey={month} />
        {monthRows.length === 0 ? (
          <Text style={styles.hint}>Nothing recorded in this range yet.</Text>
        ) : (
          monthRows.map((flow) => (
            <View key={flow.month} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{formatMonth(flow.month)}</Text>
                <Text style={styles.rowHint} numberOfLines={1}>
                  in {formatCurrencyShort(flow.income)} · spent {formatCurrencyShort(flow.spent)} · set aside{' '}
                  {formatCurrencyShort(flow.setAside)}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={[styles.rowValue, { color: flow.left >= 0 ? colors.success : colors.danger }]}>
                  {flow.left < 0 ? MINUS : ''}
                  {formatCurrencyShort(Math.abs(flow.left))}
                </Text>
                <Text style={styles.rowHint}>
                  {flow.savingsRate !== null ? `${flow.savingsRate}% kept` : 'no income'}
                </Text>
              </View>
            </View>
          ))
        )}
        <Text style={styles.footnote}>Left = in − spent − set aside. Kept = (in − spent) ÷ in.</Text>
      </Card>

      <Card title={`${formatMonthShort(month)} vs the 3 months before`}>
        {trends.length === 0 ? (
          <Text style={styles.hint}>No living expenses recorded yet.</Text>
        ) : (
          trends.map((trend) => {
            const meta = getCategoryMeta(metaMap, trend.category);
            const up = (trend.changePercent ?? 0) > 0;
            return (
              <View key={trend.category} style={styles.row}>
                <IconTile icon={meta.icon} color={meta.color} tint={categoryFill(meta)} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{meta.label}</Text>
                  <Text style={styles.rowHint}>
                    {trend.average > 0
                      ? `avg ${formatCurrencyShort(trend.average)} a month`
                      : 'nothing in earlier months'}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowValue}>{formatCurrencyShort(trend.current)}</Text>
                  {trend.changePercent !== null ? (
                    <Text style={[styles.rowHint, { color: up ? colors.danger : colors.success }]}>
                      {up ? '+' : MINUS}
                      {Math.abs(trend.changePercent)}%
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
        {!hasHistory && trends.length > 0 ? (
          <Text style={styles.footnote}>Comparisons appear once an earlier month has spending to compare against.</Text>
        ) : null}
      </Card>

      <Card title="Export">
        <Text style={styles.hint}>
          A CSV opens in Excel, Google Sheets or Numbers. Share it to Drive, WhatsApp or email from the sheet that
          appears.
        </Text>
        <View style={styles.buttons}>
          <Button
            title={`Share ${formatMonth(month)} as CSV`}
            icon="share-outline"
            onPress={() => share('month')}
            loading={sharing === 'month'}
            disabled={sharing !== null}
          />
          <Button
            title="Share everything as CSV"
            variant="secondary"
            icon="share-outline"
            onPress={() => share('all')}
            loading={sharing === 'all'}
            disabled={sharing !== null}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowText: { flex: 1 },
  rowRight: { alignItems: 'flex-end' },
  rowTitle: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  rowValue: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  rowHint: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  hint: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.sm },
  footnote: { fontSize: 11, color: colors.textMuted, marginTop: spacing.sm },
  buttons: { gap: spacing.sm, marginTop: spacing.xs },
});
