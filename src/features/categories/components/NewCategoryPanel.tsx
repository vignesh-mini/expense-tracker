import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { IconTile } from '@/components/IconTile';
import { colors, radius, spacing, typography } from '@/theme';
import { addCustomCategory, selectCategorySaving } from '../categoriesSlice';
import { CATEGORY_ICON_CHOICES, MAX_CATEGORY_NAME, type IoniconName } from '../types';
import { useT } from '@/i18n';

interface NewCategoryPanelProps {
  /** called with the new category's id so the form can select it immediately */
  onCreated: (id: string, restored: boolean) => void;
  /** the Categories screen reuses the panel with its own words and spacing */
  title?: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shown under the category grid when "Other" is selected: name it, pick an
 * icon, tap Add. Creating and selecting happen in one step because that is
 * what the user was trying to do when they tapped Other.
 */
export function NewCategoryPanel({ onCreated, title, hint, style }: NewCategoryPanelProps) {
  const t = useT();
  const dispatch = useAppDispatch();
  const saving = useAppSelector(selectCategorySaving);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IoniconName>(CATEGORY_ICON_CHOICES[0]);
  const [error, setError] = useState<string | null>(null);

  async function onAdd() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.newCategory.nameMissing);
      return;
    }
    try {
      const created = await dispatch(addCustomCategory({ name: trimmed, icon })).unwrap();
      setName('');
      setError(null);
      onCreated(created.id, created.restored);
    } catch (reason) {
      setError(String(reason)); // the thunk's rejectValue, e.g. "already exists"
    }
  }

  return (
    <View style={[styles.panel, style]}>
      <Text style={styles.title}>{title ?? t.newCategory.title}</Text>
      <Text style={styles.hint}>{hint ?? t.newCategory.hint}</Text>

      <View style={styles.row}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t.newCategory.placeholder}
          placeholderTextColor={colors.textMuted}
          maxLength={MAX_CATEGORY_NAME}
          returnKeyType="done"
          onSubmitEditing={onAdd}
          style={[styles.input, error ? styles.inputError : null]}
          accessibilityLabel={t.newCategory.nameLabel}
        />
        <Button title={t.common.add} onPress={onAdd} loading={saving} style={styles.add} />
      </View>

      {/* A horizontal strip inside the vertical form: nested scroll views are fine in RN. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.icons}>
        {CATEGORY_ICON_CHOICES.map((choice) => (
          <Pressable
            key={choice}
            onPress={() => setIcon(choice)}
            accessibilityRole="button"
            accessibilityState={{ selected: choice === icon }}
            accessibilityLabel={choice.replace('-outline', '')}
          >
            {/* 44px, the same tile as the goal form's icon strip: the tile IS the touch target. */}
            <IconTile icon={choice} active={choice === icon} size={44} iconSize={22} />
          </Pressable>
        ))}
      </ScrollView>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
  },
  title: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: 2, marginBottom: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.text,
    backgroundColor: colors.background,
  },
  inputError: { borderColor: colors.danger },
  add: { minWidth: 84 },
  icons: { gap: spacing.sm, paddingVertical: 2 },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.sm },
});
