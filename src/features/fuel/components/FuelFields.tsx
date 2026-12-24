import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { TextField } from '@/components/TextField';
import { personKey } from '@/features/splits/split';
import { colors, radius, spacing, tints, typography } from '@/theme';
import { sanitizeAmountInput } from '@/utils/format';
import { useT } from '@/i18n';
import { selectVehicleNames } from '../selectors';

interface FuelFieldsProps {
  odometer: string;
  litres: string;
  vehicle: string;
  onOdometer: (text: string) => void;
  onLitres: (text: string) => void;
  onVehicle: (text: string) => void;
}

/**
 * The fuel log's three optional fields on a petrol entry (lesson 52): the
 * odometer reading, the litres, and which vehicle, with the vehicles used
 * before as one-tap chips. Shown by the form only for the Petrol category.
 */
export function FuelFields({ odometer, litres, vehicle, onOdometer, onLitres, onVehicle }: FuelFieldsProps) {
  const t = useT();
  const names = useAppSelector(selectVehicleNames);
  return (
    <View style={styles.wrapper}>
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            label={t.fuel.odometer}
            labelIcon="speedometer-outline"
            value={odometer}
            onChangeText={(text) => onOdometer(text.replace(/\D/g, '').slice(0, 7))}
            keyboardType="number-pad"
            placeholder="12500"
          />
        </View>
        <View style={styles.half}>
          <TextField
            label={t.fuel.litres}
            labelIcon="water-outline"
            value={litres}
            onChangeText={(text) => onLitres(sanitizeAmountInput(text))}
            keyboardType="decimal-pad"
            placeholder="4.5"
          />
        </View>
      </View>
      <TextField
        label={t.fuel.vehicle}
        labelIcon="bicycle-outline"
        value={vehicle}
        onChangeText={onVehicle}
        placeholder={t.fuel.vehiclePlaceholder}
        maxLength={30}
      />
      {names.length > 0 ? (
        <View style={styles.chips}>
          {names.map((name) => {
            const selected = personKey(name) === personKey(vehicle);
            return (
              <Pressable
                key={name}
                onPress={() => onVehicle(selected ? '' : name)}
                style={[styles.chip, selected && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${t.fuel.vehicle}: ${name}`}
              >
                <Text style={[styles.chipText, selected && styles.chipTextOn]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <Text style={styles.hint}>{t.fuel.fieldsHint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: -spacing.sm, marginBottom: spacing.sm },
  chip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: tints.sky.fill, borderColor: tints.sky.fill },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextOn: { color: tints.sky.text },
  hint: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18 },
});
