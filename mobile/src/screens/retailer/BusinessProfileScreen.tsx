import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { FadeInView, ScaleButton } from '../../components/LuxuryUI';
import { SavedAddress } from '../../types';

export const BusinessProfileScreen: React.FC = () => {
  const { user, token, setUserDirect, logout } = useApp();
  const [shopName, setShopName] = useState(user?.shopName || '');
  const [ownerName, setOwnerName] = useState(user?.ownerName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [gstin, setGstin] = useState(user?.gstin || '');
  const [zone, setZone] = useState(user?.zone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [addrModal, setAddrModal] = useState(false);
  const [editingAddr, setEditingAddr] = useState<SavedAddress | null>(null);
  const [label, setLabel] = useState('');
  const [contactName, setContactName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  const addresses = user?.addresses || [];

  const handleSaveProfile = async () => {
    if (!token) return;
    setSavingProfile(true);
    setProfileMsg('');
    try {
      const res = await api.updateProfile(token, {
        shopName,
        ownerName,
        phone,
        gstin,
        zone,
      });
      setUserDirect(res.user);
      setProfileMsg('Business profile & GST details saved.');
    } catch (e: any) {
      setProfileMsg(e.message || 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddrModal = (addr?: SavedAddress) => {
    if (addr) {
      setEditingAddr(addr);
      setLabel(addr.label);
      setContactName(addr.contactName);
      setAddrPhone(addr.phone);
      setLine1(addr.line1);
      setLine2(addr.line2 || '');
      setCity(addr.city);
      setStateName(addr.state || 'Maharashtra');
      setPincode(addr.pincode);
    } else {
      setEditingAddr(null);
      setLabel(`Address ${addresses.length + 1}`);
      setContactName(user?.ownerName || '');
      setAddrPhone(user?.phone || '');
      setLine1('');
      setLine2('');
      setCity('');
      setStateName('Maharashtra');
      setPincode('');
    }
    setAddrModal(true);
  };

  const handleSaveAddress = async () => {
    if (!token || !line1.trim() || !city.trim() || !pincode.trim()) return;
    setSavingAddr(true);
    try {
      const payload = {
        label: label.trim() || `Address ${addresses.length + 1}`,
        contactName: contactName.trim() || user?.ownerName,
        phone: addrPhone.trim() || user?.phone,
        line1: line1.trim(),
        line2: line2.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
      };
      const res = editingAddr
        ? await api.updateAddress(token, editingAddr.id, payload)
        : await api.addAddress(token, payload);
      setUserDirect(res.user);
      setAddrModal(false);
    } finally {
      setSavingAddr(false);
    }
  };

  const handleSetDefault = async (addrId: string) => {
    if (!token) return;
    const res = await api.updateAddress(token, addrId, { isDefault: true });
    setUserDirect(res.user);
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!token) return;
    const res = await api.deleteAddress(token, addrId);
    setUserDirect(res.user);
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <FadeInView style={styles.card}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Business & GST Details</Text>
              <Text style={styles.cardSub}>Used on tax invoices & dispatch labels</Text>
            </View>
            <View style={styles.gstPill}>
              <Text style={styles.gstPillText}>VERIFIED TRADE</Text>
            </View>
          </View>

          <Text style={styles.label}>Shop / Firm Name</Text>
          <TextInput style={styles.input} value={shopName} onChangeText={setShopName} />

          <Text style={styles.label}>Owner / Proprietor Name</Text>
          <TextInput style={styles.input} value={ownerName} onChangeText={setOwnerName} />

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>GSTIN Number</Text>
              <TextInput
                style={styles.input}
                value={gstin}
                onChangeText={setGstin}
                autoCapitalize="characters"
              />
            </View>
          </View>

          <Text style={styles.label}>Trade Zone / Locality</Text>
          <TextInput style={styles.input} value={zone} onChangeText={setZone} />

          {profileMsg ? <Text style={styles.msgText}>{profileMsg}</Text> : null}

          <ScaleButton
            style={styles.saveBtn}
            onPress={handleSaveProfile}
            disabled={savingProfile}
          >
            {savingProfile ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.saveBtnText}>Save Business Profile</Text>
            )}
          </ScaleButton>
        </FadeInView>

        {/* Saved Shipping Addresses */}
        <FadeInView delay={90} style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Saved Shipping Addresses</Text>
              <Text style={styles.cardSub}>
                Save shops & godowns as Address 1, Address 2 for 1-tap checkout
              </Text>
            </View>
            <TouchableOpacity style={styles.addBtn} onPress={() => openAddrModal()}>
              <Ionicons name="add" size={16} color={COLORS.maroon} />
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>

          {addresses.map((addr) => (
            <View key={addr.id} style={styles.addrBox}>
              <View style={styles.addrTop}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                  <Ionicons name="location" size={16} color={COLORS.maroon} />
                  <Text style={styles.addrTitle} numberOfLines={2}>
                    {addr.label}
                  </Text>
                </View>
                {addr.isDefault ? (
                  <View style={[styles.defaultBadge, { flexShrink: 0 }]}>
                    <Text style={styles.defaultBadgeText}>Default</Text>
                  </View>
                ) : (
                  <TouchableOpacity style={{ flexShrink: 0 }} onPress={() => handleSetDefault(addr.id)}>
                    <Text style={styles.makeDefText}>Set Default</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.addrLines}>
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} - {addr.pincode}
              </Text>
              <Text style={styles.addrMeta}>
                {addr.contactName} • {addr.phone}
              </Text>

              <View style={styles.addrActions}>
                <TouchableOpacity
                  style={styles.addrActionBtn}
                  onPress={() => openAddrModal(addr)}
                >
                  <Ionicons name="create-outline" size={15} color={COLORS.inkSecondary} />
                  <Text style={styles.addrActionText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.addrActionBtn}
                  onPress={() => handleDeleteAddress(addr.id)}
                >
                  <Ionicons name="trash-outline" size={15} color={COLORS.crimson} />
                  <Text style={[styles.addrActionText, { color: COLORS.crimson }]}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </FadeInView>

        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.crimson} />
          <Text style={styles.logoutText}>Sign Out of Retailer Account</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={addrModal}
        animationType="slide"
        transparent
        onRequestClose={() => setAddrModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                {editingAddr ? 'Edit Address' : 'Add Shipping Address'}
              </Text>
              <TouchableOpacity onPress={() => setAddrModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.ink} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Label (e.g. Address 1 - Main Shop)"
              value={label}
              onChangeText={setLabel}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Contact Name"
              value={contactName}
              onChangeText={setContactName}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Contact Phone"
              value={addrPhone}
              onChangeText={setAddrPhone}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Address Line 1 *"
              value={line1}
              onChangeText={setLine1}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Landmark / Line 2"
              value={line2}
              onChangeText={setLine2}
            />
            <View style={styles.twoCol}>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="City *"
                value={city}
                onChangeText={setCity}
              />
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Pincode *"
                keyboardType="number-pad"
                value={pincode}
                onChangeText={setPincode}
              />
            </View>
            <ScaleButton
              style={styles.saveBtn}
              onPress={handleSaveAddress}
              disabled={savingAddr}
            >
              {savingAddr ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.saveBtnText}>Save Address</Text>
              )}
            </ScaleButton>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 40, maxWidth: 820, width: '100%', alignSelf: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  cardSub: { fontSize: 11.5, color: COLORS.inkMuted, marginTop: 2 },
  gstPill: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  gstPillText: { fontSize: 9.5, fontWeight: '800', color: COLORS.emerald },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSecondary,
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  msgText: { marginTop: 10, fontSize: 12.5, fontWeight: '700', color: COLORS.emerald },
  saveBtn: {
    marginTop: 16,
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  saveBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  addBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.maroon },
  addrBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: 13,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  addrTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  addrTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink, flex: 1 },
  defaultBadge: {
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  defaultBadgeText: { fontSize: 10.5, fontWeight: '800', color: COLORS.maroonDeep },
  makeDefText: { fontSize: 11.5, fontWeight: '700', color: COLORS.maroon },
  addrLines: { fontSize: 12.5, color: COLORS.inkSecondary, marginTop: 5, lineHeight: 18 },
  addrMeta: { fontSize: 11.5, color: COLORS.inkMuted, marginTop: 4 },
  addrActions: { flexDirection: 'row', gap: 16, marginTop: 10 },
  addrActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addrActionText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSecondary },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: COLORS.crimsonSoft,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#F3C7CC',
  },
  logoutText: { fontSize: 13.5, fontWeight: '800', color: COLORS.crimson },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,10,12,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: 20,
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
  },
  modalHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  modalInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.ink,
    marginBottom: 10,
  },
});
