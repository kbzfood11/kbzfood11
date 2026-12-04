import { Platform } from 'react-native';

/**
 * KBZ Foods — Minimal Luxury Design System
 * Inspired by the Royal Maroon & Brushed Gold KBZ Emblem
 */
export const COLORS = {
  // Brand Royal Palette
  maroon: '#6B0F1A',
  maroonDeep: '#4A0810',
  maroonSoft: '#F9EFF0',
  maroonBorder: '#E8C5C9',

  // Metallic Luxury Gold
  gold: '#C9A227',
  goldBright: '#E3BE4B',
  goldSoft: '#FBF5E2',
  goldBorder: '#E7D59C',

  // Minimal Alabaster & Warm Neutrals
  bg: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#F3EDE3',
  border: '#E8E0D5',
  borderLight: '#F1ECE4',

  // Typography
  ink: '#1E1513',
  inkSecondary: '#5C4F4B',
  inkMuted: '#8E807B',
  white: '#FFFFFF',

  // Semantic Status (Refined Luxury Tones)
  emerald: '#166548',
  emeraldSoft: '#EAF6F0',
  amber: '#B4690E',
  amberSoft: '#FEF5E6',
  crimson: '#B82835',
  crimsonSoft: '#FDECEE',
  indigo: '#2D4875',
  indigoSoft: '#EDF2FA',
};

export const SHADOWS = {
  card: Platform.select({
    ios: {
      shadowColor: '#2A1215',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
    },
    android: {
      elevation: 3,
    },
    default: {
      shadowColor: '#2A1215',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
    },
  }),
  elevated: Platform.select({
    ios: {
      shadowColor: '#4A0810',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.14,
      shadowRadius: 24,
    },
    android: {
      elevation: 8,
    },
    default: {
      shadowColor: '#4A0810',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.14,
      shadowRadius: 24,
    },
  }),
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
};

export const STATUS_META: Record<
  string,
  { label: string; color: string; bg: string; icon: string }
> = {
  pending: {
    label: 'Order Placed',
    color: COLORS.amber,
    bg: COLORS.amberSoft,
    icon: 'time-outline',
  },
  accepted: {
    label: 'Accepted',
    color: COLORS.indigo,
    bg: COLORS.indigoSoft,
    icon: 'checkmark-circle-outline',
  },
  packed: {
    label: 'Packed & Dispatched',
    color: COLORS.maroon,
    bg: COLORS.maroonSoft,
    icon: 'cube-outline',
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    color: '#9B5907',
    bg: '#FFF4DE',
    icon: 'car-outline',
  },
  delivered: {
    label: 'Delivered',
    color: COLORS.emerald,
    bg: COLORS.emeraldSoft,
    icon: 'ribbon-outline',
  },
  rejected: {
    label: 'Rejected',
    color: COLORS.crimson,
    bg: COLORS.crimsonSoft,
    icon: 'close-circle-outline',
  },
  cancelled: {
    label: 'Cancelled',
    color: COLORS.inkMuted,
    bg: COLORS.surfaceMuted,
    icon: 'ban-outline',
  },
};
