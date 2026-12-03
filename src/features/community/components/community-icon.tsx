import Svg, { Circle, Path } from 'react-native-svg';

/**
 * Flat, ink-outlined icons for reactions and share cards, in place of system emoji (glossy 3D art on most phones,
 * out of place next to the app's flat illustrations). The web app draws the same shapes
 * (FE/frontend/src/features/community/components/CommunityIcon.tsx); keep the two in step.
 */
export type CommunityIconName =
  | 'heart' | 'party' | 'bolt' | 'flame'
  | 'star' | 'target' | 'check' | 'paper' | 'cap' | 'trophy';

const INK = '#1b2559';

type Shape =
  | { d: string; fill: string; stroke?: boolean }
  | { circle: [number, number, number]; fill: string; stroke?: boolean };

const SHAPES: Record<CommunityIconName, Shape[]> = {
  heart: [
    { d: 'M12 20.5s-7.6-4.6-7.6-10.5A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.6 2.7c0 5.9-7.6 10.5-7.6 10.5z', fill: '#ff4d6d', stroke: true },
    { d: 'M7.4 9.6a2 2 0 0 1 2-1.8', fill: 'none', stroke: true },
  ],
  party: [
    { d: 'M3.5 20.5l4.6-12.2 7.6 7.6z', fill: '#ffb020', stroke: true },
    { d: 'M6 14.2l3.8 3.8M7.3 10.8l5.9 5.9', fill: 'none', stroke: true },
    { circle: [16.5, 4.5, 1.3], fill: '#8b5cf6', stroke: true },
    { circle: [20, 9.5, 1.2], fill: '#ff4d6d', stroke: true },
    { d: 'M12.5 3.5l.9 2.6M18.2 13l2.5.5M14.6 8.9l3.6-3.6', fill: 'none', stroke: true },
  ],
  bolt: [
    { d: 'M13.6 2.5L5 13.6h6.2l-1.6 7.9 8.9-11.3h-6.3z', fill: '#facc15', stroke: true },
  ],
  flame: [
    { d: 'M12 21.5c-4 0-6.6-2.7-6.6-6.3 0-3.7 3.1-5.7 3.6-9.4 2.4 1.5 3.4 3.6 3.5 5.6.9-.8 1.5-2.1 1.6-3.4 2.5 1.9 4.5 4.5 4.5 7.3 0 3.5-2.6 6.2-6.6 6.2z', fill: '#ff7a1a', stroke: true },
    { d: 'M12 21.5c-1.8 0-3-1.2-3-2.9 0-1.8 1.6-2.8 2.2-4.6 1.7 1.2 3.8 2.5 3.8 4.6 0 1.7-1.2 2.9-3 2.9z', fill: '#ffd23f' },
  ],
  star: [
    { d: 'M12 2.8l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2L3 9.4l6.2-.9z', fill: '#fbbf24', stroke: true },
  ],
  target: [
    { circle: [12, 12, 9], fill: '#ff4d6d', stroke: true },
    { circle: [12, 12, 6], fill: '#ffffff', stroke: true },
    { circle: [12, 12, 2.8], fill: '#ff4d6d', stroke: true },
  ],
  check: [
    { circle: [12, 12, 9], fill: '#22c55e', stroke: true },
    { d: 'M7.8 12.3l2.9 2.9 5.6-5.8', fill: 'none', stroke: true },
  ],
  paper: [
    { d: 'M6 3.5h9l3.5 3.5v13.5H6z', fill: '#ffffff', stroke: true },
    { d: 'M15 3.5V7h3.5', fill: '#c7d2fe', stroke: true },
    { d: 'M8.6 11h7M8.6 14h4.4', fill: 'none', stroke: true },
    { d: 'M12.5 17.6l1.6 1.6 3.3-3.4', fill: 'none', stroke: true },
  ],
  cap: [
    { d: 'M6 11.6v4.1c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.1l-6 3z', fill: '#3b4a7a', stroke: true },
    { d: 'M12 4.2L1.8 9.3 12 14.4l10.2-5.1z', fill: '#24305e', stroke: true },
    { d: 'M19.6 10.6v5.2', fill: 'none', stroke: true },
    { circle: [19.6, 16.8, 1.2], fill: '#fbbf24', stroke: true },
  ],
  trophy: [
    { d: 'M7 3.5h10v5.2a5 5 0 0 1-10 0z', fill: '#fbbf24', stroke: true },
    { d: 'M7 5.2H4.5v1.6A3 3 0 0 0 7.5 9.8M17 5.2h2.5v1.6a3 3 0 0 1-3 3', fill: 'none', stroke: true },
    { d: 'M10.4 13.6h3.2v3.4h-3.2z', fill: '#f59e0b', stroke: true },
    { d: 'M7.6 20.5h8.8V19a2 2 0 0 0-2-2H9.6a2 2 0 0 0-2 2z', fill: '#3b4a7a', stroke: true },
  ],
};

export function CommunityIcon({ name, size = 20, muted = false }: { name: CommunityIconName; size?: number; muted?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" opacity={muted ? 0.7 : 1} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SHAPES[name].map((shape, index) => {
        const stroke = shape.stroke ? INK : 'none';
        return 'd' in shape
          ? <Path key={index} d={shape.d} fill={shape.fill} stroke={stroke} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
          : <Circle key={index} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} fill={shape.fill} stroke={stroke} strokeWidth={1.7} />;
      })}
    </Svg>
  );
}
