import { Platform } from 'react-native';
import Constants from 'expo-constants';

function resolveBaseUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:4000/api`;
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const lanHost = hostUri.split(':')[0];
    if (lanHost) {
      return `http://${lanHost}:4000/api`;
    }
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000/api';
  }
  return 'http://localhost:4000/api';
}

export const API_BASE_URL = resolveBaseUrl();

let onUnauthorizedCallback: ((msg: string) => void) | null = null;

export function setMobileUnauthorizedHandler(fn: ((msg: string) => void) | null) {
  onUnauthorizedCallback = fn;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: any;
    token?: string | null;
  } = {}
): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login') && onUnauthorizedCallback) {
      onUnauthorizedCallback('Session expired. Please sign in again.');
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getCities: () =>
    request<{ cities: Array<{ id: string; name: string; state: string }> }>('/cities'),

  login: (email: string, password: string, expectedRole?: 'retailer' | 'distributor') =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: { email, password, ...(expectedRole ? { expectedRole } : {}) },
    }),

  register: (payload: any) =>
    request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: payload,
    }),

  getMe: (token: string) => request<{ user: any }>('/auth/me', { token }),

  updateProfile: (token: string, payload: any) =>
    request<{ user: any }>('/auth/profile', { method: 'PUT', token, body: payload }),

  deleteAccount: (token: string) =>
    request<{ deleted: boolean }>('/auth/account', { method: 'DELETE', token }),

  addAddress: (token: string, payload: any) =>
    request<{ address: any; user: any }>('/auth/addresses', { method: 'POST', token, body: payload }),

  updateAddress: (token: string, addressId: string, payload: any) =>
    request<{ address: any; user: any }>(`/auth/addresses/${addressId}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  deleteAddress: (token: string, addressId: string) =>
    request<{ user: any }>(`/auth/addresses/${addressId}`, { method: 'DELETE', token }),

  getProducts: (
    token: string,
    params?: { search?: string; category?: string; packTier?: string }
  ) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    if (params?.packTier && params.packTier !== 'All') qs.set('packTier', params.packTier);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ products: any[] }>(`/products${suffix}`, { token });
  },

  getCategories: (token: string, homeOnly = true) =>
    request<{ categories: any[] }>(`/categories?homeOnly=${homeOnly ? 'true' : 'false'}`, { token }),

  placeOrder: (token: string, payload: any) =>
    request<{ order: any }>('/orders', { method: 'POST', token, body: payload }),

  getOrders: (
    token: string,
    status = 'all',
    retailerId = '',
    filters?: { date?: string; startDate?: string; endDate?: string; sort?: string }
  ) => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (retailerId) qs.set('retailerId', retailerId);
    if (filters?.date) qs.set('date', filters.date);
    if (filters?.startDate) qs.set('startDate', filters.startDate);
    if (filters?.endDate) qs.set('endDate', filters.endDate);
    if (filters?.sort) qs.set('sort', filters.sort);
    return request<{ orders: any[] }>(`/orders?${qs.toString()}`, { token });
  },

  getOrderInvoicePdfUrl: (token: string, orderId: string) =>
    `${API_BASE_URL}/orders/${orderId}/invoice?token=${encodeURIComponent(token)}`,

  updateOrderStatus: (
    token: string,
    orderId: string,
    payload: { status: string; note?: string; rejectionReason?: string; deliveryVehicle?: string }
  ) =>
    request<{ order: any }>(`/orders/${orderId}/status`, {
      method: 'PATCH',
      token,
      body: payload,
    }),

  cancelOrder: (token: string, orderId: string, reason?: string) =>
    request<{ order: any }>(`/orders/${orderId}/cancel`, {
      method: 'PATCH',
      token,
      body: { reason },
    }),

  getAssignedRetailers: (token: string) =>
    request<{ retailers: any[] }>('/distributor/retailers', { token }),

  getDistributorAnalytics: (
    token: string,
    params: { range?: string; date?: string; startDate?: string; endDate?: string } | string = '30d'
  ) => {
    const opts = typeof params === 'string' ? { range: params } : params;
    const qs = new URLSearchParams();
    if (opts.range) qs.set('range', opts.range);
    if (opts.date) qs.set('date', opts.date);
    if (opts.startDate) qs.set('startDate', opts.startDate);
    if (opts.endDate) qs.set('endDate', opts.endDate);
    return request<any>(`/distributor/analytics?${qs.toString()}`, { token });
  },

  getNotifications: (token: string) =>
    request<{ notifications: any[]; unreadCount: number }>('/notifications', { token }),

  markNotificationRead: (token: string, id: string) =>
    request<{ notification: any }>(`/notifications/${id}/read`, { method: 'PATCH', token }),

  markAllNotificationsRead: (token: string) =>
    request<{ updated: number }>('/notifications/read-all', { method: 'PATCH', token }),

  getReportDownloadUrl: (
    token: string,
    format: 'csv' | 'xlsx',
    range = 'all',
    status = 'all',
    dateParams?: { date?: string; startDate?: string; endDate?: string }
  ) => {
    const qs = new URLSearchParams({
      format,
      range,
      status,
      token,
    });
    if (dateParams?.date) qs.set('date', dateParams.date);
    if (dateParams?.startDate) qs.set('startDate', dateParams.startDate);
    if (dateParams?.endDate) qs.set('endDate', dateParams.endDate);
    return `${API_BASE_URL}/reports/export?${qs.toString()}`;
  },
};
