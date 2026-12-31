const API_BASE =
  import.meta.env.VITE_API_URL ||
  `http://${typeof window !== 'undefined' ? window.location.hostname || 'localhost' : 'localhost'}:4000/api`;

let onAdminUnauthorized: ((msg: string) => void) | null = null;

export function setAdminUnauthorizedHandler(fn: ((msg: string) => void) | null) {
  onAdminUnauthorized = fn;
}

async function request<T>(
  path: string,
  options: { method?: string; body?: any; token?: string | null } = {}
): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login') && onAdminUnauthorized) {
      onAdminUnauthorized('Session expired. Please sign in again.');
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function resolveProductPhoto(product: { imageUrl?: string; imageKey?: string }) {
  if (product.imageUrl && product.imageUrl.trim()) {
    return product.imageUrl;
  }
  const key = product.imageKey || 'aloo-bhujia';
  return `/assets/products/${key}.jpg`;
}

export const adminApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  getMe: (token: string) => request<{ user: any }>('/auth/me', { token }),

  getOverview: (
    token: string,
    params: {
      range?: string;
      date?: string;
      startDate?: string;
      endDate?: string;
      state?: string;
      status?: string;
    } = {}
  ) => {
    const qs = new URLSearchParams();
    if (params.range) qs.set('range', params.range);
    if (params.date) qs.set('date', params.date);
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    if (params.state && params.state !== 'All') qs.set('state', params.state);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    return request<any>(`/admin/overview?${qs.toString()}`, { token });
  },

  getOrders: (
    token: string,
    params: {
      status?: string;
      state?: string;
      distributorId?: string;
      retailerId?: string;
      search?: string;
      range?: string;
      date?: string;
      startDate?: string;
      endDate?: string;
      sort?: string;
    } = {}
  ) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<{ orders: any[]; availableStates: string[] }>(`/admin/orders?${qs.toString()}`, {
      token,
    });
  },

  reassignRetailerDistributor: (token: string, retailerId: string, distributorId: string) =>
    request<{ retailer: any }>(`/admin/retailers/${retailerId}/assign-distributor`, {
      method: 'PATCH',
      token,
      body: { distributorId },
    }),

  updateRetailer: (token: string, retailerId: string, payload: any) =>
    request<{ retailer: any }>(`/admin/retailers/${retailerId}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  setRetailerStatus: (token: string, retailerId: string, suspended: boolean) =>
    request<{ retailer: any }>(`/admin/retailers/${retailerId}/status`, {
      method: 'PATCH',
      token,
      body: { suspended },
    }),

  deleteRetailer: (token: string, retailerId: string) =>
    request<{ deleted: boolean }>(`/admin/retailers/${retailerId}`, {
      method: 'DELETE',
      token,
    }),

  getCities: (token: string) =>
    request<{ cities: any[] }>('/cities?includeInactive=true', { token }),

  createCity: (token: string, payload: { name: string; state: string; isActive?: boolean }) =>
    request<{ city: any }>('/cities', { method: 'POST', token, body: payload }),

  updateCity: (token: string, id: string, payload: any) =>
    request<{ city: any }>(`/cities/${id}`, { method: 'PUT', token, body: payload }),

  deleteCity: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/cities/${id}`, { method: 'DELETE', token }),

  createDistributor: (token: string, payload: any) =>
    request<{
      distributor: any;
      credentials: { distributorCode: string; password: string };
      linkedRetailersCount: number;
    }>('/admin/distributors', { method: 'POST', token, body: payload }),

  updateDistributor: (token: string, id: string, payload: any) =>
    request<{ distributor: any }>(`/admin/distributors/${id}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  changeDistributorPassword: (token: string, id: string, newPassword: string) =>
    request<{ updated: boolean; distributorCode: string }>(
      `/admin/distributors/${id}/password`,
      { method: 'PATCH', token, body: { newPassword } }
    ),

  deleteDistributor: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/admin/distributors/${id}`, {
      method: 'DELETE',
      token,
    }),

  getSuperAdmins: (token: string) =>
    request<{ admins: any[] }>('/admin/admins', { token }),

  createSuperAdmin: (token: string, payload: { name: string; email: string; password: string }) =>
    request<{ admin: any }>('/admin/admins', { method: 'POST', token, body: payload }),

  deleteSuperAdmin: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/admin/admins/${id}`, { method: 'DELETE', token }),

  getProducts: (token: string) =>
    request<{ products: any[] }>('/products?includeOutOfStock=true', { token }),

  createProduct: (token: string, payload: any) =>
    request<{ product: any }>('/products', { method: 'POST', token, body: payload }),

  updateProduct: (token: string, id: string, payload: any) =>
    request<{ product: any }>(`/products/${id}`, { method: 'PUT', token, body: payload }),

  deleteProduct: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/products/${id}`, { method: 'DELETE', token }),

  uploadProductImage: (token: string, filename: string, dataUrl: string) =>
    request<{ imageUrl: string; path: string }>('/admin/upload-image', {
      method: 'POST',
      token,
      body: { filename, dataUrl },
    }),

  getCategories: (token: string) =>
    request<{ categories: any[] }>('/categories', { token }),

  createCategory: (token: string, payload: any) =>
    request<{ category: any }>('/categories', { method: 'POST', token, body: payload }),

  updateCategory: (token: string, id: string, payload: any) =>
    request<{ category: any }>(`/categories/${id}`, { method: 'PUT', token, body: payload }),

  deleteCategory: (token: string, id: string) =>
    request<{ deleted: boolean }>(`/categories/${id}`, { method: 'DELETE', token }),

  downloadInvoicePdf: async (token: string, orderId: string, orderNumber: string) => {
    const url = `${API_BASE}/orders/${orderId}/invoice?token=${encodeURIComponent(token)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to download PDF invoice');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = `KBZ-Invoice-${orderNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  },

  downloadPanIndiaReport: async (
    token: string,
    format: 'xlsx' | 'csv',
    params: { range?: string; date?: string; startDate?: string; endDate?: string; status?: string; state?: string } = {}
  ) => {
    const qs = new URLSearchParams({ format, token });
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const res = await fetch(`${API_BASE}/admin/reports/export?${qs.toString()}`);
    if (!res.ok) throw new Error('Export failed');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = `KBZ-India-Admin-Report-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  },
};
