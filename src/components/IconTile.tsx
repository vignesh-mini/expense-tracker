import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface IconTileProps {
  icon: IoniconName;
  /** the "selected" look: hero-green square, white icon */
  active?: boolean;
  /** icon colour at rest; defaults to muted text */
  color?: string;
  /**
   * The chip's fill. List rows pass the category's tint (spec 4.3: a pale fill
   * with a dark icon of the same hue), so every row carries its colour quietly.
   * Without one, the chip is a 12% wash of `color`, so no chip is ever plain grey.
   */
  tint?: string;
  /** side length of the square */
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The rounded-square icon chip (spec 8.6: 34px, radius 11, 17px icon). At rest
 * it is a pale neutral square; tinted, a pale wash of one hue; active, the
 * hero green with a white icon. Flat in every state: Fresh Light (lesson 27)
 * has no raised tiles or glows.
 *
 * One component used everywhere an icon sits in a box (category picker, list
 * rows, settings rows), so the app has ONE icon language.
 */
export function IconTile({
  icon,
  active = false,
  color = colors.textMuted,
  tint,
  size = 34,
  // The spec says 17, but its icons have a 1.8px stroke; Ionicons' outline stroke is
  // thinner, so at 17 the glyphs read faint. 19 brings the stroke close to the spec's weight.
  iconSize = 19,
  style,
}: IconTileProps) {
  // Corner radius scales with the chip (34 -> 11, the spec's ratio) so a 48px chip looks alike.
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.32) };
  // A 6-digit hex colour can take an alpha suffix; anything else falls back to the neutral chip.
  const wash = /^#[0-9A-Fa-f]{6}$/.test(color) ? `${color}1F` : colors.surfaceElevated;
  const fill = active ? colors.hero : (tint ?? wash);

  return (
    <View style={[styles.base, box, { backgroundColor: fill }, style]}>
      <Ionicons name={icon} size={iconSize} color={active ? colors.white : color} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
