import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/tokens';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../components/LuxuryUI';

export const NotificationsModal: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topBar}>
            <View>
              <Text style={styles.title}>Notifications</Text>
              <Text style={styles.sub}>Live order updates & alerts</Text>
            </View>
            <View style={styles.topActions}>
              {notifications.some((n) => !n.isRead) && (
                <TouchableOpacity onPress={markAllNotificationsRead} style={styles.markAllBtn}>
                  <Text style={styles.markAllText}>Mark all read</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {notifications.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="notifications-off-outline" size={30} color={COLORS.inkMuted} />
                <Text style={styles.emptyText}>No notifications yet.</Text>
              </View>
            ) : (
              notifications.map((n) => {
                const iconName =
                  n.type === 'new_order'
                    ? 'sparkles-outline'
                    : n.type === 'order_change'
                    ? 'alert-circle-outline'
                    : 'car-outline';
                return (
                  <TouchableOpacity
                    key={n.id}
                    style={[styles.card, !n.isRead && styles.cardUnread]}
                    onPress={() => !n.isRead && markNotificationRead(n.id)}
                  >
                    <View style={[styles.iconBox, !n.isRead && styles.iconBoxUnread]}>
                      <Ionicons
                        name={iconName as any}
                        size={18}
                        color={!n.isRead ? COLORS.maroon : COLORS.inkMuted}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.cardHeader}>
                        <Text style={styles.cardTitle}>{n.title}</Text>
                        {!n.isRead && <View style={styles.dot} />}
                      </View>
                      <Text style={styles.cardMsg}>{n.message}</Text>
                      <Text style={styles.cardTime}>{formatDateTime(n.createdAt)}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,10,12,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    maxHeight: '80%',
    paddingBottom: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.ink,
  },
  sub: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldSoft,
  },
  markAllText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.maroon,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: 16,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardUnread: {
    borderColor: COLORS.gold,
    backgroundColor: '#FFFDF8',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxUnread: {
    backgroundColor: COLORS.maroonSoft,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.ink,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.maroon,
  },
  cardMsg: {
    fontSize: 12.5,
    color: COLORS.inkSecondary,
    marginTop: 3,
    lineHeight: 17,
  },
  cardTime: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 6,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 13.5,
    color: COLORS.inkMuted,
  },
});
