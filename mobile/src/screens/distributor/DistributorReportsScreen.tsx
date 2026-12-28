import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { DistributorAnalytics } from '../../types';
import { FadeInView, formatINR, ScaleButton } from '../../components/LuxuryUI';
import {
  DateFilterValue,
  DateRangeFilterBar,
  getTodayKey,
} from '../../components/DateRangeFilterBar';
import { downloadRemoteFile } from '../../utils/downloadFile';

const RANGES = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'all', label: 'All Time' },
  { key: 'custom', label: 'Custom / Date' },
];

const EXPORT_STATUSES = [
  { key: 'all', label: 'All Statuses' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'pending', label: 'Pending' },
];

export const DistributorReportsScreen: React.FC = () => {
  const { token, user, logout } = useApp();
  const [range, setRange] = useState('30d');
  const [customDate, setCustomDate] = useState<DateFilterValue>({
    mode: 'specific',
    date: getTodayKey(0),
    startDate: getTodayKey(-7),
    endDate: getTodayKey(0),
  });
  const [exportStatus, setExportStatus] = useState('all');
  const [analytics, setAnalytics] = useState<DistributorAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<'csv' | 'xlsx' | null>(null);
  const [downloadMsg, setDownloadMsg] = useState('');

  const activeDateParams =
    range === 'custom'
      ? {
          date: customDate.mode === 'specific' ? customDate.date : '',
          startDate: customDate.mode === 'range' ? customDate.startDate : '',
          endDate: customDate.mode === 'range' ? customDate.endDate : '',
        }
      : { date: '', startDate: '', endDate: '' };

  const loadAnalytics = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await api.getDistributorAnalytics(token, {
        range,
        ...activeDateParams,
      });
      setAnalytics(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, [token, range, customDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleDownload = async (format: 'csv' | 'xlsx') => {
    if (!token) return;
    setDownloading(format);
    setDownloadMsg('');
    const url = api.getReportDownloadUrl(token, format, range, exportStatus, activeDateParams);
    const ext = format === 'xlsx' ? 'xlsx' : 'csv';
    const fileName = `KBZ-Foods-Orders-Report-${new Date().toISOString().slice(0, 10)}.${ext}`;

    try {
      const msg = await downloadRemoteFile(url, fileName);
      setDownloadMsg(msg);
    } catch (err: any) {
      setDownloadMsg(err.message || 'Export failed');
    } finally {
      setDownloading(null);
    }
  };

  const maxSkuRev = Math.max(1, ...(analytics?.topSkus || []).map((s) => s.revenue));

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Date Range Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.rangeRow}
        >
          {RANGES.map((r) => {
            const active = range === r.key;
            return (
              <TouchableOpacity
                key={r.key}
                style={[styles.rangePill, active && styles.rangePillActive]}
                onPress={() => setRange(r.key)}
              >
                <Text style={[styles.rangeText, active && styles.rangeTextActive]}>{r.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {range === 'custom' && (
          <DateRangeFilterBar
            value={customDate}
            onChange={(next) =>
              setCustomDate({
                ...next,
                mode: next.mode === 'all' ? 'specific' : next.mode,
              })
            }
            showSort={false}
            hideAllOption
          />
        )}

        {loading || !analytics ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={COLORS.maroon} />
          </View>
        ) : (
          <>
            {/* KPI Grid */}
            <FadeInView style={styles.kpiGrid}>
              <View style={[styles.kpiCard, styles.kpiHero]}>
                <Text style={styles.kpiHeroLabel}>TOTAL TRADE REVENUE</Text>
                <Text style={styles.kpiHeroVal}>{formatINR(analytics.kpis.totalRevenue)}</Text>
                <Text style={styles.kpiHeroSub}>
                  {analytics.kpis.totalOrders} orders • {analytics.kpis.totalStrips} strips •{' '}
                  {analytics.kpis.totalPieces || 0} pieces
                </Text>
              </View>

              <View style={styles.kpiRow}>
                <View style={styles.kpiMini}>
                  <Text style={styles.kpiMiniLabel}>Delivered Value</Text>
                  <Text style={[styles.kpiMiniVal, { color: COLORS.emerald }]}>
                    {formatINR(analytics.kpis.deliveredRevenue)}
                  </Text>
                  <Text style={styles.kpiMiniSub}>
                    {analytics.kpis.deliveredCount} delivered
                  </Text>
                </View>
                <View style={styles.kpiMini}>
                  <Text style={styles.kpiMiniLabel}>Pending Pipeline</Text>
                  <Text style={[styles.kpiMiniVal, { color: COLORS.amber }]}>
                    {formatINR(analytics.kpis.pendingValue)}
                  </Text>
                  <Text style={styles.kpiMiniSub}>
                    {analytics.kpis.pendingCount} awaiting action
                  </Text>
                </View>
              </View>
            </FadeInView>

            {/* Export Excel & CSV Panel */}
            <FadeInView delay={60} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Download Order Reports</Text>
                  <Text style={styles.cardSub}>
                    Export multi-sheet Excel (.xlsx) or CSV with GST-inclusive SKU line items
                  </Text>
                </View>
                <Ionicons name="document-text-outline" size={22} color={COLORS.maroon} />
              </View>

              <View style={styles.statusFilterRow}>
                {EXPORT_STATUSES.map((s) => (
                  <TouchableOpacity
                    key={s.key}
                    style={[
                      styles.statusPill,
                      exportStatus === s.key && styles.statusPillActive,
                    ]}
                    onPress={() => setExportStatus(s.key)}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        exportStatus === s.key && styles.statusPillTextActive,
                      ]}
                    >
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.exportRow}>
                <ScaleButton
                  style={[styles.exportBtn, styles.excelBtn]}
                  onPress={() => handleDownload('xlsx')}
                  disabled={downloading !== null}
                >
                  {downloading === 'xlsx' ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <>
                      <Ionicons name="grid-outline" size={18} color={COLORS.goldBright} />
                      <Text style={styles.exportBtnText}>Download Excel (.xlsx)</Text>
                    </>
                  )}
                </ScaleButton>

                <ScaleButton
                  style={[styles.exportBtn, styles.csvBtn]}
                  onPress={() => handleDownload('csv')}
                  disabled={downloading !== null}
                >
                  {downloading === 'csv' ? (
                    <ActivityIndicator color={COLORS.maroon} />
                  ) : (
                    <>
                      <Ionicons name="download-outline" size={18} color={COLORS.maroon} />
                      <Text style={[styles.exportBtnText, { color: COLORS.maroon }]}>
                        Download CSV
                      </Text>
                    </>
                  )}
                </ScaleButton>
              </View>

              {downloadMsg ? <Text style={styles.dlMsg}>{downloadMsg}</Text> : null}
            </FadeInView>

            {/* Top Moving SKUs */}
            <FadeInView delay={110} style={styles.card}>
              <Text style={styles.cardTitle}>Top Moving KBZ SKUs</Text>
              <Text style={styles.cardSub}>Revenue & strip/piece velocity</Text>
              <View style={{ marginTop: 14, gap: 12 }}>
                {analytics.topSkus.map((sku) => {
                  const pct = Math.max(8, Math.round((sku.revenue / maxSkuRev) * 100));
                  return (
                    <View key={sku.productId}>
                      <View style={styles.barHeader}>
                        <Text style={styles.barName}>{sku.name}</Text>
                        <Text style={styles.barVal}>{formatINR(sku.revenue)}</Text>
                      </View>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { width: `${pct}%` }]} />
                      </View>
                      <Text style={styles.barMeta}>
                        {sku.uom === 'pieces'
                          ? `${sku.pieces || sku.units} pieces`
                          : `${sku.strips} strips`}{' '}
                        • {sku.packets} packets
                      </Text>
                    </View>
                  );
                })}
              </View>
            </FadeInView>

            {/* Pack Tier Split */}
            <FadeInView delay={160} style={styles.card}>
              <Text style={styles.cardTitle}>Sales by Pack Tier</Text>
              <View style={styles.mrpGrid}>
                {analytics.mrpBreakdown.map((m) => (
                  <View key={m.tier || m.label} style={styles.mrpBox}>
                    <Text style={styles.mrpBoxTitle}>{m.label}</Text>
                    <Text style={styles.mrpBoxVal}>{formatINR(m.revenue)}</Text>
                  </View>
                ))}
              </View>
            </FadeInView>

            {/* Agency Sign Out Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{user?.shopName}</Text>
              <Text style={styles.cardSub}>
                Zone: {user?.zone} • GSTIN: {user?.gstin}
              </Text>
              <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
                <Ionicons name="log-out-outline" size={18} color={COLORS.crimson} />
                <Text style={styles.logoutText}>Sign Out of Distributor Panel</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 40, maxWidth: 860, width: '100%', alignSelf: 'center' },
  rangeRow: { flexDirection: 'row', gap: 8, paddingBottom: 14 },
  rangePill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  rangePillActive: { backgroundColor: COLORS.maroon, borderColor: COLORS.gold },
  rangeText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSecondary },
  rangeTextActive: { color: COLORS.white },
  loaderBox: { paddingVertical: 60, alignItems: 'center' },
  kpiGrid: { gap: 10, marginBottom: 14 },
  kpiCard: {
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.gold,
    ...SHADOWS.elevated,
  },
  kpiHero: { backgroundColor: COLORS.maroon },
  kpiHeroLabel: { fontSize: 10.5, fontWeight: '800', color: COLORS.goldBright, letterSpacing: 1.3 },
  kpiHeroVal: { fontSize: 28, fontWeight: '900', color: COLORS.white, marginTop: 4 },
  kpiHeroSub: { fontSize: 12, color: '#F6E7B4', marginTop: 4 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiMini: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  kpiMiniLabel: { fontSize: 11.5, color: COLORS.inkMuted, fontWeight: '700' },
  kpiMiniVal: { fontSize: 19, fontWeight: '900', marginTop: 4 },
  kpiMiniSub: { fontSize: 11, color: COLORS.inkSecondary, marginTop: 2 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  cardSub: { fontSize: 12, color: COLORS.inkMuted, marginTop: 2 },
  statusFilterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 12 },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusPillActive: { backgroundColor: COLORS.goldSoft, borderColor: COLORS.gold },
  statusPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSecondary },
  statusPillTextActive: { color: COLORS.maroonDeep },
  exportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  exportBtn: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
  },
  excelBtn: {
    backgroundColor: COLORS.maroon,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  csvBtn: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  exportBtnText: { color: COLORS.white, fontSize: 12.5, fontWeight: '800' },
  dlMsg: { marginTop: 10, fontSize: 12, fontWeight: '700', color: COLORS.emerald },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  barName: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  barVal: { fontSize: 13, fontWeight: '800', color: COLORS.maroon },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: COLORS.maroon, borderRadius: 4 },
  barMeta: { fontSize: 11, color: COLORS.inkMuted, marginTop: 4 },
  mrpGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  mrpBox: {
    flex: 1,
    minWidth: 120,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
  },
  mrpBoxTitle: { fontSize: 12, fontWeight: '800', color: COLORS.maroon },
  mrpBoxVal: { fontSize: 16, fontWeight: '900', color: COLORS.ink, marginTop: 4 },
  logoutBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    backgroundColor: COLORS.crimsonSoft,
    borderRadius: RADIUS.md,
  },
  logoutText: { fontSize: 13.5, fontWeight: '800', color: COLORS.crimson },
});
