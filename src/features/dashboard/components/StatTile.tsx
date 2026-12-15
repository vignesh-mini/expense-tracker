import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { Gradient } from '@/components/Gradient';
import { colors, radius, spacing, typography } from '@/theme';

interface StatTileProps {
  label: string;
  value: string;
  /** small line under the value, e.g. the date of the top day */
  hint?: string;
  /** the headline tile: gradient background, white text */
  accent?: boolean;
}

/**
 * A "hero number": the one chart type that is not a chart. Three of these in
 * a row answer the first questions anyone asks (how much, per day, worst day)
 * before they look at a single bar. Plain tiles carry the card sheen, the
 * accent tile the primary gradient (design refresh, lesson 26).
 */
export function StatTile({ label, value, hint, accent = false }: StatTileProps) {
  return (
    <Gradient tone={accent ? 'primary' : 'surface'} style={[styles.tile, accent && styles.tileAccent]}>
      <Text style={[styles.label, accent && styles.labelAccent]}>{label}</Text>
      {/* Currency strings vary in length; shrink the font rather than wrap or clip. */}
      <Text style={[styles.value, accent && styles.valueAccent]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? (
        <Text style={[styles.hint, accent && styles.labelAccent]} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </Gradient>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    padding: spacing.md,
  },
  tileAccent: { borderColor: 'transparent' },
  label: { fontSize: 11, fontWeight: '600', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  labelAccent: { color: colors.onPrimaryMuted },
  value: { fontSize: typography.heading, fontWeight: '700', color: colors.text, marginTop: 2 },
  valueAccent: { color: colors.white },
  hint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
