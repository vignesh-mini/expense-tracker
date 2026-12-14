/**
 * Picking and reading a backup file (lesson 24). The only file in the app
 * that imports expo-document-picker; expo-file-system's File API reads the
 * copy the picker drops in the cache directory.
 *
 * `copyToCacheDirectory: true` (the default) is what makes the read possible:
 * the picker copies the chosen document into the app's own cache, so the
 * File API can open it without any storage permission. Both modules are
 * included in Expo Go.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

export interface PickedFile {
  name: string;
  text: string;
}

/** Opens the system file picker; resolves null when the user cancels. */
export async function pickBackupText(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Android file managers label .json files inconsistently, so accept text too and let parseBackup decide.
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  // File implements the web Blob interface, so text() reads the whole file as UTF-8.
  const text = await new File(asset.uri).text();
  return { name: asset.name, text };
}
