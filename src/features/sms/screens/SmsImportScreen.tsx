import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextInput } from '@/components/TextInput';
import { useT } from '@/i18n';
import type { RootStackParamList } from '@/navigation/types';
import {
  dismissSms,
  openAppSettings,
  smsReaderAvailable,
  turnOffSmsReading,
  turnOnSmsReading,
} from '@/services/smsReader';
import { colors, fonts, radius, shadow, spacing, tints, type } from '@/theme';
import { todayISO } from '@/utils/format';
import { SmsCard } from '../components/SmsCard';
import { selectSmsContext, selectSmsInboxMessages } from '../selectors';
import { selectSmsReadingOn, smsDismissed, smsReadingSet } from '../smsInboxSlice';
import { splitMessages } from '../smsParser';
import { buildSmsRows } from '../smsRows';

type Props = NativeStackScreenProps<RootStackParamList, 'SmsImport'>;

/**
 * Bank SMS (lesson 40). Two ways in, one card each, nothing saved here:
 *
 *   - Phase B, on Android builds that include the SMS module: "Read bank SMS
 *     automatically". The phone queues bank payments as they arrive (and
 *     notifies); they are listed here with Ignore until added.
 *   - Phase A, everywhere (Expo Go too): paste one or more SMS.
 *
 * Both lists are DERIVED by `buildSmsRows` from the messages and the store,
 * so a saved entry turns its card into "Already added" by itself.
 */
export function SmsImportScreen(_props: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const [text, setText] = useState('');
  const context = useAppSelector(selectSmsContext);
  const on = useAppSelector(selectSmsReadingOn);
  const inbox = useAppSelector(selectSmsInboxMessages);
  const today = todayISO();

  const inboxRows = useMemo(() => buildSmsRows(inbox, context, today), [inbox, context, today]);
  const pastedRows = useMemo(
    () =>
      buildSmsRows(
        splitMessages(text).map((body) => ({ id: null, body, receivedAt: null })),
        context,
        today,
      ),
    [text, context, today],
  );

  const turnOn = async () => {
    const result = await turnOnSmsReading(t.sms.notification);
    if (result === 'on') {
      // useBankSms reacts to the switch and fills the list from the inbox.
      dispatch(smsReadingSet(true));
    } else if (result === 'blocked') {
      const open = await dialog.confirm({
        title: t.sms.autoTitle,
        message: t.sms.blocked,
        confirmLabel: t.common.openSettings,
      });
      if (open) void openAppSettings();
    } else {
      void dialog.alert(t.sms.autoTitle, t.sms.denied, { tone: 'warning' });
    }
  };

  const turnOff = () => {
    turnOffSmsReading();
    dispatch(smsReadingSet(false));
  };

  const ignore = (id: string | null) => {
    if (!id) return;
    dismissSms(id);
    dispatch(smsDismissed(id));
  };

  return (
    <Screen scroll edges={['bottom']}>
      {smsReaderAvailable ? (
        <View style={styles.auto}>
          <View style={styles.autoHeader}>
            <Ionicons name="chatbox-ellipses-outline" size={18} color={tints.mint.text} />
            <Text style={styles.autoTitle}>{t.sms.autoTitle}</Text>
            <Button
              title={on ? t.sms.turnOff : t.sms.turnOn}
              size="xs"
              variant={on ? 'ghost' : 'primary'}
              onPress={on ? turnOff : () => void turnOn()}
            />
          </View>
          <Text style={styles.autoBody}>
            {on ? (inbox.length > 0 ? t.sms.waiting(inbox.length) : t.sms.nothingWaiting) : t.sms.autoBody}
          </Text>
        </View>
      ) : null}

      {inboxRows.map((row, index) => (
        <SmsCard key={row.id ?? index} row={row} onIgnore={() => ignore(row.id)} />
      ))}

      {smsReaderAvailable ? <Text style={styles.section}>{t.sms.pasteTitle}</Text> : null}
      <Text style={styles.intro}>{t.sms.intro}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t.sms.placeholder}
        placeholderTextColor={colors.textMuted}
        multiline
        style={styles.input}
        textAlignVertical="top"
        autoCorrect={false}
        accessibilityLabel={t.sms.placeholder}
      />
      <View style={styles.privacy}>
        <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} />
        <Text style={styles.privacyText}>{t.sms.privacy}</Text>
        {text ? <Button title={t.sms.clear} size="xs" variant="ghost" onPress={() => setText('')} /> : null}
      </View>

      {pastedRows.map((row, index) => (
        <SmsCard key={index} row={row} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  auto: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
    ...shadow.card,
  },
  autoHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  autoTitle: { ...type.cardTitle, color: colors.text, flex: 1 },
  autoBody: { ...type.caption, color: colors.textMuted },
  section: { ...type.label, color: colors.textMuted, marginTop: spacing.sm, marginBottom: spacing.xs },
  intro: { ...type.caption, color: colors.textMuted, marginBottom: spacing.sm },
  input: {
    minHeight: 120,
    maxHeight: 240,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    color: colors.text,
    fontFamily: fonts.mono,
    fontSize: 13,
  },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginVertical: spacing.sm },
  privacyText: { ...type.caption, color: colors.textMuted, flex: 1 },
});
