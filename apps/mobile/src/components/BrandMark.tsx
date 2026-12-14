import Svg, { G, Path, Rect } from 'react-native-svg';
import { colors } from '../data';

const PATH_K_TOP =
  'M 20 17 H 36.5 V 40.5 L 54.5 17 H 71.0 L 47.4 45.2 C 38.4 52.0, 29.2 57.6, 20 61.8 Z';
const PATH_K_FOOT =
  'M 20 81.2 C 25.8 78.0, 31.3 73.8, 36.5 69.2 V 84 H 20 Z';
const PATH_K_LEG =
  'M 45.2 62.6 C 50.0 58.2, 54.6 53.6, 58.8 48.8 L 83.0 84 H 63.4 L 45.2 62.6 Z';
const PATH_SWOOSH =
  'M 10.0 74.0 C 12.2 81.8, 22.8 79.8, 37.0 67.6 C 50.8 55.8, 63.8 41.6, 75.8 26.2 L 73.6 24.4 C 60.4 38.2, 46.8 50.8, 33.4 60.8 C 21.8 69.4, 13.8 73.0, 10.6 72.2 C 9.8 72.0, 9.7 73.1, 10.0 74.0 Z';
const PATH_PLANE =
  'M 91.24 11.92 L 87.98 12.72 L 84.2 15.34 L 75.58 12.76 L 73.57 14.33 L 80.75 18.04 L 77.61 21.15 L 73.71 20.31 L 72.43 21.31 L 76.53 23.41 L 77.58 27.9 L 78.86 26.9 L 78.99 22.91 L 82.76 20.62 L 84.63 28.48 L 86.64 26.91 L 86.21 17.92 L 89.67 14.89 Z';

export type BrandMarkVariant = 'badge' | 'primary' | 'cobalt' | 'white';

export function BrandMark({
  size = 32,
  variant = 'badge',
}: {
  size?: number;
  variant?: BrandMarkVariant;
}) {
  if (variant === 'badge') {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden>
        <Rect width="100" height="100" rx="22" fill={colors.blue} />
        <G transform="translate(11 12) scale(0.77)">
          <Path fill={colors.white} d={PATH_K_TOP} />
          <Path fill={colors.white} d={PATH_K_FOOT} />
          <Path fill={colors.white} d={PATH_K_LEG} />
          <Path fill={colors.white} d={PATH_SWOOSH} />
          <Path fill={colors.white} d={PATH_PLANE} />
        </G>
      </Svg>
    );
  }

  const kFill = variant === 'primary' ? colors.navy : variant === 'cobalt' ? colors.blue : colors.white;
  const swooshFill = variant === 'white' ? colors.white : colors.blue;

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden>
      <Path fill={kFill} d={PATH_K_TOP} />
      <Path fill={kFill} d={PATH_K_FOOT} />
      <Path fill={kFill} d={PATH_K_LEG} />
      <Path fill={swooshFill} d={PATH_SWOOSH} />
      <Path fill={swooshFill} d={PATH_PLANE} />
    </Svg>
  );
}
