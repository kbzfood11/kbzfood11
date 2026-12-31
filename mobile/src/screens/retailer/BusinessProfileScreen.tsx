import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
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

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

function validatePhone10(raw: string): { value?: string; error?: string } {
  const str = String(raw || '').trim();
  if (!str || /[a-zA-Z]/.test(str)) {
    return { error: 'Please enter a valid 10-digit numeric phone number (no letters).' };
  }
  let digits = str.replace(/[\s\-()+]/g, '');
  if (!/^\d+$/.test(digits)) {
    return { error: 'Please enter a valid 10-digit numeric phone number.' };
  }
  if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  if (digits.length > 10) return { error: 'Phone number cannot be more than 10 digits.' };
  if (digits.length !== 10) return { error: 'Phone number must be exactly 10 digits.' };
  return { value: digits };
}

export const BusinessProfileScreen: React.FC = () => {
  const { user, token, setUserDirect, logout, deleteMyAccount } = useApp();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAcc, setDeletingAcc] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const [shopName, setShopName] = useState(user?.shopName || '');
  const [ownerName, setOwnerName] = useState(user?.ownerName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [gstin, setGstin] = useState(user?.gstin || '');
  const [zone, setZone] = useState(user?.zone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [addrActionErr, setAddrActionErr] = useState('');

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
  const [addrError, setAddrError] = useState('');

  const addresses = user?.addresses || [];
  const hasValidGstin = GSTIN_RE.test((user?.gstin || '').trim().toUpperCase());

  const handleSaveProfile = async () => {
    if (!token) return;
    setProfileMsg('');
    setProfileErr('');
    if (shopName.trim().length < 2 || ownerName.trim().length < 2) {
      setProfileErr('Business Name and Owner Name must be at least 2 characters.');
      return;
    }
    const phoneCheck = validatePhone10(phone);
    if (phoneCheck.error) {
      setProfileErr(phoneCheck.error);
      return;
    }
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_RE.test(cleanGstin)) {
      setProfileErr(
        'Invalid GSTIN format. Must be 15 alphanumeric characters (e.g. 27AABCU9603R1ZM), or leave blank.'
      );
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.updateProfile(token, {
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        phone: phoneCheck.value,
        gstin: cleanGstin,
        zone: zone.trim(),
      });
      setUserDirect(res.user);
      setProfileMsg('Business profile & GST details saved.');
    } catch (e: any) {
      setProfileErr(e.message || 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddrModal = (addr?: SavedAddress) => {
    setAddrError('');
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
    if (!token) return;
    setAddrError('');
    if (!line1.trim() || !city.trim() || !pincode.trim()) {
      setAddrError('Please fill Address Line 1, City, and 6-digit Pincode.');
      return;
    }
    const phoneCheck = validatePhone10(addrPhone.trim() || user?.phone || '');
    if (phoneCheck.error) {
      setAddrError(phoneCheck.error);
      return;
    }
    const cleanCity = city.trim();
    if (cleanCity.length < 2 || !/[a-zA-Z]/.test(cleanCity) || /\d/.test(cleanCity)) {
      setAddrError('City must contain valid letters only (no numbers).');
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setAddrError('Pincode must be exactly 6 numeric digits.');
      return;
    }

    setSavingAddr(true);
    try {
      const payload = {
        label: label.trim() || `Address ${addresses.length + 1}`,
        contactName: contactName.trim() || user?.ownerName,
        phone: phoneCheck.value,
        line1: line1.trim(),
        line2: line2.trim(),
        city: cleanCity,
        state: stateName.trim(),
        pincode: pincode.trim(),
      };
      const res = editingAddr
        ? await api.updateAddress(token, editingAddr.id, payload)
        : await api.addAddress(token, payload);
      setUserDirect(res.user);
      setAddrModal(false);
      setAddrError('');
    } catch (e: any) {
      setAddrError(e.message || 'Failed to save address.');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleSetDefault = async (addrId: string) => {
    if (!token) return;
    setAddrActionErr('');
    try {
      const res = await api.updateAddress(token, addrId, { isDefault: true });
      setUserDirect(res.user);
    } catch (e: any) {
      const msg = e.message || 'Could not update default shipping address.';
      setAddrActionErr(msg);
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Address Update Failed', msg);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!token) return;
    setAddrActionErr('');
    try {
      const res = await api.deleteAddress(token, addrId);
      setUserDirect(res.user);
    } catch (e: any) {
      const msg = e.message || 'Could not remove shipping address.';
      setAddrActionErr(msg);
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Address Delete Failed', msg);
    }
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
            <View
              style={[
                styles.gstPill,
                !hasValidGstin && { backgroundColor: COLORS.surfaceMuted },
              ]}
            >
              <Text
                style={[
                  styles.gstPillText,
                  !hasValidGstin && { color: COLORS.inkMuted },
                ]}
              >
                {hasValidGstin ? 'VERIFIED TRADE' : 'GST OPTIONAL'}
              </Text>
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

          {profileErr ? (
            <Text style={[styles.msgText, { color: COLORS.crimson }]}>{profileErr}</Text>
          ) : null}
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

          {addrActionErr ? (
            <View
              style={{
                backgroundColor: COLORS.crimsonSoft,
                borderRadius: RADIUS.sm,
                padding: 10,
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.crimson }}>
                {addrActionErr}
              </Text>
            </View>
          ) : null}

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

        <TouchableOpacity
          style={styles.deleteLinkWrap}
          onPress={() => {
            setDeleteErr('');
            setDeleteConfirmOpen(true);
          }}
        >
          <Text style={styles.deleteLinkText}>Delete my Account</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={deleteConfirmOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setDeleteConfirmOpen(false)}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>Delete Account Permanently?</Text>
            <Text style={styles.confirmMsg}>
              Warning: Deleting your retailer account will remove your profile, saved shipping
              addresses, and order data entirely. This action cannot be undone.
            </Text>
            {deleteErr ? <Text style={styles.deleteErrText}>{deleteErr}</Text> : null}
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.confirmCancelBtn}
                disabled={deletingAcc}
                onPress={() => setDeleteConfirmOpen(false)}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmDeleteBtn}
                disabled={deletingAcc}
                onPress={async () => {
                  setDeletingAcc(true);
                  setDeleteErr('');
                  try {
                    await deleteMyAccount();
                    setDeleteConfirmOpen(false);
                  } catch (e: any) {
                    setDeleteErr(e.message || 'Could not delete account');
                  } finally {
                    setDeletingAcc(false);
                  }
                }}
              >
                <Text style={styles.confirmDeleteText}>
                  {deletingAcc ? 'Deleting...' : 'Delete Entirely'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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
            {addrError ? (
              <Text style={[styles.deleteErrText, { marginTop: 2 }]}>{addrError}</Text>
            ) : null}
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
  deleteLinkWrap: { alignSelf: 'center', marginTop: 14, paddingVertical: 6, paddingHorizontal: 12 },
  deleteLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkMuted,
    textDecorationLine: 'underline',
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,10,12,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmBox: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  confirmTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.crimson, marginBottom: 8 },
  confirmMsg: { fontSize: 13, color: COLORS.inkSecondary, lineHeight: 19, marginBottom: 14 },
  deleteErrText: { fontSize: 12, fontWeight: '700', color: COLORS.crimson, marginBottom: 10 },
  confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  confirmCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  confirmCancelText: { fontSize: 13, fontWeight: '700', color: COLORS.inkSecondary },
  confirmDeleteBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.crimson,
  },
  confirmDeleteText: { fontSize: 13, fontWeight: '800', color: COLORS.white },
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
