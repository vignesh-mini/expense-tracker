import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useToast } from '@/components/toast';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { colors, radius, spacing, typography } from '@/theme';
import { sanitizeAmountInput, todayISO } from '@/utils/format';
import { addDays } from '@/features/recurring/schedule';
import { addGoal, deleteGoal, selectGoalsSaving, updateGoal } from '../goalsSlice';
import { selectGoalById } from '../selectors';
import { GOAL_COLOR_CHOICES, GOAL_COLOR_NAMES, GOAL_ICON_CHOICES, type GoalInput, type IoniconName } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditGoal'>;

type FieldErrors = Partial<Record<'title' | 'target', string>>;

/** A goal's target: name, amount, optional date, what is already saved, a look. */
export function AddEditGoalScreen({ route, navigation }: Props) {
  const goalId = route.params?.goalId;
  const existing = useAppSelector((state) => (goalId ? selectGoalById(state, goalId) : undefined));
  const saving = useAppSelector(selectGoalsSaving);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  const [title, setTitle] = useState(existing?.title ?? '');
  const [target, setTarget] = useState(existing ? String(existing.targetAmount) : '');
  const [hasDate, setHasDate] = useState(Boolean(existing?.targetDate));
  const [targetDate, setTargetDate] = useState(existing?.targetDate ?? addDays(todayISO(), 180));
  const [starting, setStarting] = useState(existing?.startingAmount ? String(existing.startingAmount) : '');
  const [icon, setIcon] = useState<IoniconName>(existing?.icon ?? GOAL_ICON_CHOICES[0]);
  const [color, setColor] = useState<string>(existing?.color ?? GOAL_COLOR_CHOICES[0]);
  const [note, setNote] = useState(existing?.note ?? '');
  const [closed, setClosed] = useState(existing?.closed ?? false);
  const [errors, setErrors] = useState<FieldErrors>({});

  // The next two typed fields, so each "Next" key moves the focus instead of closing the keyboard.
  const targetRef = useRef<TextInputRef>(null);
  const startingRef = useRef<TextInputRef>(null);

  // Back asks "Discard changes?" while any field differs from what the form opened with (audit M13).
  const releaseGuard = useUnsavedDraft(
    { title, target, hasDate, targetDate, starting, icon, color, note, closed },
    'goal',
  );

  function validate(): GoalInput | null {
    const next: FieldErrors = {};
    const parsedTarget = Number(target);
    if (!title.trim()) next.title = 'Name the goal, e.g. Emergency fund';
    if (!target.trim() || Number.isNaN(parsedTarget) || parsedTarget <= 0) next.target = 'Enter the target amount';
    setErrors(next);
    if (Object.keys(next).length > 0) return null;
    return {
      title: title.trim(),
      targetAmount: Math.round(parsedTarget * 100) / 100,
      targetDate: hasDate ? targetDate : null,
      startingAmount: Number(starting) || 0,
      icon,
      color,
      note: note.trim(),
      closed,
    };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;
    try {
      if (goalId) await dispatch(updateGoal({ id: goalId, changes: input })).unwrap();
      else await dispatch(addGoal(input)).unwrap();
      releaseGuard(); // saved: this exit must not ask
      // "That worked", quietly (lesson 32): the form closes and the toast confirms it over the list.
      toast.show({ title: 'Saved', detail: input.title });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!goalId) return;
    const confirmed = await dialog.confirm({
      title: 'Delete this goal?',
      message: 'Entries tagged with it stay as ordinary savings.',
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteGoal(goalId)).unwrap();
      releaseGuard();
      toast.show({ title: 'Deleted', detail: existing?.title, icon: 'trash-outline', tint: 'peach' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not delete', String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <TextField
        label="Goal"
        labelIcon="flag-outline"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder="Emergency fund"
        autoFocus={!goalId}
        returnKeyType="next"
        // "submit" keeps the keyboard up between fields; the default would dismiss it.
        submitBehavior="submit"
        onSubmitEditing={() => targetRef.current?.focus()}
      />
      <TextField
        ref={targetRef}
        label="Target (₹)"
        labelIcon="trophy-outline"
        value={target}
        onChangeText={(text) => setTarget(sanitizeAmountInput(text))}
        error={errors.target}
        keyboardType="decimal-pad"
        placeholder="100000"
        // iOS's decimal pad has no return key, so this step only helps Android; it costs nothing on iOS.
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => startingRef.current?.focus()}
      />
      <TextField
        ref={startingRef}
        label="Already saved (₹)"
        labelIcon="cash-outline"
        value={starting}
        onChangeText={(text) => setStarting(sanitizeAmountInput(text))}
        keyboardType="decimal-pad"
        placeholder="0"
        returnKeyType="done"
      />
      <Text style={styles.hint}>
        Counted once, now. From here on, tag savings entries with this goal and they add up.
      </Text>

      <View style={styles.checkRow}>
        <Checkbox checked={hasDate} onChange={setHasDate} label="By a date" />
      </View>
      {hasDate ? <DateField label="Target date" value={targetDate} onChange={setTargetDate} allowFuture /> : null}

      <Text style={styles.label}>Icon</Text>
      {/* A horizontal ScrollView defaults to flexGrow: 1 and would swallow the spare height of the form. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripWrap}
        contentContainerStyle={styles.strip}
      >
        {GOAL_ICON_CHOICES.map((choice) => (
          <Pressable
            key={choice}
            onPress={() => setIcon(choice)}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === icon }}
          >
            <IconTile icon={choice} active={choice === icon} color={color} size={44} iconSize={22} />
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.label}>Colour</Text>
      {/* The selected swatch gets an INK ring and a white check (release audit H11): the old white ring
          vanished on the pale page, and the check is the one mark that reads on every hue. */}
      <View style={styles.swatches}>
        {GOAL_COLOR_CHOICES.map((choice) => {
          const selected = choice === color;
          return (
            <Pressable
              key={choice}
              onPress={() => setColor(choice)}
              style={[styles.swatch, selected && styles.swatchSelected]}
              // 36px swatch + 4px slop all round = the 44px target; the 8px gap keeps slops apart.
              hitSlop={4}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${GOAL_COLOR_NAMES[choice]} colour`}
            >
              <View style={[styles.swatchDisc, { backgroundColor: choice }]}>
                {selected ? <Ionicons name="checkmark" size={18} color={colors.white} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {goalId ? (
        <View style={styles.checkRow}>
          <Checkbox checked={closed} onChange={setClosed} label="Closed (reached or dropped)" />
        </View>
      ) : null}

      <TextField
        labelIcon="document-text-outline"
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Why this matters"
      />

      <View style={styles.footer}>
        <Button
          title={goalId ? 'Save changes' : 'Add goal'}
          icon={goalId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {/* One Delete recipe (audit M14): the transaction form's small peach chip, centred under Save. */}
        {goalId ? (
          <View style={styles.extras}>
            <Button
              title="Delete"
              size="sm"
              variant="danger"
              icon="trash-outline"
              iconPosition="left"
              onPress={onDelete}
              disabled={saving}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.md },
  checkRow: { marginBottom: spacing.md },
  stripWrap: { flexGrow: 0, marginBottom: spacing.md },
  strip: { gap: spacing.sm, paddingVertical: 2 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  // Ring (2) + gap (2) + disc: the ring is always laid out, transparent at rest, so selecting never shifts.
  swatch: { width: 36, height: 36, borderRadius: radius.full, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  swatchSelected: { borderColor: colors.text },
  swatchDisc: { flex: 1, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
