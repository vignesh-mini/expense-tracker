import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useDialog } from '@/components/dialog';
import { FieldLabel } from '@/components/FieldLabel';
import { ListRow } from '@/components/ListRow';
import { colors, radius, shadow, spacing, type, typography } from '@/theme';
import { addAccount, selectAccounts } from '../accountsSlice';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_META, type AccountType } from '../types';
import { useT } from '@/i18n';

interface AccountPickerProps {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  /** offer a "None" tab (expenses and income can go untracked; transfers cannot) */
  allowNone?: boolean;
  /** hide one account, e.g. the "from" side when picking "to" */
  exclude?: string | null;
  error?: string;
  /**
   * Offer the "Card" tab even when there are no cards yet. Income forms pass false: money is
   * rarely RECEIVED into a card, so the tab only appears there if a card already exists
   * (release audit L12).
   */
  showCards?: boolean;
}

type Tab = AccountType | 'none';

/**
 * "Paid from" in two small steps: a row of TABS for the kind of payment
 * (None, Cash, Bank, Card, UPI), and under it a DROPDOWN holding only that
 * kind's accounts. Earlier versions put every account on screen at once,
 * first as sideways-scrolling chips (the last ones were cut off on a real
 * phone), then as one grouped list (correct, but a long scroll on the form).
 *
 * - The tabs share the row equally (flex: 1, icon over a short label), so all
 *   five always fit; nothing scrolls sideways.
 * - Tap a kind with exactly ONE account and it is selected; the dropdown
 *   field shows it, closed. With several, the dropdown opens on that kind's
 *   accounts only; a tap picks one and closes it.
 * - Cash with no cash account creates a "Cash" account (opening 0) and
 *   selects it, so "I paid cash" never detours through a form. Cash with a
 *   single account shows no dropdown at all: cash is cash.
 * - The dropdown ends with "Add bank account" (or card, wallet), opening the
 *   account form on that type.
 *
 * The active tab is DERIVED from the selected account (editing an old entry
 * opens on its kind, no effect needed); local state only remembers a tab
 * tapped before an account of it is chosen. Paying a card bill is a transfer
 * from the bank INTO the card (lesson 15).
 */
export function AccountPicker({
  label,
  value,
  onChange,
  allowNone = true,
  exclude,
  error,
  showCards = true,
}: AccountPickerProps) {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  // Lesson 35: tab names, dropdown wording and the add rows come from the dictionary.
  const t = useT();
  const accounts = useAppSelector(selectAccounts).filter((account) => account.id !== exclude);
  const [openType, setOpenType] = useState<AccountType | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [creatingCash, setCreatingCash] = useState(false);

  const selected = accounts.find((account) => account.id === value);
  const activeType = selected?.type ?? openType;
  const ofType = (kind: AccountType) => accounts.filter((account) => account.type === kind);
  const kinds = ACCOUNT_TYPES.filter((kind) => kind !== 'card' || showCards || ofType('card').length > 0);
  const tabs: Tab[] = allowNone ? ['none', ...kinds] : kinds;
  const activeTab: Tab | null = activeType ?? (allowNone ? 'none' : null);

  async function pickTab(tab: Tab) {
    if (tab === 'none') {
      setOpenType(null);
      setListOpen(false);
      onChange(null);
      return;
    }
    setOpenType(tab);
    const matches = ofType(tab);
    if (matches.length === 1) {
      onChange(matches[0].id);
      setListOpen(false);
      return;
    }
    if (matches.length > 1) {
      // Keep the current choice if it is already this kind; otherwise ask "which one?".
      if (selected?.type !== tab) onChange(null);
      setListOpen(selected?.type !== tab);
      return;
    }
    // None of this kind yet.
    if (selected) onChange(null);
    if (tab !== 'cash') {
      setListOpen(true); // shows just the "Add …" row
      return;
    }
    setListOpen(false);
    setCreatingCash(true);
    try {
      const created = await dispatch(
        addAccount({ name: t.accountTypes.cash, type: 'cash', openingBalance: 0 }),
      ).unwrap();
      onChange(created.id);
    } catch (reason) {
      void dialog.alert(t.picker.couldNotAddCash, String(reason), { tone: 'danger' });
    } finally {
      setCreatingCash(false);
    }
  }

  function pickAccount(id: string) {
    onChange(id);
    setListOpen(false);
  }

  const items = activeType ? ofType(activeType) : [];
  // Cash with one account (or being created now) needs no dropdown: the tab already says it all.
  const showDropdown = activeType !== null && !(activeType === 'cash' && items.length <= 1);
  const check = <Ionicons name="checkmark-circle" size={20} color={colors.primary} />;

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={label} icon="wallet-outline" />

      {/* ----- tabs: the kind of payment, always one row ----- */}
      <View style={[styles.tabs, error ? styles.tabsError : null]} accessibilityRole="radiogroup">
        {tabs.map((tab) => {
          const isActive = tab === activeTab;
          const icon = tab === 'none' ? 'remove-circle-outline' : ACCOUNT_TYPE_META[tab].icon;
          const text =
            tab === 'none' ? t.common.none : tab === 'cash' && creatingCash ? t.picker.adding : t.picker.tabs[tab];
          return (
            <Pressable
              key={tab}
              onPress={() => void pickTab(tab)}
              style={[styles.tab, isActive && styles.tabActive]}
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isActive, checked: isActive }}
              accessibilityLabel={tab === 'none' ? t.common.none : t.accountTypes[tab]}
            >
              <Ionicons name={icon} size={18} color={isActive ? colors.white : colors.textMuted} />
              <Text style={[styles.tabText, isActive && styles.tabTextActive]} numberOfLines={1}>
                {text}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ----- dropdown: only the active kind's accounts ----- */}
      {showDropdown && activeType ? (
        <View style={styles.box}>
          <Pressable
            onPress={() => setListOpen(!listOpen)}
            style={({ pressed }) => [styles.field, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityState={{ expanded: listOpen }}
            accessibilityLabel={`${selected ? selected.name : t.picker.choose[activeType]}. ${t.picker.tapToChange}`}
          >
            <Ionicons name={ACCOUNT_TYPE_META[activeType].icon} size={18} color={ACCOUNT_TYPE_META[activeType].color} />
            <Text style={[styles.fieldText, !selected && styles.placeholder]} numberOfLines={1}>
              {selected ? selected.name : t.picker.choose[activeType]}
            </Text>
            <Ionicons name={listOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
          </Pressable>
          {listOpen ? (
            <View style={styles.list}>
              {items.map((account) => (
                <ListRow
                  key={account.id}
                  icon={ACCOUNT_TYPE_META[account.type].icon}
                  color={ACCOUNT_TYPE_META[account.type].color}
                  title={account.name}
                  right={account.id === value ? check : undefined}
                  chevron={false}
                  onPress={() => pickAccount(account.id)}
                />
              ))}
              <ListRow
                icon="add"
                title={t.picker.add[activeType]}
                chevron={false}
                onPress={() => {
                  setListOpen(false);
                  navigation.navigate('AddEditAccount', { type: activeType });
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  // The tabs: one white pill, segments share the width equally (spec 8.8's look, five-wide).
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surface,
    padding: 4,
    gap: 4,
    ...shadow.control,
  },
  tabsError: { borderColor: colors.danger },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: 2,
  },
  // Hero green like Segmented's selected segment: the only fills white text may sit on.
  tabActive: { backgroundColor: colors.hero },
  tabText: { fontSize: typography.small, fontWeight: '700', color: colors.textMuted },
  tabTextActive: { color: colors.white },
  // The dropdown: a white card under the tabs; its list unfolds inside it.
  box: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    ...shadow.card,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
  },
  pressed: { backgroundColor: colors.pressed },
  fieldText: { ...type.listTitle, flex: 1, color: colors.text },
  placeholder: { color: colors.textMuted },
  list: { paddingBottom: spacing.xs },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
});
