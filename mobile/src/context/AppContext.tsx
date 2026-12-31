import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setMobileUnauthorizedHandler } from '../services/api';
import { AppNotification, CartItem, Order, Product, User } from '../types';

const TOKEN_KEY = '@kbz_auth_token';
const CART_KEY = '@kbz_cart_items';
const CART_OWNER_KEY = '@kbz_cart_owner';

interface AppContextValue {
  user: User | null;
  token: string | null;
  isInitializing: boolean;
  sessionMessage: string | null;
  clearSessionMessage: () => void;
  cart: CartItem[];
  notifications: AppNotification[];
  unreadCount: number;
  cartSummary: {
    totalStrips: number;
    totalPieces: number;
    totalPackets: number;
    totalMrpValue: number;
    subtotal: number;
    gstAmount: number;
    grandTotal: number;
    itemCount: number;
  };
  login: (email: string, password: string, expectedRole?: 'retailer' | 'distributor') => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => Promise<void>;
  deleteMyAccount: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUserDirect: (user: User) => void;
  updateCartItem: (product: Product, qty: number) => void;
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
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const persistCart = useCallback(async (nextCart: CartItem[]) => {
    setCart(nextCart);
    try {
      await AsyncStorage.setItem(CART_KEY, JSON.stringify(nextCart));
      if (user?.id) {
        await AsyncStorage.setItem(CART_OWNER_KEY, user.id);
      }
    } catch {}
  }, [user?.id]);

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
        const [savedToken, savedCart, savedOwner] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(CART_KEY),
          AsyncStorage.getItem(CART_OWNER_KEY),
        ]);
        if (savedToken) {
          const { user: fetchedUser } = await api.getMe(savedToken);
          setToken(savedToken);
          setUser(fetchedUser);
          if (savedCart && savedOwner === fetchedUser.id) {
            const parsedCart = JSON.parse(savedCart);
            if (Array.isArray(parsedCart)) {
              setCart(
                parsedCart
                  .map((c: any) => ({
                    product: c.product,
                    qty: Math.max(0, Math.floor(Number(c.qty ?? c.stripQty ?? 0))),
                  }))
                  .filter((c: CartItem) => c.product && c.qty > 0)
              );
            }
          } else {
            await AsyncStorage.removeItem(CART_KEY);
            await AsyncStorage.setItem(CART_OWNER_KEY, fetchedUser.id);
            setCart([]);
          }
        } else {
          await AsyncStorage.removeItem(CART_KEY);
          await AsyncStorage.removeItem(CART_OWNER_KEY);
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

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, CART_KEY, CART_OWNER_KEY]);
    setCart([]);
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    setMobileUnauthorizedHandler((msg) => {
      setSessionMessage(msg || 'Session expired. Please sign in again.');
      logout();
    });
    return () => setMobileUnauthorizedHandler(null);
  }, [logout]);

  const login = async (
    email: string,
    password: string,
    expectedRole?: 'retailer' | 'distributor'
  ) => {
    setSessionMessage(null);
    const res = await api.login(email, password, expectedRole);
    const savedOwner = await AsyncStorage.getItem(CART_OWNER_KEY);
    if (savedOwner !== res.user.id) {
      await AsyncStorage.removeItem(CART_KEY);
      setCart([]);
    }
    await AsyncStorage.setItem(CART_OWNER_KEY, res.user.id);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const register = async (payload: any) => {
    setSessionMessage(null);
    const res = await api.register(payload);
    await AsyncStorage.removeItem(CART_KEY);
    await AsyncStorage.setItem(CART_OWNER_KEY, res.user.id);
    setCart([]);
    await AsyncStorage.setItem(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const deleteMyAccount = async () => {
    if (!token) return;
    await api.deleteAccount(token);
    await logout();
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await api.getMe(token);
    setUser(res.user);
  };

  const updateCartItem = (product: Product, qty: number) => {
    const cleanQty = Math.max(0, Math.floor(qty));
    const next = cart.filter((c) => c.product.id !== product.id);
    if (cleanQty > 0) {
      next.push({ product, qty: cleanQty });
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
      const addQty = Math.max(0, Math.floor(Number(item.qty ?? (item as any).stripQty ?? 0)));
      if (addQty <= 0) continue;
      const existingIdx = next.findIndex((c) => c.product.id === matched.id);
      if (existingIdx >= 0) {
        next[existingIdx] = {
          product: matched,
          qty: next[existingIdx].qty + addQty,
        };
      } else {
        next.push({
          product: matched,
          qty: addQty,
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
    let totalPieces = 0;
    let totalPackets = 0;
    let totalMrpValue = 0;
    let subtotal = 0;

    for (const item of cart) {
      const uom = item.product.uom === 'pieces' ? 'pieces' : 'strips';
      const packetsPerUnit = Number(item.product.packetsPerUnit ?? (uom === 'pieces' ? 1 : 12));
      const rate = Number(
        item.product.retailerRate ?? (item.product as any).retailerRatePerStrip ?? 0
      );
      if (uom === 'pieces') {
        totalPieces += item.qty;
      } else {
        totalStrips += item.qty;
      }
      const pkts = item.qty * packetsPerUnit;
      totalPackets += pkts;
      totalMrpValue += pkts * item.product.mrpPerPacket;
      subtotal += item.qty * rate;
    }
    const gstAmount = 0;
    const grandTotal = subtotal;
    return {
      totalStrips,
      totalPieces,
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
        sessionMessage,
        clearSessionMessage: () => setSessionMessage(null),
        cart,
        notifications,
        unreadCount,
        cartSummary,
        login,
        register,
        logout,
        deleteMyAccount,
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
