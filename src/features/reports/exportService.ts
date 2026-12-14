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

export type ShareOutcome = 'shared' | 'unavailable';

export async function shareTextFile(fileName: string, text: string, mimeType = 'text/csv'): Promise<ShareOutcome> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType,
    dialogTitle: 'Share export',
    UTI: 'public.comma-separated-values-text', // iOS: names the type when mimeType alone is ambiguous
  });
  return 'shared';
}
