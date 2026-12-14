import type { LinearGradientProps } from 'expo-linear-gradient';
import { Gradient } from './Gradient';

type PrimaryGradientProps = Omit<LinearGradientProps, 'colors' | 'start' | 'end'>;

/**
 * The cyan-to-indigo accent gradient, the one most screens reach for. Since
 * the design refresh (lesson 26) it is a one-line alias of <Gradient tone="primary">;
 * the other tones (hero, success, warning, danger, surface, page) live there.
 */
export function PrimaryGradient(props: PrimaryGradientProps) {
  return <Gradient tone="primary" {...props} />;
}
