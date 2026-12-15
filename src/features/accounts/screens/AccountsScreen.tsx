import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectAccountsLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IconTile } from '@/components/IconTile';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatCurrencyShort, formatSignedCurrency } from '@/utils/format';
import { isLiability, selectAccountBalances, selectNetWorth, type AccountBalance } from '../selectors';
import { ACCOUNT_TYPE_META } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Accounts'>;

/** Net worth on top, one row per account with its derived balance, add at the bottom. */
export function AccountsScreen({ navigation }: Props) {
  const rows = useAppSelector(selectAccountBalances);
  const netWorth = useAppSelector(selectNetWorth);

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
  const loading = useAppSelector(selectAccountsLoading);
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonHero />
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>Net worth</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(netWorth)}
        </Text>
        <Text style={styles.heroMeta}>
          {rows.length} {rows.length === 1 ? 'account' : 'accounts'} · balances minus what you owe on cards
        </Text>
      </PrimaryGradient>

      {rows.length === 0 ? (
        <EmptyState
          icon="wallet-outline"
          title="No accounts yet"
          message="Add Cash, your bank and any cards. Each expense and income can then say where the money moved."
        />
      ) : (
        rows.map((row) => (
          <AccountRow
            key={row.account.id}
            row={row}
            onPress={() => navigation.navigate('AddEditAccount', { accountId: row.account.id })}
          />
        ))
      )}

      <Button title="Add account" icon="add" onPress={() => navigation.navigate('AddEditAccount')} style={styles.add} />
    </Screen>
  );
}

function AccountRow({ row, onPress }: { row: AccountBalance; onPress: () => void }) {
  const meta = ACCOUNT_TYPE_META[row.account.type];
  const owed = isLiability(row.account) && row.balance < 0;
  // A bank or cash account below zero is overdrawn: show the minus and say so.
  // (Only a card's negative balance is "owed", which is why that case alone drops the sign.)
  const overdrawn = !isLiability(row.account) && row.balance < 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${row.account.name}, ${formatCurrency(row.balance)}`}
    >
      <IconTile icon={meta.icon} color={meta.color} size={44} iconSize={22} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {row.account.name}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {meta.label} · in {formatCurrencyShort(row.inflow)} · out {formatCurrencyShort(row.outflow)}
        </Text>
      </View>
      <View style={styles.rowRight}>
        <Text style={[styles.rowBalance, (owed || overdrawn) && styles.owed]}>
          {overdrawn ? formatSignedCurrency(row.balance, 'out') : formatCurrency(Math.abs(row.balance))}
        </Text>
        {owed ? <Text style={styles.owedLabel}>owed</Text> : null}
        {overdrawn ? <Text style={styles.owedLabel}>overdrawn</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  rowPressed: { backgroundColor: colors.surfaceElevated },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  rowMeta: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  rowBalance: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  owed: { color: colors.danger },
  owedLabel: { fontSize: 11, color: colors.danger, fontWeight: '700' },
  add: { marginTop: spacing.md },
});
