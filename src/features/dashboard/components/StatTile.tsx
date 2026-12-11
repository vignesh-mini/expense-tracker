import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

interface StatTileProps {
  label: string;
  value: string;
  /** small line under the value, e.g. the date of the top day */
  hint?: string;
}

/**
 * A "hero number": the one chart type that is not a chart. Three of these in
 * a row answer the first questions anyone asks (how much, per day, worst day)
 * before they look at a single bar.
 */
export function StatTile({ label, value, hint }: StatTileProps) {
  return (
    <View style={styles.tile}>
      <Text style={styles.label}>{label}</Text>
      {/* Currency strings vary in length; shrink the font rather than wrap or clip. */}
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? (
        <Text style={styles.hint} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 2,
  },
  label: { fontSize: 11, fontWeight: '600', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  value: { fontSize: typography.heading, fontWeight: '700', color: colors.text, marginTop: 2 },
  hint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
