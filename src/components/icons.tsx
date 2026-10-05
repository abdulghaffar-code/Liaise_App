import { Colors } from '@/constants/theme';

import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Line-style icons used across headers, navigation and report cards.
 * Stroke follows `color`.
 *
 * Presentation attributes are written in camelCase (`strokeWidth`,
 * `strokeLinecap`, ...). react-native-svg maps them to the hyphenated SVG
 * attribute names itself on web, so passing them straight through keeps the
 * DOM happy on every platform — no manual hyphenation needed.
 */

const BRAND = Colors.light.primary;
const MUTED = Colors.light.muted;
const DANGER = Colors.light.negative;

export function PlusGlyph({ color = BRAND, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5 V19 M5 12 H19"
        stroke={color} strokeWidth={2.4} strokeLinecap="round"
      />
    </Svg>
  );
}

export function ChevronRightGlyph({ color = MUTED, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 6 L15 12 L9 18"
        stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronLeftGlyph({ color = BRAND, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 6 L9 12 L15 18"
        stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Edit — a pencil on a slanted baseline. */
export function PencilGlyph({ color = BRAND, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 20 L4.9 16.2 L15.6 5.5 A2 2 0 0 1 18.5 5.5 L18.6 5.6 A2 2 0 0 1 18.6 8.4 L7.8 19.1 Z"
        stroke={color} strokeWidth={1.9} strokeLinejoin="round"
      />
      <Path d="M14 7.2 L16.9 10.1" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

/** Delete — a waste bin with a lid and two ribs. */
export function TrashGlyph({ color = DANGER, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4.6 6.6 H19.4" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path
        d="M9.6 6.6 V4.9 A1.4 1.4 0 0 1 11 3.5 H13 A1.4 1.4 0 0 1 14.4 4.9 V6.6"
        stroke={color} strokeWidth={1.9} strokeLinejoin="round"
      />
      <Path
        d="M6.4 6.6 L7.3 19.4 A1.6 1.6 0 0 0 8.9 20.9 H15.1 A1.6 1.6 0 0 0 16.7 19.4 L17.6 6.6"
        stroke={color} strokeWidth={1.9} strokeLinejoin="round"
      />
      <Path d="M10.3 10.4 V17 M13.7 10.4 V17" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Report / feature icons (replaces emoji everywhere)                  */
/* ------------------------------------------------------------------ */

/** Daily report — a calendar day with the date cell highlighted. */
export function CalendarDayGlyph({ color = BRAND, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={4.5} width={18} height={16} rx={3} stroke={color} strokeWidth={1.9} />
      <Path d="M3 9.5 H21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M8 2.8 V6.2 M16 2.8 V6.2" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Rect x={7} y={12.5} width={4} height={4} rx={1} fill={color} />
      <Path d="M14 14.5 H17 M14 12.8 V16.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/** Monthly report — a calendar with a month grid. */
export function CalendarMonthGlyph({ color = BRAND, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={4.5} width={18} height={16} rx={3} stroke={color} strokeWidth={1.9} />
      <Path d="M3 9.5 H21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M8 2.8 V6.2 M16 2.8 V6.2" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path
        d="M7.5 13 H7.6 M12 13 H12.1 M16.5 13 H16.6 M7.5 16.8 H7.6 M12 16.8 H12.1 M16.5 16.8 H16.6"
        stroke={color} strokeWidth={2.4} strokeLinecap="round"
      />
    </Svg>
  );
}

/** Yearly report — an upward trend line over an axis. */
export function TrendUpGlyph({ color = BRAND, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 20 H21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path
        d="M5 16.5 L9.5 11.5 L13 14.5 L19.5 7.5"
        stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round"
      />
      <Path
        d="M19.5 7.5 H15.2 M19.5 7.5 V11.8"
        stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round"
      />
      <Circle cx={19.5} cy={7.5} r={2.1} fill={color} />
    </Svg>
  );
}

/** Customer report — a person with a currency accent. */
export function UsersGlyph({ color = BRAND, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={10} cy={8} r={3.4} stroke={color} strokeWidth={1.9} />
      <Path
        d="M3.8 19.2 C3.8 15.9 6.6 14.2 10 14.2 C13.4 14.2 16.2 15.9 16.2 19.2"
        stroke={color} strokeWidth={1.9} strokeLinecap="round"
      />
      <Circle cx={18} cy={9.4} r={2.6} stroke={color} strokeWidth={1.8} />
      <Path d="M16.8 19.2 C16.8 16.9 17.9 15.8 19.6 15.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M20.4 4.4 V7.2 M19 5.8 H21.8" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/** Expense report — a receipt with a currency line. */
export function ReceiptGlyph({ color = BRAND, size = 22 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5.5 3.2 H18.5 V20.8 L16.6 19.6 L14.8 20.8 L13 19.6 L11.2 20.8 L9.4 19.6 L7.6 20.8 L5.5 19.6 Z"
        stroke={color} strokeWidth={1.9} strokeLinejoin="round"
      />
      <Path d="M9 8 H15 M9 11.5 H15" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path
        d="M12 14.6 V17.6 M10.6 15.5 C10.6 14.6 11.2 14 12 14 C12.8 14 13.4 14.6 13.4 15.5 C13.4 16.7 10.6 16.2 10.6 17.4 C10.6 18.3 11.2 18.9 12 18.9 C12.8 18.9 13.4 18.3 13.4 17.4"
        stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Empty state — an open ledger book. */
export function LedgerGlyph({ color = BRAND, size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 4.5 C6.2 3.6 8.4 3.6 10.6 4.5 V19.5 C8.4 18.6 6.2 18.6 4 19.5 Z"
        stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
      <Path
        d="M20 4.5 C17.8 3.6 15.6 3.6 13.4 4.5 V19.5 C15.6 18.6 17.8 18.6 20 19.5 Z"
        stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
      <Path d="M10.6 4.5 V19.5" stroke={color} strokeWidth={1.5} />
    </Svg>
  );
}

/** Error state — an alert triangle with an exclamation mark. */
export function AlertGlyph({ color = DANGER, size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.7 3.9 L2.6 18.1 A1.9 1.9 0 0 0 4.3 20.9 H19.7 A1.9 1.9 0 0 0 21.4 18.1 L13.3 3.9 A1.9 1.9 0 0 0 10.7 3.9 Z"
        stroke={color} strokeWidth={1.9} strokeLinejoin="round"
      />
      <Path d="M12 9 V13.8" stroke={color} strokeWidth={2.1} strokeLinecap="round" />
      <Circle cx={12} cy={17} r={1.2} fill={color} />
    </Svg>
  );
}

/** Calendar glyph used by the date picker field. */
export function CalendarGlyph({ color = BRAND, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3.5} y={5} width={17} height={15.5} rx={3} stroke={color} strokeWidth={1.9} />
      <Path d="M3.5 10 H20.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Path d="M8 3 V7 M16 3 V7" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}