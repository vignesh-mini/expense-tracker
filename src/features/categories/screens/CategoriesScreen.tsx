import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectCategoriesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import { useToast } from '@/components/toast';
import { categoryFill } from '@/features/expenses/categories';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';
import { selectCategorySaving, setCategoryHidden } from '../categoriesSlice';
import { NewCategoryPanel } from '../components/NewCategoryPanel';
import { selectAllCategoryOptions, selectHiddenCategoryIds, type CategoryOption } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Categories'>;

/**
 * Manage categories (lesson 13): the expense pickers show what is in the first
 * card; Remove moves a category to the second card, Restore brings it back.
 *
 * Remove HIDES, it never deletes. Transactions, budget caps and recurring rules
 * store the category's id, so deleting it would turn months of history into
 * "Other". Hidden, the id still resolves to its label and icon everywhere; it
 * just stops being offered for NEW entries. "Other" is not listed: it is the
 * picker's escape hatch and the door to creating a category, so it always stays.
 */
export function CategoriesScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const loading = useAppSelector(selectCategoriesLoading);
  const saving = useAppSelector(selectCategorySaving);
  const all = useAppSelector(selectAllCategoryOptions);
  const hidden = useAppSelector(selectHiddenCategoryIds);
  const [adding, setAdding] = useState(false);

  const manageable = all.filter((option) => option.id !== 'other');
  const shown = manageable.filter((option) => !hidden.has(option.id));
  const removed = manageable.filter((option) => hidden.has(option.id));

  // One Add recipe (audit M14): Add in the header; here it opens the create panel at the top.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title="Add"
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel="Add category"
          onPress={() => setAdding(true)}
        />
      ),
    });
  }, [navigation]);

  async function toggle(option: CategoryOption, hide: boolean) {
    try {
      await dispatch(setCategoryHidden({ id: option.id, hidden: hide })).unwrap();
      toast.show(
        hide
          ? {
              title: `${option.meta.label} removed`,
              detail: 'Old entries keep it',
              icon: 'eye-off-outline',
              tint: 'neutral',
            }
          : { title: `${option.meta.label} is back`, icon: 'pricetag-outline' },
      );
    } catch (error) {
      void dialog.alert('Could not update', String(error), { tone: 'danger' });
    }
  }

  // First load (lesson 26): grey rows, not a flash of the built-ins alone.
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={6} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        Remove the categories you never use so the picker stays short. Your old entries keep their category, and you can
        restore it any time. Shared with everyone on this ledger.
      </Text>

      {adding ? (
        <NewCategoryPanel
          title="New category"
          hint="Name it and pick an icon. A removed category with the same name comes back instead."
          style={styles.panel}
          onCreated={(_id, restored) => {
            setAdding(false);
            toast.show({ title: restored ? 'Category restored' : 'Category added', icon: 'pricetag-outline' });
          }}
        />
      ) : null}

      <Card title={`In the picker · ${shown.length}`}>
        {shown.map((option, index) => (
          <CategoryRow
            key={option.id}
            option={option}
            first={index === 0}
            action="Remove"
            disabled={saving}
            onAction={() => toggle(option, true)}
          />
        ))}
      </Card>

      {removed.length > 0 ? (
        <Card title={`Removed · ${removed.length}`}>
          {removed.map((option, index) => (
            <CategoryRow
              key={option.id}
              option={option}
              first={index === 0}
              dim
              action="Restore"
              disabled={saving}
              onAction={() => toggle(option, false)}
            />
          ))}
        </Card>
      ) : null}

      <Text style={styles.footnote}>
        {'"Other" always stays in the picker; pick it to create a category on the spot.'}
      </Text>
    </Screen>
  );
}

/** Icon chip, name, Built-in/Yours, and one small button on the right (ListRow's single right slot). */
function CategoryRow({
  option,
  first,
  dim,
  action,
  disabled,
  onAction,
}: {
  option: CategoryOption;
  first: boolean;
  dim?: boolean;
  action: 'Remove' | 'Restore';
  disabled: boolean;
  onAction: () => void;
}) {
  return (
    <ListRow
      icon={option.meta.icon}
      color={option.meta.color}
      tint={categoryFill(option.meta)}
      title={option.meta.label}
      caption={option.custom ? 'Yours' : 'Built-in'}
      first={first}
      dim={dim}
      right={
        <Button
          title={action}
          icon={action === 'Remove' ? 'remove-circle-outline' : 'arrow-undo-outline'}
          iconPosition="left"
          size="xs"
          variant="secondary"
          disabled={disabled}
          accessibilityLabel={`${action} ${option.meta.label}`}
          onPress={onAction}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  // The panel's default negative top margin tucks it under the form's grid; here it stands alone.
  panel: { marginTop: 0 },
  footnote: { fontSize: typography.small, color: colors.textMuted, marginTop: spacing.sm },
});
