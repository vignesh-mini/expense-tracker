import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { requireSynced, selectHomeLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { useToast } from '@/components/toast';
import { Screen } from '@/components/Screen';
import { selectLedgerUid } from '@/features/household/selectors';
import { shareTextFile } from '@/features/reports/exportService';
import { toErrorMessage } from '@/services/firebaseErrors';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';
import { formatDateLong } from '@/utils/format';
import {
  BACKUP_COLLECTIONS,
  backupFileName,
  buildBackup,
  parseBackup,
  planRestore,
  serializeBackup,
  type Backup,
} from '../backup';
import { pickBackupText } from '../backupFiles';
import { restoreBackup } from '../backupService';
import { selectBackupData, selectExistingIds } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Backup'>;

interface PickedBackup {
  fileName: string;
  backup: Backup;
  warnings: string[];
}

/**
 * Back up: everything in the account as one JSON file through the share
 * sheet. Restore: pick a file, see exactly what it would add or replace,
 * confirm once. After a restore nothing else needs to happen: every list is
 * a live subscription (lesson 23), so the screens update by themselves.
 */
export function BackupScreen(_props: Props) {
  const dialog = useDialog();
  const toast = useToast();
  // Lesson 25: a backup is of the ledger being viewed, and restores into it.
  const uid = useAppSelector(selectLedgerUid);
  const data = useAppSelector(selectBackupData);
  const existingIds = useAppSelector(selectExistingIds);
  // A backup shared before the first snapshot lands would be an empty file that looks like a real one.
  const loading = useAppSelector(selectHomeLoading);
  // Restore merges the file into the CURRENT custom categories (lesson 29), so that list must be the
  // server's, not the disk cache's: a category added on another device since the cache would be dropped.
  const categoriesStatus = useAppSelector((state) => state.categories.status);
  const [picked, setPicked] = useState<PickedBackup | null>(null);
  const [busy, setBusy] = useState<'share' | 'pick' | 'restore' | null>(null);

  const counts = BACKUP_COLLECTIONS.map(({ key, label }) => `${data[key].length} ${label.toLowerCase()}`).join(', ');
  const plan = picked ? planRestore(picked.backup, existingIds) : null;

  async function onShare() {
    setBusy('share');
    try {
      const backup = buildBackup(data, new Date().toISOString());
      const outcome = await shareTextFile(backupFileName(backup.exportedAt), serializeBackup(backup), {
        mimeType: 'application/json',
        uti: 'public.json',
      });
      if (outcome === 'unavailable') {
        await dialog.alert('Sharing not available', 'This device cannot open a share sheet.', { tone: 'warning' });
      }
    } catch (error) {
      await dialog.alert('Backup failed', toErrorMessage(error), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  async function onPick() {
    setBusy('pick');
    try {
      const file = await pickBackupText();
      if (!file) return; // cancelled
      const outcome = parseBackup(file.text);
      if (!outcome.ok) {
        await dialog.alert('Cannot use this file', outcome.reason, { tone: 'warning' });
        return;
      }
      setPicked({ fileName: file.name, backup: outcome.backup, warnings: outcome.warnings });
    } catch (error) {
      await dialog.alert('Could not read the file', toErrorMessage(error), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  async function onRestore() {
    if (!picked || !plan || !uid) return;
    const confirmed = await dialog.confirm({
      title: 'Restore this backup?',
      message: `${plan.total} records will be written. Existing records with the same id are replaced and nothing is deleted. Your monthly budget is replaced by the one in the file.`,
      confirmLabel: 'Restore',
      icon: 'cloud-download-outline',
    });
    if (!confirmed) return;
    setBusy('restore');
    try {
      requireSynced(categoriesStatus, 'categories');
      const result = await restoreBackup(uid, picked.backup, data.categories);
      setPicked(null);
      // Lesson 32: a success is a toast, not a dialog; the lists on screen already show the result.
      toast.show({ title: 'Restored', detail: `${result.written} records written`, icon: 'cloud-done-outline' });
    } catch (error) {
      await dialog.alert('Restore failed', toErrorMessage(error), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Card title="Back up">
        <Text style={styles.hint}>
          One JSON file with everything in your account: {counts} and your budget. Save it to Drive, email it to
          yourself, or keep it on the phone.
        </Text>
        <Button
          title="Share backup file"
          icon="cloud-upload-outline"
          onPress={onShare}
          loading={busy === 'share'}
          disabled={busy !== null || loading}
        />
      </Card>

      <Card title="Restore">
        <Text style={styles.hint}>
          Pick a backup file. Records are matched by id: ones already here are replaced, the rest are added, nothing is
          deleted. Only the monthly budget is swapped for the one in the file. For an exact copy, wipe first in Data
          tools.
        </Text>
        <Button
          title={picked ? 'Choose another file' : 'Choose a backup file'}
          variant="secondary"
          icon="folder-open-outline"
          onPress={onPick}
          loading={busy === 'pick'}
          disabled={busy !== null}
        />

        {picked && plan ? (
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>{picked.fileName}</Text>
            {picked.backup.exportedAt ? (
              <Text style={styles.previewMeta}>exported {formatDateLong(picked.backup.exportedAt.slice(0, 10))}</Text>
            ) : null}
            {plan.lines.map((line) => (
              <View key={line.key} style={styles.row}>
                <Text style={styles.rowLabel}>{line.label}</Text>
                <Text style={styles.rowValue}>
                  {line.add} new · {line.replace} replaced
                </Text>
              </View>
            ))}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Budget</Text>
              <Text style={styles.rowValue}>replaced</Text>
            </View>
            {picked.warnings.map((warning) => (
              <Text key={warning} style={styles.warning}>
                {warning}
              </Text>
            ))}
            <Button
              title={`Restore ${plan.total} records`}
              icon="cloud-download-outline"
              onPress={onRestore}
              loading={busy === 'restore'}
              disabled={busy !== null}
              style={styles.restore}
            />
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.md },
  preview: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  previewTitle: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  previewMeta: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs + 1 },
  rowLabel: { fontSize: typography.body, color: colors.text },
  rowValue: { fontSize: typography.small, color: colors.textMuted },
  warning: {
    fontSize: typography.small,
    color: colors.warning,
    backgroundColor: colors.warningSoft,
    borderRadius: 8,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  restore: { marginTop: spacing.md },
});
