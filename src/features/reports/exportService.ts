/**
 * The only file that touches the file system and the share sheet (lesson 22).
 *
 * expo-file-system's current API (SDK 54+) is object based: a `File` under
 * `Paths.cache`, created with overwrite so a second export replaces the
 * first, written as UTF-8, and its `uri` handed to expo-sharing. Both
 * modules are included in Expo Go, so no development build is needed.
 * The cache directory is the right home: the OS may clear it, and the file
 * only has to live long enough for the share sheet to copy it.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { currentStrings } from '@/i18n/locale';

export type ShareOutcome = 'shared' | 'unavailable';

export interface ShareFileOptions {
  mimeType: string;
  /** iOS Uniform Type Identifier, which names the type when mimeType alone is ambiguous */
  uti: string;
}

const CSV: ShareFileOptions = { mimeType: 'text/csv', uti: 'public.comma-separated-values-text' };

/** Writes `text` to the cache and opens the share sheet; CSV by default, JSON for backups (lesson 24). */
export async function shareTextFile(
  fileName: string,
  text: string,
  options: ShareFileOptions = CSV,
): Promise<ShareOutcome> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(text);
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: options.mimeType,
      dialogTitle: currentStrings().reports.dialogTitle,
      UTI: options.uti,
    });
  } finally {
    // Audit L15: an export is the whole ledger in plain text and must not linger in the cache.
    // `shareAsync` settles once the share sheet hands control back, by which time the receiving
    // app has copied the file. Failing to delete is not worth failing the share over.
    try {
      file.delete();
    } catch {
      // already gone, or the OS cleared the cache first
    }
  }
  return 'shared';
}
