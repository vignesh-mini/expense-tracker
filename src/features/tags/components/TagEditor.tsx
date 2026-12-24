import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { FieldLabel } from '@/components/FieldLabel';
import { TextInput } from '@/components/TextInput';
import { personKey } from '@/features/splits/split';
import { colors, radius, spacing, tints, typography } from '@/theme';
import { useT } from '@/i18n';
import { selectAllTags } from '../selectors';
import { addTag } from '../tags';

/** How many recent tags are offered as one-tap chips. */
const SUGGESTIONS = 6;

interface TagEditorProps {
  value: string[];
  onChange: (tags: string[]) => void;
}

/**
 * Tags on the entry form (lesson 49): the entry's tags as chips with a cross,
 * the tags you used most recently as one-tap suggestions, and a field to type
 * a new one (Enter or the + adds it). addTag refuses a tag already there, in
 * any spelling.
 */
export function TagEditor({ value, onChange }: TagEditorProps) {
  const t = useT();
  const [draft, setDraft] = useState('');
  const recent = useAppSelector(selectAllTags)
    .filter((tag) => !value.some((existing) => personKey(existing) === tag.key))
    .slice(0, SUGGESTIONS);

  const commit = () => {
    if (!draft.trim()) return;
    onChange(addTag(value, draft));
    setDraft(''); // cleared in the same event that added it
  };

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={t.tags.label} icon="pricetag-outline" />
      {value.length > 0 || recent.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {value.map((tag) => (
            <Pressable
              key={tag}
              onPress={() => onChange(value.filter((existing) => existing !== tag))}
              style={[styles.chip, styles.chipOn]}
              accessibilityRole="button"
              accessibilityLabel={t.tags.remove(tag)}
            >
              <Text style={[styles.chipText, styles.chipTextOn]}>{tag}</Text>
              <Ionicons name="close" size={14} color={tints.lavender.text} />
            </Pressable>
          ))}
          {recent.map((tag) => (
            <Pressable
              key={tag.key}
              onPress={() => onChange(addTag(value, tag.name))}
              style={styles.chip}
              accessibilityRole="button"
              accessibilityLabel={t.tags.add(tag.name)}
            >
              <Ionicons name="add" size={14} color={colors.textMuted} />
              <Text style={styles.chipText}>{tag.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.inputRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={commit}
          submitBehavior="submit"
          returnKeyType="done"
          placeholder={t.tags.placeholder}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          maxLength={40}
          accessibilityLabel={t.tags.placeholder}
        />
        {draft.trim() ? (
          <Pressable
            onPress={commit}
            style={styles.addButton}
            accessibilityRole="button"
            accessibilityLabel={t.tags.add(draft.trim())}
          >
            <Ionicons name="add-circle" size={26} color={colors.primaryLight} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  chips: { gap: spacing.sm, paddingVertical: 4, marginBottom: spacing.xs },
  chip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: tints.lavender.fill, borderColor: tints.lavender.fill },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextOn: { color: tints.lavender.text },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, minHeight: 44, fontSize: typography.body, color: colors.text },
  addButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
});
