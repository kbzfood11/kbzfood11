import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../../theme/tokens';
import { useApp } from '../../context/AppContext';
import { KbzHeader } from '../../components/LuxuryUI';
import { NotificationsModal } from '../NotificationsModal';
import { ContactUsModal } from '../ContactUsModal';
import { DistributorOrdersScreen } from './DistributorOrdersScreen';
import { AssignedRetailersScreen } from './AssignedRetailersScreen';
import { DistributorReportsScreen } from './DistributorReportsScreen';

type DistTab = 'orders' | 'retailers' | 'reports';

export const DistributorNavigator: React.FC = () => {
  const { user, unreadCount } = useApp();
  const [tab, setTab] = useState<DistTab>('orders');
  const [selectedRetailerId, setSelectedRetailerId] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showContact, setShowContact] = useState(false);

  const tabs: Array<{ key: DistTab; label: string; icon: string; badge?: number }> = [
    { key: 'orders', label: 'Orders', icon: 'cube-outline', badge: unreadCount },
    { key: 'retailers', label: 'Retailers', icon: 'people-outline' },
    { key: 'reports', label: 'Reports & Export', icon: 'bar-chart-outline' },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KbzHeader
        roleLabel="DISTRIBUTOR"
        subtitle={`${user?.shopName || 'Distributor'} • ${user?.zone || 'Zone'}`}
        unreadCount={unreadCount}
        onPressContact={() => setShowContact(true)}
        onPressBell={() => setShowNotifs(true)}
      />

      <View style={styles.body}>
        {tab === 'orders' && (
          <DistributorOrdersScreen
            filterRetailerId={selectedRetailerId}
            onClearRetailerFilter={() => setSelectedRetailerId('')}
            onOpenNotifications={() => setShowNotifs(true)}
          />
        )}
        {tab === 'retailers' && (
          <AssignedRetailersScreen
            onViewRetailerOrders={(retId) => {
              setSelectedRetailerId(retId);
              setTab('orders');
            }}
          />
        )}
        {tab === 'reports' && <DistributorReportsScreen />}
      </View>

      <View style={styles.tabBar}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={styles.tabItem}
              onPress={() => setTab(t.key)}
              activeOpacity={0.75}
            >
              <View style={[styles.tabIconWrap, active && styles.tabIconWrapActive]}>
                <Ionicons
                  name={t.icon as any}
                  size={20}
                  color={active ? COLORS.white : COLORS.inkSecondary}
                />
                {t.badge ? (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{t.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <NotificationsModal visible={showNotifs} onClose={() => setShowNotifs(false)} />
      <ContactUsModal visible={showContact} onClose={() => setShowContact(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  body: { flex: 1, backgroundColor: COLORS.bg },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabIconWrap: {
    width: 46,
    height: 30,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrapActive: {
    backgroundColor: COLORS.maroon,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.goldBright,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: { fontSize: 9.5, fontWeight: '900', color: COLORS.maroonDeep },
  tabLabel: { fontSize: 11, fontWeight: '600', color: COLORS.inkMuted },
  tabLabelActive: { color: COLORS.maroon, fontWeight: '800' },
});
