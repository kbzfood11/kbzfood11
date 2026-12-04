import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';
import { AppNotification, CartItem, Order, Product, User } from '../types';

const TOKEN_KEY = '@kbz_auth_token';
const CART_KEY = '@kbz_cart_items';

interface AppContextValue {
  user: User | null;
  token: string | null;
  isInitializing: boolean;
  cart: CartItem[];
  notifications: AppNotification[];
  unreadCount: number;
  cartSummary: {
    totalStrips: number;
    totalCartons: number;
    totalPackets: number;
    totalMrpValue: number;
    subtotal: number;
    gstAmount: number;
    grandTotal: number;
    itemCount: number;
  };
  login: (email: string, password: string) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUserDirect: (user: User) => void;
  updateCartItem: (product: Product, stripQty: number, cartonQty: number) => void;
  clearCart: () => void;
  reorderFromPastOrder: (order: Order, products: Product[]) => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const persistCart = useCallback(async (nextCart: CartItem[]) => {
    setCart(nextCart);
    try {
      await AsyncStorage.setItem(CART_KEY, JSON.stringify(nextCart));
    } catch {}
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.getNotifications(token);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {}
  }, [token]);

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedCart] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(CART_KEY),
        ]);
        if (savedCart) {
          setCart(JSON.parse(savedCart));
        }
        if (savedToken) {
          const { user: fetchedUser } = await api.getMe(savedToken);
          setToken(savedToken);
          setUser(fetchedUser);
        }
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
      } finally {
        setIsInitializing(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    refreshNotifications();
    const timer = setInterval(refreshNotifications, 12000);
    return () => clearInterval(timer);
  }, [token, refreshNotifications]);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const register = async (payload: any) => {
    const res = await api.register(payload);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await api.getMe(token);
    setUser(res.user);
  };

  const updateCartItem = (product: Product, stripQty: number, cartonQty: number) => {
    const cleanStrip = Math.max(0, Math.floor(stripQty));
    const cleanCarton = Math.max(0, Math.floor(cartonQty));
    const next = cart.filter((c) => c.product.id !== product.id);
    if (cleanStrip > 0 || cleanCarton > 0) {
      next.push({ product, stripQty: cleanStrip, cartonQty: cleanCarton });
    }
    persistCart(next);
  };

  const clearCart = () => {
    persistCart([]);
  };

  const reorderFromPastOrder = (order: Order, products: Product[]) => {
    const productMap = Object.fromEntries(products.map((p) => [p.id, p]));
    const next: CartItem[] = [...cart];
    for (const item of order.items) {
      const matched = productMap[item.productId];
      if (!matched) continue;
      const existingIdx = next.findIndex((c) => c.product.id === matched.id);
      if (existingIdx >= 0) {
        next[existingIdx] = {
          product: matched,
          stripQty: next[existingIdx].stripQty + item.stripQty,
          cartonQty: next[existingIdx].cartonQty + item.cartonQty,
        };
      } else {
        next.push({
          product: matched,
          stripQty: item.stripQty,
          cartonQty: item.cartonQty,
        });
      }
    }
    persistCart(next);
  };

  const markNotificationRead = async (id: string) => {
    if (!token) return;
    await api.markNotificationRead(token, id);
    await refreshNotifications();
  };

  const markAllNotificationsRead = async () => {
    if (!token) return;
    await api.markAllNotificationsRead(token);
    await refreshNotifications();
  };

  const cartSummary = React.useMemo(() => {
    let totalStrips = 0;
    let totalCartons = 0;
    let totalPackets = 0;
    let totalMrpValue = 0;
    let subtotal = 0;

    for (const item of cart) {
      totalStrips += item.stripQty;
      totalCartons += item.cartonQty;
      const pkts =
        item.stripQty * item.product.packetsPerStrip +
        item.cartonQty * item.product.stripsPerCarton * item.product.packetsPerStrip;
      totalPackets += pkts;
      totalMrpValue += pkts * item.product.mrpPerPacket;
      subtotal +=
        item.stripQty * item.product.retailerRatePerStrip +
        item.cartonQty * item.product.retailerRatePerCarton;
    }
    const gstAmount = Math.round(subtotal * 0.12);
    const grandTotal = subtotal + gstAmount;
    return {
      totalStrips,
      totalCartons,
      totalPackets,
      totalMrpValue,
      subtotal,
      gstAmount,
      grandTotal,
      itemCount: cart.length,
    };
  }, [cart]);

  return (
    <AppContext.Provider
      value={{
        user,
        token,
        isInitializing,
        cart,
        notifications,
        unreadCount,
        cartSummary,
        login,
        register,
        logout,
        refreshUser,
        setUserDirect: setUser,
        updateCartItem,
        clearCart,
        reorderFromPastOrder,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
