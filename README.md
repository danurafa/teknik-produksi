# Pangkalan Data Teknik Produksi

Aplikasi web ringan untuk mengelola data teknik produksi: **mesin, perawatan, proses, routing, BOM material, dan parameter kualitas**. Dibuat sebagai folder mandiri di `D:\teknik-produksi`, terpisah dari proyek `inventory`.

## Cara menjalankan

Cukup buka `index.html` di browser (Chrome / Edge). Tidak perlu instalasi, build, atau server.

> Alternatif: jika ingin lewat HTTP, jalankan server statis apa pun dari folder ini lalu buka `index.html` melalui `http://localhost`.

## Fitur

- **Dashboard**: ringkasan mesin, status operasional, perawatan aktif, jumlah produk, aktivitas terbaru, dan pencarian lintas modul.
- **Data Mesin**: kode, nama, kategori, line, lokasi, tahun, kapasitas, status, spesifikasi, serta jadwal service (penanda otomatis untuk jadwal terlewat / ≤14 hari).
- **Perawatan**: jenis perawatan, teknisi, biaya, status, dan keterangan; terhubung ke data mesin.
- **Proses**: master tahapan produksi dengan workstation, urutan, penanggung jawab, dan waktu siklus.
- **Routing**: urutan proses per produk; waktu siklus diambil otomatis dari master Proses.
- **BOM Material**: kebutuhan material per unit produk beserta satuan dan catatan.
- **Parameter Kualitas**: target, batas min/max, satuan, dan metode pengukuran.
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
├── index.html    # kerangka aplikasi + navigasi
├── styles.css    # tema, komponen, layout responsif, print CSS
├── app.js        # logika CRUD, schema data, pencarian, backup
└── README.md     # dokumentasi ini
```

## Catatan pengembangan

- Semua schema tabel dan form ada di objek `SCHEMAS` dalam `app.js`; menambah kolom cukup mengubah `columns` dan `fields`.
- Tidak ada dependency eksternal / CDN, jadi aplikasi tetap jalan offline.
- Versi awal ini sengaja memakai penyimpanan lokal. Jika nanti dibutuhkan akses multi-device + login, backend bisa ditambahkan tanpa mengubah UI secara besar-besaran.
