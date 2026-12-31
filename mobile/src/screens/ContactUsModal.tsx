import React from 'react';
import {
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../theme/tokens';

export const ContactUsModal: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const handleCall = () => {
    Linking.openURL('tel:9809913333').catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Contact Us</Text>
            <Text style={styles.headerSub}>KBZ Foods Customer &amp; Trade Support</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.75}>
            <Ionicons name="close" size={22} color={COLORS.ink} />
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <Ionicons name="call" size={28} color={COLORS.goldBright} />
            </View>

            <Text style={styles.cardEyebrow}>DIRECT SUPPORT HELPLINE</Text>
            <TouchableOpacity onPress={handleCall} activeOpacity={0.8}>
              <Text style={styles.phoneText}>9809913333</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.callBtn} onPress={handleCall} activeOpacity={0.85}>
              <Ionicons name="call-outline" size={18} color={COLORS.white} />
              <Text style={styles.callBtnText}>Call 9809913333</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <Ionicons name="time-outline" size={20} color={COLORS.maroon} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Working Hours</Text>
                <Text style={styles.infoValue}>9:30 AM to 6:30 PM</Text>
              </View>
            </View>

            <View style={[styles.infoRow, { marginTop: 14 }]}>
              <View style={styles.infoIconWrap}>
                <Ionicons name="calendar-outline" size={20} color={COLORS.maroon} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Working Days</Text>
                <Text style={styles.infoValue}>Monday to Saturday (except on festival days)</Text>
              </View>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.maroon },
  headerSub: { fontSize: 12, color: COLORS.inkMuted, marginTop: 2 },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    alignItems: 'center',
    ...SHADOWS.elevated,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.maroon,
    borderWidth: 2,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: COLORS.inkMuted,
  },
  phoneText: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.maroon,
    letterSpacing: 1,
    marginTop: 6,
  },
  callBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  callBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 22,
  },
  infoRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.bg,
    padding: 13,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  infoIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.ink,
    marginTop: 2,
  },
});
