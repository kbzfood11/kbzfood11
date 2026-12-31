import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { adminApi, setAdminUnauthorizedHandler } from './api';
import { AdminOverview, AdminUser, City, Product } from './types';
import { AdminDateFilter } from './components/DateFilterStrip';
import { OverviewAnalyticsPage } from './pages/OverviewAnalyticsPage';
import { PanIndiaOrdersPage } from './pages/PanIndiaOrdersPage';
import { DistributorsRetailersPage } from './pages/DistributorsRetailersPage';
import { ProductsManagerPage } from './pages/ProductsManagerPage';
import { CitiesManagerPage } from './pages/CitiesManagerPage';
import { SalesReportsPage } from './pages/SalesReportsPage';
import { SuperAdminsPage } from './pages/SuperAdminsPage';

const TOKEN_KEY = 'kbz_super_admin_token';

type NavTab = 'overview' | 'orders' | 'network' | 'cities' | 'products' | 'reports' | 'admins';

export function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [dateFilter, setDateFilter] = useState<AdminDateFilter>({
    range: 'all',
    date: '',
    startDate: '',
    endDate: '',
  });
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    setAdminUnauthorizedHandler((msg) => {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
      setOverview(null);
      setAuthError(msg || 'Session expired. Please sign in again.');
    });
    return () => setAdminUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (!token) {
      setAuthChecking(false);
      return;
    }
    adminApi
      .getMe(token)
      .then((res) => {
        if (res.user?.role !== 'super_admin') {
          throw new Error('Super Admin privileges required.');
        }
        setUser(res.user);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, [token]);

  const loadAllData = useCallback(async () => {
    if (!token || !user) return;
    setLoadingData(true);
    try {
      const [ovRes, prodRes, cityRes] = await Promise.all([
        adminApi.getOverview(token, {
          range: dateFilter.range,
          date: dateFilter.range === 'specific' ? dateFilter.date : '',
          startDate: dateFilter.range === 'custom' ? dateFilter.startDate : '',
          endDate: dateFilter.range === 'custom' ? dateFilter.endDate : '',
        }),
        adminApi.getProducts(token),
        adminApi.getCities(token),
      ]);
      setOverview(ovRes);
      setProducts(prodRes.products);
      setCities(cityRes.cities || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingData(false);
    }
  }, [token, user, dateFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSigningIn(true);
    setAuthError('');
    try {
      const res = await adminApi.login(email.trim(), password);
      if (res.user?.role !== 'super_admin') {
        throw new Error('This portal is restricted to KBZ Super Admin accounts.');
      }
      localStorage.setItem(TOKEN_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
    } catch (err: any) {
      setAuthError(err.message || 'Sign in failed');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setOverview(null);
  };

  if (authChecking) {
    return (
      <div className="auth-shell">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div className="auth-logo-wrap">
            <img src="/assets/kbz-logo.png" alt="KBZ Foods" />
          </div>
          <p style={{ color: '#5C4F4B', fontWeight: 700 }}>Verifying Executive Session...</p>
        </div>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className="auth-shell">
        <div className="auth-card fade-in">
          <div className="auth-logo-wrap">
            <img src="/assets/kbz-logo.png" alt="KBZ Foods" />
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2.2, color: '#6B0F1A' }}>
              EXECUTIVE SUPER ADMIN PORTAL
            </div>
            <div className="gold-rule" />
            <p style={{ fontSize: 13, color: '#5C4F4B', margin: '0 0 22px' }}>
              Pan-India Orders, Catalog Merchandising, Distributor & Retailer Analytics
            </p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'grid', gap: 14 }}>
            <div>
              <label className="field-label">Corporate Admin Email</label>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Password</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {authError && (
              <div style={{ color: '#B82835', fontSize: 12.5, fontWeight: 700 }}>{authError}</div>
            )}

            <button className="btn btn-primary" style={{ padding: '12px 18px', fontSize: 14 }} disabled={signingIn}>
              <ShieldCheck size={17} /> {signingIn ? 'Signing In...' : 'Enter Super Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: Array<{ key: NavTab; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Overview & KPIs', icon: <LayoutDashboard size={18} /> },
    { key: 'orders', label: 'All India Orders', icon: <ShoppingBag size={18} /> },
    { key: 'network', label: 'Distributors & Retailers', icon: <Users size={18} /> },
    { key: 'cities', label: 'Service Cities', icon: <MapPin size={18} /> },
    { key: 'products', label: 'Products (SKUs)', icon: <Package size={18} /> },
    { key: 'reports', label: 'Sales Analytics & Reports', icon: <BarChart3 size={18} /> },
    { key: 'admins', label: 'Super Admins', icon: <ShieldCheck size={18} /> },
  ];

  const pageTitles: Record<NavTab, string> = {
    overview: 'Executive Overview',
    orders: 'All Orders Across India',
    network: 'Distributors & Retailers Leaderboard',
    cities: 'Service Cities & Territory Controls',
    products: 'Products & SKU Pricing',
    reports: 'Sales Analytics & Reports',
    admins: 'Super Admin Users & Access',
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo-box">
            <img src="/assets/kbz-logo.png" alt="KBZ Foods" />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: 1.1 }}>KBZ FOODS</div>
            <div style={{ fontSize: 10.5, color: '#F6E7B4', fontWeight: 700, letterSpacing: 0.7 }}>
              SUPER ADMIN HQ
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              className={`nav-item ${activeTab === item.key ? 'active' : ''}`}
              onClick={() => setActiveTab(item.key)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700 }}>{user.shopName}</div>
          <div style={{ fontSize: 11, color: '#EFE2DF', marginBottom: 10 }}>{user.email}</div>
          <button
            className="nav-item"
            style={{ background: 'rgba(0,0,0,0.2)', color: '#F6E7B4' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <h1 className="serif" style={{ margin: 0, fontSize: 22, color: '#1E1513' }}>
              {pageTitles[activeTab]}
            </h1>
            <div style={{ fontSize: 12, color: '#8E807B', marginTop: 2 }}>
              KBZ Foods India Pvt. Ltd. • Pan-India B2B Namkeen Control Plane
            </div>
          </div>

          <button className="btn btn-gold" onClick={loadAllData} disabled={loadingData}>
            <RefreshCw size={15} /> {loadingData ? 'Refreshing...' : 'Refresh Data'}
          </button>
        </header>

        <div className="page-content">
          {activeTab === 'overview' && (
            <OverviewAnalyticsPage
              overview={overview}
              loading={loadingData}
              dateFilter={dateFilter}
              onChangeDateFilter={setDateFilter}
              onNavigate={(t) => setActiveTab(t as NavTab)}
            />
          )}
          {activeTab === 'orders' && <PanIndiaOrdersPage token={token} />}
          {activeTab === 'network' && (
            <DistributorsRetailersPage
              token={token}
              distributors={overview?.distributorMetrics || []}
              retailers={overview?.retailerLeaderboard || []}
              cities={cities}
              onRefresh={loadAllData}
            />
          )}
          {activeTab === 'cities' && (
            <CitiesManagerPage
              token={token}
              cities={cities}
              overview={overview}
              onRefresh={loadAllData}
            />
          )}
          {activeTab === 'products' && (
            <ProductsManagerPage
              token={token}
              products={products}
              onRefresh={loadAllData}
            />
          )}
          {activeTab === 'reports' && (
            <SalesReportsPage
              token={token}
              overview={overview}
              dateFilter={dateFilter}
              onChangeDateFilter={setDateFilter}
            />
          )}
          {activeTab === 'admins' && (
            <SuperAdminsPage token={token} currentUserId={user.id} />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
