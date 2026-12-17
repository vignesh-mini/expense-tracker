import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, spacing, typography } from '@/theme';
import { FieldLabel } from './FieldLabel';
import { daysAgoISO, formatDateLong, formatDateShort, todayISO, toISODate } from '@/utils/format';

interface DateFieldProps {
  label: string;
  /** "YYYY-MM-DD" */
  value: string;
  onChange: (iso: string) => void;
  error?: string;
  /** latest selectable day; defaults to today because a future expense is almost always a typo */
  maximumDate?: Date;
  /** lift the "no future dates" default, e.g. for a schedule's start date */
  allowFuture?: boolean;
  /**
   * A small pill for the dark hero card (no label, no box): calendar icon + "14 Dec". It is lit
   * (white) when the day is NOT today or yesterday, because those have their own chips beside it.
   * On iOS the inline calendar still opens below, on its own full-width line.
   */
  compact?: boolean;
}

/**
 * A tappable field that opens the platform's native date picker.
 *
 * Two platforms, two APIs, one component:
 *   - Android: an IMPERATIVE call, DateTimePickerAndroid.open(...). The OS
 *     shows a dialog; nothing is rendered by us. (The library recommends this
 *     over mounting the component on Android.)
 *   - iOS: a COMPONENT, <DateTimePicker display="inline" />, rendered under
 *     the field while it is open, like the Calendar app.
 *
 * Converting at the boundary: the app stores dates as ISO strings (they are
 * serializable for Redux and sort correctly). The picker speaks Date objects.
 * This component converts in both directions so nothing else ever holds a Date.
 *
 * Docs: node_modules/@react-native-community/datetimepicker/README.md
 */
export function DateField({
  label,
  value,
  onChange,
  error,
  maximumDate,
  allowFuture = false,
  compact = false,
}: DateFieldProps) {
  // Expenses are in the past; a recurring rule's start date is usually ahead.
  const latest = allowFuture ? undefined : (maximumDate ?? new Date());
  const [open, setOpen] = useState(false); // iOS only; Android's dialog manages itself

  const parsed = new Date(`${value}T00:00:00`);
  const dateValue = Number.isNaN(parsed.getTime()) ? new Date() : parsed;

  // `_event` is typed loosely on purpose: we only need the Date.
  const handleChange = (_event: unknown, date: Date) => {
    setOpen(false);
    onChange(toISODate(date));
  };

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: dateValue,
        mode: 'date',
        maximumDate: latest,
        onValueChange: handleChange,
      });
    } else {
      setOpen((current) => !current);
    }
  };

  const picker =
    Platform.OS === 'ios' && open ? (
      <View style={compact ? [styles.inlinePicker, styles.fullWidth] : styles.inlinePicker}>
        <DateTimePicker
          value={dateValue}
          mode="date"
          display="inline"
          maximumDate={latest}
          onValueChange={handleChange}
          onDismiss={() => setOpen(false)}
          accentColor={colors.primary}
        />
      </View>
    ) : null;

  if (compact) {
    const custom = value !== todayISO() && value !== daysAgoISO(1);
    return (
      <>
        <Pressable
          onPress={openPicker}
          style={[styles.pillTrigger, custom && styles.pillTriggerLit]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatDateLong(value)}. Opens a date picker`}
        >
          <Ionicons name="calendar-outline" size={15} color={custom ? colors.hero : colors.white} />
          <Text style={[styles.pillText, custom && styles.pillTextLit]}>{formatDateShort(value)}</Text>
        </Pressable>
        {picker}
      </>
    );
  }

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={label} icon="calendar-outline" />
      <Pressable
        onPress={openPicker}
        style={({ pressed }) => [styles.field, error ? styles.fieldError : null, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDateLong(value)}. Opens a date picker`}
      >
        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        <Text style={styles.value}>{formatDateLong(value)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>

      {picker}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  fieldError: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.surfaceElevated },
  value: { flex: 1, fontSize: typography.body, color: colors.text },
  inlinePicker: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fullWidth: { flexBasis: '100%' },
  pillTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  pillTriggerLit: { backgroundColor: colors.white },
  pillText: { fontSize: 12.5, fontWeight: '700', color: colors.white },
  pillTextLit: { color: colors.hero },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
});
