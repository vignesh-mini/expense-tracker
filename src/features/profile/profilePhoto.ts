/**
 * Choosing a profile picture (lesson 27). The ONLY file that imports
 * expo-image-picker and expo-image-manipulator, the same "one file per native
 * module" rule as exportService.ts and backupFiles.ts.
 *
 * Two steps, both from the SDK 58 docs:
 *   1. the picker lets the user choose (or take) a photo and crop it square
 *      (`allowsEditing` + `aspect: [1, 1]`; iOS always crops square);
 *   2. the manipulator shrinks it to 256px and re-encodes it as JPEG with
 *      base64 output, so it is small enough to live in a Firestore document.
 *
 * The manipulator uses the contextual API: `manipulate(uri)` schedules work,
 * `renderAsync()` does it, `saveAsync()` encodes. (`manipulateAsync` still
 * exists but is deprecated in SDK 58.)
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { currentStrings } from '@/i18n/locale';

export type PhotoSource = 'library' | 'camera';

/** Side length of the stored picture: sharp at the 76px avatar on a 3x screen. */
const SIZE = 256;

export type PickResult = { status: 'picked'; base64: string } | { status: 'cancelled' } | { status: 'denied' };

export async function pickProfilePhoto(source: PhotoSource): Promise<PickResult> {
  // The library needs no permission prompt for images (SDK 58 docs); the camera always does.
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied' };
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1, // full quality in; the resize below decides the size
  };
  const picked =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (picked.canceled || !picked.assets[0]) return { status: 'cancelled' };

  // Width only: the height follows the aspect ratio, so a not-quite-square crop is never stretched.
  const context = ImageManipulator.manipulate(picked.assets[0].uri);
  context.resize({ width: SIZE, height: null });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new Error(currentStrings().profile.photoRead);
  return { status: 'picked', base64: saved.base64 };
}
