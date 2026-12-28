export type UserRole = 'retailer' | 'distributor';

export interface SavedAddress {
  id: string;
  label: string;
  contactName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  email: string;
  role: UserRole;
  ownerName: string;
  shopName: string;
  phone: string;
  gstin: string;
  zone: string;
  assignedDistributorId?: string | null;
  vehicleInfo?: string;
  creditLimit?: number;
  addresses: SavedAddress[];
  createdAt: string;
  stats?: {
    totalOrders: number;
    activeOrders: number;
    totalSpend: number;
    lastOrderDate: string | null;
  };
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

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  bannerTag: string;
  showOnHome: boolean;
  displayOrder: number;
  productCount: number;
}

export interface CartItem {
  product: Product;
  qty: number;
}

export interface OrderItem {
  productId: string;
  skuCode: string;
  name: string;
  packTier?: PackTier;
  mrpPerPacket: number;
  weightGrams: number;
  uom: UomType;
  packetsPerUnit: number;
  unitRate: number;
  qty: number;
  totalPackets: number;
  mrpValue: number;
  lineSubtotal: number;
  imageKey: string;
}

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export interface OrderStatusEvent {
  status: OrderStatus;
  timestamp: string;
  note: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  retailerId: string;
  retailerName: string;
  retailerOwner: string;
  retailerPhone: string;
  retailerGstin: string;
  distributorId: string;
  shippingAddress: SavedAddress;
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
  notes: string;
  status: OrderStatus;
  rejectionReason: string;
  deliveryVehicle: string;
  statusHistory: OrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  type: 'new_order' | 'status_update' | 'order_change';
  title: string;
  message: string;
  orderId: string;
  isRead: boolean;
  createdAt: string;
}

export interface DistributorAnalytics {
  range: string;
  kpis: {
    totalOrders: number;
    pendingCount: number;
    inTransitCount: number;
    deliveredCount: number;
    rejectedCount: number;
    totalRevenue: number;
    deliveredRevenue: number;
    pendingValue: number;
    totalStrips: number;
    totalPieces: number;
    totalPackets: number;
    assignedRetailersCount: number;
  };
  topSkus: Array<{
    productId: string;
    skuCode: string;
    name: string;
    packTier?: PackTier;
    mrpPerPacket: number;
    uom?: UomType;
    units: number;
    strips: number;
    pieces: number;
    packets: number;
    revenue: number;
  }>;
  mrpBreakdown: Array<{
    tier: PackTier;
    label: string;
    revenue: number;
    packets?: number;
  }>;
  topRetailers: Array<{
    retailerId: string;
    retailerName: string;
    ordersCount: number;
    revenue: number;
  }>;
}
