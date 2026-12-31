import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { User } from '../../types';
import { EmptyState, FadeInView, formatINR, ScaleButton } from '../../components/LuxuryUI';

export const AssignedRetailersScreen: React.FC<{
  onViewRetailerOrders: (retailerId: string) => void;
}> = ({ onViewRetailerOrders }) => {
  const { token } = useApp();
  const [retailers, setRetailers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadRetailers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.getAssignedRetailers(token);
      setRetailers(res.retailers);
    } catch (e: any) {
      setLoadError(e.message || 'Unable to load assigned retailers.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRetailers();
  }, [loadRetailers]);

  const filtered = useMemo(() => {
    if (!search.trim()) return retailers;
    const q = search.trim().toLowerCase();
    return retailers.filter(
      (r) =>
        r.shopName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        (r.gstin || '').toLowerCase().includes(q)
    );
  }, [retailers, search]);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerBanner}>
          <Text style={styles.bannerTitle}>Assigned Territory Retailers</Text>
          <Text style={styles.bannerSub}>
            {retailers.length} active trade counters under your distributorship
          </Text>
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={COLORS.inkMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search shop name, owner, zone or GSTIN..."
            placeholderTextColor={COLORS.inkMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={COLORS.maroon} />
          </View>
        ) : loadError ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Unable to Load Retailers"
            message={loadError}
            actionLabel="Retry"
            onAction={loadRetailers}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="No Retailers Found"
            message="Try adjusting your search query."
          />
        ) : (
          filtered.map((ret, idx) => (
            <FadeInView key={ret.id} delay={Math.min(idx * 50, 220)}>
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {ret.shopName.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.shopName}>{ret.shopName}</Text>
                    <Text style={styles.ownerText}>
                      {ret.ownerName} • {ret.phone}
                    </Text>
                    <View style={styles.tagRow}>
                      <View style={styles.zoneTag}>
                        <Text style={styles.zoneTagText}>{ret.zone}</Text>
                      </View>
                      {ret.gstin ? (
                        <Text style={styles.gstText}>GST: {ret.gstin}</Text>
                      ) : null}
                    </View>
                  </View>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{ret.stats?.totalOrders ?? 0}</Text>
                    <Text style={styles.statLbl}>Orders</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{ret.stats?.activeOrders ?? 0}</Text>
                    <Text style={styles.statLbl}>Active</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={[styles.statVal, { color: COLORS.maroon }]}>
                      {formatINR(ret.stats?.totalSpend ?? 0)}
                    </Text>
                    <Text style={styles.statLbl}>Total Business</Text>
                  </View>
                </View>

                {(ret.addresses || []).length > 0 && (
                  <View style={styles.addrSection}>
                    <Text style={styles.addrTitle}>Saved Shipping Locations:</Text>
                    {ret.addresses.map((a) => (
                      <Text key={a.id} style={styles.addrLine}>
                        • <Text style={{ fontWeight: '700' }}>{a.label}:</Text> {a.line1}, {a.city} -{' '}
                        {a.pincode}
                      </Text>
                    ))}
                  </View>
                )}

                <View style={styles.cardFooter}>
                  <ScaleButton
                    style={styles.ordersBtn}
                    onPress={() => onViewRetailerOrders(ret.id)}
                  >
                    <Text style={styles.ordersBtnText}>View Orders</Text>
                    <Ionicons name="arrow-forward" size={14} color={COLORS.white} />
                  </ScaleButton>
                </View>
              </View>
            </FadeInView>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 36, maxWidth: 860, width: '100%', alignSelf: 'center' },
  headerBanner: {
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.gold,
    marginBottom: 12,
  },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.white },
  bannerSub: { fontSize: 12, color: '#F6E7B4', marginTop: 3 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink },
  loaderBox: { paddingVertical: 50, alignItems: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  cardTop: { flexDirection: 'row', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.maroonSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '900', color: COLORS.maroon },
  shopName: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink },
  ownerText: { fontSize: 12, color: COLORS.inkSecondary, marginTop: 2 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  zoneTag: {
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  zoneTagText: { fontSize: 10.5, fontWeight: '800', color: COLORS.maroonDeep },
  gstText: { fontSize: 11, color: COLORS.inkMuted, fontWeight: '600' },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: 10,
    marginTop: 12,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 15, fontWeight: '900', color: COLORS.ink },
  statLbl: { fontSize: 10.5, color: COLORS.inkMuted, marginTop: 2 },
  addrSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 3,
  },
  addrTitle: { fontSize: 11.5, fontWeight: '800', color: COLORS.inkSecondary, marginBottom: 2 },
  addrLine: { fontSize: 11.5, color: COLORS.inkMuted, lineHeight: 16 },
  cardFooter: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  ordersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  ordersBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '800' },
});
