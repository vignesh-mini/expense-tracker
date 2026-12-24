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
import { GOAL_COLOR_CHOICES, GOAL_ICON_CHOICES, type GoalInput, type IoniconName } from '../types';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditGoal'>;

type FieldErrors = Partial<Record<'title' | 'target', string>>;

/** A goal's target: name, amount, optional date, what is already saved, a look. */
export function AddEditGoalScreen({ route, navigation }: Props) {
  const t = useT();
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
  // Lesson 44: a yearly expense saved for month by month (needs the date).
  const [repeatYearly, setRepeatYearly] = useState(existing?.repeatYearly ?? false);
  const [errors, setErrors] = useState<FieldErrors>({});

  // The next two typed fields, so each "Next" key moves the focus instead of closing the keyboard.
  const targetRef = useRef<TextInputRef>(null);
  const startingRef = useRef<TextInputRef>(null);

  // Back asks "Discard changes?" while any field differs from what the form opened with (audit M13).
  const releaseGuard = useUnsavedDraft(
    { title, target, hasDate, targetDate, starting, icon, color, note, closed, repeatYearly },
    'goal',
  );

  function validate(): GoalInput | null {
    const next: FieldErrors = {};
    const parsedTarget = Number(target);
    if (!title.trim()) next.title = t.goalsScreen.errors.title;
    if (!target.trim() || Number.isNaN(parsedTarget) || parsedTarget <= 0) next.target = t.goalsScreen.errors.target;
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
      repeatYearly: hasDate && repeatYearly,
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
      toast.show({ title: t.common.saved, detail: input.title });
      navigation.goBack();
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!goalId) return;
    const confirmed = await dialog.confirm({
      title: t.goalsScreen.deleteTitle,
      message: t.goalsScreen.deleteMessage,
      confirmLabel: t.common.delete,
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteGoal(goalId)).unwrap();
      releaseGuard();
      toast.show({ title: t.common.deleted, detail: existing?.title, icon: 'trash-outline', tint: 'peach' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert(t.common.couldNotDelete, String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <TextField
        label={t.goalsScreen.goal}
        labelIcon="flag-outline"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder={t.goalsScreen.goalPlaceholder}
        autoFocus={!goalId}
        returnKeyType="next"
        // "submit" keeps the keyboard up between fields; the default would dismiss it.
        submitBehavior="submit"
        onSubmitEditing={() => targetRef.current?.focus()}
      />
      <TextField
        ref={targetRef}
        label={t.goalsScreen.target}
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
        label={t.goalsScreen.alreadySaved}
        labelIcon="cash-outline"
        value={starting}
        onChangeText={(text) => setStarting(sanitizeAmountInput(text))}
        keyboardType="decimal-pad"
        placeholder="0"
        returnKeyType="done"
      />
      <Text style={styles.hint}>{t.goalsScreen.alreadySavedHint}</Text>

      <View style={styles.checkRow}>
        <Checkbox checked={hasDate} onChange={setHasDate} label={t.goalsScreen.byDate} />
      </View>
      {hasDate ? (
        <>
          <DateField label={t.goalsScreen.targetDate} value={targetDate} onChange={setTargetDate} allowFuture />
          <View style={styles.checkRow}>
            <Checkbox checked={repeatYearly} onChange={setRepeatYearly} label={t.goalsScreen.repeatYearly} />
          </View>
          {repeatYearly ? <Text style={styles.hint}>{t.goalsScreen.repeatHint}</Text> : null}
        </>
      ) : null}

      <Text style={styles.label}>{t.goalsScreen.icon}</Text>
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

      <Text style={styles.label}>{t.goalsScreen.colour}</Text>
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
              accessibilityLabel={t.goalsScreen.colourLabel(t.goalsScreen.colourNames[choice])}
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
          <Checkbox checked={closed} onChange={setClosed} label={t.goalsScreen.closed} />
        </View>
      ) : null}

      <TextField
        labelIcon="document-text-outline"
        label={t.common.noteOptional}
        value={note}
        onChangeText={setNote}
        placeholder={t.goalsScreen.notePlaceholder}
      />

      <View style={styles.footer}>
        <Button
          title={goalId ? t.common.saveChanges : t.goalsScreen.addGoal}
          icon={goalId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {/* One Delete recipe (audit M14): the transaction form's small peach chip, centred under Save. */}
        {goalId ? (
          <View style={styles.extras}>
            <Button
              title={t.common.delete}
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
