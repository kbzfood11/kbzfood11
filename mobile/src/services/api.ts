import { Platform } from 'react-native';

function resolveBaseUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000/api';
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:4000/api`;
  }
  return 'http://localhost:4000/api';
}

export const API_BASE_URL = resolveBaseUrl();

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
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  register: (payload: any) =>
    request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: payload,
    }),

  getMe: (token: string) => request<{ user: any }>('/auth/me', { token }),

  updateProfile: (token: string, payload: any) =>
    request<{ user: any }>('/auth/profile', { method: 'PUT', token, body: payload }),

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

  getProducts: (token: string, params?: { search?: string; category?: string; mrp?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    if (params?.mrp && params.mrp !== 'All') qs.set('mrp', params.mrp);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ products: any[] }>(`/products${suffix}`, { token });
  },

  placeOrder: (token: string, payload: any) =>
    request<{ order: any }>('/orders', { method: 'POST', token, body: payload }),

  getOrders: (token: string, status = 'all', retailerId = '') => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (retailerId) qs.set('retailerId', retailerId);
    return request<{ orders: any[] }>(`/orders?${qs.toString()}`, { token });
  },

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

  getDistributorAnalytics: (token: string, range = '30d') =>
    request<any>(`/distributor/analytics?range=${range}`, { token }),

  getNotifications: (token: string) =>
    request<{ notifications: any[]; unreadCount: number }>('/notifications', { token }),

  markNotificationRead: (token: string, id: string) =>
    request<{ notification: any }>(`/notifications/${id}/read`, { method: 'PATCH', token }),

  markAllNotificationsRead: (token: string) =>
    request<{ updated: number }>('/notifications/read-all', { method: 'PATCH', token }),

  getReportDownloadUrl: (token: string, format: 'csv' | 'xlsx', range = 'all', status = 'all') =>
    `${API_BASE_URL}/reports/export?format=${format}&range=${range}&status=${status}&token=${encodeURIComponent(token)}`,
};
