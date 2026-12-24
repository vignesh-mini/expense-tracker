import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectAccountsLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatCurrencyShort, formatSignedCurrency, todayISO } from '@/utils/format';
import type { CardBill } from '../cardCycle';
import { billState } from '../components/billState';
import {
  isLiability,
  selectAccountBalances,
  selectCardCycles,
  selectNetWorth,
  type AccountBalance,
} from '../selectors';
import { ACCOUNT_TYPE_META } from '../types';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Accounts'>;

/** Net worth on top, then every account with its derived balance in one card; Add lives in the header. */
export function AccountsScreen({ navigation }: Props) {
  const t = useT();
  const rows = useAppSelector(selectAccountBalances);
  const netWorth = useAppSelector(selectNetWorth);
  const loading = useAppSelector(selectAccountsLoading);
  // Lesson 41: each card's last bill, so its row can say "Bill ₹5,000 · due in 3 days".
  const cycles = useAppSelector((state) => selectCardCycles(state, todayISO()));
  const add = () => navigation.navigate('AddEditAccount');

  // One Add recipe (release audit M14): the primary action sits in the header, where it is one
  // tap away however many rows there are; the old button AFTER the list meant scrolling past
  // eight accounts to add a ninth. Only the empty state keeps an inline Add, because a first-time
  // user looks at the middle of the screen, not at its corners.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title={t.common.add}
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel={t.nav.addAccount}
          onPress={() => navigation.navigate('AddEditAccount')}
        />
      ),
    });
  }, [navigation, t]);

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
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
        <Text style={styles.heroLabel}>{t.accountsScreen.netWorth}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(netWorth)}
        </Text>
        <Text style={styles.heroMeta}>{t.accountsScreen.heroMeta(rows.length)}</Text>
      </PrimaryGradient>

      {/* The fix for a wrong-looking balance: type what the bank app says now (SetBalancesScreen). */}
      {rows.length > 0 ? (
        <View style={styles.actions}>
          <Button
            title={t.accountsScreen.setBalances}
            icon="create-outline"
            iconPosition="left"
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('SetBalances')}
          />
          {/* Lesson 45: the same net worth, month by month. */}
          <Button
            title={t.netWorthScreen.open}
            icon="trending-up-outline"
            iconPosition="left"
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('NetWorth')}
          />
          {/* Lesson 50: how long the money in these accounts would last. */}
          <Button
            title={t.emergency.open}
            icon="umbrella-outline"
            iconPosition="left"
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('EmergencyFund')}
          />
        </View>
      ) : null}

      {rows.length === 0 ? (
        <>
          <EmptyState
            icon="wallet-outline"
            title={t.accountsScreen.emptyTitle}
            message={t.accountsScreen.emptyMessage}
          />
          <Button
            title={t.nav.addAccount}
            icon="add"
            iconPosition="left"
            size="sm"
            onPress={add}
            style={styles.emptyAdd}
          />
        </>
      ) : (
        // One white card, rows divided by hairlines (audit M15), the way Settings reads.
        <Card>
          {rows.map((row, index) => {
            const bill = cycles.find((card) => card.account.id === row.account.id)?.bill ?? null;
            return (
              <AccountRow
                key={row.account.id}
                row={row}
                bill={bill}
                first={index === 0}
                // A card opens its bill and cycle (lesson 41); Edit is in that screen's header.
                onPress={() =>
                  row.account.type === 'card'
                    ? navigation.navigate('CardDetail', { accountId: row.account.id })
                    : navigation.navigate('AddEditAccount', { accountId: row.account.id })
                }
                onPay={() =>
                  navigation.navigate('AddEditExpense', {
                    payCardId: row.account.id,
                    payAmount: bill && bill.remaining > 0 ? bill.remaining : undefined,
                  })
                }
              />
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

function AccountRow({
  row,
  bill,
  first,
  onPress,
  onPay,
}: {
  row: AccountBalance;
  /** lesson 41: the card's last statement, when its billing days are set */
  bill: CardBill | null;
  first: boolean;
  onPress: () => void;
  /** a card with dues gets a Pay chip; the owed amount then moves into the caption */
  onPay?: () => void;
}) {
  const t = useT();
  const meta = ACCOUNT_TYPE_META[row.account.type];
  const owed = isLiability(row.account) && row.balance < 0;
  // A bank or cash account below zero is overdrawn: show the minus and say so.
  // (Only a card's negative balance is "owed", which is why that case alone drops the sign.)
  const overdrawn = !isLiability(row.account) && row.balance < 0;
  // An unpaid statement says more than "owed": how much of it is the bill, and by when.
  const unpaid = bill && (bill.status === 'due' || bill.status === 'overdue') ? bill : null;
  const unpaidState = unpaid ? billState(t, unpaid) : null;
  return (
    <ListRow
      icon={meta.icon}
      color={meta.color}
      title={row.account.name}
      caption={
        unpaid && unpaidState
          ? t.cards.rowDue(formatCurrency(unpaid.remaining), unpaidState.label)
          : owed && onPay
            ? t.accountsScreen.owedCaption(t.accountTypes[row.account.type], formatCurrency(-row.balance))
            : t.accountsScreen.flowCaption(
                t.accountTypes[row.account.type],
                formatCurrencyShort(row.inflow),
                formatCurrencyShort(row.outflow),
              )
      }
      // The peach badge says WHY the amount is red, in the row's own words.
      badge={
        owed
          ? { label: t.accountsScreen.owed, tint: 'peach' }
          : overdrawn
            ? { label: t.accountsScreen.overdrawn, tint: 'peach' }
            : undefined
      }
      value={overdrawn ? formatSignedCurrency(row.balance, 'out') : formatCurrency(Math.abs(row.balance))}
      valueTone={owed || overdrawn ? 'danger' : 'default'}
      // ListRow's right slot holds ONE thing (lesson 32): for a card with dues, the Pay chip wins.
      right={
        owed && onPay ? (
          <Button
            title={t.accountsScreen.pay}
            icon="arrow-forward"
            iconPosition="left"
            size="xs"
            variant="secondary"
            accessibilityLabel={t.accountsScreen.payLabel(row.account.name)}
            onPress={onPay}
          />
        ) : undefined
      }
      first={first}
      onPress={onPress}
      accessibilityLabel={`${row.account.name}, ${formatCurrency(row.balance)}`}
    />
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  emptyAdd: { alignSelf: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: 14 },
});
