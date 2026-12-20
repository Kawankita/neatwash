export const siteConfig = {
  name: "NeatWash",
  tagline: "Delivering excellence every step ahead",
  description:
    "Laundry antar-jemput di Jakarta Selatan. Pesan lewat WhatsApp, bayar COD atau QRIS, dan pantau status cucianmu secara real-time.",
  whatsappNumber: process.env.NEXT_PUBLIC_WA_NUMBER ?? "15556372268",
  email: "halo@neatwash.id",
  address: "Jl. Kemang Raya No. 18, Jakarta Selatan",
  hours: "Setiap hari · 07.00 – 21.00 WIB",
  reception: "Resepsionis 24 jam",
  serviceAreas: [
    { name: "Kemang", eta: "Gratis ongkir" },
    { name: "Senopati", eta: "Gratis ongkir" },
    { name: "Cilandak", eta: "Gratis ongkir" },
    { name: "Pondok Indah", eta: "Gratis ongkir" },
    { name: "Kebayoran Baru", eta: "Gratis ongkir" },
    { name: "Fatmawati", eta: "Gratis ongkir" },
    { name: "Bintaro", eta: "Radius 8 km" },
    { name: "Tebet", eta: "Radius 8 km" },
  ],
  stats: {
    happyCustomers: "800+",
    ordersDelivered: "12.400+",
    onTimeRate: "98%",
    avgRating: "4,9",
  },
} as const;

export function waLink(message: string): string {
  const number = siteConfig.whatsappNumber.replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Formats the configured WhatsApp number for display (US test number or Indonesian number). */
export function formatWhatsAppDisplay(input: string = siteConfig.whatsappNumber): string {
  const digits = input.replace(/\D/g, "");
  if (/^1\d{10}$/.test(digits)) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  if (digits.startsWith("62") && digits.length >= 10) {
    const local = digits.slice(2);
    return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
  }
  return `+${digits}`;
}

export function whatsappOpeningMessage(): string {
  return "Halo NeatWash! Saya ingin bertanya tentang layanan laundry dan ingin memesan penjemputan. Mohon dibantu, terima kasih.";
}

export const FAQ_ITEMS = [
  {
    q: "Bagaimana cara memesan penjemputan?",
    a: "Klik tombol Pesan via WhatsApp, lalu ceritakan layanan yang kamu butuhkan. Asisten AI kami akan membantu melengkapi nama, alamat, jadwal jemput, dan metode pembayaran sebelum pesanan dikonfirmasi.",
  },
  {
    q: "Kapan kurir menjemput cucian saya?",
    a: "Penjemputan tersedia setiap hari pukul 07.00–21.00 WIB. Kamu bisa memilih jadwal sesuai kebutuhan, dan kurir akan tiba dalam estimasi 45–60 menit pada jam yang dipilih.",
  },
  {
    q: "Apakah ada batas minimal berat?",
    a: "Untuk layanan kiloan, minimal 2 kg. Layanan satuan seperti bedcover, karpet, dan sepatu tidak memiliki batas minimal.",
  },
  {
    q: "Bagaimana cara membayar?",
    a: "Tersedia COD (tunai saat penjemputan atau pengantaran) dan QRIS dinamis yang dikirim ke WhatsApp kamu. Status pembayaran QRIS terverifikasi otomatis melalui Midtrans.",
  },
  {
    q: "Bagaimana saya memantau status pesanan?",
    a: "Setelah pesanan dikonfirmasi, kamu akan menerima kode pesanan (contoh: LND-202612-001). Masukkan kode tersebut di bagian Cek Status Pesanan untuk melihat progres terkini.",
  },
  {
    q: "Bagaimana jika hasil cucian belum bersih?",
    a: "Kami punya garansi cuci ulang gratis dalam 24 jam. Cukup hubungi kami di WhatsApp dengan menyertakan kode pesanan dan foto bagian yang perlu ditangani.",
  },
] as const;

export const TESTIMONIALS = [
  {
    quote:
      "NeatWash menyelamatkan blouse sutra yang kupikir sudah rusak. Penjemputannya selalu tepat waktu dan wanginya lembut, tidak menyengat.",
    name: "Clara Bennett",
    role: "Pelanggan Paket Mingguan",
    image: "/images/img-15.jpg",
  },
  {
    quote:
      "Kemeja kerja saya tidak pernah terlihat setajam ini. Pesan lewat WhatsApp cuma butuh satu menit, sisanya tinggal tunggu diantar.",
    name: "Daniel Alvarez",
    role: "Pelanggan Setrika Satuan",
    image: "/images/img-16.jpg",
  },
  {
    quote:
      "Suka banget bisa pantau status pesanan tanpa harus chat admin. Begitu QRIS dibayar, statusnya langsung berubah diproses.",
    name: "Nadia Kusuma",
    role: "Pelanggan Cuci Kering Lipat",
    image: "/images/img-10.jpg",
  },
] as const;

export const TEAM = [
  { name: "Marcus Chen", role: "Head of Garment Care", image: "/images/img-11.jpg" },
  { name: "Elena Rostova", role: "Stain Specialist", image: "/images/img-12.jpg" },
  { name: "David Okafor", role: "Pressing Lead", image: "/images/img-13.jpg" },
  { name: "Hannah Kim", role: "Operations Director", image: "/images/img-14.jpg" },
] as const;
