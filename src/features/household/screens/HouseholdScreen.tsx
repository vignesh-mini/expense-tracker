import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectHouseholdLoading } from '@/app/loadingSelectors';
import { ledgerSwitched } from '@/app/ledgerActions';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { Screen } from '@/components/Screen';
import { SkeletonCard } from '@/components/Skeleton';
import { TextField } from '@/components/TextField';
import { selectAuthUser } from '@/features/auth/authSlice';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import {
  addMemberByEmail,
  leaveHousehold,
  removeMember,
  renameHousehold,
  selectHousehold,
  selectHouseholdSaving,
  selectMemberships,
} from '../householdSlice';
import { defaultHouseholdName } from '../ledger';
import { selectLedgerOptions, selectLedgerUid } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Household'>;

/**
 * Three cards: which ledger to look at, the household I own (name, members,
 * invite by email), and the households shared with me. Switching dispatches
 * one action; every data slice resets and resubscribes (lesson 23 + 25).
 */
export function HouseholdScreen(_props: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const user = useAppSelector(selectAuthUser);
  const household = useAppSelector(selectHousehold);
  const memberships = useAppSelector(selectMemberships);
  const options = useAppSelector(selectLedgerOptions);
  const ledgerUid = useAppSelector(selectLedgerUid);
  const saving = useAppSelector(selectHouseholdSaving);

  const [name, setName] = useState(household.name || defaultHouseholdName(user?.displayName ?? null));
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);

  async function onInvite() {
    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setEmailError('Enter the email they sign in with');
      return;
    }
    setEmailError(null);
    // A typo here hands a stranger every transaction, so the address is read back first.
    const confirmed = await dialog.confirm({
      title: `Add ${trimmed}?`,
      message: 'They will be able to see, add, edit and delete everything in this ledger.',
      confirmLabel: 'Add member',
      icon: 'person-add-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(addMemberByEmail(trimmed)).unwrap();
      setEmail('');
      await dialog.alert('Member added', `${trimmed} can now see and edit this ledger.`, {
        tone: 'success',
        icon: 'people-outline',
      });
    } catch (error) {
      void dialog.alert('Could not add', String(error), { tone: 'danger' });
    }
  }

  async function onLeave(ownerUid: string, label: string) {
    const confirmed = await dialog.confirm({
      title: `Leave ${label}?`,
      message: 'You lose access to this ledger immediately. Nothing you added is deleted. The owner can add you again.',
      confirmLabel: 'Leave',
      destructive: true,
      icon: 'exit-outline',
    });
    if (!confirmed) return;
    try {
      // Looking at that ledger right now? Go back to my own first, or the screens would lose access mid-read.
      if (ledgerUid === ownerUid) dispatch(ledgerSwitched(null));
      await dispatch(leaveHousehold(ownerUid)).unwrap();
    } catch (error) {
      void dialog.alert('Could not leave', String(error), { tone: 'danger' });
    }
  }

  async function onRemove(memberUid: string, label: string) {
    const confirmed = await dialog.confirm({
      title: `Remove ${label}?`,
      message: 'They lose access to this ledger immediately. Nothing they added is deleted.',
      confirmLabel: 'Remove',
      destructive: true,
      icon: 'person-remove-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(removeMember(memberUid)).unwrap();
    } catch (error) {
      void dialog.alert('Could not remove', String(error), { tone: 'danger' });
    }
  }

  async function onRename() {
    if (!name.trim() || name.trim() === household.name) return;
    try {
      await dispatch(renameHousehold(name)).unwrap();
    } catch (error) {
      void dialog.alert('Could not rename', String(error), { tone: 'danger' });
    }
  }

  const loading = useAppSelector(selectHouseholdLoading);
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={2} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Card title="Which ledger">
        <Text style={styles.hint}>
          Switch to see and edit that household&apos;s money. Home, reports, reminders and alerts all follow the ledger
          you are on.
        </Text>
        {options.map((option) => {
          const selected = option.uid === ledgerUid;
          return (
            <Pressable
              key={option.uid}
              onPress={() => dispatch(ledgerSwitched(option.uid === user?.uid ? null : option.uid))}
              style={[styles.option, selected && styles.optionSelected]}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={selected ? colors.primaryLight : colors.textMuted}
              />
              <View style={styles.optionText}>
                <Text style={styles.optionLabel}>{option.label}</Text>
                {option.hint ? <Text style={styles.optionHint}>{option.hint}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </Card>

      <Card title="My household">
        <Text style={styles.hint}>
          People you add see and edit everything in your own ledger. They must have signed in to Kanaku Vazhaku once.
        </Text>
        <TextField
          label="Household name"
          value={name}
          onChangeText={setName}
          onBlur={onRename}
          placeholder={defaultHouseholdName(user?.displayName ?? null)}
          returnKeyType="done"
        />
        {household.members.length === 0 ? (
          <Text style={styles.empty}>No members yet.</Text>
        ) : (
          household.members.map((uid) => {
            const detail = household.memberDetails[uid];
            const label = detail?.name || detail?.email || uid;
            return (
              <View key={uid} style={styles.member}>
                <Ionicons name="person-circle-outline" size={28} color={colors.textMuted} />
                <View style={styles.optionText}>
                  <Text style={styles.optionLabel}>{label}</Text>
                  {detail?.email && detail.name ? <Text style={styles.optionHint}>{detail.email}</Text> : null}
                </View>
                <Pressable onPress={() => onRemove(uid, label)} hitSlop={8} accessibilityLabel={`Remove ${label}`}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            );
          })
        )}
        <TextField
          label="Add a member by email"
          value={email}
          onChangeText={setEmail}
          error={emailError ?? undefined}
          placeholder="priya@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button title="Add member" icon="person-add-outline" onPress={onInvite} loading={saving} />
      </Card>

      <Card title="Shared with me">
        {memberships.length === 0 ? (
          <Text style={styles.hint}>Nobody has shared a ledger with you yet. Ask them to add your sign-in email.</Text>
        ) : (
          memberships.map((m) => (
            <View key={m.ownerUid} style={styles.member}>
              <Ionicons name="home-outline" size={24} color={colors.textMuted} />
              <View style={styles.optionText}>
                <Text style={styles.optionLabel}>{m.householdName}</Text>
                <Text style={styles.optionHint}>shared by {m.ownerName || 'someone'}</Text>
              </View>
              <Button
                title="Leave"
                size="sm"
                variant="ghost"
                icon="exit-outline"
                iconPosition="left"
                onPress={() => onLeave(m.ownerUid, m.householdName)}
              />
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.md },
  empty: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    marginBottom: spacing.xs,
  },
  optionSelected: { backgroundColor: colors.primarySoft },
  optionText: { flex: 1 },
  optionLabel: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  optionHint: { fontSize: typography.small, color: colors.textMuted, marginTop: 1 },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  remove: { fontSize: typography.small, fontWeight: '600', color: colors.danger },
});
