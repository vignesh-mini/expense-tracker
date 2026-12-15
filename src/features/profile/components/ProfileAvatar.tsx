import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { Text } from '@/components/Text';
import { colors, radius } from '@/theme';
import { selectProfilePhoto } from '../profileSlice';

interface ProfileAvatarProps {
  /** shown when there is no photo: the first letter of the name or email */
  initial: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The signed-in user's avatar, used on Home, Settings and Profile (lesson 27):
 * the profile photo when there is one, otherwise the initial on a primaryText
 * disc (white on #0B8A5F is 4.4:1, just under AA, spec 4.6).
 *
 * The photo is base64 JPEG from Redux, shown with a data URI. React Native's
 * Image decodes it like any other source; no file is ever written.
 */
export function ProfileAvatar({ initial, size = 44, style }: ProfileAvatarProps) {
  const photo = useAppSelector(selectProfilePhoto);
  const box = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[styles.base, box, style]}>
      {photo ? (
        <Image
          source={{ uri: `data:image/jpeg;base64,${photo}` }}
          style={box}
          accessibilityIgnoresInvertColors
          accessibilityLabel="Profile picture"
        />
      ) : (
        <Text style={[styles.initial, { fontSize: Math.round(size * 0.39) }]}>{initial}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radius.full,
  },
  initial: { fontWeight: '800', color: colors.white },
});
