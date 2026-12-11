import { LinearGradient, type LinearGradientProps } from 'expo-linear-gradient';
import { gradients } from '@/theme';

type PrimaryGradientProps = Omit<LinearGradientProps, 'colors' | 'start' | 'end'>;

/**
 * The one gradient the app uses, wrapped so screens never repeat the stops or
 * the direction. `expo-linear-gradient` is an Expo module (bundled in Expo Go)
 * that renders a native gradient view; it accepts every View prop, so it can
 * replace a <View> wherever a flat colour used to be.
 */
export function PrimaryGradient(props: PrimaryGradientProps) {
  return <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} {...props} />;
}
