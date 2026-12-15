import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
import { colors, radius, spacing, typography } from '@/theme';
import { selectAccounts } from '../accountsSlice';
import { ACCOUNT_TYPE_META } from '../types';

interface AccountPickerProps {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  /** offer a "None" chip (expenses and income can go untracked; transfers cannot) */
  allowNone?: boolean;
  /** hide one account, e.g. the "from" side when picking "to" */
  exclude?: string | null;
  error?: string;
}

/**
 * A horizontal strip of account chips. The last chip always adds a new
 * account, so the first-time user is never stuck on a form that asks for
 * something they have not created yet.
 */
export function AccountPicker({ label, value, onChange, allowNone = true, exclude, error }: AccountPickerProps) {
  const navigation = useNavigation();
  const accounts = useAppSelector(selectAccounts).filter((account) => account.id !== exclude);

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={label} icon="card-outline" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {allowNone ? (
          <Chip label="None" icon="remove-circle-outline" selected={value === null} onPress={() => onChange(null)} />
        ) : null}
        {accounts.map((account) => {
          const meta = ACCOUNT_TYPE_META[account.type];
          return (
            <Chip
              key={account.id}
              label={account.name}
              icon={meta.icon}
              color={meta.color}
              selected={value === account.id}
              onPress={() => onChange(account.id)}
            />
          );
        })}
        <Chip label="Add" icon="add" selected={false} onPress={() => navigation.navigate('AddEditAccount')} dashed />
      </ScrollView>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

interface ChipProps {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  onPress: () => void;
  color?: string;
  dashed?: boolean;
}

function Chip({ label, icon, selected, onPress, color, dashed }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, dashed && styles.chipDashed]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      {selected ? (
        <Gradient style={styles.chipFill}>
          <Ionicons name={icon} size={16} color={colors.white} />
          <Text style={[styles.chipText, styles.chipTextSelected]} numberOfLines={1}>
            {label}
          </Text>
        </Gradient>
      ) : (
        <View style={styles.chipFill}>
          <Ionicons name={icon} size={16} color={color ?? colors.textMuted} />
          <Text style={styles.chipText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    borderRadius: radius.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 180,
  },
  chipFill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chipSelected: { borderColor: colors.primary },
  chipDashed: { borderStyle: 'dashed', borderColor: colors.textMuted, backgroundColor: 'transparent' },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.white },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
});
