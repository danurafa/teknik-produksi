# Pangkalan Data Teknik Produksi

Aplikasi web ringan untuk mengelola data teknik produksi: **mesin, perawatan, proses, routing, BOM material, dan parameter kualitas**. Dibuat sebagai folder mandiri di `D:\teknik-produksi`, terpisah dari proyek `inventory`.

## Cara menjalankan

Cukup buka `index.html` di browser (Chrome / Edge). Tidak perlu instalasi, build, atau server.

> Alternatif: jika ingin lewat HTTP, jalankan server statis apa pun dari folder ini lalu buka `index.html` melalui `http://localhost`.

## Fitur

- **Dashboard**: ringkasan mesin, status operasional, perawatan aktif, jumlah produk, aktivitas terbaru, dan pencarian lintas modul.
- **Data Mesin**: kode, nama, kategori, line (A–D), jalur (2/4/6/8), lokasi, tahun, corak/artikel, status (Ready/Produksi/Standby/Perawatan/Rusak), spesifikasi, serta jadwal service (penanda otomatis untuk jadwal terlewat / ≤14 hari).
- **Perawatan**: jenis perawatan, teknisi, biaya, status, dan keterangan; terhubung ke data mesin.
- **Proses**: master tahapan produksi dengan workstation, urutan, penanggung jawab, dan waktu siklus.
- **Routing**: urutan proses per produk; waktu siklus diambil otomatis dari master Proses.
- **BOM Material**: kebutuhan material per unit produk beserta satuan dan catatan.
- **Parameter Kualitas**: target, batas min/max, satuan, dan metode pengukuran.
- **Form Komposisi Bahan**: modul khusus yang mengikuti template Word `FORM KOMPOSISI BAHAN.docx` (ukuran kertas **Folio/F4, 8,5 × 13 inci**) — 12 golongan, kolom Material/Warna/Jumlah benang/%, 10 field Speck Produk, Berat/Yard + 3%, efisiensi, antisipasi produksi, dan tanda tangan.
  - **Impor Word**: baca `.docx` yang sudah diisi → disimpan sebagai data form di aplikasi.
  - **Generate Word**: data form diisi ke template → unduh `.docx`.
  - **Lihat / Preview**: tampilan read-only yang **dirender langsung dari `document.xml` template yang sudah diisi**, sehingga urutan paragraph, lebar kolom tabel, dan posisi tabel mengambang mengikuti file Word asli (kotak `SAMPLE ORIGINAL` / `SAMPLE`, box `EFISIENSI`, tanda tangan `DIBUAT` / `DISETUJUI`). Bisa langsung **dicetak** atau diunduh sebagai Word.
  - Template juga disimpan sebagai `templates/komposisi-template.js` (base64) supaya tetap jalan saat aplikasi dibuka lewat `file://`.
- **Pencarian & filter** di setiap tabel, pengurutan kolom, pagination 10 baris.
- **Ekspor CSV** per modul dan **ekspor/impor JSON** untuk backup atau pindah device.
- **Tema terang/gelap**, tampilan responsif untuk HP/tablet, dan cetak yang rapi.

## Penyimpanan data

Data disimpan di **localStorage browser** dengan kunci `teknik_produksi_db_v1`. Artinya:

- Data tersimpan di device + browser yang dipakai, belum tersinkron lintas device.
- Hapus data browser / mode private akan menghilangkan data.
- Gunakan menu **Data & Backup → Unduh Backup** secara berkala.
- Untuk pindah device: unduh JSON di device lama, lalu **Pilih File Backup** di device baru.

Saat pertama dibuka, aplikasi mengisi **data contoh** agar tampilan tidak kosong. Menu **Data & Backup → Reset Data** mengembalikan ke data contoh tersebut.

## Struktur file

```
D:\teknik-produksi\
├── index.html                         # kerangka aplikasi + navigasi
├── styles.css                         # tema, komponen, layout responsif, print CSS
├── app.js                             # logika CRUD, schema data, pencarian, backup, Word
├── templates\
│   ├── FORM KOMPOSISI BAHAN.docx      # template Word asli
│   └── komposisi-template.js          # base64 template (dibuka via file://)
├── vendor\jszip.min.js                # pembaca/pembuat .docx (lokal, MIT)
└── README.md                          # dokumentasi ini
```

## Catatan pengembangan

- Semua schema tabel dan form ada di objek `SCHEMAS` dalam `app.js`; menambah kolom cukup mengubah `columns` dan `fields`.
- Modul **Form Komposisi Bahan** punya perender/form sendiri (`renderKomposisi`, `openKomposisiForm`, `generateKomposisiWord`, `importKomposisiWord`) karena strukturnya mengikuti template Word.
- Tidak ada dependency CDN — JSZip disimpan lokal di `vendor\`, jadi aplikasi tetap jalan offline.
- Versi awal ini sengaja memakai penyimpanan lokal. Jika nanti dibutuhkan akses multi-device + login, backend bisa ditambahkan tanpa mengubah UI secara besar-besaran.
