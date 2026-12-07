export interface AdminUser {
  id: string;
  email: string;
  role: 'super_admin' | 'distributor' | 'retailer';
  ownerName: string;
  shopName: string;
  phone: string;
  gstin: string;
  zone: string;
}

export interface Product {
  id: string;
  skuCode: string;
  name: string;
  subtitle: string;
  category: string;
  mrpPerPacket: number;
  weightGrams: number;
  packetsPerStrip: number;
  stripsPerCarton: number;
  retailerRatePerStrip: number;
  retailerRatePerCarton: number;
  gstPercent: number;
  hsnCode: string;
  badge: string;
  tags?: string[];
  imageKey: string;
  imageUrl?: string;
  spiceLevel: string;
  shelfLifeMonths: number;
  inStock: boolean;
  description: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  bannerTag: string;
  showOnHome: boolean;
  displayOrder: number;
  productCount: number;
  productIds: string[];
}

export interface OrderItem {
  productId: string;
  skuCode: string;
  name: string;
  mrpPerPacket: number;
  stripQty: number;
  cartonQty: number;
  totalPackets: number;
  lineSubtotal: number;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  retailerOwner: string;
  retailerPhone: string;
  retailerGstin: string;
  distributorId: string;
  distributorName: string;
  state: string;
  shippingAddress: {
    label: string;
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    pincode: string;
  };
  items: OrderItem[];
  totalStrips: number;
  totalCartons: number;
  totalPackets: number;
  totalMrpValue: number;
  subtotal: number;
  gstAmount: number;
  grandTotal: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

export interface DistributorMetric {
  id: string;
  shopName: string;
  ownerName: string;
  email: string;
  phone: string;
  zone: string;
  state: string;
  gstin: string;
  vehicleInfo: string;
  totalOrders: number;
  acceptedCount: number;
  deliveredCount: number;
  rejectedCount: number;
  pendingCount: number;
  acceptanceRate: number;
  fulfillmentRate: number;
  totalRevenue: number;
  deliveredRevenue: number;
  assignedRetailersCount: number;
}

export interface RetailerLeaderboardItem {
  rank: number;
  id: string;
  shopName: string;
  ownerName: string;
  email: string;
  phone: string;
  gstin: string;
  zone: string;
  state: string;
  city: string;
  creditLimit: number;
  assignedDistributorId: string;
  assignedDistributorName: string;
  totalOrders: number;
  deliveredOrders: number;
  activeOrders: number;
  totalRevenue: number;
  totalPackets: number;
  avgOrderValue: number;
  lastOrderDate: string | null;
  addressesCount: number;
}

export interface AdminOverview {
  range: string;
  kpis: {
    totalOrders: number;
    deliveredOrders: number;
    pendingOrders: number;
    inTransitOrders: number;
    rejectedOrders: number;
    cancelledOrders: number;
    totalRevenue: number;
    deliveredRevenue: number;
    taxableSubtotal: number;
    gstCollected: number;
    totalMrpValue: number;
    avgOrderValue: number;
    totalStrips: number;
    totalCartons: number;
    totalPackets: number;
    totalDistributors: number;
    totalRetailers: number;
    totalProducts: number;
    totalCategories: number;
    overallAcceptanceRate: number;
  };
  stateBreakdown: Array<{
    state: string;
    ordersCount: number;
    revenue: number;
    packets: number;
    strips: number;
    cartons: number;
    retailersCount: number;
  }>;
  cityBreakdown: Array<{
    city: string;
    state: string;
    ordersCount: number;
    revenue: number;
    packets: number;
  }>;
  bestSellingSkus: Array<{
    productId: string;
    skuCode: string;
    name: string;
    category: string;
    mrpPerPacket: number;
    strips: number;
    cartons: number;
    packets: number;
    revenue: number;
    ordersCount: number;
  }>;
  mrpBreakdown: Array<{
    mrp: number;
    label: string;
    revenue: number;
    packets: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    revenue: number;
  }>;
  dailyTrend: Array<{
    date: string;
    label: string;
    revenue: number;
    orders: number;
  }>;
  distributorMetrics: DistributorMetric[];
  retailerLeaderboard: RetailerLeaderboardItem[];
}
