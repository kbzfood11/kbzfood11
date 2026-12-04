import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, useApp } from './src/context/AppContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { RetailerNavigator } from './src/screens/retailer/RetailerNavigator';
import { DistributorNavigator } from './src/screens/distributor/DistributorNavigator';
import { COLORS } from './src/theme/tokens';
import { KBZ_LOGO } from './src/assets/productImages';

const RootRouter: React.FC = () => {
  const { user, isInitializing } = useApp();

  if (isInitializing) {
    return (
      <View style={styles.splash}>
        <Image source={KBZ_LOGO} style={styles.splashLogo} resizeMode="contain" />
        <ActivityIndicator size="large" color={COLORS.maroon} style={{ marginTop: 18 }} />
        <Text style={styles.splashText}>Preparing KBZ Foods Trade Portal...</Text>
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (user.role === 'distributor') {
    return <DistributorNavigator />;
  }

  return <RetailerNavigator />;
};

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppProvider>
        <RootRouter />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splashLogo: {
    width: 190,
    height: 110,
  },
  splashText: {
    marginTop: 12,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkSecondary,
  },
});
