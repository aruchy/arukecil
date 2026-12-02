/* Static reference catalogs (WHO 2006 envelope, CDC/KPSP milestones, IDAI/Kemenkes vaccines, stimulation ideas) and explicit demo builder */
(function (global) {
  "use strict";

  const DOMAIN_LABELS = {
    "motorik-kasar": "Motorik kasar",
    "motorik-halus": "Motorik halus",
    "bahasa": "Bahasa",
    "sosial": "Sosial & kemandirian"
  };

  const AGE_BANDS = ["12-18", "18-24", "24-30", "30-36", "36-48", "48-60"];

  const WHO_WEIGHT = {
    P: [
      { m: 0, low: 2.4, med: 3.2, high: 4.2 },
      { m: 3, low: 4.5, med: 5.8, high: 7.5 },
      { m: 6, low: 5.7, med: 7.3, high: 9.3 },
      { m: 9, low: 6.5, med: 8.2, high: 10.5 },
      { m: 12, low: 7.0, med: 8.9, high: 11.5 },
      { m: 15, low: 7.6, med: 9.6, high: 12.4 },
      { m: 18, low: 8.1, med: 10.2, high: 13.2 },
      { m: 21, low: 8.6, med: 10.9, high: 14.0 },
      { m: 24, low: 9.0, med: 11.5, high: 14.8 },
      { m: 27, low: 9.5, med: 12.1, high: 15.6 },
      { m: 30, low: 10.0, med: 12.7, high: 16.5 },
      { m: 33, low: 10.4, med: 13.3, high: 17.3 },
      { m: 36, low: 10.8, med: 13.9, high: 18.1 },
      { m: 42, low: 11.6, med: 15.0, high: 19.8 },
      { m: 48, low: 12.3, med: 16.1, high: 21.5 },
      { m: 54, low: 13.0, med: 17.2, high: 23.2 },
      { m: 60, low: 13.7, med: 18.2, high: 24.9 }
    ],
    L: [
      { m: 0, low: 2.5, med: 3.3, high: 4.4 },
      { m: 3, low: 5.0, med: 6.4, high: 8.0 },
      { m: 6, low: 6.4, med: 7.9, high: 9.8 },
      { m: 9, low: 7.1, med: 8.9, high: 11.0 },
      { m: 12, low: 7.7, med: 9.6, high: 12.0 },
      { m: 15, low: 8.3, med: 10.3, high: 12.8 },
      { m: 18, low: 8.8, med: 10.9, high: 13.7 },
      { m: 21, low: 9.2, med: 11.5, high: 14.5 },
      { m: 24, low: 9.7, med: 12.2, high: 15.3 },
      { m: 27, low: 10.1, med: 12.7, high: 16.1 },
      { m: 30, low: 10.5, med: 13.3, high: 16.9 },
      { m: 33, low: 10.9, med: 13.8, high: 17.6 },
      { m: 36, low: 11.3, med: 14.3, high: 18.3 },
      { m: 42, low: 12.0, med: 15.3, high: 19.7 },
      { m: 48, low: 12.7, med: 16.3, high: 21.2 },
      { m: 54, low: 13.4, med: 17.3, high: 22.7 },
      { m: 60, low: 14.1, med: 18.3, high: 24.2 }
    ]
  };

  const WHO_HEIGHT = {
    P: [
      { m: 0, low: 45.4, med: 49.1, high: 52.9 },
      { m: 3, low: 55.6, med: 59.8, high: 64.0 },
      { m: 6, low: 61.2, med: 65.7, high: 70.3 },
      { m: 9, low: 65.3, med: 70.1, high: 75.0 },
      { m: 12, low: 68.9, med: 74.0, high: 79.2 },
      { m: 15, low: 72.0, med: 77.5, high: 83.0 },
      { m: 18, low: 74.9, med: 80.7, high: 86.5 },
      { m: 21, low: 77.5, med: 83.7, high: 89.8 },
      { m: 24, low: 79.3, med: 85.7, high: 92.2 },
      { m: 27, low: 81.7, med: 88.3, high: 95.0 },
      { m: 30, low: 83.6, med: 90.7, high: 97.7 },
      { m: 33, low: 85.6, med: 92.9, high: 100.3 },
      { m: 36, low: 87.4, med: 95.1, high: 102.7 },
      { m: 42, low: 90.9, med: 99.0, high: 107.2 },
      { m: 48, low: 94.1, med: 102.7, high: 111.3 },
      { m: 54, low: 97.1, med: 106.2, high: 115.2 },
      { m: 60, low: 99.9, med: 109.4, high: 118.9 }
    ],
    L: [
      { m: 0, low: 46.1, med: 49.9, high: 53.7 },
      { m: 3, low: 57.3, med: 61.4, high: 65.5 },
      { m: 6, low: 63.3, med: 67.6, high: 71.9 },
      { m: 9, low: 67.5, med: 72.0, high: 76.5 },
      { m: 12, low: 71.0, med: 75.7, high: 80.5 },
      { m: 15, low: 74.1, med: 79.1, high: 84.2 },
      { m: 18, low: 76.9, med: 82.3, high: 87.7 },
      { m: 21, low: 79.4, med: 85.1, high: 90.9 },
      { m: 24, low: 81.0, med: 87.1, high: 93.2 },
      { m: 27, low: 83.1, med: 89.6, high: 96.1 },
      { m: 30, low: 85.1, med: 91.9, high: 98.7 },
      { m: 33, low: 86.9, med: 94.1, high: 101.2 },
      { m: 36, low: 88.7, med: 96.1, high: 103.5 },
      { m: 42, low: 91.9, med: 99.9, high: 107.8 },
      { m: 48, low: 94.9, med: 103.3, high: 111.7 },
      { m: 54, low: 97.8, med: 106.7, high: 115.5 },
      { m: 60, low: 100.7, med: 110.0, high: 119.2 }
    ]
  };

  function getWhoPoints(metric, gender) {
    const src = metric === "height" ? WHO_HEIGHT : WHO_WEIGHT;
    if (gender === "L") return src.L;
    if (gender === "P") return src.P;
    return src.P.map(function (pt, idx) {
      const b = src.L[idx];
      return {
        m: pt.m,
        low: Number(((pt.low + b.low) / 2).toFixed(1)),
        med: Number(((pt.med + b.med) / 2).toFixed(1)),
        high: Number(((pt.high + b.high) / 2).toFixed(1))
      };
    });
  }

  function getWhoRef(metric, gender, ageMonths) {
    const pts = getWhoPoints(metric, gender);
    const m = Math.max(0, Math.min(60, Number(ageMonths) || 0));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (m >= a.m && m <= b.m) {
        const t = (m - a.m) / Math.max(1, b.m - a.m);
        return {
          low: a.low + (b.low - a.low) * t,
          med: a.med + (b.med - a.med) * t,
          high: a.high + (b.high - a.high) * t
        };
      }
    }
    const last = pts[pts.length - 1];
    return { low: last.low, med: last.med, high: last.high };
  }

  const MILESTONE_CATALOG = [
    /* 12-18 bulan */
    { id: "ms-12-1", ageBand: "12-18", domain: "motorik-kasar", title: "Berjalan sendiri beberapa langkah tanpa pegangan", ref: "CDC/KPSP" },
    { id: "ms-12-2", ageBand: "12-18", domain: "motorik-kasar", title: "Membungkuk mengambil mainan lalu berdiri lagi", ref: "CDC/KPSP" },
    { id: "ms-12-3", ageBand: "12-18", domain: "motorik-halus", title: "Mencoba menumpuk 2 balok kecil", ref: "CDC/KPSP" },
    { id: "ms-12-4", ageBand: "12-18", domain: "motorik-halus", title: "Mencoret kertas dengan krayon tebal", ref: "CDC/KPSP" },
    { id: "ms-12-5", ageBand: "12-18", domain: "bahasa", title: "Mengucapkan 3 kata bermakna selain papa/mama", ref: "CDC/KPSP" },
    { id: "ms-12-6", ageBand: "12-18", domain: "bahasa", title: "Menunjuk benda yang diinginkan sambil menoleh", ref: "CDC/KPSP" },
    { id: "ms-12-7", ageBand: "12-18", domain: "sosial", title: "Minum dari cangkir terbuka dengan bantuan", ref: "CDC/KPSP" },
    { id: "ms-12-8", ageBand: "12-18", domain: "sosial", title: "Menunjukkan benda menarik ke orang tua", ref: "CDC/KPSP" },

    /* 18-24 bulan */
    { id: "ms-18-1", ageBand: "18-24", domain: "motorik-kasar", title: "Berjalan stabil dan mulai berlari pelan", ref: "CDC/KPSP" },
    { id: "ms-18-2", ageBand: "18-24", domain: "motorik-kasar", title: "Naik ke kursi rendah atau sofa sendiri", ref: "CDC/KPSP" },
    { id: "ms-18-3", ageBand: "18-24", domain: "motorik-halus", title: "Menumpuk 4 balok kecil tanpa jatuh", ref: "CDC/KPSP" },
    { id: "ms-18-4", ageBand: "18-24", domain: "motorik-halus", title: "Makan memakai sendok dengan sedikit tumpah", ref: "CDC/KPSP" },
    { id: "ms-18-5", ageBand: "18-24", domain: "bahasa", title: "Menunjuk minimal 2 bagian tubuh saat ditanya", ref: "CDC/KPSP" },
    { id: "ms-18-6", ageBand: "18-24", domain: "bahasa", title: "Menggabungkan 2 kata sederhana seperti mau susu", ref: "CDC/KPSP" },
    { id: "ms-18-7", ageBand: "18-24", domain: "sosial", title: "Meniru kegiatan rumah seperti menyapu atau mengelap", ref: "CDC/KPSP" },
    { id: "ms-18-8", ageBand: "18-24", domain: "sosial", title: "Memperhatikan saat anak lain menangis atau sedih", ref: "CDC/KPSP" },

    /* 24-30 bulan */
    { id: "ms-24-1", ageBand: "24-30", domain: "motorik-kasar", title: "Melompat dengan kedua kaki terangkat bersamaan", ref: "CDC/KPSP" },
    { id: "ms-24-2", ageBand: "24-30", domain: "motorik-kasar", title: "Menendang bola ke depan tanpa jatuh", ref: "CDC/KPSP" },
    { id: "ms-24-3", ageBand: "24-30", domain: "motorik-halus", title: "Membuka halaman buku tebal satu per satu", ref: "CDC/KPSP" },
    { id: "ms-24-4", ageBand: "24-30", domain: "motorik-halus", title: "Memutar pegangan pintu atau membuka tutup botol", ref: "CDC/KPSP" },
    { id: "ms-24-5", ageBand: "24-30", domain: "bahasa", title: "Merangkai kalimat 2 sampai 3 kata sederhana", ref: "CDC/KPSP" },
    { id: "ms-24-6", ageBand: "24-30", domain: "bahasa", title: "Menyebut nama sendiri saat ditanya", ref: "CDC/KPSP" },
    { id: "ms-24-7", ageBand: "24-30", domain: "sosial", title: "Bermain berdampingan dengan anak lain", ref: "CDC/KPSP" },
    { id: "ms-24-8", ageBand: "24-30", domain: "sosial", title: "Mengikuti instruksi 2 langkah sederhana", ref: "CDC/KPSP" },

    /* 30-36 bulan */
    { id: "ms-30-1", ageBand: "30-36", domain: "motorik-kasar", title: "Naik tangga dengan kaki bergantian sambil berpegangan", ref: "CDC/KPSP" },
    { id: "ms-30-2", ageBand: "30-36", domain: "motorik-kasar", title: "Mengayuh sepeda roda tiga atau push bike", ref: "CDC/KPSP" },
    { id: "ms-30-3", ageBand: "30-36", domain: "motorik-halus", title: "Meniru gambar garis lurus atau lingkaran sederhana", ref: "CDC/KPSP" },
    { id: "ms-30-4", ageBand: "30-36", domain: "motorik-halus", title: "Merangkai manik besar atau puzzle 4 keping", ref: "CDC/KPSP" },
    { id: "ms-30-5", ageBand: "30-36", domain: "bahasa", title: "Bertanya dengan kata apa, siapa, atau di mana", ref: "CDC/KPSP" },
    { id: "ms-30-6", ageBand: "30-36", domain: "bahasa", title: "Menyebutkan minimal 1 warna atau nama benda di gambar", ref: "CDC/KPSP" },
    { id: "ms-30-7", ageBand: "30-36", domain: "sosial", title: "Memakai baju longgar atau celana dengan sedikit bantuan", ref: "CDC/KPSP" },
    { id: "ms-30-8", ageBand: "30-36", domain: "sosial", title: "Menunjukkan keinginan buang air sebelum mengompol", ref: "CDC/KPSP" },

    /* 36-48 bulan */
    { id: "ms-36-1", ageBand: "36-48", domain: "motorik-kasar", title: "Berdiri dengan satu kaki selama 2 detik", ref: "CDC/KPSP" },
    { id: "ms-36-2", ageBand: "36-48", domain: "motorik-kasar", title: "Menangkap bola besar dengan kedua tangan", ref: "CDC/KPSP" },
    { id: "ms-36-3", ageBand: "36-48", domain: "motorik-halus", title: "Memegang pensil atau krayon dengan ibu jari dan jari", ref: "CDC/KPSP" },
    { id: "ms-36-4", ageBand: "36-48", domain: "motorik-halus", title: "Menggambar orang dengan 2 atau 3 bagian tubuh", ref: "CDC/KPSP" },
    { id: "ms-36-5", ageBand: "36-48", domain: "bahasa", title: "Bercerita ulang tentang kegiatan hari ini dalam kalimat", ref: "CDC/KPSP" },
    { id: "ms-36-6", ageBand: "36-48", domain: "bahasa", title: "Ucapan dimengerti oleh orang luar keluarga", ref: "CDC/KPSP" },
    { id: "ms-36-7", ageBand: "36-48", domain: "sosial", title: "Bermain peran seperti masak atau dokter bersama teman", ref: "CDC/KPSP" },
    { id: "ms-36-8", ageBand: "36-48", domain: "sosial", title: "Mencuci dan mengeringkan tangan sendiri", ref: "CDC/KPSP" },

    /* 48-60 bulan */
    { id: "ms-48-1", ageBand: "48-60", domain: "motorik-kasar", title: "Melompat dengan satu kaki beberapa kali", ref: "CDC/KPSP" },
    { id: "ms-48-2", ageBand: "48-60", domain: "motorik-kasar", title: "Berjalan lurus maju di garis atau papan rendah", ref: "CDC/KPSP" },
    { id: "ms-48-3", ageBand: "48-60", domain: "motorik-halus", title: "Menggunting kertas mengikuti garis lurus dengan aman", ref: "CDC/KPSP" },
    { id: "ms-48-4", ageBand: "48-60", domain: "motorik-halus", title: "Mengancingkan baju besar atau menarik ritsleting sendiri", ref: "CDC/KPSP" },
    { id: "ms-48-5", ageBand: "48-60", domain: "bahasa", title: "Menjawab pertanyaan sederhana tentang cerita pendek", ref: "CDC/KPSP" },
    { id: "ms-48-6", ageBand: "48-60", domain: "bahasa", title: "Menghitung sampai 5 atau mengenali beberapa huruf", ref: "CDC/KPSP" },
    { id: "ms-48-7", ageBand: "48-60", domain: "sosial", title: "Mau bergiliran dan mengikuti aturan permainan sederhana", ref: "CDC/KPSP" },
    { id: "ms-48-8", ageBand: "48-60", domain: "sosial", title: "Mengungkapkan perasaan dengan kata, bukan memukul", ref: "CDC/KPSP" }
  ];

  const VACCINE_CATALOG = [
    { id: "vac-hb0", group: "Usia 0 sampai 1 bulan (dasar)", name: "Hepatitis B0 (HB-0)", dose: "Dosis lahir (<24 jam)", ageLabel: "0 bulan", minMonth: 0, maxMonth: 0.5, program: "Buku KIA" },
    { id: "vac-bcg", group: "Usia 0 sampai 1 bulan (dasar)", name: "BCG dan Polio tetes 1 (OPV 1)", dose: "Dosis 1", ageLabel: "0 sampai 1 bulan", minMonth: 0, maxMonth: 1.5, program: "Buku KIA" },
    { id: "vac-dpt1", group: "Usia 2 sampai 4 bulan (dasar)", name: "DPT-HB-Hib 1 dan Polio tetes 2", dose: "Dosis primer 1", ageLabel: "2 bulan", minMonth: 2, maxMonth: 3, program: "Buku KIA" },
    { id: "vac-pcv1", group: "Usia 2 sampai 4 bulan (dasar)", name: "PCV 1 dan Rotavirus 1", dose: "Dosis 1", ageLabel: "2 bulan", minMonth: 2, maxMonth: 3, program: "Buku KIA / IDAI" },
    { id: "vac-dpt2", group: "Usia 2 sampai 4 bulan (dasar)", name: "DPT-HB-Hib 2 dan Polio tetes 3", dose: "Dosis primer 2", ageLabel: "3 bulan", minMonth: 3, maxMonth: 4, program: "Buku KIA" },
    { id: "vac-pcv2", group: "Usia 2 sampai 4 bulan (dasar)", name: "PCV 2 dan Rotavirus 2", dose: "Dosis 2", ageLabel: "3 sampai 4 bulan", minMonth: 3, maxMonth: 4.5, program: "Buku KIA / IDAI" },
    { id: "vac-dpt3", group: "Usia 2 sampai 4 bulan (dasar)", name: "DPT-HB-Hib 3, Polio tetes 4, dan IPV 1", dose: "Dosis primer 3", ageLabel: "4 bulan", minMonth: 4, maxMonth: 5.5, program: "Buku KIA" },
    { id: "vac-mr1", group: "Usia 9 sampai 15 bulan", name: "Campak Rubella (MR) dosis 1 dan IPV 2", dose: "Dosis 1", ageLabel: "9 bulan", minMonth: 9, maxMonth: 11, program: "Buku KIA" },
    { id: "vac-pcv3", group: "Usia 9 sampai 15 bulan", name: "PCV dosis 3 (booster)", dose: "Dosis 3", ageLabel: "12 bulan", minMonth: 12, maxMonth: 15, program: "Buku KIA / IDAI" },
    { id: "vac-varisela", group: "Usia 9 sampai 15 bulan", name: "Varisela (cacar air) dosis 1", dose: "Dosis 1", ageLabel: "12 sampai 18 bulan", minMonth: 12, maxMonth: 18, program: "IDAI" },
    { id: "vac-dpt4", group: "Usia 18 bulan (lanjutan)", name: "DPT-HB-Hib lanjutan", dose: "Dosis 4 (booster)", ageLabel: "18 bulan", minMonth: 18, maxMonth: 21, program: "Buku KIA" },
    { id: "vac-mr2", group: "Usia 18 bulan (lanjutan)", name: "Campak Rubella (MR) lanjutan", dose: "Dosis 2 (booster)", ageLabel: "18 bulan", minMonth: 18, maxMonth: 24, program: "Buku KIA" },
    { id: "vac-hepa1", group: "Usia 18 bulan ke atas (IDAI)", name: "Hepatitis A dosis 1", dose: "Dosis 1", ageLabel: "12 sampai 24 bulan", minMonth: 12, maxMonth: 24, program: "IDAI" },
    { id: "vac-hepa2", group: "Usia 18 bulan ke atas (IDAI)", name: "Hepatitis A dosis 2", dose: "Dosis 2 (6-12 bln setelah dosis 1)", ageLabel: "18 sampai 30 bulan", minMonth: 18, maxMonth: 30, program: "IDAI" },
    { id: "vac-tifoid", group: "Usia 24 bulan ke atas (IDAI)", name: "Tifoid dosis 1", dose: "Dosis 1 (ulang tiap 3 tahun)", ageLabel: "Mulai 24 bulan", minMonth: 24, maxMonth: 36, program: "IDAI" },
    { id: "vac-flu", group: "Usia 24 bulan ke atas (IDAI)", name: "Influenza tahunan", dose: "Ulang 1 kali setiap tahun", ageLabel: "Mulai 6 bulan, tiap tahun", minMonth: 6, maxMonth: 60, program: "IDAI" }
  ];

  const STIMULATION_CATALOG = [
    /* 18-24 */
    { id: "st-18-1", ageBand: "18-24", domain: "motorik-kasar", title: "Lempar bola lembut ke keranjang cucian", steps: ["Taruh keranjang cucian 1 meter di depan anak.", "Contohkan melempar bola kain atau kaus kaki gulung ke dalam keranjang.", "Berikan tepuk tangan setiap kali anak mencoba tanpa memaksa masuk."], tools: "Keranjang plastik, bola kecil atau kaus kaki gulung" },
    { id: "st-18-2", ageBand: "18-24", domain: "motorik-halus", title: "Memindahkan pompom atau tutup botol dengan sendok", steps: ["Siapkan 2 mangkuk, satu berisi 5 tutup botol besar aman.", "Ajak anak menyendok satu per satu ke mangkuk kosong.", "Ulangi dengan tangan kiri dan kanan bergantian."], tools: "2 mangkuk plastik, sendok makan, tutup botol galon" },
    { id: "st-18-3", ageBand: "18-24", domain: "bahasa", title: "Tebak suara binatang lewat kartu atau benda", steps: ["Tunjukkan gambar atau boneka kucing, sapi, dan bebek.", "Tirukan bunyi masing-masing lalu tanya siapa bunyinya begitu.", "Tunggu anak menirukan suara atau menunjuk."], tools: "Buku bergambar hewan atau mainan plastik" },
    { id: "st-18-4", ageBand: "18-24", domain: "sosial", title: "Main lap meja bersama setelah makan", steps: ["Berikan kain lap basah kecil khusus anak.", "Ajak mengelap meja rendah atau mainan bersama.", "Ucapkan terima kasih spesifik atas bantuannya."], tools: "Kain lap kecil bersih" },

    /* 24-30 */
    { id: "st-24-1", ageBand: "24-30", domain: "motorik-kasar", title: "Lompat katak melewati garis lakban", steps: ["Tempel 3 garis pendek selotip kertas di lantai.", "Ajak anak melompat dengan dua kaki melewati tiap garis.", "Sebut satu, dua, tiga setiap lompatan."], tools: "Selotip kertas (masking tape)" },
    { id: "st-24-2", ageBand: "24-30", domain: "motorik-halus", title: "Menjepit jepitan jemuran di pinggir kardus", steps: ["Potong kardus bekas seukuran piring kecil.", "Tunjukkan cara menekan jepitan jemuran untuk menjepit tepi kardus.", "Hitung berapa jepitan yang sudah menempel."], tools: "Kardus bekas, 6 sampai 8 jepitan jemuran" },
    { id: "st-24-3", ageBand: "24-30", domain: "bahasa", title: "Bercerita 2 benda dari dalam tas kejutan", steps: ["Masukkan 4 benda rumah aman ke tas kain (sisir, sendok, bola, kunci mainan).", "Minta anak meraba satu benda lalu menebak namanya sebelum keluar.", "Tambahkan 2 kata sifat seperti lembut atau bulat."], tools: "Tas belanja kain dan 4 benda rumah" },
    { id: "st-24-4", ageBand: "24-30", domain: "sosial", title: "Memilih baju sendiri dari dua pilihan", steps: ["Tawarkan 2 kaus yang sama-sama cocok dipakai hari ini.", "Minta anak memilih warna yang disukai lalu bantu memasukkan kepala dan tangan.", "Beri pujian atas pilihannya."], tools: "2 pilihan baju harian" },

    /* 30-36 */
    { id: "st-30-1", ageBand: "30-36", domain: "motorik-kasar", title: "Jalan jinjit membawa sendok berisi bola pingpong", steps: ["Buat jarak pendek 2 meter di ruang tamu.", "Minta anak berjalan pelan sambil menjaga bola tidak jatuh.", "Ulangi dengan langkah biasa lalu langkah besar."], tools: "Sendok sayur plastik dan bola ringan" },
    { id: "st-30-2", ageBand: "30-36", domain: "motorik-halus", title: "Meniru garis lurus dan lingkaran di pasir atau tepung", steps: ["Taburkan tepung tipis atau garam di nampan datar.", "Gambar satu garis atau lingkaran lalu minta anak meniru di sebelahnya.", "Goyang nampan untuk menghapus dan ulangi."], tools: "Nampan datar dan sedikit tepung atau beras" },
    { id: "st-30-3", ageBand: "30-36", domain: "bahasa", title: "Bermain tanya siapa, apa, dan di mana", steps: ["Baca satu halaman buku cerita bergambar.", "Tanya siapa yang ada di gambar, sedang apa, dan di mana.", "Dengarkan jawaban anak tanpa terburu-buru mengoreksi."], tools: "Buku cerita bergambar" },
    { id: "st-30-4", ageBand: "30-36", domain: "sosial", title: "Membereskan mainan berdasarkan jenis atau warna", steps: ["Siapkan 2 wadah: satu untuk mobil atau balok, satu untuk boneka.", "Ajak lomba santai memisahkan mainan sebelum waktu tidur.", "Rayakan saat wadah terisi rapi."], tools: "2 kotak mainan atau keranjang" },

    /* 36-48 */
    { id: "st-36-1", ageBand: "36-48", domain: "motorik-kasar", title: "Tahan bangau berdiri satu kaki 3 hitungan", steps: ["Pegang kedua tangan anak di awal supaya seimbang.", "Angkat satu kaki bergantian sambil menghitung satu sampai tiga.", "Coba lagi tanpa pegangan saat sudah percaya diri."], tools: "Ruang terbuka tanpa alas licin" },
    { id: "st-36-2", ageBand: "36-48", domain: "motorik-halus", title: "Merobek dan menempel kertas warna menjadi kolase", steps: ["Berikan kertas warna bekas atau brosur warna-warni.", "Ajak anak merobek potongan kecil lalu menempelkan pada gambar apel atau awan.", "Latih jari menjepit saat merobek kertas."], tools: "Kertas warna bekas, lem stik, kertas gambar" },
    { id: "st-36-3", ageBand: "36-48", domain: "bahasa", title: "Menceritakan kembali 3 hal seru hari ini", steps: ["Saat santai sore atau sebelum tidur, tanya apa hal seru hari ini.", "Bantu pancing dengan pertanyaan terbuka tentang kejadian pertama dan berikutnya.", "Tulis satu kalimat lucunya ke menu Memori."], tools: "Tanpa alat khusus" },
    { id: "st-36-4", ageBand: "36-48", domain: "sosial", title: "Main toko-tokoan atau dokter bergantian peran", steps: ["Susun 3 barang seperti buah plastik atau botol kosong sebagai dagangan.", "Bergantian menjadi pembeli dan penjual menggunakan kata tolong dan terima kasih.", "Latih menunggu giliran berbicara."], tools: "Mainan masak atau benda rumah aman" }
  ];

  function toIsoLocal(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function shiftDateDays(base, deltaDays) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays);
    return toIsoLocal(dt);
  }

  function shiftDateMonths(base, deltaMonths) {
    const dt = new Date(base.getFullYear(), base.getMonth() + deltaMonths, base.getDate());
    return toIsoLocal(dt);
  }

  function buildDemoDataset() {
    const now = new Date();
    const dob = new Date(now.getFullYear() - 2, now.getMonth() - 6, Math.min(28, now.getDate()));
    const dobIso = toIsoLocal(dob);

    const child = {
      id: "child-1",
      nickname: "Contoh: Si Kecil",
      fullName: "Data Contoh AruKecil",
      birthDate: dobIso,
      gender: "P",
      bloodType: "O",
      allergy: "Belum ada catatan alergi (contoh)",
      clinic: "Posyandu Melati dan Klinik Anak (contoh)",
      emergencyContact: "Ibu / Ayah (contoh)",
      notes: "Suka buah naga dan wortel rebus (contoh).",
      clothingSize: "3T",
      shoeSize: "24",
      diaperSize: "XL",
      photoDataUrl: "",
      isDemo: true,
      updatedAt: new Date().toISOString()
    };

    const measurements = [
      { id: "demo-g1", childId: "child-1", date: shiftDateMonths(dob, 18), weight: 10.6, height: 81.0, head: 46.8, source: "Posyandu" },
      { id: "demo-g2", childId: "child-1", date: shiftDateMonths(dob, 21), weight: 11.1, height: 83.4, head: 47.2, source: "Posyandu" },
      { id: "demo-g3", childId: "child-1", date: shiftDateMonths(dob, 24), weight: 11.6, height: 85.8, head: 47.6, source: "Dokter" },
      { id: "demo-g4", childId: "child-1", date: shiftDateMonths(dob, 27), weight: 12.0, height: 87.7, head: 47.9, source: "Rumah" },
      { id: "demo-g5", childId: "child-1", date: shiftDateDays(now, -4), weight: 12.4, height: 89.5, head: 48.2, source: "Posyandu" }
    ];

    const milestones = [
      { id: "child-1::ms-24-1", childId: "child-1", catalogId: "ms-24-1", ageBand: "24-30", domain: "motorik-kasar", title: "Melompat dengan kedua kaki terangkat bersamaan", status: "bisa", date: shiftDateDays(now, -45), note: "Contoh catatan", photoDataUrl: "", isCustom: false },
      { id: "child-1::ms-24-2", childId: "child-1", catalogId: "ms-24-2", ageBand: "24-30", domain: "motorik-kasar", title: "Menendang bola ke depan tanpa jatuh", status: "bisa", date: shiftDateDays(now, -30), note: "Contoh catatan", photoDataUrl: "", isCustom: false },
      { id: "child-1::ms-24-3", childId: "child-1", catalogId: "ms-24-3", ageBand: "24-30", domain: "motorik-halus", title: "Membuka halaman buku tebal satu per satu", status: "bisa", date: shiftDateDays(now, -20), note: "", photoDataUrl: "", isCustom: false },
      { id: "child-1::ms-24-4", childId: "child-1", catalogId: "ms-24-4", ageBand: "24-30", domain: "motorik-halus", title: "Memutar pegangan pintu atau membuka tutup botol", status: "mulai", date: "", note: "Masih latihan (contoh)", photoDataUrl: "", isCustom: false },
      { id: "child-1::ms-24-5", childId: "child-1", catalogId: "ms-24-5", ageBand: "24-30", domain: "bahasa", title: "Merangkai kalimat 2 sampai 3 kata sederhana", status: "bisa", date: shiftDateDays(now, -18), note: "", photoDataUrl: "", isCustom: false }
    ];

    const vaccines = [
      { id: "child-1::vac-hb0", childId: "child-1", catalogId: "vac-hb0", name: "Hepatitis B0 (HB-0)", dose: "Dosis lahir (<24 jam)", ageLabel: "0 bulan", group: "Usia 0 sampai 1 bulan (dasar)", status: "done", date: dobIso, place: "RS Bersalin (contoh)", kipi: "Tidak ada keluhan" },
      { id: "child-1::vac-bcg", childId: "child-1", catalogId: "vac-bcg", name: "BCG dan Polio tetes 1 (OPV 1)", dose: "Dosis 1", ageLabel: "0 sampai 1 bulan", group: "Usia 0 sampai 1 bulan (dasar)", status: "done", date: shiftDateMonths(dob, 1), place: "Posyandu (contoh)", kipi: "Tidak ada keluhan" },
      { id: "child-1::vac-mr1", childId: "child-1", catalogId: "vac-mr1", name: "Campak Rubella (MR) dosis 1 dan IPV 2", dose: "Dosis 1", ageLabel: "9 bulan", group: "Usia 9 sampai 15 bulan", status: "done", date: shiftDateMonths(dob, 9), place: "Posyandu (contoh)", kipi: "Demam ringan 1 malam" },
      { id: "child-1::vac-tifoid", childId: "child-1", catalogId: "vac-tifoid", name: "Tifoid dosis 1", dose: "Dosis 1 (ulang tiap 3 tahun)", ageLabel: "Mulai 24 bulan", group: "Usia 24 bulan ke atas (IDAI)", status: "next", date: "", place: "", kipi: "" }
    ];

    const healthLogs = [
      { id: "demo-hl1", childId: "child-1", kind: "sakit", date: shiftDateDays(now, -14), endDate: shiftDateDays(now, -12), title: "Pilek ringan (contoh)", temp: "37.4", medicine: "Cukup minum air dan uap hangat", doctorVisit: "Tidak", note: "Contoh log sakit ringan" },
      { id: "demo-hl2", childId: "child-1", kind: "gigi", date: shiftDateMonths(dob, 25), endDate: "", title: "Geraham kedua kiri atas (contoh)", temp: "", medicine: "", doctorVisit: "", note: "Contoh catatan tumbuh gigi" }
    ];

    const dailyLogs = [
      { id: "demo-dl1", childId: "child-1", date: toIsoLocal(now), category: "tidur", detail: "21:15 - 06:30 (tidur siang 1,5 jam)", note: "Contoh log tidur" },
      { id: "demo-dl2", childId: "child-1", date: toIsoLocal(now), category: "makan", detail: "Nasi tim ayam + sayur bayam habis 3/4 porsi", note: "Contoh log makan" }
    ];

    const needs = [
      { id: "demo-nd1", childId: "child-1", kind: "stok", title: "Popok celana XL (contoh)", qty: "Sisa 1 pack", status: "menipis", size: "XL", bought: false },
      { id: "demo-nd2", childId: "child-1", kind: "stok", title: "Vitamin D3 tetes (contoh)", qty: "1 botol", status: "aman", size: "", bought: false },
      { id: "demo-nd3", childId: "child-1", kind: "wishlist", title: "Sepatu kets sol lentur (contoh)", qty: "", status: "", size: "24", bought: false }
    ];

    const memories = [
      { id: "demo-mem1", childId: "child-1", date: shiftDateDays(now, -6), title: "Bilang kupu-kupu jelas di taman (contoh)", story: "Menunjuk kupu-kupu kuning dekat pot bunga lalu mengulang katanya tiga kali sambil tertawa.", isFirst: true, photoDataUrl: "" },
      { id: "demo-mem2", childId: "child-1", date: shiftDateDays(now, -19), title: "Main tuang air di halaman sore (contoh)", story: "Betah memindahkan air dari gelas plastik ke mangkuk dengan sendok besar.", isFirst: false, photoDataUrl: "" }
    ];

    const stimulations = [
      { id: "child-1::st-24-1", childId: "child-1", catalogId: "st-24-1", tried: true, reaction: "Suka", note: "Minta ulang 5 kali (contoh)", updatedAt: toIsoLocal(now) }
    ];

    return {
      children: [child],
      measurements: measurements,
      milestones: milestones,
      vaccines: vaccines,
      healthLogs: healthLogs,
      dailyLogs: dailyLogs,
      needs: needs,
      memories: memories,
      stimulations: stimulations
    };
  }

  global.AruData = {
    DOMAIN_LABELS: DOMAIN_LABELS,
    AGE_BANDS: AGE_BANDS,
    WHO_WEIGHT: WHO_WEIGHT,
    WHO_HEIGHT: WHO_HEIGHT,
    getWhoPoints: getWhoPoints,
    getWhoRef: getWhoRef,
    MILESTONE_CATALOG: MILESTONE_CATALOG,
    VACCINE_CATALOG: VACCINE_CATALOG,
    STIMULATION_CATALOG: STIMULATION_CATALOG,
    buildDemoDataset: buildDemoDataset
  };
})(window);
