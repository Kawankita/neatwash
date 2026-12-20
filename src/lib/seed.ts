import type {
  AuditLog,
  ChatSession,
  Customer,
  Order,
  OrderStatus,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Service,
} from "@/lib/types";
import { toWibDateKey } from "@/lib/utils";

export interface DatabaseShape {
  profiles: {
    id: string;
    full_name: string;
    email: string;
    role: "admin" | "courier";
    created_at: string;
  }[];
  services: Service[];
  customers: Customer[];
  orders: Order[];
  payments: Payment[];
  audit_logs: AuditLog[];
  chat_sessions: ChatSession[];
  meta: {
    seeded_at: string;
  };
}

function wibDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "01";
  return { year: Number(get("year")), month: Number(get("month")), day: Number(get("day")) };
}

/** Returns an ISO timestamp for a WIB wall-clock time on the day offset from today. */
function atWib(dayOffset: number, hour: number, minute = 0): Date {
  const now = new Date();
  const { year, month, day } = wibDateParts(now);
  return new Date(Date.UTC(year, month - 1, day + dayOffset, hour - 7, minute, 0));
}

function orderCode(date: Date, sequence: number): string {
  const { year, month } = wibDateParts(date);
  return `LND-${year}${String(month).padStart(2, "0")}-${String(sequence).padStart(3, "0")}`;
}

export function createSeedData(): DatabaseShape {
  const now = new Date();
  const seededAt = now.toISOString();

  const services: Service[] = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      name: "Cuci Kering Lipat",
      description:
        "Dicuci bersih, dikeringkan, lalu dilipat rapi. Pilihan favorit untuk kebutuhan harian keluarga.",
      category: "kiloan",
      price_per_unit: 10000,
      unit: "kg",
      duration_hours: 48,
      is_active: true,
      is_popular: true,
      created_at: seededAt,
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      name: "Cuci Setrika",
      description:
        "Cuci bersih sekaligus disetrika uap hingga licin dan wangi. Siap langsung dipakai.",
      category: "kiloan",
      price_per_unit: 15000,
      unit: "kg",
      duration_hours: 72,
      is_active: true,
      is_popular: true,
      created_at: seededAt,
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      name: "Ekspres 6 Jam",
      description:
        "Butuh cepat? Cucian kamu diprioritaskan dan selesai dalam 6 jam untuk berat hingga 5 kg.",
      category: "ekspres",
      price_per_unit: 22000,
      unit: "kg",
      duration_hours: 6,
      is_active: true,
      is_popular: false,
      created_at: seededAt,
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      name: "Setrika Satuan",
      description:
        "Kemeja, celana, dan pakaian formal disetrika dengan presisi, termasuk detail kerah dan manset.",
      category: "satuan",
      price_per_unit: 12000,
      unit: "pcs",
      duration_hours: 24,
      is_active: true,
      is_popular: false,
      created_at: seededAt,
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      name: "Cuci Bedcover",
      description:
        "Bedcover, selimut, dan sprei dicuci dengan mesin kapasitas besar dan pengeringan menyeluruh.",
      category: "satuan",
      price_per_unit: 25000,
      unit: "pcs",
      duration_hours: 48,
      is_active: true,
      is_popular: true,
      created_at: seededAt,
    },
    {
      id: "11111111-1111-4111-8111-111111111106",
      name: "Cuci Karpet",
      description:
        "Karpet rumah dan kantor dibersihkan dengan teknik deep cleaning untuk mengangkat debu dan noda membandel.",
      category: "satuan",
      price_per_unit: 35000,
      unit: "pcs",
      duration_hours: 72,
      is_active: true,
      is_popular: false,
      created_at: seededAt,
    },
    {
      id: "11111111-1111-4111-8111-111111111107",
      name: "Cuci Sepatu",
      description:
        "Sepatu sneakers, kanvas, dan kulit dibersihkan manual dengan sabun khusus agar warna tetap terjaga.",
      category: "satuan",
      price_per_unit: 30000,
      unit: "pcs",
      duration_hours: 48,
      is_active: true,
      is_popular: false,
      created_at: seededAt,
    },
  ];

  const svc = (index: number) => services[index - 1];

  // Customer directory ------------------------------------------------------
  const customerSeed: Array<[string, string, string]> = [
    ["Nadia Kusuma", "6281288341120", "Jl. Kemang Raya No. 18, Jakarta Selatan"],
    ["Bima Santoso", "6281390214455", "Jl. Senopati No. 42, Jakarta Selatan"],
    ["Sari Wijaya", "6281177653310", "Apartemen Pakubuwono Unit 12B, Jakarta Selatan"],
    ["Hendra Gunawan", "6281566439901", "Jl. Dharmawangsa VIII No. 7, Jakarta Selatan"],
    ["Dewi Lestari", "6281844127809", "Jl. Cipete Raya No. 55, Jakarta Selatan"],
    ["Rizky Pratama", "6281299887766", "Jl. Bumi Manti No. 9, Bandung"],
    ["Maya Putri", "6281388776655", "Jl. Fatmawati Raya No. 21, Jakarta Selatan"],
    ["Ahmad Fauzi", "6281577889900", "Jl. Pondok Indah Blok B2 No. 14, Jakarta Selatan"],
    ["Larasati Putri", "6281211223344", "Jl. Kebayoran Baru No. 3, Jakarta Selatan"],
    ["Yoga Aditya", "6281355667788", "Jl. Cilandak KKO No. 27, Jakarta Selatan"],
    ["Intan Permata", "6281788990011", "Jl. Tebet Barat Dalam No. 6, Jakarta Selatan"],
    ["Fajar Nugroho", "6281199001122", "Jl. Bintaro Utama Blok C No. 8, Tangerang Selatan"],
    ["Citra Anggraini", "6281366778899", "Jl. Kemang Selatan No. 31, Jakarta Selatan"],
    ["Dimas Saputra", "6281522334455", "Jl. Senopati No. 77, Jakarta Selatan"],
  ];

  const customers: Customer[] = customerSeed.map(([name, phone, address], index) => ({
    id: `22222222-2222-4222-8222-${String(index + 1).padStart(12, "0")}`,
    name,
    phone_number: phone,
    address,
    created_at: atWib(-30 + index, 9, 0).toISOString(),
  }));

  const orders: Order[] = [];
  const payments: Payment[] = [];
  const auditLogs: AuditLog[] = [];
  let sequence = 60;
  let idCounter = 1;

  interface SeedOrder {
    customerIndex: number;
    serviceIndex: number;
    created: Date;
    pickup: Date;
    estimated: number;
    actual?: number;
    status: OrderStatus;
    method: PaymentMethod;
    paymentStatus: PaymentStatus;
    notes?: string;
  }

  const addOrder = (seed: SeedOrder): Order => {
    sequence += 1;
    const customer = customers[seed.customerIndex];
    const service = svc(seed.serviceIndex);
    const qty = seed.actual ?? seed.estimated;
    const total = Math.round(qty * service.price_per_unit);
    const code = orderCode(seed.created, sequence);
    const orderId = `33333333-3333-4333-8333-${String(idCounter++).padStart(12, "0")}`;

    const order: Order = {
      id: orderId,
      order_code: code,
      customer_id: customer.id,
      service_id: service.id,
      pickup_address: customer.address,
      pickup_schedule: seed.pickup.toISOString(),
      estimated_qty: seed.estimated,
      actual_qty: seed.actual ?? null,
      total_amount: total,
      payment_method: seed.method,
      payment_status: seed.paymentStatus,
      order_status: seed.status,
      notes: seed.notes ?? null,
      created_at: seed.created.toISOString(),
      updated_at: seed.pickup.toISOString(),
    };

    if (seed.paymentStatus === "paid") {
      const paidAt = new Date(seed.created.getTime() + 35 * 60 * 1000);
      payments.push({
        id: `44444444-4444-4444-8444-${String(idCounter++).padStart(12, "0")}`,
        order_id: orderId,
        provider: seed.method === "COD" ? "manual_cod" : "midtrans",
        reference_id:
          seed.method === "COD" ? `COD-${code}` : `QRIS-${code}-${Math.floor(total / 1000)}`,
        qris_url: null,
        amount: total,
        status: "paid",
        paid_at: seed.method === "COD" ? seed.pickup.toISOString() : paidAt.toISOString(),
      });
    } else if (seed.method === "QRIS" && seed.paymentStatus === "unpaid") {
      payments.push({
        id: `44444444-4444-4444-8444-${String(idCounter++).padStart(12, "0")}`,
        order_id: orderId,
        provider: "midtrans",
        reference_id: null,
        qris_url: null,
        amount: total,
        status: "unpaid",
        paid_at: null,
      });
    }

    auditLogs.push({
      id: `55555555-5555-4555-8555-${String(idCounter++).padStart(12, "0")}`,
      order_id: orderId,
      actor_id: "ai-whatsapp-bot",
      actor_name: "AI WhatsApp Bot",
      action: "Pesanan dibuat dari percakapan WhatsApp",
      old_value: null,
      new_value: seed.status,
      created_at: seed.created.toISOString(),
    });

    orders.push(order);
    return order;
  };

  // Today (offset 0) --------------------------------------------------------
  addOrder({
    customerIndex: 0,
    serviceIndex: 1,
    created: atWib(0, 9, 12),
    pickup: atWib(0, 10, 30),
    estimated: 5.2,
    status: "pending_confirmation",
    method: "QRIS",
    paymentStatus: "unpaid",
    notes: "Pisahkan pakaian putih, mohon lipat rapi.",
  });
  addOrder({
    customerIndex: 1,
    serviceIndex: 4,
    created: atWib(0, 8, 40),
    pickup: atWib(0, 9, 45),
    estimated: 8,
    status: "pickup_scheduled",
    method: "COD",
    paymentStatus: "unpaid",
    notes: "Kemeja kerja, minta hanger.",
  });
  addOrder({
    customerIndex: 2,
    serviceIndex: 5,
    created: atWib(0, 7, 25),
    pickup: atWib(0, 8, 15),
    estimated: 3,
    actual: 3,
    status: "in_process",
    method: "QRIS",
    paymentStatus: "paid",
    notes: "Ada noda kopi di salah satu bedcover.",
  });
  addOrder({
    customerIndex: 5,
    serviceIndex: 3,
    created: atWib(0, 7, 50),
    pickup: atWib(0, 11, 0),
    estimated: 3.5,
    actual: 3.7,
    status: "weighed",
    method: "QRIS",
    paymentStatus: "unpaid",
    notes: "Ekspres, ditinggal bekerja.",
  });
  addOrder({
    customerIndex: 6,
    serviceIndex: 7,
    created: atWib(0, 8, 5),
    pickup: atWib(0, 13, 0),
    estimated: 2,
    actual: 2,
    status: "picked_up",
    method: "COD",
    paymentStatus: "unpaid",
  });
  addOrder({
    customerIndex: 7,
    serviceIndex: 6,
    created: atWib(0, 6, 45),
    pickup: atWib(0, 14, 0),
    estimated: 2,
    actual: 2,
    status: "delivering",
    method: "QRIS",
    paymentStatus: "paid",
    notes: "Karpet ruang tamu ukuran 2x3 meter.",
  });

  // Yesterday (offset -1) ---------------------------------------------------
  addOrder({
    customerIndex: 3,
    serviceIndex: 2,
    created: atWib(-1, 13, 10),
    pickup: atWib(-1, 16, 0),
    estimated: 9.5,
    actual: 9.5,
    status: "completed",
    method: "QRIS",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 4,
    serviceIndex: 1,
    created: atWib(-1, 11, 25),
    pickup: atWib(-1, 14, 20),
    estimated: 4,
    actual: 4,
    status: "completed",
    method: "COD",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 8,
    serviceIndex: 2,
    created: atWib(-1, 9, 30),
    pickup: atWib(-1, 11, 0),
    estimated: 6.5,
    actual: 6.8,
    status: "completed",
    method: "QRIS",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 9,
    serviceIndex: 1,
    created: atWib(-1, 15, 5),
    pickup: atWib(-1, 17, 0),
    estimated: 7,
    actual: 6.4,
    status: "completed",
    method: "COD",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 10,
    serviceIndex: 5,
    created: atWib(-1, 16, 40),
    pickup: atWib(-1, 18, 30),
    estimated: 1,
    actual: 1,
    status: "awaiting_payment",
    method: "QRIS",
    paymentStatus: "unpaid",
  });

  // Two days ago ------------------------------------------------------------
  addOrder({
    customerIndex: 11,
    serviceIndex: 6,
    created: atWib(-2, 9, 10),
    pickup: atWib(-2, 10, 30),
    estimated: 3,
    actual: 3,
    status: "completed",
    method: "QRIS",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 12,
    serviceIndex: 2,
    created: atWib(-2, 10, 50),
    pickup: atWib(-2, 13, 0),
    estimated: 5,
    actual: 5.5,
    status: "completed",
    method: "COD",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 13,
    serviceIndex: 1,
    created: atWib(-2, 13, 20),
    pickup: atWib(-2, 15, 0),
    estimated: 4.5,
    actual: 4.2,
    status: "completed",
    method: "QRIS",
    paymentStatus: "paid",
  });
  addOrder({
    customerIndex: 0,
    serviceIndex: 4,
    created: atWib(-2, 17, 0),
    pickup: atWib(-2, 18, 0),
    estimated: 5,
    actual: 5,
    status: "completed",
    method: "COD",
    paymentStatus: "paid",
  });

  // Three to six days ago ---------------------------------------------------
  const history: Array<[number, number, number, number, number, OrderStatus, PaymentMethod, PaymentStatus]> = [
    [-3, 1, 6, 10, 12, "completed", "QRIS", "paid"],
    [-3, 2, 1, 11, 14, "completed", "COD", "paid"],
    [-3, 3, 5, 13, 15, "completed", "QRIS", "paid"],
    [-3, 6, 3, 16, 17, "completed", "COD", "paid"],
    [-4, 4, 2, 9, 11, "completed", "QRIS", "paid"],
    [-4, 5, 6, 10, 12, "completed", "COD", "paid"],
    [-4, 7, 1, 13, 15, "completed", "QRIS", "paid"],
    [-4, 8, 4, 15, 16, "completed", "COD", "paid"],
    [-5, 9, 7, 9, 10, "completed", "QRIS", "paid"],
    [-5, 10, 1, 11, 13, "completed", "COD", "paid"],
    [-5, 11, 2, 14, 16, "completed", "QRIS", "paid"],
    [-6, 12, 5, 9, 11, "completed", "COD", "paid"],
    [-6, 13, 2, 12, 14, "completed", "QRIS", "paid"],
    [-6, 0, 1, 15, 16, "completed", "COD", "paid"],
    [-6, 3, 3, 17, 18, "cancelled", "QRIS", "expired"],
    [-7, 4, 1, 10, 12, "completed", "COD", "paid"],
    [-7, 5, 6, 13, 15, "completed", "QRIS", "paid"],
    [-7, 6, 5, 15, 17, "completed", "COD", "paid"],
  ];

  const sizes: Record<number, number> = { 1: 5, 2: 6, 3: 3, 4: 8, 5: 2, 6: 2, 7: 2 };

  history.forEach(([day, customer, service, startHour, pickupHour, status, method, paymentStatus], idx) => {
    const estimated = Math.max(2, sizes[service] + ((idx % 3) - 1) * 0.6);
    const actual = status === "cancelled" ? undefined : Math.round(estimated * 10) / 10;
    addOrder({
      customerIndex: customer,
      serviceIndex: service,
      created: atWib(day, startHour, (idx * 7) % 50),
      pickup: atWib(day, pickupHour, 0),
      estimated,
      actual,
      status,
      method,
      paymentStatus,
    });
  });

  // A few last-month orders make the month-over-month comparison meaningful.
  const lastMonthOrders: Array<[number, number, number, PaymentMethod]> = [
    [-32, 1, 6, "QRIS"],
    [-33, 2, 4, "COD"],
    [-34, 3, 5, "QRIS"],
    [-35, 4, 3, "COD"],
    [-36, 5, 2, "QRIS"],
  ];
  lastMonthOrders.forEach(([day, customer, service, method]) => {
    addOrder({
      customerIndex: customer,
      serviceIndex: service,
      created: atWib(day, 10, 0),
      pickup: atWib(day, 12, 0),
      estimated: 4,
      actual: 4,
      status: "completed",
      method,
      paymentStatus: "paid",
    });
  });

  const chatSessions: ChatSession[] = [
    {
      id: "66666666-6666-4666-8666-000000000001",
      phone_number: "6281288341120",
      messages: [
        {
          role: "user",
          content: "Halo, mau cuci kering lipat 5 kg besok pagi bisa dijemput?",
          created_at: atWib(0, 9, 8).toISOString(),
        },
        {
          role: "assistant",
          content:
            "Tentu, Kak Nadia! Cuci Kering Lipat Rp10.000/kg, estimasi 48 jam. Boleh konfirmasi alamat dan metode bayarnya?",
          created_at: atWib(0, 9, 9).toISOString(),
        },
      ],
      is_active: true,
      updated_at: atWib(0, 9, 12).toISOString(),
    },
    {
      id: "66666666-6666-4666-8666-000000000002",
      phone_number: "6281299887766",
      messages: [
        {
          role: "user",
          content: "Ekspres 6 jam masih bisa untuk 3,5 kg?",
          created_at: atWib(0, 7, 45).toISOString(),
        },
        {
          role: "assistant",
          content:
            "Bisa, Kak Rizky. Ekspres 6 Jam Rp22.000/kg, jadi estimasinya Rp77.000. Mau dijemput jam berapa?",
          created_at: atWib(0, 7, 46).toISOString(),
        },
      ],
      is_active: true,
      updated_at: atWib(0, 7, 50).toISOString(),
    },
    {
      id: "66666666-6666-4666-8666-000000000003",
      phone_number: "6281177653310",
      messages: [
        {
          role: "user",
          content: "Bedcover saya kena noda kopi, bisa hilang?",
          created_at: atWib(-1, 19, 20).toISOString(),
        },
        {
          role: "assistant",
          content:
            "Noda kopi biasanya bisa kami tangani dengan pre-treatment khusus. Cuci Bedcover Rp25.000/pcs, estimasi 48 jam.",
          created_at: atWib(-1, 19, 21).toISOString(),
        },
      ],
      is_active: true,
      updated_at: atWib(-1, 19, 25).toISOString(),
    },
  ];

  return {
    profiles: [
      {
        id: "00000000-0000-4000-8000-000000000001",
        full_name: "Raka Pratama",
        email: "admin@neatwash.id",
        role: "admin",
        created_at: seededAt,
      },
      {
        id: "00000000-0000-4000-8000-000000000002",
        full_name: "Bagas Wijaya",
        email: "bagas@neatwash.id",
        role: "courier",
        created_at: seededAt,
      },
    ],
    services,
    customers,
    orders,
    payments,
    audit_logs: auditLogs,
    chat_sessions: chatSessions,
    meta: { seeded_at: seededAt },
  };
}

export function seedDateKey(): string {
  return toWibDateKey(new Date());
}
