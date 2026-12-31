import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { getProductImageSource } from '../../assets/productImages';
import { EmptyState, FadeInView, formatINR, ScaleButton } from '../../components/LuxuryUI';
import { Order, SavedAddress } from '../../types';

export const CartCheckoutScreen: React.FC<{
  onBrowseCatalog: () => void;
  onOrderPlaced: () => void;
}> = ({ onBrowseCatalog, onOrderPlaced }) => {
  const { user, token, cart, cartSummary, updateCartItem, clearCart, setUserDirect, refreshNotifications } =
    useApp();

  const addresses = user?.addresses || [];
  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState<string>(defaultAddr?.id || '');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Quick Add Address Modal
  const [showAddrModal, setShowAddrModal] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newContact, setNewContact] = useState(user?.ownerName || '');
  const [newPhone, setNewPhone] = useState(user?.phone || '');
  const [newLine1, setNewLine1] = useState('');
  const [newLine2, setNewLine2] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newPincode, setNewPincode] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrError, setAddrError] = useState('');

  useEffect(() => {
    if (!selectedAddressId && addresses.length > 0) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId]);

  const handlePlaceOrder = async () => {
    if (!token) return;
    setError('');
    if (cart.length === 0) return;

    const chosenAddress: SavedAddress | undefined =
      addresses.find((a) => a.id === selectedAddressId) || addresses[0];

    if (!chosenAddress) {
      setError('Please add and select a shipping address before placing your order.');
      return;
    }

    if (cartSummary.grandTotal > 50000) {
      setError('Maximum ₹50,000 allowed per single order. Please reduce quantities to place this order.');
      return;
    }

    setPlacing(true);
    try {
      const payload = {
        addressId: chosenAddress.id,
        shippingAddress: chosenAddress,
        paymentMethod: 'Offline Settlement',
        notes,
        items: cart.map((c) => ({
          productId: c.product.id,
          qty: c.qty,
        })),
      };
      const res = await api.placeOrder(token, payload);
      clearCart();
      setNotes('');
      setConfirmedOrder(res.order);
      refreshNotifications();
    } catch (err: any) {
      setError(err.message || 'Failed to place order');
    } finally {
      setPlacing(false);
    }
  };

  const handleSaveNewAddress = async () => {
    if (!token) return;
    setAddrError('');
    if (!newLine1.trim() || !newCity.trim() || !newPincode.trim()) {
      setAddrError('Please fill Shop / Street Line 1, City, and 6-digit Pincode.');
      return;
    }
    const rawPhone = (newPhone.trim() || user?.phone || '').trim();
    if (!rawPhone || /[a-zA-Z]/.test(rawPhone)) {
      setAddrError('Please enter a valid 10-digit numeric phone number (no letters).');
      return;
    }
    let phoneDigits = rawPhone.replace(/[\s\-()+]/g, '');
    if (phoneDigits.startsWith('91') && phoneDigits.length === 12) phoneDigits = phoneDigits.slice(2);
    if (!/^\d{10}$/.test(phoneDigits)) {
      setAddrError('Phone number must be exactly 10 digits.');
      return;
    }
    const cleanCity = newCity.trim();
    if (cleanCity.length < 2 || !/[a-zA-Z]/.test(cleanCity) || /\d/.test(cleanCity)) {
      setAddrError('City must contain valid letters only (no numbers).');
      return;
    }
    if (!/^\d{6}$/.test(newPincode.trim())) {
      setAddrError('Pincode must be exactly 6 numeric digits.');
      return;
    }

    setSavingAddr(true);
    try {
      const nextNum = addresses.length + 1;
      const res = await api.addAddress(token, {
        label: newLabel.trim() || `Address ${nextNum}`,
        contactName: newContact.trim() || user?.ownerName,
        phone: phoneDigits,
        line1: newLine1.trim(),
        line2: newLine2.trim(),
        city: cleanCity,
        state: 'Maharashtra',
        pincode: newPincode.trim(),
        isDefault: addresses.length === 0,
      });
      setUserDirect(res.user);
      setSelectedAddressId(res.address.id);
      setShowAddrModal(false);
      setNewLabel('');
      setNewLine1('');
      setNewLine2('');
      setNewCity('');
      setNewPincode('');
      setAddrError('');
    } catch (e: any) {
      setAddrError(e.message || 'Could not save address');
    } finally {
      setSavingAddr(false);
    }
  };

  if (confirmedOrder) {
    return (
      <ScrollView contentContainerStyle={styles.confirmScroll}>
        <FadeInView style={styles.confirmCard}>
          <View style={styles.confirmBadge}>
            <Ionicons name="checkmark-done" size={34} color={COLORS.goldBright} />
          </View>
          <Text style={styles.confirmTitle}>Order Placed Successfully</Text>
          <Text style={styles.confirmOrderNo}>{confirmedOrder.orderNumber}</Text>
          <Text style={styles.confirmSub}>
            Sent to your assigned distributor for acceptance & dispatch.
          </Text>

          <View style={styles.confirmSummary}>
            <View style={styles.summaryLine}>
              <Text style={styles.summaryKey}>Shipping To</Text>
              <Text style={styles.summaryVal}>{confirmedOrder.shippingAddress.label}</Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.summaryKey}>Volume</Text>
              <Text style={styles.summaryVal}>
                {confirmedOrder.totalStrips} Strips • {confirmedOrder.totalPieces || 0} Pieces (
                {confirmedOrder.totalPackets} pkts)
              </Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.summaryKey}>Grand Total (incl. GST)</Text>
              <Text style={[styles.summaryVal, { color: COLORS.maroon, fontWeight: '800' }]}>
                {formatINR(confirmedOrder.grandTotal)}
              </Text>
            </View>
          </View>

          <View style={styles.confirmActions}>
            <ScaleButton
              style={styles.trackOrderBtn}
              onPress={() => {
                setConfirmedOrder(null);
                onOrderPlaced();
              }}
            >
              <Ionicons name="navigate-outline" size={18} color={COLORS.white} />
              <Text style={styles.trackOrderText}>Track Live Order</Text>
            </ScaleButton>
            <TouchableOpacity
              style={styles.continueBtn}
              onPress={() => {
                setConfirmedOrder(null);
                onBrowseCatalog();
              }}
            >
              <Text style={styles.continueText}>Back to SKU Catalog</Text>
            </TouchableOpacity>
          </View>
        </FadeInView>
      </ScrollView>
    );
  }

  if (cart.length === 0) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="bag-handle-outline"
          title="Your Trade Cart is Empty"
          message="Add ₹5 Pack, ₹10 Pack, Family Pack, or Sweets SKUs from the catalog to place an order."
          actionLabel="Browse KBZ Catalog"
          onAction={onBrowseCatalog}
        />
      </View>
    );
  }

  const retailMarginSaved = Math.max(0, cartSummary.totalMrpValue - cartSummary.grandTotal);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Order Items ({cartSummary.itemCount} SKUs)</Text>
          <TouchableOpacity onPress={clearCart}>
            <Text style={styles.clearText}>Clear All</Text>
          </TouchableOpacity>
        </View>

        {cart.map(({ product, qty }) => {
          const uom = product.uom === 'pieces' ? 'pieces' : 'strips';
          const rate = Number(product.retailerRate ?? 0);
          const lineAmt = qty * rate;
          return (
            <View key={product.id} style={styles.cartRow}>
              <Image
                source={getProductImageSource(product)}
                style={styles.cartImg}
                resizeMode="cover"
              />
              <View style={{ flex: 1 }}>
                <View style={styles.cartTop}>
                  <Text style={styles.cartName}>
                    {product.name} (₹{product.mrpPerPacket})
                  </Text>
                  <TouchableOpacity onPress={() => updateCartItem(product, 0)}>
                    <Ionicons name="trash-outline" size={17} color={COLORS.crimson} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.cartSku}>
                  {formatINR(rate)}/{uom === 'pieces' ? 'pc' : 'strip'} (Incl. GST)
                </Text>

                <View style={styles.miniControlsRow}>
                  <View style={styles.miniControl}>
                    <Text style={styles.miniLabel}>
                      {uom === 'pieces' ? 'Pieces:' : 'Strips:'}
                    </Text>
                    <TouchableOpacity
                      style={styles.miniBtn}
                      onPress={() => updateCartItem(product, qty - 1)}
                    >
                      <Ionicons name="remove" size={14} color={COLORS.maroon} />
                    </TouchableOpacity>
                    <Text style={styles.miniVal}>{qty}</Text>
                    <TouchableOpacity
                      style={styles.miniBtn}
                      onPress={() => updateCartItem(product, qty + 1)}
                    >
                      <Ionicons name="add" size={14} color={COLORS.maroon} />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.cartLineAmt}>{formatINR(lineAmt)}</Text>
              </View>
            </View>
          );
        })}

        {/* Saved Shipping Address Selector */}
        <View style={[styles.sectionHeader, { marginTop: 18, gap: 10 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Select Shipping Address</Text>
            <Text style={styles.sectionSub} numberOfLines={2}>
              GSTIN: {user?.gstin || 'Not set'} • {user?.shopName}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addAddrBtn}
            onPress={() => {
              setAddrError('');
              setShowAddrModal(true);
            }}
          >
            <Ionicons name="add" size={15} color={COLORS.maroon} />
            <Text style={styles.addAddrText}>New Address</Text>
          </TouchableOpacity>
        </View>

        {addresses.length === 0 ? (
          <TouchableOpacity
            style={styles.emptyAddrCard}
            onPress={() => {
              setAddrError('');
              setShowAddrModal(true);
            }}
          >
            <Ionicons name="location-outline" size={22} color={COLORS.maroon} />
            <Text style={styles.emptyAddrText}>Tap to save your first shipping address</Text>
          </TouchableOpacity>
        ) : (
          addresses.map((addr) => {
            const selected = addr.id === selectedAddressId;
            return (
              <TouchableOpacity
                key={addr.id}
                style={[styles.addrCard, selected && styles.addrCardSelected]}
                onPress={() => setSelectedAddressId(addr.id)}
                activeOpacity={0.85}
              >
                <View style={styles.addrRadio}>
                  {selected && <View style={styles.addrRadioDot} />}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.addrTitleRow}>
                    <Text style={styles.addrLabel}>{addr.label}</Text>
                    {addr.isDefault && (
                      <View style={styles.defaultTag}>
                        <Text style={styles.defaultTagText}>Default</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.addrText}>
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city} - {addr.pincode}
                  </Text>
                  <Text style={styles.addrContact}>
                    {addr.contactName} • {addr.phone}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <TextInput
          style={[styles.notesInput, { marginTop: 10 }]}
          placeholder="Optional delivery note (e.g. Unload at back gate before 5 PM)"
          placeholderTextColor={COLORS.inkMuted}
          value={notes}
          onChangeText={setNotes}
        />

        {/* Bill Summary */}
        <View style={styles.billCard}>
          <Text style={styles.billHeading}>Wholesale Order Summary</Text>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryKey}>Total Strips / Pieces</Text>
            <Text style={styles.summaryVal}>
              {cartSummary.totalStrips} Strips • {cartSummary.totalPieces} Pieces
            </Text>
          </View>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryKey}>Total Retail Packets</Text>
            <Text style={styles.summaryVal}>{cartSummary.totalPackets} Packets</Text>
          </View>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryKey}>Tax Policy</Text>
            <Text style={styles.summaryVal}>Prices Inclusive of GST</Text>
          </View>
          <View style={styles.billDivider} />
          <View style={styles.summaryLine}>
            <Text style={styles.grandLabel}>Payable Grand Total</Text>
            <Text style={styles.grandVal}>{formatINR(cartSummary.grandTotal)}</Text>
          </View>
          <View style={styles.marginBanner}>
            <Ionicons name="trending-up" size={16} color={COLORS.emerald} />
            <Text style={styles.marginBannerText}>
              Estimated Retailer Margin Profit: {formatINR(retailMarginSaved)} (MRP Value{' '}
              {formatINR(cartSummary.totalMrpValue)})
            </Text>
          </View>
        </View>

        {cartSummary.grandTotal > 50000 && (
          <View
            style={{
              backgroundColor: COLORS.crimsonSoft,
              borderColor: COLORS.crimson,
              borderWidth: 1,
              borderRadius: RADIUS.md,
              padding: 12,
              marginBottom: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="alert-circle" size={18} color={COLORS.crimson} />
            <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: COLORS.crimson }}>
              Single order limit is ₹50,000. Reduce cart items by{' '}
              {formatINR(cartSummary.grandTotal - 50000)} to place your order.
            </Text>
          </View>
        )}

        {error ? <Text style={styles.errText}>{error}</Text> : null}

        <ScaleButton
          onPress={handlePlaceOrder}
          disabled={placing || cartSummary.grandTotal > 50000}
          style={{
            ...styles.placeBtn,
            ...(cartSummary.grandTotal > 50000 ? { opacity: 0.55 } : {}),
          }}
        >
          {placing ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <>
              <Text style={styles.placeBtnText}>
                Confirm & Place Order • {formatINR(cartSummary.grandTotal)}
              </Text>
              <Ionicons name="checkmark-circle" size={20} color={COLORS.goldBright} />
            </>
          )}
        </ScaleButton>
      </ScrollView>

      {/* Inline Add Address Modal */}
      <Modal
        visible={showAddrModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAddrModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Save Shipping Address</Text>
              <TouchableOpacity onPress={() => setShowAddrModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.ink} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder={`Label (e.g. Address ${addresses.length + 1} - Godown)`}
              placeholderTextColor={COLORS.inkMuted}
              value={newLabel}
              onChangeText={setNewLabel}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Contact Person Name"
              placeholderTextColor={COLORS.inkMuted}
              value={newContact}
              onChangeText={setNewContact}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Phone Number"
              placeholderTextColor={COLORS.inkMuted}
              value={newPhone}
              onChangeText={setNewPhone}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Shop / Gala No, Street *"
              placeholderTextColor={COLORS.inkMuted}
              value={newLine1}
              onChangeText={setNewLine1}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Area / Landmark"
              placeholderTextColor={COLORS.inkMuted}
              value={newLine2}
              onChangeText={setNewLine2}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="City *"
                placeholderTextColor={COLORS.inkMuted}
                value={newCity}
                onChangeText={setNewCity}
              />
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Pincode *"
                placeholderTextColor={COLORS.inkMuted}
                keyboardType="number-pad"
                value={newPincode}
                onChangeText={setNewPincode}
              />
            </View>
            {addrError ? <Text style={styles.errText}>{addrError}</Text> : null}
            <ScaleButton
              style={styles.placeBtn}
              onPress={handleSaveNewAddress}
              disabled={savingAddr}
            >
              {savingAddr ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.placeBtnText}>Save & Select Address</Text>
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink },
  sectionSub: { fontSize: 11.5, color: COLORS.inkMuted, marginTop: 2 },
  clearText: { fontSize: 12.5, fontWeight: '700', color: COLORS.crimson },
  cartRow: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cartImg: { width: 68, height: 68, borderRadius: RADIUS.sm },
  cartTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cartName: { fontSize: 14, fontWeight: '800', color: COLORS.ink, flex: 1 },
  cartSku: { fontSize: 11, color: COLORS.inkMuted, marginTop: 2 },
  miniControlsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  miniControl: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniLabel: { fontSize: 11.5, color: COLORS.inkSecondary, fontWeight: '600' },
  miniBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: COLORS.maroonSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniVal: { fontSize: 13, fontWeight: '800', minWidth: 20, textAlign: 'center', color: COLORS.ink },
  cartLineAmt: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.maroon,
    textAlign: 'right',
  },
  addAddrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  addAddrText: { fontSize: 11.5, fontWeight: '800', color: COLORS.maroon },
  emptyAddrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.maroon,
  },
  emptyAddrText: { color: COLORS.maroon, fontWeight: '700', fontSize: 13 },
  addrCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 13,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addrCardSelected: {
    borderColor: COLORS.maroon,
    backgroundColor: '#FFFDF8',
    borderWidth: 1.5,
  },
  addrRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.maroon,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  addrRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.maroon },
  addrTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addrLabel: { fontSize: 13.5, fontWeight: '800', color: COLORS.ink },
  defaultTag: {
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  defaultTagText: { fontSize: 10, fontWeight: '800', color: COLORS.maroonDeep },
  addrText: { fontSize: 12.5, color: COLORS.inkSecondary, marginTop: 3 },
  addrContact: { fontSize: 11.5, color: COLORS.inkMuted, marginTop: 3 },
  payRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  payChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  payChipActive: { backgroundColor: COLORS.maroonSoft, borderColor: COLORS.maroon },
  payChipText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSecondary },
  payChipTextActive: { color: COLORS.maroon },
  notesInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    fontSize: 13,
    color: COLORS.ink,
    marginBottom: 14,
  },
  billCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    ...SHADOWS.card,
  },
  billHeading: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink, marginBottom: 10 },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
    gap: 10,
  },
  summaryKey: { fontSize: 12.5, color: COLORS.inkSecondary },
  summaryVal: { fontSize: 12.5, fontWeight: '700', color: COLORS.ink, textAlign: 'right' },
  billDivider: { height: 1, backgroundColor: COLORS.borderLight, marginVertical: 8 },
  grandLabel: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  grandVal: { fontSize: 17, fontWeight: '900', color: COLORS.maroon },
  marginBanner: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.emeraldSoft,
    padding: 9,
    borderRadius: RADIUS.sm,
  },
  marginBannerText: { fontSize: 11.5, fontWeight: '700', color: COLORS.emerald, flex: 1 },
  errText: { color: COLORS.crimson, fontSize: 12.5, fontWeight: '700', marginTop: 10 },
  placeBtn: {
    marginTop: 16,
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    ...SHADOWS.elevated,
  },
  placeBtnText: { color: COLORS.white, fontSize: 14.5, fontWeight: '800' },
  confirmScroll: { padding: 24, justifyContent: 'center', flexGrow: 1, backgroundColor: COLORS.bg },
  confirmCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.gold,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    ...SHADOWS.elevated,
  },
  confirmBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.maroon,
    borderWidth: 2,
    borderColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  confirmTitle: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  confirmOrderNo: { fontSize: 14, fontWeight: '800', color: COLORS.maroon, marginTop: 4 },
  confirmSub: { fontSize: 12.5, color: COLORS.inkSecondary, textAlign: 'center', marginTop: 6 },
  confirmSummary: {
    width: '100%',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: 14,
    marginTop: 18,
  },
  confirmActions: { width: '100%', gap: 10, marginTop: 18 },
  trackOrderBtn: {
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  trackOrderText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  continueBtn: { paddingVertical: 10, alignItems: 'center' },
  continueText: { color: COLORS.maroon, fontWeight: '700', fontSize: 13 },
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
