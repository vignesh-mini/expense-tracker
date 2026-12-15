import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';
import { isLiability, type AccountBalance } from '@/features/accounts/selectors';
import { ACCOUNT_TYPE_META } from '@/features/accounts/types';
import { colors, spacing, typography } from '@/theme';
import { formatCurrency } from '@/utils/format';

interface AccountsCardProps {
  rows: AccountBalance[];
  netWorth: number;
  onManage: () => void;
}

/** Net worth and the first few account balances; the Accounts screen has the rest. */
export function AccountsCard({ rows, netWorth, onManage }: AccountsCardProps) {
  return (
    <Card title="Accounts" action={{ label: rows.length > 0 ? 'Manage' : 'Add', onPress: onManage }}>
      {rows.length === 0 ? (
        <Text style={styles.hint}>
          Add Cash, your bank and any cards. Each transaction can then say where the money moved, and balances work
          themselves out.
        </Text>
      ) : (
        <>
          <View style={styles.netWorth}>
            <Text style={styles.netWorthLabel}>Net worth</Text>
            <Text style={styles.netWorthValue}>{formatCurrency(netWorth)}</Text>
          </View>
          {rows.slice(0, 4).map((row) => {
            const meta = ACCOUNT_TYPE_META[row.account.type];
            const owed = isLiability(row.account) && row.balance < 0;
            return (
              <View key={row.account.id} style={styles.row}>
                <IconTile icon={meta.icon} color={meta.color} size={36} iconSize={18} />
                <Text style={styles.rowName} numberOfLines={1}>
                  {row.account.name}
                </Text>
                <Text style={[styles.rowBalance, owed && styles.owed]}>
                  {owed ? `owed ${formatCurrency(-row.balance)}` : formatCurrency(row.balance)}
                </Text>
              </View>
            );
          })}
          {rows.length > 4 ? <Text style={styles.more}>+{rows.length - 4} more</Text> : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: typography.small, color: colors.textMuted },
  netWorth: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm },
  netWorthLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  netWorthValue: { fontSize: typography.heading, fontWeight: '700', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs + 2 },
  rowName: { flex: 1, fontSize: typography.body, color: colors.text, fontWeight: '500' },
  rowBalance: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  owed: { color: colors.danger },
  more: { fontSize: typography.small, color: colors.textMuted, marginTop: spacing.xs },
});
