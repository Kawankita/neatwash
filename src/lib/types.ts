export const ORDER_STATUSES = [
  "pending_confirmation",
  "pickup_scheduled",
  "picked_up",
  "weighed",
  "awaiting_payment",
  "in_process",
  "delivering",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const TRACKING_STEPS: OrderStatus[] = [
  "pending_confirmation",
  "pickup_scheduled",
  "picked_up",
  "weighed",
  "in_process",
  "delivering",
  "completed",
];

export type PaymentMethod = "COD" | "QRIS";
export type PaymentStatus = "unpaid" | "paid" | "expired";
export type ServiceCategory = "kiloan" | "satuan" | "ekspres";
export type ServiceUnit = "kg" | "pcs";
export type UserRole = "admin" | "courier";

export interface Service {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  price_per_unit: number;
  unit: ServiceUnit;
  duration_hours: number;
  is_active: boolean;
  is_popular: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone_number: string;
  address: string;
  created_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  provider: "midtrans" | "manual_cod";
  reference_id: string | null;
  qris_url: string | null;
  qr_string?: string | null;
  amount: number;
  status: PaymentStatus;
  paid_at: string | null;
  created_at?: string;
}

export interface AuditLog {
  id: string;
  order_id: string;
  actor_id: string | null;
  actor_name?: string | null;
  action: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_code: string;
  customer_id: string;
  service_id: string;
  pickup_address: string;
  pickup_schedule: string;
  estimated_qty: number;
  actual_qty: number | null;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  notes: string | null;
  created_at: string;
  updated_at?: string;
  customer?: Customer;
  service?: Service;
  payments?: Payment[];
  audit_logs?: AuditLog[];
}

export interface ChatSession {
  id: string;
  phone_number: string;
  messages: ChatMessage[];
  is_active: boolean;
  updated_at: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface OrderFilters {
  search?: string;
  status?: OrderStatus | "all";
  payment?: PaymentMethod | "all";
  paymentStatus?: PaymentStatus | "all";
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DailyRevenuePoint {
  date: string;
  label: string;
  qris: number;
  cod: number;
  total: number;
  orders: number;
}

export interface DashboardStats {
  monthRevenue: number;
  monthRevenueChange: number;
  monthOrders: number;
  todayOrders: number;
  todayOrdersChange: number;
  waitingPickup: number;
  couriersOnDuty: number;
  qrisToday: number;
  qrisTodayChange: number;
  codToday: number;
  codTodayChange: number;
  unpaidCount: number;
  unpaidAmount: number;
  monthQris: number;
  monthCod: number;
  monthUnpaid: number;
  activeChatSessions: number;
  pickupDone: number;
  pickupTarget: number;
  revenueLast7Days: DailyRevenuePoint[];
  statusCounts: Record<OrderStatus, number>;
  recentOrders: Order[];
}

export interface TrackingResult {
  order_code: string;
  order_status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  service_name: string;
  unit: string;
  estimated_qty: number;
  actual_qty: number | null;
  total_amount: number;
  pickup_schedule: string;
  created_at: string;
  steps: { status: OrderStatus; label: string; reached: boolean; at: string | null }[];
}
