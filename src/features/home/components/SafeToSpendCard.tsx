import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconTile } from '@/components/IconTile';
import { Text } from '@/components/Text';
import { useT } from '@/i18n';
import { colors, layout, radius, shadow, spacing, tints, type } from '@/theme';
import { FORECAST_FROM_DAY, type SafeToSpend } from '../safeToSpend';

/**
 * "Safe to spend today" and the month-end forecast on Home (lesson 37).
 *
 * Every number comes from `safeToSpend.ts` through `selectSafeToSpend`; this
 * component only chooses words and colours. `money` is Home's formatter, so
 * the eye on the balance card masks these amounts too.
 *
 * Three lines, most urgent first: what is left TODAY (or how far today went
 * over), the daily share for the rest of the month with the bills still due,
 * and where the month is heading.
 */
export function SafeToSpendCard({
  safe,
  money,
  onPress,
}: {
  safe: SafeToSpend;
  money: (amount: number) => string;
  onPress: () => void;
}) {
  const t = useT();
  const overToday = safe.leftToday < 0;
  const monthGone = safe.available <= 0;

  const share = monthGone ? t.safe.monthGone : t.safe.perDay(money(safe.perDay), safe.daysLeft);
  const detail = safe.bills > 0 ? `${share} · ${t.safe.bills(money(safe.bills))}` : share;

  const { forecast } = safe;
  const heading = forecast
    ? forecast.margin >= 0
      ? t.safe.onTrack(money(forecast.projected), money(forecast.margin))
      : t.safe.over(money(forecast.projected), money(-forecast.margin))
    : t.safe.forecastLater(FORECAST_FROM_DAY);
  const headingColor = !forecast ? colors.textMuted : forecast.margin >= 0 ? tints.mint.text : colors.danger;

  const headline = overToday ? t.safe.overToday(money(-safe.leftToday)) : money(safe.leftToday);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${t.safe.title}: ${headline}. ${detail}. ${t.safe.forecastTitle}: ${heading}`}
    >
      <View style={styles.header}>
        <IconTile icon="wallet-outline" color={tints.mint.text} tint={tints.mint.fill} size={30} iconSize={16} />
        <Text style={styles.title}>{t.safe.title}</Text>
        <Text style={styles.basis} numberOfLines={1}>
          {safe.basis === 'budget' ? t.safe.fromBudget : t.safe.fromIncome}
        </Text>
      </View>

      {/* Over today's share is a warning in words AND colour, never colour alone. */}
      <Text
        style={[styles.amount, overToday && styles.amountOver]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {headline}
      </Text>
      <Text style={[styles.detail, monthGone && styles.detailOver]}>{detail}</Text>

      <View style={styles.divider} />
      <View style={styles.forecast}>
        <Ionicons
          name={forecast && forecast.margin < 0 ? 'trending-up' : 'analytics-outline'}
          size={16}
          color={headingColor}
        />
        <Text style={styles.forecastText}>
          <Text style={styles.forecastLabel}>{t.safe.forecastTitle}: </Text>
          <Text style={{ color: headingColor }}>{heading}</Text>
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.pressed },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...type.cardTitle, color: colors.text, flex: 1 },
  basis: { ...type.caption, color: colors.textMuted, maxWidth: 130 },
  amount: { ...type.stat, color: colors.text, marginTop: spacing.sm + 2 },
  amountOver: { color: colors.danger },
  detail: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  detailOver: { color: colors.danger },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.sm + 2 },
  forecast: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  forecastText: { ...type.rowCaption, flex: 1, color: colors.text },
  forecastLabel: { fontWeight: '700', color: colors.text },
});
