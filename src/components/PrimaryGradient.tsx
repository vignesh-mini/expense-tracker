import type { ViewProps } from 'react-native';
import { Gradient } from './Gradient';

/**
 * The primary surface, the one most screens reach for. Since lesson 26 it is
 * a one-line alias of <Gradient tone="primary">; in Fresh Light (lesson 27)
 * that is the flat hero green.
 */
export function PrimaryGradient(props: ViewProps) {
  return <Gradient tone="primary" {...props} />;
}
