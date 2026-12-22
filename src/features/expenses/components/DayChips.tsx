import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { DateField } from '@/components/DateField';
import { colors, radius, spacing, type } from '@/theme';
import { daysAgoISO, todayISO } from '@/utils/format';
import { useT } from '@/i18n';

interface DayChipsProps {
  /** "YYYY-MM-DD" */
  value: string;
  onChange: (iso: string) => void;
  error?: string;
}

/**
 * Today / Yesterday / a date pill, built to sit on the dark hero card of the expense forms.
 * One row replaces the old "date field + two quick chips" block (~110px). The pill opens the
 * native picker and lights up when the day is neither of the two chips.
 */
export function DayChips({ value, onChange, error }: DayChipsProps) {
  const t = useT();
  return (
    <>
      {/* Wraps so the iOS inline calendar (DateField puts it at 100% width) lands on its own line. */}
      <View style={styles.row}>
        <Chip label={t.common.today} selected={value === todayISO()} onPress={() => onChange(todayISO())} />
        <Chip label={t.common.yesterday} selected={value === daysAgoISO(1)} onPress={() => onChange(daysAgoISO(1))} />
        <DateField compact label={t.common.date} value={value} onChange={onChange} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: 12 },
  chip: {
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipSelected: { backgroundColor: colors.white },
  chipText: { ...type.chip, color: colors.white },
  chipTextSelected: { color: colors.hero },
  error: { ...type.caption, color: colors.dangerSoft, marginTop: spacing.xs },
});
