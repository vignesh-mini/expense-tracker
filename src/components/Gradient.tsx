import { View, type ViewProps } from 'react-native';
import { gradients } from '@/theme';

export type GradientTone = keyof typeof gradients;

interface GradientProps extends ViewProps {
  /** which fill from the theme; every coloured surface in the app is one of these */
  tone?: GradientTone;
  /** kept so lesson-26 callers still compile; a flat fill has no direction */
  direction?: 'diagonal' | 'vertical';
}

/**
 * The app's coloured SURFACES, by name. Screens never spell out a colour:
 * they pick a TONE, and the colour lives in the theme.
 *
 * History, because this is a teaching file: lesson 26 made this a native
 * gradient (expo-linear-gradient) with two or three stops per tone. The
 * Fresh Light redesign (lesson 27) uses no gradients at all, so the component
 * became a plain View with one background colour. Not one of the 30-odd
 * screens that render <Gradient tone="..."> had to change: that is the payoff
 * of routing every gradient through one component.
 *
 * Almost. The fill goes LAST in the style array, after the caller's style. A
 * LinearGradient ignored `backgroundColor`, so callers could pass styles that
 * said `backgroundColor: 'transparent'` (Screen did) and nothing happened. A
 * View obeys it: with the fill first, Screen's transparent style won, every
 * pushed screen went see-through and the form showed the tab underneath.
 * When you swap an implementation, the props the OLD one ignored become live.
 */
export function Gradient({ tone = 'primary', direction: _direction, style, ...props }: GradientProps) {
  return <View style={[style, { backgroundColor: gradients[tone] }]} {...props} />;
}
