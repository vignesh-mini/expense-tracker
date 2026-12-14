import { LinearGradient, type LinearGradientProps } from 'expo-linear-gradient';
import { gradients } from '@/theme';

export type GradientTone = keyof typeof gradients;

interface GradientProps extends Omit<LinearGradientProps, 'colors' | 'start' | 'end'> {
  /** which stops from the theme; every gradient in the app is one of these */
  tone?: GradientTone;
  /** 'diagonal' for cards and buttons, 'vertical' for the page */
  direction?: 'diagonal' | 'vertical';
}

/**
 * The app's gradients, by name (design refresh, lesson 26). Screens never
 * spell out colour stops: they pick a TONE, and the stops live in the theme
 * next to the colours. `expo-linear-gradient` renders a native gradient view
 * that accepts every View prop, so it drops in wherever a flat colour was.
 */
export function Gradient({ tone = 'primary', direction = 'diagonal', ...props }: GradientProps) {
  const end = direction === 'vertical' ? { x: 0, y: 1 } : { x: 1, y: 1 };
  return <LinearGradient colors={gradients[tone]} start={{ x: 0, y: 0 }} end={end} {...props} />;
}
