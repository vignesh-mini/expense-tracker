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
import { useT } from '@/i18n';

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
  const t = useT();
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

  const counts = BACKUP_COLLECTIONS.map(({ key }) => t.backup.count(data[key].length, t.backup.collections[key])).join(
    ', ',
  );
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
        await dialog.alert(t.reports.unavailableTitle, t.reports.unavailableMessage, { tone: 'warning' });
      }
    } catch (error) {
      await dialog.alert(t.backup.failed, toErrorMessage(error), { tone: 'danger' });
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
        await dialog.alert(t.backup.cannotUse, outcome.reason, { tone: 'warning' });
        return;
      }
      setPicked({ fileName: file.name, backup: outcome.backup, warnings: outcome.warnings });
    } catch (error) {
      await dialog.alert(t.backup.couldNotRead, toErrorMessage(error), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  async function onRestore() {
    if (!picked || !plan || !uid) return;
    const confirmed = await dialog.confirm({
      title: t.backup.restoreTitle,
      message: t.backup.restoreMessage(plan.total),
      confirmLabel: t.backup.restore,
      icon: 'cloud-download-outline',
    });
    if (!confirmed) return;
    setBusy('restore');
    try {
      requireSynced(categoriesStatus, 'categories');
      const result = await restoreBackup(uid, picked.backup, data.categories);
      setPicked(null);
      // Lesson 32: a success is a toast, not a dialog; the lists on screen already show the result.
      toast.show({ title: t.backup.restored, detail: t.backup.written(result.written), icon: 'cloud-done-outline' });
    } catch (error) {
      await dialog.alert(t.backup.restoreFailed, toErrorMessage(error), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Card title={t.backup.backUp}>
        <Text style={styles.hint}>{t.backup.backUpHint(counts)}</Text>
        <Button
          title={t.backup.share}
          icon="cloud-upload-outline"
          onPress={onShare}
          loading={busy === 'share'}
          disabled={busy !== null || loading}
        />
      </Card>

      <Card title={t.backup.restore}>
        <Text style={styles.hint}>{t.backup.restoreHint}</Text>
        <Button
          title={picked ? t.backup.chooseAnother : t.backup.choose}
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
              <Text style={styles.previewMeta}>
                {t.backup.exported(formatDateLong(picked.backup.exportedAt.slice(0, 10)))}
              </Text>
            ) : null}
            {plan.lines.map((line) => (
              <View key={line.key} style={styles.row}>
                <Text style={styles.rowLabel}>{t.backup.collections[line.key]}</Text>
                <Text style={styles.rowValue}>{t.backup.lineCounts(line.add, line.replace)}</Text>
              </View>
            ))}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t.backup.budget}</Text>
              <Text style={styles.rowValue}>{t.backup.replaced}</Text>
            </View>
            {picked.warnings.map((warning) => (
              <Text key={warning} style={styles.warning}>
                {warning}
              </Text>
            ))}
            <Button
              title={t.backup.restoreN(plan.total)}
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
