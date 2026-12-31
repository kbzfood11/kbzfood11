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

export type UomType = 'strips' | 'pieces';
export type PackTier = '₹5 Pack' | '₹10 Pack' | 'Family Pack' | 'Sweets';

export interface Product {
  id: string;
  skuCode: string;
  name: string;
  subtitle: string;
  category: string;
  packTier: PackTier;
  mrpPerPacket: number;
  weightGrams: number;
  uom: UomType;
  packetsPerUnit: number;
  retailerRate: number;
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

export interface City {
  id: string;
  name: string;
  state: string;
  isActive: boolean;
  createdAt?: string;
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
  packTier?: PackTier;
  mrpPerPacket: number;
  uom: UomType;
  packetsPerUnit: number;
  qty: number;
  unitRate: number;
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
  totalPieces: number;
  totalPackets: number;
  totalMrpValue: number;
  subtotal: number;
  gstAmount: number;
  gstIncluded?: boolean;
  grandTotal: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

export interface DistributorMetric {
  id: string;
  distributorCode: string;
  shopName: string;
  ownerName: string;
  email: string;
  phone: string;
  zone: string;
  assignedCity: string;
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

export interface DistributorCityReportRow {
  city: string;
  state: string;
  distributorId: string;
  distributorCode: string;
  distributorName: string;
  ownerName: string;
  phone: string;
  ordersCount: number;
  deliveredCount: number;
  acceptanceRate: number;
  fulfillmentRate: number;
  revenue: number;
  retailersCount: number;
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
  creditLimit?: number;
  isSuspended?: boolean;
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
    totalMrpValue: number;
    avgOrderValue: number;
    totalStrips: number;
    totalPieces: number;
    totalPackets: number;
    totalDistributors: number;
    totalRetailers: number;
    totalProducts: number;
    totalCategories: number;
    totalCities?: number;
    overallAcceptanceRate: number;
  };
  stateBreakdown: Array<{
    state: string;
    ordersCount: number;
    revenue: number;
    packets: number;
    strips: number;
    pieces: number;
    retailersCount: number;
  }>;
  cityBreakdown: Array<{
    city: string;
    state: string;
    ordersCount: number;
    revenue: number;
    packets: number;
    distributorsCount?: number;
    retailersCount?: number;
  }>;
  distributorCityReport?: DistributorCityReportRow[];
  bestSellingSkus: Array<{
    productId: string;
    skuCode: string;
    name: string;
    category: string;
    packTier?: PackTier;
    mrpPerPacket: number;
    uom?: UomType;
    units: number;
    strips: number;
    pieces: number;
    packets: number;
    revenue: number;
    ordersCount: number;
  }>;
  mrpBreakdown: Array<{
    tier: PackTier;
    label: string;
    revenue: number;
    packets: number;
    ordersCount?: number;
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
