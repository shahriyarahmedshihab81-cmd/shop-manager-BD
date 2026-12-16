import type { Timestamp, FieldValue } from 'firebase/firestore';

export type FirestoreDate = Timestamp | FieldValue | Date | string | null;

interface BaseDoc {
  id: string;
  storeId: string;
  createdAt?: FirestoreDate | any;
  updatedAt?: FirestoreDate | any;
  isDemo?: boolean;
}

export type PlanId = 'free_trial' | 'starter' | 'growth' | 'business' | 'enterprise';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'merchant' | 'admin' | 'super_admin' | string;
  activeStoreId?: string;
  avatarUrl?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface Store {
  id: string;
  ownerUid: string;
  name: string;
  slug: string;
  phone: string;
  email: string;
  address: string;
  logoUrl?: string;
  orderPrefix: string;
  nextOrderNumber: number;
  plan: PlanId;
  subscriptionStatus: 'trial' | 'active' | 'past_due' | 'cancelled' | 'suspended' | string;
  planExpiresAt?: any;
  deliveryInsideDhaka: number;
  deliverySuburbs: number;
  deliveryOutsideDhaka: number;
  storefrontEnabled: boolean;
  storefrontTheme: string;
  storefrontTagline: string;
  demoSeeded: boolean;
  smsCredits: number;
  callCredits: number;
  aiCredits: number;
  walletBalance: number;
  autoCallEnabled: boolean;
  autoCallStartHour: number;
  autoCallEndHour: number;
  autoCallScript: string;
  facebookPageUrl?: string;
  websiteUrl?: string;
  tradeLicense?: string;
  createdAt?: any;
  updatedAt?: any;
  [key: string]: any;
}

export type MemberRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'order_agent'
  | 'delivery_manager'
  | 'accountant'
  | 'inventory_manager'
  | 'support_agent';

export interface StoreMember {
  id: string;
  uid: string;
  storeId: string;
  name: string;
  email?: string;
  phone?: string;
  role: MemberRole;
  salary?: number;
  status: 'active' | 'invited' | 'inactive' | 'suspended';
  attendanceToday?: 'present' | 'absent' | 'late' | 'leave';
  canViewFinancials: boolean;
  canManageOrders: boolean;
  canManageInventory: boolean;
  canManageCourier: boolean;
  canManageTeam: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface Product extends BaseDoc {
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  description?: string;
  imageUrl?: string;
  purchasePrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockAlert: number;
  size?: string;
  color?: string;
  weightGrams?: number;
  isPublished?: boolean;
}

export interface InventoryTransaction extends BaseDoc {
  productId: string;
  productName: string;
  type: 'stock_in' | 'stock_out' | 'order_deduction' | 'return_restock' | 'pos_sale' | 'adjustment' | 'damage';
  quantityChange: number;
  note: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  purchasePrice?: number;
  total: number;
  imageUrl?: string;
  size?: string;
  color?: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'On Hold'
  | 'Processing'
  | 'Packed'
  | 'Ready to Ship'
  | 'Booked'
  | 'Picked Up'
  | 'In Transit'
  | 'Partial Delivery'
  | 'Delivered'
  | 'Returned'
  | 'Lost'
  | 'Cancelled';

export type OrderSource = 'facebook' | 'messenger' | 'whatsapp' | 'instagram' | 'website' | 'phone' | 'pos' | 'tiktok' | 'other';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket' | 'card' | 'bank' | 'cash';

export type CourierName = 'Steadfast' | 'Pathao' | 'RedX' | 'Paperfly' | 'CarryBee';

export interface CallAttemptLog {
  timestamp: string;
  outcome: 'confirmed' | 'cancelled' | 'no_answer' | 'busy' | 'switched_off' | 'callback' | 'wrong_number' | string;
  note?: string;
  agentName?: string;
}

export interface Order extends BaseDoc {
  orderNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  altPhone?: string;
  address: string;
  district?: string;
  upazila?: string;
  source: OrderSource;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  advancePaid: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  courierName?: CourierName;
  trackingCode?: string;
  fraudScore?: number;
  riskLevel?: 'Low Risk' | 'Medium Risk' | 'High Risk';
  callAttempts?: number;
  callHistory?: CallAttemptLog[];
  stockDeducted?: boolean;
  notes?: string;
  internalNote?: string;
  tags?: string[];
}

export interface Customer extends BaseDoc {
  name: string;
  phone: string;
  email?: string;
  address: string;
  district?: string;
  upazila?: string;
  totalOrders: number;
  deliveredOrders: number;
  returnedOrders: number;
  cancelledOrders: number;
  totalSpent: number;
  tags: string[];
  notes?: string;
  isBlocked?: boolean;
}

export interface CourierParcel extends BaseDoc {
  orderId: string;
  orderNumber: string;
  courier: CourierName;
  trackingCode: string;
  recipientName: string;
  recipientPhone: string;
  expectedCod: number;
  receivedCod: number;
  courierCharge: number;
  status: OrderStatus | string;
  reconciliationStatus: 'pending' | 'matched' | 'short' | 'excess' | string;
  mode?: 'demo' | 'live' | string;
}

export interface FinancialTransaction extends BaseDoc {
  type: 'income' | 'expense' | 'cod_settlement';
  category: string;
  amount: number;
  description: string;
  referenceId?: string;
  date: string;
  paymentMethod?: string;
}

export interface Conversation extends BaseDoc {
  channel: 'messenger' | 'whatsapp' | 'instagram' | 'website' | 'sms' | string;
  customerName: string;
  customerPhone?: string;
  lastMessage: string;
  unreadCount: number;
  status: 'open' | 'pending' | 'resolved' | 'closed' | string;
  assignedAgent?: string;
  tags?: string[];
}

export interface InboxMessage extends BaseDoc {
  sender: 'customer' | 'agent' | 'ai' | 'system' | string;
  senderName: string;
  text: string;
  timestampLabel?: string;
}

export interface Campaign extends BaseDoc {
  name: string;
  type?: 'sms' | 'facebook' | 'coupon' | 'email' | string;
  channel?: string;
  status: 'draft' | 'scheduled' | 'running' | 'active' | 'sent' | 'completed' | 'paused' | string;
  message?: string;
  audience?: string;
  recipients?: number;
  budget?: number;
  spent?: number;
  couponCode?: string;
  discountPercent?: number;
  [key: string]: any;
}

export interface PosSale extends BaseDoc {
  invoiceNumber: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  tax?: number;
  total: number;
  paymentMethod: PaymentMethod | string;
  paidAmount: number;
  dueAmount: number;
  status?: string;
  customerName?: string;
  customerPhone?: string;
  cashierName?: string;
  [key: string]: any;
}

export interface ApiKeyRecord extends BaseDoc {
  name: string;
  keyPrefix?: string;
  key?: string;
  status?: 'active' | 'revoked' | string;
  lastUsedAt?: any;
  [key: string]: any;
}

export interface WebhookRecord extends BaseDoc {
  url: string;
  events: string[];
  status?: 'active' | 'paused' | 'disabled' | string;
  secret?: string;
  [key: string]: any;
}

export interface AuditLog {
  id: string;
  storeId: string;
  actorUid: string;
  actorName: string;
  action: string;
  target: string;
  details?: string;
  createdAt?: any;
}

export interface SupportTicket {
  id: string;
  storeId: string;
  storeName?: string;
  createdByUid?: string;
  createdByName?: string;
  subject: string;
  message: string;
  category?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent' | string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed' | string;
  adminReply?: string;
  createdAt?: any;
  updatedAt?: any;
  [key: string]: any;
}
