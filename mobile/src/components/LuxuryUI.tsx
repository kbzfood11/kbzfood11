import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS, STATUS_META } from '../theme/tokens';
import { KBZ_LOGO } from '../assets/productImages';
import { OrderStatus } from '../types';

export function formatINR(amount: number) {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }) + ' • ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export const FadeInView: React.FC<{
  children: React.ReactNode;
  delay?: number;
  style?: ViewStyle;
}> = ({ children, delay = 0, style }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 360,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 380,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};

export const ScaleButton: React.FC<{
  onPress?: () => void;
  disabled?: boolean;
  style?: ViewStyle | ViewStyle[];
  children: React.ReactNode;
}> = ({ onPress, disabled, style, children }) => {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (val: number) => {
    Animated.spring(scale, {
      toValue: val,
      useNativeDriver: false,
      speed: 32,
      bounciness: 6,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => !disabled && animateTo(0.965)}
      onPressOut={() => animateTo(1)}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.55 : 1 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

export const StatusBadge: React.FC<{ status: OrderStatus | string }> = ({ status }) => {
  const meta = STATUS_META[status] || STATUS_META.pending;
  return (
    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
      <Ionicons name={meta.icon as any} size={13} color={meta.color} />
      <Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
};

const TRACK_STEPS: Array<{ key: OrderStatus; label: string; short: string }> = [
  { key: 'pending', label: 'Order Placed', short: 'Placed' },
  { key: 'accepted', label: 'Accepted', short: 'Accepted' },
  { key: 'out_for_delivery', label: 'Out for Delivery', short: 'Transit' },
  { key: 'delivered', label: 'Delivered', short: 'Delivered' },
];

export const OrderTimelineStepper: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.25,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  if (status === 'rejected' || status === 'cancelled') {
    return (
      <View style={styles.cancelledBanner}>
        <Ionicons
          name={status === 'rejected' ? 'close-circle' : 'ban'}
          size={18}
          color={COLORS.crimson}
        />
        <Text style={styles.cancelledText}>
          {status === 'rejected'
            ? 'This order was declined by the distributor.'
            : 'This order was cancelled by the retailer.'}
        </Text>
      </View>
    );
  }

  const normalizedStatus: OrderStatus = status === 'packed' ? 'accepted' : status;
  const currentIdx = TRACK_STEPS.findIndex((s) => s.key === normalizedStatus);

  return (
    <View style={styles.stepperWrap}>
      {TRACK_STEPS.map((step, index) => {
        const isDone = index < currentIdx || status === 'delivered';
        const isCurrent = index === currentIdx && status !== 'delivered';
        return (
          <View key={step.key} style={styles.stepCol}>
            <View style={styles.stepTrackRow}>
              <View
                style={[
                  styles.stepLine,
                  {
                    backgroundColor:
                      index === 0
                        ? 'transparent'
                        : index <= currentIdx
                          ? COLORS.gold
                          : COLORS.border,
                  },
                ]}
              />
              {isCurrent ? (
                <Animated.View
                  style={[
                    styles.stepDotCurrent,
                    { transform: [{ scale: pulse }] },
                  ]}
                >
                  <View style={styles.stepDotInner} />
                </Animated.View>
              ) : (
                <View
                  style={[
                    styles.stepDot,
                    isDone ? styles.stepDotDone : styles.stepDotPending,
                  ]}
                >
                  {isDone && <Ionicons name="checkmark" size={11} color={COLORS.white} />}
                </View>
              )}
              <View
                style={[
                  styles.stepLine,
                  {
                    backgroundColor:
                      index === TRACK_STEPS.length - 1
                        ? 'transparent'
                        : index < currentIdx
                          ? COLORS.gold
                          : COLORS.border,
                  },
                ]}
              />
            </View>
            <Text
              style={[
                styles.stepLabel,
                (isDone || isCurrent) && { color: COLORS.ink, fontWeight: '700' },
              ]}
              numberOfLines={1}
            >
              {step.short}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

export const KbzHeader: React.FC<{
  subtitle: string;
  roleLabel: string;
  unreadCount?: number;
  onPressBell?: () => void;
  onPressContact?: () => void;
  rightAction?: React.ReactNode;
}> = ({ subtitle, roleLabel, unreadCount = 0, onPressBell, onPressContact, rightAction }) => {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerLeft}>
        <View style={styles.logoFrame}>
          <Image source={KBZ_LOGO} style={styles.logoImg} resizeMode="contain" />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>KBZ FOODS</Text>
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText}>{roleLabel}</Text>
            </View>
          </View>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>
      <View style={styles.headerRight}>
        {rightAction}
        {onPressContact && (
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={onPressContact}
            activeOpacity={0.75}
            accessibilityLabel="Contact Us"
          >
            <Ionicons name="call-outline" size={20} color={COLORS.maroon} />
          </TouchableOpacity>
        )}
        {onPressBell && (
          <TouchableOpacity style={styles.bellBtn} onPress={onPressBell} activeOpacity={0.75}>
            <Ionicons name="notifications-outline" size={21} color={COLORS.maroon} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export const EmptyState: React.FC<{
  icon: string;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, message, actionLabel, onAction }) => (
  <View style={styles.emptyWrap}>
    <View style={styles.emptyIconCircle}>
      <Ionicons name={icon as any} size={28} color={COLORS.maroon} />
    </View>
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyMsg}>{message}</Text>
    {actionLabel && onAction && (
      <ScaleButton onPress={onAction} style={styles.emptyBtn}>
        <Text style={styles.emptyBtnText}>{actionLabel}</Text>
      </ScaleButton>
    )}
  </View>
);

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  stepperWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  stepCol: {
    flex: 1,
    alignItems: 'center',
  },
  stepTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'center',
    height: 24,
  },
  stepLine: {
    flex: 1,
    height: 2,
  },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: COLORS.maroon,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
  },
  stepDotPending: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  stepDotCurrent: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 2,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.maroon,
  },
  stepLabel: {
    marginTop: 5,
    fontSize: 10,
    color: COLORS.inkMuted,
    textAlign: 'center',
  },
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.crimsonSoft,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginVertical: 6,
  },
  cancelledText: {
    color: COLORS.crimson,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  logoFrame: {
    width: 52,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.maroon,
    letterSpacing: 1.1,
  },
  rolePill: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  rolePillText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.maroonDeep,
    letterSpacing: 0.7,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.maroon,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 28,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.maroonSoft,
    borderWidth: 1,
    borderColor: COLORS.maroonBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 6,
  },
  emptyMsg: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 18,
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  emptyBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
});
