import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, tints, type, type TintName } from '@/theme';

interface StatTileProps {
  label: string;
  value: string;
  /** which tint pair (spec 4.3): lavender for averages, peach for the top day */
  tint: TintName;
}

/**
 * A "hero number": the one chart type that is not a chart (Fresh Light spec
 * 8.11). A pale tint fill, the label in the tint's dark text colour and the
 * value in ink, 21/800. Two of these answer "per day?" and "worst day?" before
 * anyone reads a single bar.
 */
export function StatTile({ label, value, tint }: StatTileProps) {
  const pair = tints[tint];
  return (
    <View style={[styles.tile, { backgroundColor: pair.fill }]}>
      <Text style={[styles.label, { color: pair.text }]} numberOfLines={1}>
        {label}
      </Text>
      {/* Currency strings vary in length; shrink the font rather than wrap or clip. */}
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, borderRadius: radius.tileL, paddingVertical: 14, paddingHorizontal: 16 },
  label: { ...type.label },
  value: { ...type.statLarge, color: colors.text, marginTop: 3 },
});
