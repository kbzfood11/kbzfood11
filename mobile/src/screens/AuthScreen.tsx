import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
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
import { COLORS, RADIUS, SHADOWS } from '../theme/tokens';
import { KBZ_LOGO } from '../assets/productImages';
import { useApp } from '../context/AppContext';
import { ScaleButton } from '../components/LuxuryUI';
import { api } from '../services/api';

interface ServiceCity {
  id: string;
  name: string;
  state: string;
}

export const AuthScreen: React.FC = () => {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('retailer@kbzfoods.com');
  const [password, setPassword] = useState('kbz123');
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [cities, setCities] = useState<ServiceCity[]>([]);
  const [selectedCity, setSelectedCity] = useState<ServiceCity | null>(null);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const logoScale = useRef(new Animated.Value(0.88)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;

  const loadCities = async () => {
    try {
      const res = await api.getCities();
      setCities(res.cities || []);
    } catch {}
  };

  useEffect(() => {
    loadCities();
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 45,
        friction: 7,
        useNativeDriver: false,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      }),
    ]).start();
  }, [logoOpacity, logoScale]);

  const handleSubmit = async () => {
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        if (!ownerName.trim() || !shopName.trim() || !phone.trim()) {
          throw new Error('Please fill Owner Name, Business Name, and Phone.');
        }
        if (!selectedCity) {
          throw new Error('Please select your business city from the available KBZ cities.');
        }
        await register({
          email: email.trim(),
          password,
          role: 'retailer',
          ownerName: ownerName.trim(),
          shopName: shopName.trim(),
          phone: phone.trim(),
          gstin: gstin.trim(),
          city: selectedCity.name,
          address: addressLine1.trim()
            ? {
                label: 'Address 1 - Main Business',
                line1: addressLine1.trim(),
                city: selectedCity.name,
                state: selectedCity.state,
                pincode: pincode.trim() || '400001',
              }
            : undefined,
        });
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      await login(demoEmail, 'kbz123');
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View
          style={[
            styles.heroCard,
            { opacity: logoOpacity, transform: [{ scale: logoScale }] },
          ]}
        >
          <View style={styles.logoWrap}>
            <Image source={KBZ_LOGO} style={styles.logo} resizeMode="contain" />
          </View>
          <Text style={styles.tagline}>B2B TRADE & DISTRIBUTION PORTAL</Text>
          <View style={styles.goldDivider} />
          <Text style={styles.heroSub}>
            Premium Namkeen Strips, Pieces &amp; Direct Territory Dispatch
          </Text>
        </Animated.View>

        <View style={styles.formCard}>
          <View style={styles.modeTabs}>
            <TouchableOpacity
              style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
              onPress={() => {
                setMode('login');
                setError('');
              }}
            >
              <Text style={[styles.modeTabText, mode === 'login' && styles.modeTabTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeTab, mode === 'register' && styles.modeTabActive]}
              onPress={() => {
                setMode('register');
                setEmail('');
                setPassword('');
                setError('');
                loadCities();
              }}
            >
              <Text style={[styles.modeTabText, mode === 'register' && styles.modeTabTextActive]}>
                Register Retailer
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'register' && (
            <>
              <View style={styles.retailerNotice}>
                <Ionicons name="storefront-outline" size={16} color={COLORS.maroon} />
                <Text style={styles.retailerNoticeText}>
                  Retailer Onboarding — Select your city to automatically connect with your
                  regional KBZ Distributor.
                </Text>
              </View>

              <Text style={styles.label}>Shop / Retail Business Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Shree Ganesh Super Mart"
                placeholderTextColor={COLORS.inkMuted}
                value={shopName}
                onChangeText={setShopName}
              />

              <Text style={styles.label}>Owner / Contact Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Suresh Agarwal"
                placeholderTextColor={COLORS.inkMuted}
                value={ownerName}
                onChangeText={setOwnerName}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Phone Number *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="+91 98..."
                    placeholderTextColor={COLORS.inkMuted}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>GSTIN (Optional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="27AABCU..."
                    placeholderTextColor={COLORS.inkMuted}
                    autoCapitalize="characters"
                    value={gstin}
                    onChangeText={setGstin}
                  />
                </View>
              </View>

              <Text style={styles.label}>Shipping Address 1</Text>
              <TextInput
                style={styles.input}
                placeholder="Shop no, street, landmark"
                placeholderTextColor={COLORS.inkMuted}
                value={addressLine1}
                onChangeText={setAddressLine1}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1.4 }}>
                  <Text style={styles.label}>Select City *</Text>
                  <TouchableOpacity
                    style={styles.cityPickerBtn}
                    onPress={() => {
                      loadCities();
                      setCityPickerOpen(true);
                    }}
                  >
                    <Text
                      style={[
                        styles.cityPickerText,
                        !selectedCity && { color: COLORS.inkMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {selectedCity ? `${selectedCity.name} (${selectedCity.state})` : 'Choose City...'}
                    </Text>
                    <Ionicons name="chevron-down" size={16} color={COLORS.maroon} />
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Pincode</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="400028"
                    placeholderTextColor={COLORS.inkMuted}
                    keyboardType="number-pad"
                    value={pincode}
                    onChangeText={setPincode}
                  />
                </View>
              </View>
            </>
          )}

          <Text style={styles.label}>
            {mode === 'login' ? 'Email or 8-Digit Distributor ID' : 'Business Email *'}
          </Text>
          <TextInput
            style={styles.input}
            placeholder={mode === 'login' ? 'retailer@kbzfoods.com or 10000001' : 'shop@example.com'}
            placeholderTextColor={COLORS.inkMuted}
            autoCapitalize="none"
            keyboardType={mode === 'login' ? 'default' : 'email-address'}
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor={COLORS.inkMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {mode === 'login' && (
            <Text style={styles.distSignInNote}>
              Distributors: sign in with the 8-Digit ID & password generated by KBZ Super Admin.
            </Text>
          )}

          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.crimson} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <ScaleButton onPress={handleSubmit} disabled={loading} style={styles.primaryBtn}>
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Text style={styles.primaryBtnText}>
                  {mode === 'login' ? 'Enter KBZ Portal' : 'Create Trade Account'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color={COLORS.goldBright} />
              </>
            )}
          </ScaleButton>

          <View style={styles.demoSection}>
            <Text style={styles.demoTitle}>INSTANT MVP DEMO ACCESS</Text>
            <View style={styles.demoRow}>
              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => quickDemoLogin('retailer@kbzfoods.com')}
                disabled={loading}
              >
                <Ionicons name="storefront" size={16} color={COLORS.maroon} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.demoBtnHead}>Retailer Demo</Text>
                  <Text style={styles.demoBtnSub}>Shree Ganesh Mart</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => quickDemoLogin('10000001')}
                disabled={loading}
              >
                <Ionicons name="cube" size={16} color={COLORS.maroon} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.demoBtnHead}>Distributor Demo</Text>
                  <Text style={styles.demoBtnSub}>ID: 10000001</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* City Selector Modal */}
      <Modal
        visible={cityPickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCityPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select Your City</Text>
                <Text style={styles.modalSub}>
                  Cities enabled by KBZ Super Admin • Auto-assigns your Distributor
                </Text>
              </View>
              <TouchableOpacity onPress={() => setCityPickerOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {cities.length === 0 ? (
                <Text style={styles.noCitiesText}>
                  No cities available yet. Contact KBZ Super Admin.
                </Text>
              ) : (
                cities.map((c) => {
                  const active = selectedCity?.id === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.cityOption, active && styles.cityOptionActive]}
                      onPress={() => {
                        setSelectedCity(c);
                        setCityPickerOpen(false);
                      }}
                    >
                      <View>
                        <Text style={styles.cityOptionName}>{c.name}</Text>
                        <Text style={styles.cityOptionState}>{c.state}</Text>
                      </View>
                      {active && <Ionicons name="checkmark-circle" size={20} color={COLORS.maroon} />}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 32,
    paddingBottom: 44,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  heroCard: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoWrap: {
    width: 190,
    height: 112,
    marginBottom: 8,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  tagline: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    color: COLORS.maroon,
  },
  goldDivider: {
    width: 48,
    height: 2,
    backgroundColor: COLORS.gold,
    marginVertical: 8,
    borderRadius: 2,
  },
  heroSub: {
    fontSize: 12.5,
    color: COLORS.inkSecondary,
    textAlign: 'center',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: 4,
    marginBottom: 16,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: COLORS.maroon,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.inkSecondary,
  },
  modeTabTextActive: {
    color: COLORS.white,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSecondary,
    marginBottom: 6,
    marginTop: 10,
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.ink,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  roleOptionActive: {
    backgroundColor: COLORS.maroonSoft,
    borderColor: COLORS.maroon,
  },
  roleOptionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
  },
  roleOptionTextActive: {
    color: COLORS.maroon,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.crimsonSoft,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginTop: 14,
  },
  errorText: {
    color: COLORS.crimson,
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  demoSection: {
    marginTop: 22,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  demoTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: COLORS.inkMuted,
    textAlign: 'center',
    marginBottom: 10,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  demoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: RADIUS.md,
    padding: 11,
  },
  demoBtnHead: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.maroonDeep,
  },
  demoBtnSub: {
    fontSize: 10.5,
    color: COLORS.inkSecondary,
  },
  retailerNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    padding: 10,
    borderRadius: RADIUS.md,
    marginBottom: 4,
  },
  retailerNoticeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.maroonDeep,
    lineHeight: 16,
  },
  cityPickerBtn: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  cityPickerText: {
    fontSize: 13.5,
    color: COLORS.ink,
    fontWeight: '600',
    flex: 1,
  },
  distSignInNote: {
    marginTop: 8,
    fontSize: 11.5,
    color: COLORS.inkMuted,
    fontStyle: 'italic',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,10,12,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: 20,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  modalSub: { fontSize: 11.5, color: COLORS.inkMuted, marginTop: 2 },
  noCitiesText: { paddingVertical: 24, textAlign: 'center', color: COLORS.inkMuted },
  cityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 8,
  },
  cityOptionActive: {
    borderColor: COLORS.maroon,
    backgroundColor: COLORS.maroonSoft,
  },
  cityOptionName: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  cityOptionState: { fontSize: 11.5, color: COLORS.inkSecondary, marginTop: 2 },
});
