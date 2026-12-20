import Image from "next/image";
import { CheckCircle2, HeartHandshake, Leaf, ShieldCheck, Sparkles } from "lucide-react";

const JOURNEY = [
  {
    year: "2019",
    title: "Awal mula",
    text: "Dimulai dari dua mesin cuci dan komitmen merawat setiap helai kain dengan lembut.",
    image: "/images/img-06.jpg",
    alt: "Tim NeatWash merapikan dan mengemas pesanan di studio laundry",
  },
  {
    year: "2021",
    title: "Studio pertama",
    text: "Membuka gerai lingkungan dengan layanan antar-jemput dan pengembalian di hari yang sama.",
    image: "/images/img-07.jpg",
    alt: "Mesin cuci komersial di studio NeatWash",
  },
  {
    year: "2023",
    title: "800+ pelanggan",
    text: "Dipercaya ratusan keluarga setiap bulan dengan spesialis perawatan kain khusus.",
    image: "/images/img-08.jpg",
    alt: "Spesialis NeatWash merapikan kemeja putih dengan setrika uap",
  },
  {
    year: "2025",
    title: "Pesanan via AI WhatsApp",
    text: "Meluncurkan pemesanan otomatis lewat WhatsApp dan pelacakan status real-time.",
    image: "/images/img-09.jpg",
    alt: "Tumpukan pakaian bersih yang sudah dilipat siap diantar ke rumah pelanggan",
  },
];

const PROCESS = [
  {
    step: 1,
    title: "Pesan & jadwalkan jemput",
    text: "Chat asisten AI kami di WhatsApp. Lengkapi alamat, layanan, dan jam jemput dalam satu menit.",
    accent: "bg-primary text-on-primary",
  },
  {
    step: 2,
    title: "Kurir menjemput & menimbang",
    text: "Kurir datang sesuai jadwal, menimbang aktual di depanmu, lalu mengunci tagihan akhir.",
    accent: "bg-secondary text-on-secondary",
  },
  {
    step: 3,
    title: "Dicuci & disetrika dengan teliti",
    text: "Pakaian dipilah, di-pre-treatment, lalu dicuci dan disetrika uap oleh spesialis kain.",
    accent: "bg-tertiary text-on-tertiary",
  },
  {
    step: 4,
    title: "Diantar rapi ke depan pintu",
    text: "Dilipat atau digantung sesuai permintaan. Pantau setiap tahap lewat kode pesananmu.",
    accent: "bg-slate-step text-on-slate-step",
  },
];

export function AboutSection() {
  return (
    <section id="tentang" className="scroll-mt-24 bg-surface py-20 sm:py-24">
      <div className="container-page">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="flex flex-col gap-5 lg:col-span-5" data-reveal>
            <span className="eyebrow text-primary">Tentang NeatWash</span>
            <h2 className="text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
              Lebih dari sekadar bersih — kainmu dirawat dengan teliti
            </h2>
            <p className="text-pretty text-[15px] leading-relaxed text-on-surface-variant sm:text-[16px]">
              NeatWash menggabungkan deterjen ramah kain, setrika uap presisi, dan penjemputan tepat waktu
              supaya kamu tidak perlu menghabiskan akhir pekan mengurus cucian.
            </p>

            <ul className="mt-1 space-y-3">
              {[
                { icon: Leaf, text: "Deterjen plant-based yang lembut untuk kulit sensitif" },
                { icon: Sparkles, text: "Pre-treatment noda sebelum pencucian, tanpa biaya tersembunyi" },
                { icon: HeartHandshake, text: "Garansi cuci ulang gratis dalam 24 jam bila kurang bersih" },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-3 text-[14px] leading-relaxed text-on-surface">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-warm text-primary">
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {item.text}
                </li>
              ))}
            </ul>

            <div className="mt-2 flex items-center gap-4 rounded-2xl border border-outline-subtle bg-surface-warm/60 p-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-[26px] font-bold leading-none tracking-tight text-on-surface">
                  800+
                </p>
                <p className="mt-1 text-[13px] text-on-surface-variant">
                  pelanggan puas setiap bulan di Jakarta Selatan
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7" data-reveal>
            <div className="grid grid-cols-2 gap-4">
              <div className="relative h-56 overflow-hidden rounded-[20px] sm:h-64">
                <Image
                  src="/images/img-02.jpg"
                  alt="Staf NeatWash menumpuk dan merapikan pakaian yang baru selesai dicuci"
                  fill
                  sizes="(max-width: 1024px) 45vw, 300px"
                  className="object-cover transition-transform duration-700 hover:scale-105"
                />
              </div>
              <div className="relative mt-8 h-56 overflow-hidden rounded-[20px] sm:h-64">
                <Image
                  src="/images/img-03.jpg"
                  alt="Setrika dan tumpukan pakaian rapi di meja setrika NeatWash"
                  fill
                  sizes="(max-width: 1024px) 45vw, 300px"
                  className="object-cover transition-transform duration-700 hover:scale-105"
                />
              </div>
              <div className="relative -mt-4 h-56 overflow-hidden rounded-[20px] sm:h-64">
                <Image
                  src="/images/img-04.jpg"
                  alt="Memasukkan handuk putih ke mesin cuci front-loading"
                  fill
                  sizes="(max-width: 1024px) 45vw, 300px"
                  className="object-cover transition-transform duration-700 hover:scale-105"
                />
              </div>
              <div className="relative mt-4 h-56 overflow-hidden rounded-[20px] sm:h-64">
                <Image
                  src="/images/img-05.jpg"
                  alt="Staf NeatWash membawa keranjang laundry berisi pakaian bersih"
                  fill
                  sizes="(max-width: 1024px) 45vw, 300px"
                  className="object-cover transition-transform duration-700 hover:scale-105"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function JourneySection() {
  return (
    <section className="bg-surface-warm py-20 sm:py-24">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <span className="eyebrow text-primary">Perjalanan kami</span>
          <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
            Dari awal sederhana hingga jadi andalan
          </h2>
        </div>

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4" data-reveal>
          {JOURNEY.map((item) => (
            <li key={item.title} className="flex flex-col gap-4">
              <div className="relative h-44 overflow-hidden rounded-[18px]">
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 260px"
                  className="object-cover transition-transform duration-700 hover:scale-105"
                />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold tabular-nums text-on-surface shadow-sm">
                  {item.year}
                </span>
              </div>
              <div>
                <h3 className="font-display text-[18px] font-bold leading-snug text-on-surface">{item.title}</h3>
                <p className="mt-1.5 text-pretty text-[13px] leading-relaxed text-on-surface-variant">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ProcessSection() {
  return (
    <section id="proses" className="scroll-mt-24 bg-surface py-20 sm:py-24">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <span className="eyebrow text-primary">Cara kerja</span>
          <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-tight tracking-[-0.03em] text-on-surface sm:text-[42px]">
            Proses mudah untuk cucian bersih setiap saat
          </h2>
          <p className="mt-4 text-pretty text-[15px] leading-relaxed text-on-surface-variant">
            Empat langkah sederhana, tanpa perlu antre dan tanpa formulir rumit.
          </p>
        </div>

        <ol className="relative mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6" data-reveal>
          <div
            aria-hidden="true"
            className="absolute left-[12%] right-[12%] top-12 hidden h-px bg-outline lg:block"
          />
          {PROCESS.map((item) => (
            <li
              key={item.step}
              className="relative flex flex-col items-center gap-4 rounded-[24px] bg-surface-warm p-6 text-center lg:bg-transparent lg:p-0"
            >
              <span
                className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full font-display text-[32px] font-bold shadow-[0_16px_30px_-18px_rgba(26,26,26,0.4)] ring-8 ring-surface ${item.accent}`}
              >
                {item.step}
              </span>
              <div className="max-w-[250px]">
                <h3 className="font-display text-[18px] font-bold leading-snug text-on-surface">{item.title}</h3>
                <p className="mt-2 text-pretty text-[13px] leading-relaxed text-on-surface-variant">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-14 flex flex-col items-center gap-3 rounded-[24px] border border-outline-subtle bg-surface-warm/60 px-6 py-5 text-center sm:flex-row sm:justify-center sm:text-left" data-reveal>
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
          <p className="text-[14px] text-on-surface-variant">
            <span className="font-semibold text-on-surface">Garansi NeatWash:</span> jika ada bagian yang belum
            bersih, kami cuci ulang dan setrika gratis dalam 24 jam.
          </p>
        </div>
      </div>
    </section>
  );
}
