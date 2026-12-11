/* ============================================================
   Pangkalan Data Teknik Produksi — aplikasi tanpa build step
   Data disimpan di localStorage browser + ekspor/impor JSON.
   ============================================================ */
(() => {
  'use strict';

  const DB_KEY = 'teknik_produksi_db_v1';
  const THEME_KEY = 'teknik_produksi_theme';
  const PAGE_SIZE = 10;

  const el = (sel, root = document) => root.querySelector(sel);
  const els = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const uid = () => {
    try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (_) { /* file:// fallback */ }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  };
  // Tanggal mengikuti zona waktu perangkat (bukan UTC).
  const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayISO = () => localISO(new Date());
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return localISO(d); };
  const nowISO = () => new Date().toISOString();
  const fmtDate = (v) => {
    if (!v) return '-';
    const d = new Date(String(v) + 'T00:00:00');
    return isNaN(d) ? esc(v) : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  const fmtMoney = (v) => v === null || v === undefined || v === '' ? '-' :
    'Rp ' + Number(v).toLocaleString('id-ID');
  const relTime = (iso) => {
    const diff = Math.max(0, Date.now() - new Date(iso).getTime());
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'baru saja';
    if (min < 60) return min + ' menit lalu';
    const jam = Math.floor(min / 60);
    if (jam < 24) return jam + ' jam lalu';
    const hari = Math.floor(jam / 24);
    if (hari < 30) return hari + ' hari lalu';
    return fmtDate(String(iso).slice(0, 10));
  };
  const daysUntil = (iso) => {
    if (!iso) return null;
    const target = new Date(String(iso) + 'T00:00:00');
    return Math.ceil((target - new Date(todayISO() + 'T00:00:00')) / 86400000);
  };

  const ICON = {
    machine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87M12 2v2M12 20v2M4.9 4.9l1.4 1.4"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.3-3.3a6 6 0 0 1-7.9 7.9l-6.4 6.4a2.1 2.1 0 0 1-3-3l6.4-6.4a6 6 0 0 1 7.9-7.9Z"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9m0 0 4 4m-4-4-4 4M4 5h16"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></svg>',
    view: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>'
  };

  const TONES = {
    'Ready': 'ok', 'Produksi': 'accent', 'Standby': 'info', 'Perawatan': 'warn', 'Rusak': 'bad',
    'Selesai': 'ok', 'Proses': 'info', 'Terjadwal': 'warn', 'Dibatalkan': 'bad',
    'Preventif': 'info', 'Korektif': 'warn', 'Inspeksi': 'accent', 'Kalibrasi': 'purple'
  };
  const badge = (value) => `<span class="badge ${TONES[value] || ''}">${esc(value || '-')}</span>`;

  /* ---------- Database ---------- */
  const blankDB = () => ({
    version: 1,
    machines: [], maintenances: [], processes: [], routings: [], bom: [], quality: [], komposisi: [],
    prodOrders: [], prodLogs: [], prodLines: [],
    activity: []
  });

  function seedDB() {
    const db = blankDB();
    db.machines = [
      { id: 'm1', code: 'MCH-001', name: 'Mesin Potong CNC', category: 'Cutting', line: 'Line A', jalur: '4 jalur', corakArtikel: 'Corak A1 / Artikel 101', location: 'Area A-1', year: 2019, capacity: 120, capacityUnit: 'unit/jam', status: 'Ready', lastService: addDays(-21), nextService: addDays(12), spec: 'Kapasitas 120 unit/jam, presisi ±0,2 mm', note: 'Rutin cek mata pisau.' },
      { id: 'm2', code: 'MCH-002', name: 'Mesin Printing Flexo', category: 'Printing', line: 'Line A', jalur: '6 jalur', corakArtikel: 'Corak A2 / Artikel 102', location: 'Area A-2', year: 2021, capacity: 90, capacityUnit: 'unit/jam', status: 'Ready', lastService: addDays(-9), nextService: addDays(25), spec: '4 warna, lebar cetak 1200 mm', note: '' },
      { id: 'm3', code: 'MCH-003', name: 'Mesin Jahit Industri', category: 'Sewing', line: 'Line B', jalur: '2 jalur', corakArtikel: 'Corak B1 / Artikel 201', location: 'Area B-1', year: 2018, capacity: 65, capacityUnit: 'unit/jam', status: 'Perawatan', lastService: addDays(-3), nextService: addDays(5), spec: 'Kecepatan 3000 stitch/menit', note: 'Servis bearing utama.' },
      { id: 'm4', code: 'MCH-004', name: 'Conveyor Assembly', category: 'Assembly', line: 'Line B', jalur: '8 jalur', corakArtikel: 'Corak B2 / Artikel 202', location: 'Area B-2', year: 2020, capacity: 150, capacityUnit: 'unit/jam', status: 'Ready', lastService: addDays(-35), nextService: addDays(-4), spec: 'Panjang 12 m, kecepatan 8 m/menit', note: 'Jadwal service terlewat.' },
      { id: 'm5', code: 'MCH-005', name: 'Mesin Potong Laser', category: 'Cutting', line: 'Line C', jalur: '4 jalur', corakArtikel: 'Corak C1 / Artikel 301', location: 'Area C-1', year: 2022, capacity: 80, capacityUnit: 'unit/jam', status: 'Ready', lastService: addDays(-14), nextService: addDays(40), spec: 'Daya 1500 W, ketebalan maks 10 mm', note: '' },
      { id: 'm6', code: 'MCH-006', name: 'Mesin Quality Check', category: 'Inspection', line: 'Line C', jalur: '2 jalur', corakArtikel: 'Corak C2 / Artikel 302', location: 'Area C-2', year: 2023, capacity: 100, capacityUnit: 'unit/jam', status: 'Standby', lastService: addDays(-30), nextService: addDays(60), spec: 'Kamera inspeksi 12 MP + timbangan digital', note: 'Standby menunggu kalibrasi.' },
      { id: 'm7', code: 'MCH-007', name: 'Mesin Kemasan Otomatis', category: 'Packaging', line: 'Line D', jalur: '6 jalur', corakArtikel: 'Corak D1 / Artikel 401', location: 'Area D-1', year: 2017, capacity: 110, capacityUnit: 'unit/jam', status: 'Perawatan', lastService: addDays(-2), nextService: addDays(8), spec: 'Sealing otomatis, 5 format kemasan', note: 'Motor conveyor diganti.' },
      { id: 'm8', code: 'MCH-008', name: 'Mesin Label Stiker', category: 'Packaging', line: 'Line D', jalur: '8 jalur', corakArtikel: 'Corak D2 / Artikel 402', location: 'Area D-2', year: 2020, capacity: 130, capacityUnit: 'unit/jam', status: 'Rusak', lastService: addDays(-60), nextService: addDays(2), spec: 'Label roll 76 mm, kecepatan 130/menit', note: 'Menunggu spare part sensor.' }
    ];
    db.processes = [
      { id: 'p1', code: 'PRC-01', name: 'Pemotongan Bahan', workstation: 'WS-Cutting', cycleMin: 12, sequence: 1, responsible: 'Bagian Cutting', description: 'Potong bahan sesuai ukuran work order.' },
      { id: 'p2', code: 'PRC-02', name: 'Pencetakan', workstation: 'WS-Print', cycleMin: 18, sequence: 2, responsible: 'Bagian Printing', description: 'Cetak desain dan identitas produk.' },
      { id: 'p3', code: 'PRC-03', name: 'Penjahitan', workstation: 'WS-Sewing', cycleMin: 25, sequence: 3, responsible: 'Bagian Sewing', description: 'Jahit dan satukan komponen.' },
      { id: 'p4', code: 'PRC-04', name: 'Assembly', workstation: 'WS-Assembly', cycleMin: 20, sequence: 4, responsible: 'Bagian Assembly', description: 'Rakit komponen menjadi produk akhir.' },
      { id: 'p5', code: 'PRC-05', name: 'Quality Check', workstation: 'WS-QC', cycleMin: 8, sequence: 5, responsible: 'Bagian QC', description: 'Cek dimensi, warna, dan fungsi.' },
      { id: 'p6', code: 'PRC-06', name: 'Finishing', workstation: 'WS-Finish', cycleMin: 10, sequence: 6, responsible: 'Bagian Finishing', description: 'Bersihkan dan rapikan hasil produksi.' },
      { id: 'p7', code: 'PRC-07', name: 'Pelabelan', workstation: 'WS-Label', cycleMin: 6, sequence: 7, responsible: 'Bagian Pack', description: 'Tempel label identitas produk.' },
      { id: 'p8', code: 'PRC-08', name: 'Pengemasan', workstation: 'WS-Pack', cycleMin: 9, sequence: 8, responsible: 'Bagian Pack', description: 'Kemas produk sesuai standar.' }
    ];
    db.maintenances = [
      { id: 'mt1', machineId: 'm3', date: addDays(-3), type: 'Korektif', technician: 'Pak Slamet', cost: 850000, status: 'Proses', description: 'Bearing utama aus, sedang diganti.' },
      { id: 'mt2', machineId: 'm7', date: addDays(-2), type: 'Preventif', technician: 'Pak Rizal', cost: 420000, status: 'Proses', description: 'Servis motor conveyor dan belt.' },
      { id: 'mt3', machineId: 'm8', date: addDays(-1), type: 'Korektif', technician: 'Pak Dudung', cost: 1250000, status: 'Terjadwal', description: 'Menunggu sensor foto elektrik.' },
      { id: 'mt4', machineId: 'm4', date: addDays(-4), type: 'Preventif', technician: 'Pak Slamet', cost: 300000, status: 'Terjadwal', description: 'Pengecekan rol dan pelumasan.' },
      { id: 'mt5', machineId: 'm1', date: addDays(-21), type: 'Inspeksi', technician: 'Pak Rizal', cost: 150000, status: 'Selesai', description: 'Inspeksi mata pisau dan kalibrasi.' },
      { id: 'mt6', machineId: 'm2', date: addDays(-9), type: 'Kalibrasi', technician: 'Ibu Nia', cost: 250000, status: 'Selesai', description: 'Kalibrasi warna dan roller cetak.' },
      { id: 'mt7', machineId: 'm5', date: addDays(-14), type: 'Preventif', technician: 'Pak Dudung', cost: 500000, status: 'Selesai', description: 'Service rutin head laser.' },
      { id: 'mt8', machineId: 'm6', date: addDays(3), type: 'Kalibrasi', technician: 'Ibu Nia', cost: 200000, status: 'Terjadwal', description: 'Kalibrasi kamera inspeksi.' }
    ];
    db.routings = [
      { id: 'r1', productCode: 'PD-001', productName: 'Tas Kanvas A4', step: 1, processId: 'p1', note: 'Potong kanvas sesuai pola.' },
      { id: 'r2', productCode: 'PD-001', productName: 'Tas Kanvas A4', step: 2, processId: 'p2', note: 'Cetak logo di panel depan.' },
      { id: 'r3', productCode: 'PD-001', productName: 'Tas Kanvas A4', step: 3, processId: 'p3', note: '' },
      { id: 'r4', productCode: 'PD-001', productName: 'Tas Kanvas A4', step: 4, processId: 'p5', note: 'QC sebelum finishing.' },
      { id: 'r5', productCode: 'PD-001', productName: 'Tas Kanvas A4', step: 5, processId: 'p8', note: '' },
      { id: 'r6', productCode: 'PD-002', productName: 'Dompet Lipat', step: 1, processId: 'p1', note: '' },
      { id: 'r7', productCode: 'PD-002', productName: 'Dompet Lipat', step: 2, processId: 'p3', note: 'Jahit pinggiran doble stitch.' },
      { id: 'r8', productCode: 'PD-002', productName: 'Dompet Lipat', step: 3, processId: 'p6', note: '' },
      { id: 'r9', productCode: 'PD-002', productName: 'Dompet Lipat', step: 4, processId: 'p7', note: '' },
      { id: 'r10', productCode: 'PD-002', productName: 'Dompet Lipat', step: 5, processId: 'p8', note: 'Kemas 12 pcs per karton.' }
    ];
    db.bom = [
      { id: 'b1', productCode: 'PD-001', productName: 'Tas Kanvas A4', materialCode: 'MT-101', materialName: 'Kanvas 12 oz', qty: 0.6, unit: 'meter', note: 'Bahan utama' },
      { id: 'b2', productCode: 'PD-001', productName: 'Tas Kanvas A4', materialCode: 'MT-102', materialName: 'Tali PP 2 cm', qty: 1.2, unit: 'meter', note: '' },
      { id: 'b3', productCode: 'PD-001', productName: 'Tas Kanvas A4', materialCode: 'MT-103', materialName: 'Ritsleting 35 cm', qty: 1, unit: 'pcs', note: '' },
      { id: 'b4', productCode: 'PD-001', productName: 'Tas Kanvas A4', materialCode: 'MT-104', materialName: 'Label kain', qty: 1, unit: 'pcs', note: '' },
      { id: 'b5', productCode: 'PD-002', productName: 'Dompet Lipat', materialCode: 'MT-105', materialName: 'Kanvas 8 oz', qty: 0.25, unit: 'meter', note: '' },
      { id: 'b6', productCode: 'PD-002', productName: 'Dompet Lipat', materialCode: 'MT-103', materialName: 'Ritsleting 20 cm', qty: 1, unit: 'pcs', note: '' },
      { id: 'b7', productCode: 'PD-002', productName: 'Dompet Lipat', materialCode: 'MT-106', materialName: 'Kancing magnet', qty: 2, unit: 'pcs', note: '' },
      { id: 'b8', productCode: 'PD-002', productName: 'Dompet Lipat', materialCode: 'MT-104', materialName: 'Label kain', qty: 1, unit: 'pcs', note: '' }
    ];
    db.quality = [
      { id: 'q1', productCode: 'PD-001', parameter: 'Lebar tas', target: 32, min: 31.5, max: 32.5, unit: 'cm', method: 'Penggaris / mistar', note: 'Diukur saat QC' },
      { id: 'q2', productCode: 'PD-001', parameter: 'Tinggi tas', target: 40, min: 39.5, max: 40.5, unit: 'cm', method: 'Penggaris / mistar', note: '' },
      { id: 'q3', productCode: 'PD-001', parameter: 'Kekuatan jahitan', target: 60, min: 50, max: null, unit: 'N', method: 'Tensile test', note: 'Minimal 50 N' },
      { id: 'q4', productCode: 'PD-001', parameter: 'Warna cetak', target: 4, min: 3.5, max: 4.5, unit: 'ΔE', method: 'Colorimeter', note: 'Sesuai master sample' },
      { id: 'q5', productCode: 'PD-002', parameter: 'Lebar dompet', target: 19, min: 18.7, max: 19.3, unit: 'cm', method: 'Jangka sorong', note: '' },
      { id: 'q6', productCode: 'PD-002', parameter: 'Tinggi dompet', target: 10, min: 9.8, max: 10.2, unit: 'cm', method: 'Jangka sorong', note: '' },
      { id: 'q7', productCode: 'PD-002', parameter: 'Jumlah jahitan', target: 8, min: 7, max: 9, unit: 'stitch/cm', method: 'Hitung manual', note: '' },
      { id: 'q8', productCode: 'PD-002', parameter: 'Berat produk', target: 180, min: 170, max: 190, unit: 'gram', method: 'Timbangan digital', note: '' }
    ];
    db.activity = [
      { id: 'a1', at: nowISO(), text: 'Data contoh teknik produksi dimuat.' },
      { id: 'a2', at: addDays(-1) + 'T08:15:00', text: 'Perawatan MCH-008 dijadwalkan.' },
      { id: 'a3', at: addDays(-2) + 'T14:40:00', text: 'Perawatan MCH-007 mulai dikerjakan.' },
      { id: 'a4', at: addDays(-3) + 'T09:05:00', text: 'Perawatan MCH-003 mulai dikerjakan.' }
    ];
    return db;
  }

  // Data lama masih menyimpan "Line 1".."Line N". Ubah ke format huruf
  // (Line A, Line B, ...) saat data dibaca, termasuk hasil impor JSON.
  const LINE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function normalizeLineValue(v) {
    const s = String(v ?? '').trim();
    const m = /^line\s*(\d+)$/i.exec(s);
    if (!m) return v;
    const idx = Number(m[1]) - 1;
    return idx >= 0 && idx < LINE_LETTERS.length
      ? `Line ${LINE_LETTERS[idx]}` : v;
  }

  function normalizeDbLines(target) {
    let changed = false;
    Object.keys(target || {}).forEach((k) => {
      if (!Array.isArray(target[k])) return;
      target[k].forEach((r) => {
        if (!r || typeof r !== 'object' || typeof r.line !== 'string') return;
        const next = normalizeLineValue(r.line);
        if (next !== r.line) { r.line = next; changed = true; }
      });
    });
    return changed;
  }

  // Mesin lama belum punya field jalur: beri nilai awal agar dropdown tidak
  // kosong, tanpa menimpa pilihan yang sudah disimpan.
  function normalizeDbJalur(target) {
    if (!target || !Array.isArray(target.machines)) return false;
    let changed = false;
    target.machines.forEach((r) => {
      if (r && typeof r === 'object' && !r.jalur) { r.jalur = '2 jalur'; changed = true; }
    });
    return changed;
  }

  // Field kapasitas lama diganti corak/artikel. Untuk data lama, pakai nilai
  // kapasitas sebagai nilai awal sementara sampai diubah lewat form.
  function normalizeDbCorak(target) {
    if (!target || !Array.isArray(target.machines)) return false;
    let changed = false;
    target.machines.forEach((r) => {
      if (!r || typeof r !== 'object' || r.corakArtikel !== undefined) return;
      const old = r.capacity;
      r.corakArtikel = old === undefined || old === null || old === '' ? '' : String(old);
      changed = true;
    });
    return changed;
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (!raw) return seedDB();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return seedDB();
      const fresh = blankDB();
      Object.keys(fresh).forEach((k) => {
        if (Array.isArray(parsed[k])) fresh[k] = parsed[k];
      });
      const changedLines = normalizeDbLines(fresh);
      const changedJalur = normalizeDbJalur(fresh);
      const changedCorak = normalizeDbCorak(fresh);
      if (changedLines || changedJalur || changedCorak) {
        try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)); } catch (_) { /* abaikan */ }
      }
      return fresh;
    } catch (_) {
      return seedDB();
    }
  }

  let db = loadDB();

  function saveDB() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (err) {
      toast('Gagal menyimpan: penyimpanan browser penuh.', 'err');
      console.error('[TeknikProduksi] saveDB', err);
    }
    updateSidebarCounts();
  }

  function logActivity(text) {
    db.activity.unshift({ id: uid(), at: nowISO(), text });
    db.activity = db.activity.slice(0, 60);
  }

  /* ---------- Schema ---------- */
  const MACHINE_OPTIONS = {
    collection: 'machines', value: 'id',
    label: (r) => `${r.code} — ${r.name}`
  };

  const SCHEMAS = {
    mesin: {
      title: 'Data Mesin', eyebrow: 'MASTER DATA', singular: 'Mesin',
      desc: 'Daftar mesin, spesifikasi, corak/artikel, dan status operasional.',
      collection: 'machines', defaultSort: { key: 'code', dir: 'asc' },
      filters: [
        { key: 'status', label: 'Status', options: ['Ready', 'Produksi', 'Standby', 'Perawatan', 'Rusak'] },
        { key: 'line', label: 'Line', from: 'mesin', fromKey: 'line' },
        { key: 'jalur', label: 'Jalur', options: ['2 jalur', '4 jalur', '6 jalur', '8 jalur'] }
      ],
      columns: [
        { key: 'code', label: 'Kode', render: (r) => `<span class="mono">${esc(r.code)}</span>` },
        { key: 'name', label: 'Nama Mesin', primary: true, render: (r) => `<span class="cell-title">${esc(r.name)}</span><span class="cell-sub">${esc(r.category || '-')} · ${esc(r.location || '-')}</span>` },
        { key: 'line', label: 'Line', render: (r) => esc(r.line || '-') },
        { key: 'jalur', label: 'Jalur', render: (r) => esc(r.jalur || '-') },
        { key: 'status', label: 'Status', render: (r) => badge(r.status) },
        { key: 'corakArtikel', label: 'Corak/Artikel', render: (r) => esc(r.corakArtikel || '-') },
        { key: 'nextService', label: 'Service Next', value: (r) => r.nextService || '', render: (r) => serviceCell(r.nextService) }
      ],
      fields: [
        { key: 'code', label: 'Kode Mesin', required: true, placeholder: 'MCH-001', hint: 'Identifier unik mesin' },
        { key: 'name', label: 'Nama Mesin', required: true, placeholder: 'Contoh: Mesin Potong CNC' },
        { key: 'category', label: 'Jenis / Kategori', type: 'select', options: ['Cutting', 'Printing', 'Sewing', 'Assembly', 'Inspection', 'Finishing', 'Packaging', 'Lainnya'] },
        { key: 'line', label: 'Line Produksi', placeholder: 'Line A' },
        { key: 'jalur', label: 'Jalur', type: 'select', options: ['2 jalur', '4 jalur', '6 jalur', '8 jalur'] },
        { key: 'location', label: 'Lokasi', placeholder: 'Area A-1' },
        { key: 'year', label: 'Tahun', type: 'number', placeholder: '2024' },
        { key: 'corakArtikel', label: 'Corak/Artikel', placeholder: 'Contoh: Corak ABC / Artikel 123' },
        { key: 'status', label: 'Status', type: 'select', options: ['Ready', 'Produksi', 'Standby', 'Perawatan', 'Rusak'], default: 'Ready' },
        { key: 'lastService', label: 'Service Terakhir', type: 'date' },
        { key: 'nextService', label: 'Rencana Service', type: 'date' },
        { key: 'spec', label: 'Spesifikasi Teknis', type: 'textarea', span: 2, placeholder: 'Daya, ukuran, presisi, dan spesifikasi penting lainnya' },
        { key: 'note', label: 'Catatan', type: 'textarea', span: 2, placeholder: 'Catatan kondisi mesin (opsional)' }
      ]
    },

    perawatan: {
      title: 'Riwayat Perawatan', eyebrow: 'MASTER DATA', singular: 'Perawatan',
      desc: 'Catatan servis, perbaikan, kalibrasi, dan biaya per mesin.',
      collection: 'maintenances', defaultSort: { key: 'date', dir: 'desc' },
      filters: [
        { key: 'status', label: 'Status', options: ['Terjadwal', 'Proses', 'Selesai', 'Dibatalkan'] },
        { key: 'type', label: 'Semua jenis', options: ['Preventif', 'Korektif', 'Inspeksi', 'Kalibrasi'] },
        { key: 'machineId', label: 'Semua mesin', optionsFrom: MACHINE_OPTIONS }
      ],
      columns: [
        { key: 'date', label: 'Tanggal', value: (r) => r.date || '', render: (r) => `<span class="mono">${fmtDate(r.date)}</span>` },
        { key: 'machineId', label: 'Mesin', primary: true, value: (r) => machineLabel(r.machineId), render: (r) => `<span class="cell-title">${esc(machineLabel(r.machineId))}</span><span class="cell-sub">${esc((machineOf(r.machineId) || {}).line || '-')}</span>` },
        { key: 'type', label: 'Jenis', render: (r) => badge(r.type) },
        { key: 'technician', label: 'Teknisi', render: (r) => esc(r.technician || '-') },
        { key: 'cost', label: 'Biaya', right: true, value: (r) => Number(r.cost) || 0, render: (r) => fmtMoney(r.cost) },
        { key: 'status', label: 'Status', render: (r) => badge(r.status) },
        { key: 'description', label: 'Keterangan', render: (r) => `<span title="${esc(r.description || '')}">${esc((r.description || '-').slice(0, 42))}${(r.description || '').length > 42 ? '…' : ''}</span>` }
      ],
      fields: [
        { key: 'machineId', label: 'Mesin', type: 'select', required: true, optionsFrom: MACHINE_OPTIONS },
        { key: 'date', label: 'Tanggal', type: 'date', required: true, default: 'today' },
        { key: 'type', label: 'Jenis Perawatan', type: 'select', options: ['Preventif', 'Korektif', 'Inspeksi', 'Kalibrasi'], default: 'Preventif' },
        { key: 'status', label: 'Status', type: 'select', options: ['Terjadwal', 'Proses', 'Selesai', 'Dibatalkan'], default: 'Terjadwal' },
        { key: 'technician', label: 'Teknisi', placeholder: 'Nama teknisi' },
        { key: 'cost', label: 'Biaya (Rp)', type: 'number', placeholder: '0' },
        { key: 'description', label: 'Keterangan Pekerjaan', type: 'textarea', span: 2, placeholder: 'Jelaskan pekerjaan dan kondisi mesin' }
      ]
    },

    proses: {
      title: 'Data Proses', eyebrow: 'TEKNIK PRODUKSI', singular: 'Proses',
      desc: 'Master tahapan proses produksi beserta workstation dan waktu siklus.',
      collection: 'processes', defaultSort: { key: 'sequence', dir: 'asc' },
      filters: [
        { key: 'workstation', label: 'Semua workstation', from: 'proses', fromKey: 'workstation' }
      ],
      columns: [
        { key: 'code', label: 'Kode', render: (r) => `<span class="mono">${esc(r.code)}</span>` },
        { key: 'name', label: 'Nama Proses', primary: true, render: (r) => `<span class="cell-title">${esc(r.name)}</span><span class="cell-sub">${esc(r.description || '')}</span>` },
        { key: 'workstation', label: 'Workstation', render: (r) => esc(r.workstation || '-') },
        { key: 'sequence', label: 'Urutan', center: true, value: (r) => Number(r.sequence) || 0, render: (r) => `<span class="badge plain">${esc(r.sequence ?? '-')}</span>` },
        { key: 'cycleMin', label: 'Waktu Siklus', right: true, value: (r) => Number(r.cycleMin) || 0, render: (r) => `${esc(r.cycleMin ?? '-')} <span class="muted tiny">menit</span>` },
        { key: 'responsible', label: 'Penanggung Jawab', render: (r) => esc(r.responsible || '-') }
      ],
      fields: [
        { key: 'code', label: 'Kode Proses', required: true, placeholder: 'PRC-09' },
        { key: 'name', label: 'Nama Proses', required: true, placeholder: 'Contoh: Finishing Akhir' },
        { key: 'workstation', label: 'Workstation', placeholder: 'WS-Finish' },
        { key: 'sequence', label: 'No. Urut', type: 'number', placeholder: '9' },
        { key: 'cycleMin', label: 'Waktu Siklus (menit)', type: 'number', placeholder: '10' },
        { key: 'responsible', label: 'Penanggung Jawab', placeholder: 'Bagian / unit' },
        { key: 'description', label: 'Deskripsi Proses', type: 'textarea', span: 2, placeholder: 'Uraikan aktivitas pada tahap ini' }
      ]
    },

    routing: {
      title: 'Routing Produksi', eyebrow: 'TEKNIK PRODUKSI', singular: 'Routing',
      desc: 'Urutan proses yang dilalui setiap produk dari awal hingga pengemasan.',
      collection: 'routings', defaultSort: { key: 'productCode', dir: 'asc' },
      filters: [
        { key: 'productCode', label: 'Semua produk', from: 'routing', fromKey: 'productCode' },
        { key: 'processId', label: 'Semua proses', optionsFrom: { collection: 'processes', value: 'id', label: (r) => `${r.code} — ${r.name}` } }
      ],
      columns: [
        { key: 'productCode', label: 'Kode Produk', value: (r) => r.productCode || '', render: (r) => `<span class="mono">${esc(r.productCode)}</span>` },
        { key: 'productName', label: 'Nama Produk', primary: true, render: (r) => `<span class="cell-title">${esc(r.productName)}</span><span class="cell-sub">${esc(r.note || 'Langkah routing produksi')}</span>` },
        { key: 'step', label: 'Langkah', center: true, value: (r) => Number(r.step) || 0, render: (r) => `<span class="badge accent plain">${esc(r.step ?? '-')}</span>` },
        { key: 'processId', label: 'Proses', value: (r) => processLabel(r.processId), render: (r) => `<span class="cell-title">${esc(processLabel(r.processId))}</span><span class="cell-sub">${esc((processOf(r.processId) || {}).workstation || '-')}</span>` },
        { key: 'cycle', label: 'Siklus', right: true, value: (r) => Number((processOf(r.processId) || {}).cycleMin) || 0, render: (r) => `${esc((processOf(r.processId) || {}).cycleMin ?? '-')} <span class="muted tiny">menit</span>` },
        { key: 'note', label: 'Catatan', render: (r) => esc(r.note || '-') }
      ],
      fields: [
        { key: 'productCode', label: 'Kode Produk', required: true, placeholder: 'PD-003' },
        { key: 'productName', label: 'Nama Produk', required: true, placeholder: 'Nama produk akhir' },
        { key: 'step', label: 'No. Langkah', type: 'number', required: true, placeholder: '1' },
        { key: 'processId', label: 'Proses', type: 'select', required: true, optionsFrom: { collection: 'processes', value: 'id', label: (r) => `${r.code} — ${r.name}` } },
        { key: 'note', label: 'Catatan Langkah', type: 'textarea', span: 2, placeholder: 'Instruksi khusus pada langkah ini (opsional)' }
      ]
    },

    bom: {
      title: 'BOM Material', eyebrow: 'TEKNIK PRODUKSI', singular: 'BOM',
      desc: 'Bill of materials: kebutuhan bahan per unit produk.',
      collection: 'bom', defaultSort: { key: 'productCode', dir: 'asc' },
      filters: [
        { key: 'productCode', label: 'Semua produk', from: 'bom', fromKey: 'productCode' }
      ],
      columns: [
        { key: 'productCode', label: 'Kode Produk', value: (r) => r.productCode || '', render: (r) => `<span class="mono">${esc(r.productCode)}</span>` },
        { key: 'productName', label: 'Nama Produk', primary: true, render: (r) => `<span class="cell-title">${esc(r.productName)}</span>` },
        { key: 'materialCode', label: 'Kode Material', render: (r) => `<span class="mono">${esc(r.materialCode)}</span>` },
        { key: 'materialName', label: 'Nama Material', render: (r) => `<span class="cell-title">${esc(r.materialName)}</span><span class="cell-sub">${esc(r.note || '')}</span>` },
        { key: 'qty', label: 'Qty / Unit', right: true, value: (r) => Number(r.qty) || 0, render: (r) => `${esc(r.qty ?? '-')} <span class="muted tiny">${esc(r.unit || '')}</span>` }
      ],
      fields: [
        { key: 'productCode', label: 'Kode Produk', required: true, placeholder: 'PD-001' },
        { key: 'productName', label: 'Nama Produk', required: true, placeholder: 'Nama produk akhir' },
        { key: 'materialCode', label: 'Kode Material', required: true, placeholder: 'MT-101' },
        { key: 'materialName', label: 'Nama Material', required: true, placeholder: 'Contoh: Kanvas 12 oz' },
        { key: 'qty', label: 'Qty per Unit', type: 'number', required: true, placeholder: '0.6' },
        { key: 'unit', label: 'Satuan', placeholder: 'meter / pcs / kg' },
        { key: 'note', label: 'Catatan', type: 'textarea', span: 2, placeholder: 'Keterangan material (opsional)' }
      ]
    },

    kualitas: {
      title: 'Parameter Kualitas', eyebrow: 'TEKNIK PRODUKSI', singular: 'Parameter',
      desc: 'Spesifikasi teknis, toleransi, dan metode pengukuran kualitas produk.',
      collection: 'quality', defaultSort: { key: 'productCode', dir: 'asc' },
      filters: [
        { key: 'productCode', label: 'Semua produk', from: 'kualitas', fromKey: 'productCode' }
      ],
      columns: [
        { key: 'productCode', label: 'Kode Produk', value: (r) => r.productCode || '', render: (r) => `<span class="mono">${esc(r.productCode)}</span>` },
        { key: 'parameter', label: 'Parameter', primary: true, render: (r) => `<span class="cell-title">${esc(r.parameter)}</span><span class="cell-sub">${esc(r.note || '')}</span>` },
        { key: 'target', label: 'Target', right: true, value: (r) => Number(r.target) || 0, render: (r) => `${esc(r.target ?? '-')} <span class="muted tiny">${esc(r.unit || '')}</span>` },
        { key: 'toleransi', label: 'Toleransi', right: true, value: (r) => Number(r.min) || 0, render: (r) => `<span class="mono">${esc(r.min ?? '–')} – ${esc(r.max ?? '–')}</span>` },
        { key: 'method', label: 'Metode Ukur', render: (r) => esc(r.method || '-') }
      ],
      fields: [
        { key: 'productCode', label: 'Kode Produk', required: true, placeholder: 'PD-001' },
        { key: 'parameter', label: 'Nama Parameter', required: true, placeholder: 'Contoh: Lebar tas' },
        { key: 'target', label: 'Nilai Target', type: 'number', placeholder: '32' },
        { key: 'unit', label: 'Satuan', placeholder: 'cm / gram / N' },
        { key: 'min', label: 'Batas Minimum', type: 'number', placeholder: '31.5' },
        { key: 'max', label: 'Batas Maksimum', type: 'number', placeholder: '32.5' },
        { key: 'method', label: 'Metode Pengukuran', placeholder: 'Jangka sorong, timbangan, dll.' },
        { key: 'note', label: 'Catatan', type: 'textarea', span: 2, placeholder: 'Keterangan tambahan (opsional)' }
      ]
    },

    komposisi: {
      title: 'Form Komposisi Bahan', eyebrow: 'TEKNIK PRODUKSI', singular: 'Form',
      desc: 'Form komposisi bahan jadi sesuai template Word: golongan, material, warna, benang, dan spesifikasi produk.',
      collection: 'komposisi', custom: true
    }
  };

  const MODULE_ORDER = ['mesin', 'perawatan', 'proses', 'routing', 'bom', 'kualitas'];
  const COUNT_ORDER = [...MODULE_ORDER, 'komposisi'];

  const GOLONGAN = ['Dasar 1', 'Dasar 2', 'Dasar 3', 'Dasar 4', 'Ikat', 'Isi', 'Huruf 1', 'Huruf 2', 'Sistim', 'Latex 1', 'Latex 2', 'Pakan'];
  const SPECK_FIELDS = [
    { key: 'elongation', label: 'Elongation', pattern: 'Elongation :  %v%:    (cm)= 100   %', default: 'Elongation :  10:    (cm)= 100   %' },
    { key: 'tension', label: 'Tension', pattern: 'Tension      :       %v% GF/50%', default: 'Tension      :       GF/50%' },
    { key: 'jumlahJq', label: 'Jumlah JQ', pattern: 'Jumlah JQ           :             %v% Hook', default: 'Jumlah JQ           :             Hook' },
    { key: 'jumlahTangkai', label: 'Jumlah Tangkai', pattern: 'Jumlah Tangkai  :   %v%', default: 'Jumlah Tangkai  :   ' },
    { key: 'noSisir', label: 'No Sisir', pattern: 'No Sisir               :    %v%', default: 'No Sisir               :    ' },
    { key: 'kecepatan700', label: 'Kecepatan/menit (700 RPM)', pattern: 'Kecepatan/menit  :     %v% cm /700 RPM', default: 'Kecepatan/menit  :     cm /700 RPM' },
    { key: 'kecepatan900', label: 'Kecepatan/menit (900 RPM)', pattern: 'Kecepatan/menit  :     %v% cm /900 RPM', default: 'Kecepatan/menit  :     cm /900 RPM' },
    { key: 'jenisMesin', label: 'Jenis Mesin', pattern: 'Jenis Mesin         :     %v% DKY', default: 'Jenis Mesin         :     DKY' },
    { key: 'kepadatan', label: 'Kepadatan', pattern: 'Kepadatan           :         %v% Pick/inch', default: 'Kepadatan           :         Pick/inch' },
    { key: 'ketebalan', label: 'Ketebalan', pattern: 'Ketebalan            :       %v% mm', default: 'Ketebalan            :       mm' }
  ];

  const speckField = (key) => SPECK_FIELDS.find((f) => f.key === key);
  const speckFieldFromText = (text) => {
    const normalize = (value) => String(value ?? '').toLowerCase()
      .replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/\s*([/:])\s*/g, '$1').trim();
    const content = normalize(text);
    const matches = SPECK_FIELDS.filter((f) => {
      const before = f.pattern.split('%v%')[0].trim();
      const label = f.label.replace(/\s*\([^)]*\)\s*$/, '');
      return content.includes(normalize(before)) || content.includes(normalize(label));
    });
    if (matches.length < 2) return matches[0] || null;
    const rpm = content.match(/\b(700|900)\s*rpm\b/);
    return rpm ? matches.find((f) => f.key.endsWith(rpm[1])) || matches[0] : matches[0];
  };
  const speckDisplay = (key, value) => {
    const f = speckField(key);
    if (!f) return String(value ?? '');
    return value ? f.pattern.replace('%v%', String(value)) : f.default;
  };
  const speckParse = (key, text) => {
    const f = speckField(key);
    let s = String(text ?? '').trim();
    if (!f) return s;
    const [before, after] = f.pattern.split('%v%');
    const head = before.trim();
    const tail = after.trim();
    const flexible = (value) => value.trim().split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*');
    if (head) {
      const prefix = new RegExp(`^${flexible(head)}\\s*`, 'i');
      while (prefix.test(s)) s = s.replace(prefix, '');
    }
    if (tail) {
      const suffix = new RegExp(`\\s*${flexible(tail)}$`, 'i');
      while (suffix.test(s)) s = s.replace(suffix, '');
    }
    const numericFields = ['elongation', 'tension', 'jumlahJq', 'jumlahTangkai', 'noSisir', 'kecepatan700', 'kecepatan900', 'kepadatan', 'ketebalan'];
    if (numericFields.includes(key)) {
      const number = s.match(/[-+]?\d+(?:[.,]\d+)?/);
      if (number) return number[0];
    }
    return s.trim();
  };
  const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

  const state = {
    module: 'dashboard',
    search: '',
    filters: {},
    sort: { key: null, dir: 'asc' },
    page: 1
  };

  /* ---------- Lookups ---------- */
  const machineOf = (id) => db.machines.find((m) => m.id === id) || null;
  const processOf = (id) => db.processes.find((p) => p.id === id) || null;
  const machineLabel = (id) => { const m = machineOf(id); return m ? `${m.code} — ${m.name}` : 'Mesin tidak ditemukan'; };
  const processLabel = (id) => { const p = processOf(id); return p ? `${p.code} — ${p.name}` : 'Proses tidak ditemukan'; };
  const uniqueProducts = (code) => {
    const codes = new Set();
    ['routings', 'bom', 'quality'].forEach((k) => db[k].forEach((r) => { if (r.productCode) codes.add(r.productCode); }));
    return code ? Array.from(codes).filter((c) => c === code) : Array.from(codes).sort();
  };
  const serviceCell = (date) => {
    if (!date) return '<span class="muted">-</span>';
    const s = daysUntil(date);
    if (s === null) return '-';
    if (s < 0) return `<span class="badge bad plain">${fmtDate(date)} · telat ${Math.abs(s)}h</span>`;
    if (s <= 14) return `<span class="badge warn plain">${fmtDate(date)} · ${s}h</span>`;
    return `<span class="mono">${fmtDate(date)}</span>`;
  };

  /* ---------- Form Komposisi Bahan ---------- */
  const emptyKomposisi = () => ({
    noForm: '', tanggal: todayISO(), noSampel: '', customer: '', lebar: '', finishing: '', beratYard: '',
    rows: GOLONGAN.map((g) => ({ golongan: g, material: '', warna: '', jumlahBenang: '', persen: '' })),
    speck: SPECK_FIELDS.reduce((o, f) => ({ ...o, [f.key]: '' }), {}),
    efisiensi: '', antisipasiProduksi: '', dibuat: '', disetujui: ''
  });

  function normalizeKomposisi(r) {
    const base = emptyKomposisi();
    if (!r || typeof r !== 'object') return base;
    const out = { ...base, ...r, id: r.id || uid() };
    out.rows = GOLONGAN.map((g, i) => ({ ...base.rows[i], ...((r.rows || [])[i] || {}) }));
    out.speck = SPECK_FIELDS.reduce((o, f) => ({
      ...o, [f.key]: speckParse(f.key, (r.speck || {})[f.key] || '')
    }), {});
    return out;
  }

  const komposisiOf = (id) => db.komposisi.find((r) => r.id === id) || null;

  function renderKomposisi() {
    const q = state.search.trim().toLowerCase();
    let rows = db.komposisi.slice().sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')));
    if (q) rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const shown = rows.slice(start, start + PAGE_SIZE);

    el('#main-content').innerHTML = `
      <div class="section-head">
        <div><h2>Form Komposisi Bahan</h2><p>${esc(SCHEMAS.komposisi.desc)}</p></div>
        <div class="section-actions">
          <button class="btn" type="button" data-action="komposisi-import">${ICON.up} Impor dari Word</button>
          <button class="btn btn-primary" type="button" data-action="komposisi-add">${ICON.plus} Tambah Form</button>
        </div>
      </div>
      <section class="card">
        <div class="toolbar">
          <span class="field-inline">Template: <b>FORM KOMPOSISI BAHAN.docx</b></span>
          <span class="toolbar-info" id="toolbar-info">${rows.length ? `Menampilkan ${start + 1}–${Math.min(start + PAGE_SIZE, rows.length)} dari ${rows.length} form` : 'Belum ada form'}</span>
        </div>
        <div id="komposisi-area">
          ${shown.length ? `
            <div class="table-wrap"><table class="data-table">
              <thead><tr><th>No. FORM</th><th>Tanggal</th><th>Customer</th><th>No. Sampel</th><th>Lebar</th><th>Finishing</th><th class="right">Aksi</th></tr></thead>
              <tbody>${shown.map((r) => `
                <tr>
                  <td><span class="mono">${esc(r.noForm || '-')}</span></td>
                  <td><span class="mono">${fmtDate(r.tanggal)}</span></td>
                  <td><span class="cell-title">${esc(r.customer || '-')}</span></td>
                  <td>${esc(r.noSampel || '-')}</td>
                  <td>${esc(r.lebar || '-')}</td>
                  <td>${esc(r.finishing || '-')}</td>
                  <td><div class="row-actions">
                    <button class="btn btn-sm" type="button" data-action="komposisi-view" data-id="${esc(r.id)}" title="Lihat form">${ICON.view} Lihat</button>
                    <button class="btn btn-sm" type="button" data-action="komposisi-word" data-id="${esc(r.id)}" title="Unduh Word">${ICON.down} Word</button>
                    <button class="btn btn-sm btn-icon" type="button" data-action="komposisi-edit" data-id="${esc(r.id)}" title="Ubah">${ICON.edit}</button>
                    <button class="btn btn-sm btn-icon btn-danger" type="button" data-action="komposisi-delete" data-id="${esc(r.id)}" title="Hapus">${ICON.trash}</button>
                  </div></td>
                </tr>`).join('')}</tbody>
            </table></div>
            ${rows.length > PAGE_SIZE ? `<div class="pagination"><span>Halaman ${state.page} dari ${totalPages}</span><div class="page-buttons">
              <button class="btn btn-sm" type="button" data-action="page" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>Sebelumnya</button>
              ${pageNumbers(state.page, totalPages).map((p) => p === '…' ? '<span class="muted">…</span>' : `<button class="page-num ${p === state.page ? 'active' : ''}" type="button" data-action="page" data-page="${p}">${p}</button>`).join('')}
              <button class="btn btn-sm" type="button" data-action="page" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''}>Berikutnya</button>
            </div></div>` : ''}`
            : `<div class="empty-state">${ICON.search}<strong>Belum ada form komposisi</strong>
                <div>Tambah form baru atau impor dari file Word.</div>
                <div style="margin-top:14px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
                  <button class="btn" type="button" data-action="komposisi-import">${ICON.up} Impor Word</button>
                  <button class="btn btn-primary" type="button" data-action="komposisi-add">${ICON.plus} Tambah Form</button>
                </div></div>`}
        </div>
      </section>`;
  }

  function renderKomposisiArea() { renderKomposisi(); }

  async function komposisiPreviewHTML(id) {
    const rec = komposisiOf(id);
    if (!rec) return '';
    const { doc, styleInfo } = await buildKomposisiDoc(rec);
    return docxToKomposisiHtml(doc, styleInfo);
  }

  async function openKomposisiView(id) {
    const rec = komposisiOf(id);
    if (!rec) { toast('Form tidak ditemukan.', 'err'); return; }
    try {
      const body = await komposisiPreviewHTML(id);
      modal({
        title: 'Lihat Form Komposisi',
        sub: rec.noForm || 'Form komposisi bahan',
        wide: true,
        body,
        footer: `<button class="btn" type="button" data-action="close-modal">Tutup</button>
                 <button class="btn" type="button" data-action="komposisi-cetak" data-id="${esc(id)}">${ICON.print} Cetak</button>
                 <button class="btn" type="button" data-action="komposisi-edit" data-id="${esc(id)}">${ICON.edit} Ubah</button>
                 <button class="btn btn-primary" type="button" data-action="komposisi-word" data-id="${esc(id)}">${ICON.down} Unduh Word</button>`
      });
    } catch (err) {
      console.error('[Komposisi] preview', err);
      toast('Gagal memuat preview Word.', 'err');
    }
  }

  async function printKomposisi(id) {
    try {
      const html = await komposisiPreviewHTML(id);
      if (!html) return;
      let area = el('#print-area');
      if (!area) {
        area = document.createElement('div');
        area.id = 'print-area';
        document.body.appendChild(area);
      }
      area.innerHTML = html;
      const cleanup = () => {
        area.innerHTML = '';
        window.removeEventListener('afterprint', cleanup);
        window.removeEventListener('focus', cleanup);
        clearTimeout(failsafe);
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      window.addEventListener('focus', cleanup, { once: true });
      // Jangan kosongkan area cetak sebelum dialog print ditutup: sebagian
      // browser merender ulang preview saat interaksi pertama pengguna.
      const failsafe = setTimeout(cleanup, 60000);
      window.print();
    } catch (err) {
      console.error('[Komposisi] print', err);
      toast('Gagal menyiapkan cetakan.', 'err');
    }
  }

  function openKomposisiForm(id) {
    const existing = id ? komposisiOf(id) : null;
    if (id && !existing) { toast('Form tidak ditemukan.', 'err'); return; }
    const r = existing ? normalizeKomposisi(existing) : emptyKomposisi();
    const input = (name, value, placeholder) =>
      `<input name="${name}" value="${esc(value)}" placeholder="${esc(placeholder || '')}">`;
    const identity = `
      <div class="comp-section">
        <h4>Identitas Form</h4>
        <div class="form-grid">
          <div class="field"><label>No. FORM <span class="req">*</span></label>${input('noForm', r.noForm, 'FK-001')}</div>
          <div class="field"><label>Tanggal</label><input type="date" name="tanggal" value="${esc(r.tanggal)}"></div>
          <div class="field"><label>No. Sampel</label>${input('noSampel', r.noSampel, 'S-001')}</div>
          <div class="field"><label>Customer</label>${input('customer', r.customer, 'Nama customer')}</div>
          <div class="field"><label>Lebar</label>${input('lebar', r.lebar, 'cm / inch')}</div>
          <div class="field"><label>Finishing</label>${input('finishing', r.finishing, 'Jenis finishing')}</div>
          <div class="field span-2"><label>Berat per Yard (gr/yrd)</label>${input('beratYard', r.beratYard, 'Contoh: 320')}</div>
        </div>
      </div>`;
    const rowsHtml = GOLONGAN.map((g, i) => {
      const row = r.rows[i];
      return `<tr>
        <td>${esc(g)}</td>
        <td>${input('mat-' + i, row.material, 'Material')}</td>
        <td>${input('wrn-' + i, row.warna, 'Warna')}</td>
        <td>${input('ben-' + i, row.jumlahBenang, 'Jumlah benang')}</td>
        <td>${input('pct-' + i, row.persen, '%')}</td>
      </tr>`;
    }).join('');
    const komposisi = `
      <div class="comp-section">
        <h4>Komposisi Bahan</h4>
        <div class="table-wrap"><table class="comp-table">
          <thead><tr><th>Golongan</th><th class="col-material">Material</th><th class="col-warna">Warna</th><th class="col-benang">Jumlah benang</th><th class="col-persen">%</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table></div>
      </div>`;
    const speck = `
      <div class="comp-section">
        <h4>Speck Produk</h4>
        <div class="spec-grid">${SPECK_FIELDS.map((f) => `
          <div class="field"><label>${esc(f.label)}</label>${input('speck-' + f.key, r.speck[f.key], 'Isi nilai')}</div>`).join('')}</div>
      </div>`;
    const lain = `
      <div class="comp-section">
        <div class="comp-approval">
          <div class="comp-anticipation">
            <label>Antisipasi Produksi:</label>
            <input name="antisipasiProduksi" value="${esc(r.antisipasiProduksi)}" aria-label="Antisipasi Produksi">
          </div>
          <div class="comp-approval-bottom">
            <div class="comp-efficiency">
              <strong>EFISIENSI</strong>
              <input name="efisiensi" value="${esc(r.efisiensi)}" aria-label="Efisiensi">
            </div>
            <div class="comp-signatures">
              <div class="comp-signature">
                <strong>DIBUAT</strong>
                <input name="dibuat" value="${esc(r.dibuat)}" aria-label="Dibuat">
              </div>
              <div class="comp-signature">
                <strong>DISETUJUI</strong>
                <input name="disetujui" value="${esc(r.disetujui)}" aria-label="Disetujui">
              </div>
            </div>
          </div>
        </div>
      </div>`;

    modal({
      title: `${existing ? 'Ubah' : 'Tambah'} Form Komposisi`,
      sub: r.noForm || 'Form komposisi bahan',
      body: `<form id="komposisi-form">${identity}${komposisi}${speck}${lain}</form>`,
      footer: `<button class="btn" type="button" data-action="close-modal">Batal</button>
               <button class="btn btn-primary" type="button" data-action="save-komposisi" data-id="${esc(id || '')}">Simpan Form</button>`
    });
    el('#komposisi-form').addEventListener('submit', (e) => { e.preventDefault(); saveKomposisi(id); });
  }

  function saveKomposisi(id) {
    const form = el('#komposisi-form');
    if (!form || !form.reportValidity()) return;
    const fd = new FormData(form);
    const val = (k) => String(fd.get(k) ?? '').trim();
    if (!val('noForm')) { toast('No. FORM wajib diisi.', 'warn'); return; }
    const base = id ? normalizeKomposisi(komposisiOf(id)) : { ...emptyKomposisi(), id: uid(), createdAt: nowISO() };
    ['noForm', 'tanggal', 'noSampel', 'customer', 'lebar', 'finishing', 'beratYard', 'antisipasiProduksi', 'efisiensi', 'dibuat', 'disetujui']
      .forEach((k) => { base[k] = val(k); });
    base.rows = GOLONGAN.map((g, i) => ({
      golongan: g, material: val('mat-' + i), warna: val('wrn-' + i),
      jumlahBenang: val('ben-' + i), persen: val('pct-' + i)
    }));
    base.speck = SPECK_FIELDS.reduce((o, f) => ({ ...o, [f.key]: val('speck-' + f.key) }), {});
    base.updatedAt = nowISO();
    if (id) {
      const idx = db.komposisi.findIndex((r) => r.id === id);
      if (idx >= 0) db.komposisi[idx] = base;
      logActivity(`Mengubah form komposisi: ${base.noForm}`);
    } else {
      db.komposisi.push(base);
      logActivity(`Menambah form komposisi: ${base.noForm}`);
    }
    saveDB(); closeModal(); render();
    toast(id ? 'Form komposisi diperbarui.' : 'Form komposisi disimpan.', 'ok');
  }

  function deleteKomposisi(id) {
    const r = komposisiOf(id);
    if (!r) return;
    confirmModal({
      title: 'Hapus Form Komposisi', danger: true, confirmLabel: 'Ya, hapus',
      message: `Yakin menghapus form ${r.noForm || '(tanpa nomor)'}?`,
      onConfirm: () => {
        db.komposisi = db.komposisi.filter((x) => x.id !== id);
        logActivity(`Menghapus form komposisi: ${r.noForm || id}`);
        saveDB(); render(); toast('Form dihapus.', 'ok');
      }
    });
  }

  const wordText = (node) => Array.from(node.getElementsByTagNameNS(WORD_NS, 't'))
    .map((t) => t.textContent || '').join('');

  function appendWordRun(p, text) {
    const doc = p.ownerDocument;
    const run = doc.createElementNS(WORD_NS, 'r');
    const t = doc.createElementNS(WORD_NS, 't');
    t.textContent = String(text);
    run.appendChild(t);
    p.appendChild(run);
  }

  function appendWordParagraph(node, text) {
    const p = node.ownerDocument.createElementNS(WORD_NS, 'p');
    appendWordRun(p, text);
    node.appendChild(p);
  }

  const wordParagraphOf = (node) => {
    const found = Array.from(node.children).find((n) => n.localName === 'p');
    if (found) return found;
    const p = node.ownerDocument.createElementNS(WORD_NS, 'p');
    node.appendChild(p);
    return p;
  };

  function setWordText(node, text) {
    const ts = node.getElementsByTagNameNS(WORD_NS, 't');
    if (ts.length) {
      ts[0].textContent = String(text);
      for (let i = 1; i < ts.length; i++) ts[i].textContent = '';
      return;
    }
    appendWordRun(wordParagraphOf(node), text);
  }

  function appendWordRunStyled(p, text, rPrTemplate) {
    const doc = p.ownerDocument;
    const run = doc.createElementNS(WORD_NS, 'r');
    if (rPrTemplate) run.appendChild(rPrTemplate.cloneNode(true));
    const t = doc.createElementNS(WORD_NS, 't');
    t.setAttribute('xml:space', 'preserve');
    t.textContent = String(text);
    run.appendChild(t);
    p.appendChild(run);
  }

  function appendWordTab(p, rPrTemplate) {
    const doc = p.ownerDocument;
    const run = doc.createElementNS(WORD_NS, 'r');
    if (rPrTemplate) run.appendChild(rPrTemplate.cloneNode(true));
    run.appendChild(doc.createElementNS(WORD_NS, 'tab'));
    p.appendChild(run);
  }

  function ensureWordTabStop(pPr, posTwips) {
    if (!pPr) return;
    const doc = pPr.ownerDocument;
    let tabs = Array.from(pPr.children).find((n) => n.localName === 'tabs');
    if (!tabs) {
      tabs = doc.createElementNS(WORD_NS, 'tabs');
      const anchor = Array.from(pPr.children)
        .find((n) => ['spacing', 'ind', 'jc', 'rPr'].includes(n.localName));
      if (anchor) pPr.insertBefore(tabs, anchor);
      else pPr.appendChild(tabs);
    }
    Array.from(tabs.children).forEach((n) => tabs.removeChild(n));
    const tab = doc.createElementNS(WORD_NS, 'tab');
    tab.setAttributeNS(WORD_NS, 'w:val', 'left');
    tab.setAttributeNS(WORD_NS, 'w:pos', String(posTwips));
    tabs.appendChild(tab);
  }

  // Baris meta (Tanggal/No. FORM, dsb) tanpa membuang struktur tab dari template.
  // Tab stop eksplisit di 360pt membuat kolom kanan tetap pada posisinya, baik
  // di preview maupun di file Word hasil ekspor.
  function wordFirstRunRPr(p) {
    const firstRun = Array.from(p.children).find((n) => n.localName === 'r');
    return firstRun
      ? Array.from(firstRun.children).find((n) => n.localName === 'rPr') : null;
  }

  function fillWordMetaLine(p, leftText, rightText) {
    if (!p) return;
    const rPr = wordFirstRunRPr(p);
    const pPr = Array.from(p.children).find((n) => n.localName === 'pPr');
    Array.from(p.children).forEach((n) => { if (n !== pPr) p.removeChild(n); });
    ensureWordTabStop(pPr, 7200); // 7200 twips = 360pt = 480px
    appendWordRunStyled(p, leftText, rPr);
    appendWordTab(p, rPr);
    appendWordRunStyled(p, rightText, rPr);
  }

  const findWordParagraph = (doc, needle) => Array.from(doc.getElementsByTagNameNS(WORD_NS, 'p'))
    .find((p) => wordText(p).includes(needle));

  function findKomposisiTable(doc) {
    return Array.from(doc.getElementsByTagNameNS(WORD_NS, 'tbl')).find((tbl) => {
      const first = tbl.getElementsByTagNameNS(WORD_NS, 'tr')[0];
      if (!first) return false;
      const head = wordText(first);
      return head.includes('Golongan') && head.includes('Material');
    });
  }

  function tableRows(tbl) { return Array.from(tbl.getElementsByTagNameNS(WORD_NS, 'tr')); }
  function rowCells(tr) { return Array.from(tr.children).filter((n) => n.localName === 'tc'); }

  const nsKids = (node, name) => node && node.children
    ? Array.from(node.children).filter((n) => n.localName === name) : [];
  const nsAttr = (node, name) => node
    ? (node.getAttribute(name, WORD_NS) || node.getAttribute('w:' + name) || '') : '';
  const twipsToPx = (v) => (Number(v) || 0) / 15;

  function readSpacingProps(pPr) {
    const out = {};
    if (!pPr) return out;
    const sp = nsKids(pPr, 'spacing')[0];
    if (sp) {
      const before = nsAttr(sp, 'before');
      const after = nsAttr(sp, 'after');
      const line = nsAttr(sp, 'line');
      const rule = nsAttr(sp, 'lineRule');
      if (before !== '') out.before = Number(before) || 0;
      if (after !== '') out.after = Number(after) || 0;
      if (line !== '') out.line = Number(line) || 0;
      if (rule) out.lineRule = rule;
    }
    const jc = nsKids(pPr, 'jc')[0];
    if (jc) out.align = nsAttr(jc, 'val');
    const ind = nsKids(pPr, 'ind')[0];
    if (ind) {
      const left = nsAttr(ind, 'left') || nsAttr(ind, 'start');
      const first = nsAttr(ind, 'firstLine');
      const hanging = nsAttr(ind, 'hanging');
      if (left !== '') out.indLeft = Number(left) || 0;
      if (first !== '') out.indFirst = Number(first) || 0;
      if (hanging !== '') out.indHanging = Number(hanging) || 0;
    }
    return out;
  }

  function readFirstTabStop(pPr) {
    const tabs = pPr ? nsKids(pPr, 'tabs')[0] : null;
    const tab = tabs ? nsKids(tabs, 'tab')[0] : null;
    if (!tab) return null;
    return {
      pos: Number(nsAttr(tab, 'pos')) || 0,
      val: nsAttr(tab, 'val') || 'left'
    };
  }

  function readRunProps(rPr) {
    const out = {};
    if (!rPr) return out;
    const sz = nsKids(rPr, 'sz')[0];
    if (sz) out.size = Number(nsAttr(sz, 'val')) || 0;
    if (nsKids(rPr, 'b').length || nsKids(rPr, 'bCs').length) out.bold = true;
    if (nsKids(rPr, 'i').length || nsKids(rPr, 'iCs').length) out.italic = true;
    return out;
  }

  function parseWordStyles(xml) {
    const defaults = {
      p: { before: 0, after: 0, line: 240, lineRule: 'auto' },
      r: { size: 22 }
    };
    const styles = {};
    if (!xml) return { defaults, styles };
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const dd = doc.getElementsByTagNameNS(WORD_NS, 'docDefaults')[0];
    if (dd) {
      const pPr = nsKids(nsKids(dd, 'pPrDefault')[0], 'pPr')[0];
      if (pPr) Object.assign(defaults.p, readSpacingProps(pPr));
      const rPr = nsKids(nsKids(dd, 'rPrDefault')[0], 'rPr')[0];
      if (rPr) Object.assign(defaults.r, readRunProps(rPr));
    }
    Array.from(doc.getElementsByTagNameNS(WORD_NS, 'style')).forEach((st) => {
      const id = nsAttr(st, 'styleId');
      if (!id) return;
      const basedOn = nsKids(st, 'basedOn')[0];
      const pPr = nsKids(st, 'pPr')[0];
      const rPr = nsKids(st, 'rPr')[0];
      styles[id] = {
        basedOn: basedOn ? nsAttr(basedOn, 'val') : '',
        p: pPr ? readSpacingProps(pPr) : null,
        r: rPr ? readRunProps(rPr) : null
      };
    });
    return { defaults, styles };
  }

  function styleChain(styles, id) {
    const chain = [];
    const seen = new Set();
    let cur = id;
    while (cur && styles[cur] && !seen.has(cur)) {
      seen.add(cur);
      chain.unshift(styles[cur]);
      cur = styles[cur].basedOn;
    }
    return chain;
  }

  function resolveParagraphStyle(styles, id, defaults) {
    const out = { ...defaults.p };
    styleChain(styles, id).forEach((s) => { if (s.p) Object.assign(out, s.p); });
    return out;
  }

  function wordRunHtml(run, ctx) {
    let inner = '';
    Array.from(run.children).forEach((child) => {
      if (child.localName === 't') inner += esc(child.textContent || '');
      else if (child.localName === 'tab') inner += '\t';
      else if (child.localName === 'br') inner += '<br>';
    });
    const rPr = nsKids(run, 'rPr')[0];
    if (rPr) {
      if (nsKids(rPr, 'b').length || nsKids(rPr, 'bCs').length) inner = `<b>${inner}</b>`;
      if (nsKids(rPr, 'i').length || nsKids(rPr, 'iCs').length) inner = `<i>${inner}</i>`;
      const sz = nsKids(rPr, 'sz')[0];
      if (sz) {
        const pt = (Number(nsAttr(sz, 'val')) || ctx.defaults.r.size) / 2;
        inner = `<span style="font-size:${pt}pt">${inner}</span>`;
      }
    }
    return inner;
  }

  function wordParaHtml(p, ctx) {
    const runs = [];
    Array.from(p.children).forEach((child) => {
      if (child.localName === 'r') runs.push(child);
      else if (child.localName === 'hyperlink') {
        Array.from(child.children).forEach((n) => { if (n.localName === 'r') runs.push(n); });
      }
    });

    // Tab stop Word bersifat tetap (default 720 twips = 48px). Spasi pengisi
    // tepat sebelum tab bisa mendorong posisi melewati satu tab stop di browser
    // (lebar spasi font web sedikit berbeda dari Word), sehingga label kanan
    // menjadi bergeser. Buang spasi tersebut agar tab mendarat di stop yang sama.
    runs.forEach((run, i) => {
      if (i + 1 >= runs.length) return;
      const firstContent = Array.from(runs[i + 1].children)
        .find((n) => n.localName === 't' || n.localName === 'tab' || n.localName === 'br');
      if (!firstContent || firstContent.localName !== 'tab') return;
      const texts = Array.from(run.getElementsByTagNameNS(WORD_NS, 't'));
      for (let k = texts.length - 1; k >= 0; k--) {
        const node = texts[k];
        const val = node.textContent || '';
        if (!val) continue;
        const trimmed = val.replace(/[ ]+$/, '');
        if (trimmed !== val) node.textContent = trimmed;
        break;
      }
    });

    const pPr = nsKids(p, 'pPr')[0];
    const pStyleId = pPr ? nsAttr(nsKids(pPr, 'pStyle')[0], 'val') : '';
    const baseStyleId = ctx.inTable ? (ctx.tableStyleId || 'TableGrid') : pStyleId;
    const sp = { ...resolveParagraphStyle(ctx.styles, baseStyleId, ctx.defaults), ...readSpacingProps(pPr) };

    const css = [];
    if (sp.before) css.push(`margin-top:${twipsToPx(sp.before).toFixed(2)}px`);
    if (sp.after) css.push(`margin-bottom:${twipsToPx(sp.after).toFixed(2)}px`);
    if (sp.line) {
      if (sp.lineRule === 'auto') {
        // Word: line=259/auto ~ 1.079 baris. Faktor normal sedikit lebih rapat
        // di dalam sel tabel agar tinggi baris sama dengan template Word.
        const lhFactor = ctx.inTable ? 1.127 : 1.15;
        css.push(`line-height:${((sp.line / 240) * lhFactor).toFixed(4)}`);
      } else {
        css.push(`line-height:${twipsToPx(sp.line).toFixed(2)}px`);
      }
    }
    if (sp.align === 'center') css.push('text-align:center');
    else if (sp.align === 'right') css.push('text-align:right');
    else if (sp.align === 'both' || sp.align === 'distribute') css.push('text-align:justify');
    if (sp.indLeft) css.push(`margin-left:${twipsToPx(sp.indLeft).toFixed(2)}px`);
    if (sp.indFirst) css.push(`text-indent:${twipsToPx(sp.indFirst).toFixed(2)}px`);
    if (sp.indHanging) css.push(`text-indent:-${twipsToPx(sp.indHanging).toFixed(2)}px`);

    const tabStop = readFirstTabStop(pPr);
    const tabRunIndex = runs.findIndex((run) => {
      const content = Array.from(run.children).filter((n) => n.localName !== 'rPr');
      return content.length > 0 && content.every((n) => n.localName === 'tab');
    });
    if (tabStop && tabStop.pos > 0 && tabRunIndex >= 0) {
      const leftHtml = runs.slice(0, tabRunIndex).map((run) => wordRunHtml(run, ctx)).join('');
      const rightHtml = runs.slice(tabRunIndex + 1).map((run) => wordRunHtml(run, ctx)).join('');
      const cols = `grid-template-columns:${twipsToPx(tabStop.pos).toFixed(2)}px 1fr`;
      return `<p class="word-p word-meta" style="${[...css, cols].join(';')}">`
        + `<span class="word-meta-left">${leftHtml || '&nbsp;'}</span>`
        + `<span class="word-meta-right">${rightHtml || '&nbsp;'}</span></p>`;
    }

    let inner = '';
    runs.forEach((run) => { inner += wordRunHtml(run, ctx); });
    Array.from(p.children).forEach((child) => {
      if (child.localName === 't') inner += esc(child.textContent || '');
    });

    return `<p class="word-p"${css.length ? ` style="${css.join(';')}"` : ''}>${inner || '&nbsp;'}</p>`;
  }

  function cellBorderStyle(tcPr) {
    const borders = tcPr ? nsKids(tcPr, 'tcBorders')[0] : null;
    if (!borders) return '';
    const css = [];
    ['top', 'right', 'bottom', 'left'].forEach((side) => {
      const node = nsKids(borders, side)[0];
      if (!node) return;
      const val = nsAttr(node, 'val');
      if (val === 'nil' || val === 'none') css.push(`border-${side}:0`);
      else if (val === 'single') {
        const sz = Number(nsAttr(node, 'sz')) || 4;
        css.push(`border-${side}:${(sz / 8).toFixed(2)}pt solid #000`);
      }
    });
    return css.join(';');
  }

  function wordTableHtml(tbl, ctx) {
    const tblPr = nsKids(tbl, 'tblPr')[0];
    const tableStyleId = tblPr ? nsAttr(nsKids(tblPr, 'tblStyle')[0], 'val') : '';
    const isCompositionTable = wordText(tbl).includes('Golongan') && wordText(tbl).includes('Speck Produk');
    const gridNode = nsKids(tbl, 'tblGrid')[0];
    const widths = nsKids(gridNode, 'gridCol').map((c) => twipsToPx(nsAttr(c, 'w')));
    const total = widths.reduce((a, b) => a + b, 0);
    const colgroup = widths.length
      ? `<colgroup>${widths.map((w) => `<col style="width:${(w / total * 100).toFixed(3)}%">`).join('')}</colgroup>`
      : '';

    const rows = nsKids(tbl, 'tr').map((tr) => {
      const trPr = nsKids(tr, 'trPr')[0];
      const trHeight = trPr ? nsKids(trPr, 'trHeight')[0] : null;
      const h = trHeight ? twipsToPx(nsAttr(trHeight, 'val')) : 0;
      const cells = nsKids(tr, 'tc').map((tc, cellIndex) => {
        const compactSpeck = isCompositionTable && cellIndex === 5;
        if (compactSpeck) {
          const tcPr = nsKids(tc, 'tcPr')[0];
          if (tcPr && !nsKids(tcPr, 'noWrap').length) {
            tcPr.appendChild(tc.ownerDocument.createElementNS(WORD_NS, 'w:noWrap'));
          }
          Array.from(tc.getElementsByTagNameNS(WORD_NS, 'rPr')).forEach((rPr) => {
            let size = nsKids(rPr, 'sz')[0];
            if (!size) {
              size = tc.ownerDocument.createElementNS(WORD_NS, 'w:sz');
              rPr.appendChild(size);
            }
            size.setAttributeNS(WORD_NS, 'w:val', '17');
          });
        }
        const tcPr = nsKids(tc, 'tcPr')[0];
        const spanNode = tcPr ? nsKids(tcPr, 'gridSpan')[0] : null;
        const span = spanNode ? Number(nsAttr(spanNode, 'val')) || 1 : 1;
        const inner = nsKids(tc, 'p')
          .map((p) => wordParaHtml(p, { ...ctx, inTable: true, tableStyleId }))
          .join('') || '&nbsp;';
        const border = cellBorderStyle(tcPr);
        const cellClass = compactSpeck ? ' class="word-speck-cell"' : '';
        return `<td${cellClass}${span > 1 ? ` colspan="${span}"` : ''}${border ? ` style="${border}"` : ''}>${inner}</td>`;
      }).join('');
      return `<tr${h ? ` style="height:${h.toFixed(2)}px"` : ''}>${cells}</tr>`;
    }).join('');

    const tblW = tblPr ? nsKids(tblPr, 'tblW')[0] : null;
    const tblWidth = tblW && nsAttr(tblW, 'type') === 'dxa'
      ? twipsToPx(nsAttr(tblW, 'w')) : total;
    let style = tblWidth ? `width:${tblWidth.toFixed(2)}px;` : '';

    const floatPr = tblPr ? nsKids(tblPr, 'tblpPr')[0] : null;
    const meta = { float: false, vertAnchor: 'text', horzAnchor: 'margin' };
    if (floatPr) {
      const vert = nsAttr(floatPr, 'vertAnchor') || 'text';
      const horz = nsAttr(floatPr, 'horzAnchor') || 'margin';
      const xRaw = nsAttr(floatPr, 'tblpX');
      const yRaw = nsAttr(floatPr, 'tblpY');
      const x = xRaw ? twipsToPx(xRaw) : 0;
      const y = yRaw ? twipsToPx(yRaw) : 0;
      meta.float = true;
      meta.vertAnchor = vert;
      meta.horzAnchor = horz;

      // Floating table di Word bisa di-anchor ke halaman (page) atau ke paragraf
      // (text/margin). Untuk page, posisi absolut dihitung dari tepi halaman.
      // Untuk text/margin, tabel dibungkus anchor di dalam alur paragraf, jadi
      // left/top dihitung relatif terhadap anchor tersebut (bukan halaman).
      const left = vert === 'page'
        ? x
        : (horz === 'page' ? Math.max(0, x - twipsToPx(737)) : x);
      style += `position:absolute;left:${left.toFixed(2)}px;top:${y.toFixed(2)}px;background:#fff;z-index:2;`;
    }

    const noRight = tblPr && nsKids(nsKids(tblPr, 'tblBorders')[0], 'right')[0]
      && ['nil', 'none'].includes(nsAttr(nsKids(nsKids(tblPr, 'tblBorders')[0], 'right')[0], 'val'));
    const isEfisiensi = wordText(tbl).includes('EFISIENSI');
    const isSign = wordText(tbl).includes('DIBUAT');
    const tableClass = `word-tbl${floatPr ? ' word-float' : ''}${noRight ? ' no-right-edge' : ''}${isEfisiensi ? ' efisiensi' : ''}${isSign ? ' sign' : ''}${isCompositionTable ? ' composition' : ''}`;
    return {
      ...meta,
      markup: `<table class="${tableClass}"${style ? ` style="${style}"` : ''}>${colgroup}<tbody>${rows}</tbody></table>`
    };
  }

  function docxToKomposisiHtml(doc, styleInfo) {
    const body = doc.getElementsByTagNameNS(WORD_NS, 'body')[0];
    if (!body) return '';
    const { defaults, styles } = styleInfo || parseWordStyles('');
    const ctx = { defaults, styles };
    const flow = [];
    const floats = [];
    Array.from(body.children).forEach((node) => {
      if (node.localName === 'p') flow.push(wordParaHtml(node, { ...ctx, inTable: false, tableStyleId: '' }));
      else if (node.localName === 'tbl') {
        const table = wordTableHtml(node, ctx);
        if (!table.float) flow.push(table.markup);
        else if (table.vertAnchor === 'page') floats.push(table.markup);
        else flow.push(`<div class="word-anchor">${table.markup}</div>`);
      }
    });
    const basePt = defaults.r.size / 2;
    return `<div class="komposisi-doc word-doc" style="font-size:${basePt}pt"><div class="word-flow">${flow.join('')}</div>${floats.join('')}</div>`;
  }

  async function buildKomposisiDoc(record) {
    if (typeof JSZip === 'undefined' || !window.KOMPOSISI_TEMPLATE_BASE64) {
      throw new Error('Template Word belum termuat');
    }
    const r = normalizeKomposisi(record);
    const bin = atob(window.KOMPOSISI_TEMPLATE_BASE64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file('word/document.xml').async('string');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const stylesXml = zip.file('word/styles.xml')
      ? await zip.file('word/styles.xml').async('string') : '';
    const styleInfo = parseWordStyles(stylesXml);
    const tables = Array.from(doc.getElementsByTagNameNS(WORD_NS, 'tbl'));

    let p = findWordParagraph(doc, 'Tanggal');
    if (p) fillWordMetaLine(
      p,
      `Tanggal      : ${r.tanggal || '-'}`,
      `No. FORM : ${r.noForm || '-'}`
    );
    p = findWordParagraph(doc, 'No. sampel');
    if (p) fillWordMetaLine(
      p,
      `No. sampel : ${r.noSampel || '-'}`,
      `Customer   : ${r.customer || '-'}`
    );
    p = findWordParagraph(doc, 'Lebar');
    if (p) fillWordMetaLine(
      p,
      `Lebar          : ${r.lebar || '-'}`,
      `Finishing    : ${r.finishing || '-'}`
    );
    const berat = Number(String(r.beratYard).replace(',', '.')) || 0;
    const plus = r.beratYard ? (Math.round(berat * 1.03 * 100) / 100) : '-';
    p = findWordParagraph(doc, 'Berat/Yard');
    if (p) setWordText(p, `Berat/Yard = ${r.beratYard || '-'} gr/yrd + 3% = ${plus} gr/yrd`);
    p = findWordParagraph(doc, 'Antisipasi Produksi');
    if (p) setWordText(p, `Antisipasi Produksi: ${r.antisipasiProduksi || ''}`);

    const comp = findKomposisiTable(doc);
    if (comp) {
      tableRows(comp).slice(1).forEach((tr, i) => {
        const cells = rowCells(tr);
        if (cells.length < 6) return;
        cells.slice(0, 5).forEach((cell) => {
          Array.from(cell.getElementsByTagNameNS(WORD_NS, 'p')).forEach((paragraph) => {
            let pPr = nsKids(paragraph, 'pPr')[0];
            if (!pPr) {
              pPr = doc.createElementNS(WORD_NS, 'w:pPr');
              paragraph.insertBefore(pPr, paragraph.firstChild);
            }
            let alignment = nsKids(pPr, 'jc')[0];
            if (!alignment) {
              alignment = doc.createElementNS(WORD_NS, 'w:jc');
              const afterAlignment = Array.from(pPr.children).find((child) =>
                ['textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'].includes(child.localName)
              );
              pPr.insertBefore(alignment, afterAlignment || null);
            }
            alignment.setAttributeNS(WORD_NS, 'w:val', 'center');
          });
        });
        const speckCell = cells[5];
        const speckPr = nsKids(speckCell, 'tcPr')[0];
        if (speckPr && !nsKids(speckPr, 'noWrap').length) {
          speckPr.appendChild(doc.createElementNS(WORD_NS, 'w:noWrap'));
        }
        Array.from(speckCell.getElementsByTagNameNS(WORD_NS, 'rPr')).forEach((rPr) => {
          let size = nsKids(rPr, 'sz')[0];
          if (!size) {
            size = doc.createElementNS(WORD_NS, 'w:sz');
            rPr.appendChild(size);
          }
          size.setAttributeNS(WORD_NS, 'w:val', '17');
        });
        const row = r.rows[i];
        if (row) {
          setWordText(cells[1], row.material || '');
          setWordText(cells[2], row.warna || '');
          setWordText(cells[3], row.jumlahBenang || '');
          setWordText(cells[4], row.persen || '');
        }
        const sf = SPECK_FIELDS[i];
        if (sf && r.speck[sf.key]) setWordText(cells[5], speckDisplay(sf.key, r.speck[sf.key]));
      });
    }

    const eff = tables.find((t) => wordText(t).includes('EFISIENSI'));
    if (eff) {
      const cell = rowCells(tableRows(eff)[0])[0];
      if (cell) {
        const efPara = wordParagraphOf(cell);
        setWordText(efPara, 'EFISIENSI');
        if (r.efisiensi) {
          const valuePara = doc.createElementNS(WORD_NS, 'p');
          const pPr = nsKids(efPara, 'pPr')[0];
          if (pPr) valuePara.appendChild(pPr.cloneNode(true));
          appendWordRunStyled(valuePara, r.efisiensi, wordFirstRunRPr(efPara));
          cell.appendChild(valuePara);
        }
      }
    }

    const sign = tables.find((t) => wordText(t).includes('DIBUAT'));
    if (sign && tableRows(sign).length > 1) {
      const signPr = nsKids(nsKids(sign, 'tblPr')[0], 'tblpPr')[0];
      if (signPr && nsAttr(signPr, 'tblpY') !== '') {
        const y = Number(nsAttr(signPr, 'tblpY')) || 0;
        signPr.setAttributeNS(WORD_NS, 'w:tblpY', String(y + 400));
      }
      const cells = rowCells(tableRows(sign)[1]);
      if (cells[0] && r.dibuat) setWordText(cells[0], r.dibuat);
      if (cells[1] && r.disetujui) setWordText(cells[1], r.disetujui);
    }

    return { doc, zip, r, styleInfo };
  }

  async function generateKomposisiWord(id) {
    const record = komposisiOf(id);
    if (!record) { toast('Form tidak ditemukan.', 'err'); return; }
    try {
      const { doc, zip, r } = await buildKomposisiDoc(record);
      zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
      const blob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
      downloadBlob(blob, `Form Komposisi ${r.noForm || 'tanpa-nomor'}.docx`);
      toast('Word komposisi berhasil diunduh.', 'ok');
    } catch (err) {
      console.error('[Komposisi] generateWord', err);
      toast('Gagal membuat file Word.', 'err');
    }
  }

  function parseDateText(v) {
    const s = String(v || '').trim();
    let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    return todayISO();
  }

  async function importKomposisiWord(file) {
    if (!file) return;
    if (typeof JSZip === 'undefined') { toast('Library Word belum termuat.', 'err'); return; }
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const xml = await zip.file('word/document.xml').async('string');
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const r = emptyKomposisi();

      let p = findWordParagraph(doc, 'Tanggal');
      if (p) {
        const m = wordText(p).match(/Tanggal\s*:\s*(.*?)\s*No\.\s*FORM\s*:\s*(.*)/i);
        if (m) { r.tanggal = parseDateText(m[1]); r.noForm = m[2].trim(); }
      }
      p = findWordParagraph(doc, 'No. sampel');
      if (p) {
        const m = wordText(p).match(/No\.\s*sampel\s*:\s*(.*?)\s*Customer\s*:\s*(.*)/i);
        if (m) { r.noSampel = m[1].trim(); r.customer = m[2].trim(); }
      }
      p = findWordParagraph(doc, 'Lebar');
      if (p) {
        const m = wordText(p).match(/Lebar\s*:\s*(.*?)\s*Finishing\s*:\s*(.*)/i);
        if (m) { r.lebar = m[1].trim(); r.finishing = m[2].trim(); }
      }
      p = findWordParagraph(doc, 'Berat/Yard');
      if (p) {
        const m = wordText(p).match(/Berat\/Yard\s*=\s*([\d.,]+)/i);
        if (m) r.beratYard = m[1].replace(',', '.');
      }
      p = findWordParagraph(doc, 'Antisipasi Produksi');
      if (p) r.antisipasiProduksi = wordText(p).split(':').slice(1).join(':').trim();

      const comp = findKomposisiTable(doc);
      if (comp) {
        tableRows(comp).slice(1).forEach((tr, i) => {
          const cells = rowCells(tr);
          if (cells.length < 6) return;
          const label = wordText(cells[0]).trim();
          const idx = GOLONGAN.indexOf(label);
          const target = r.rows[idx >= 0 ? idx : i];
          if (target) {
            target.material = wordText(cells[1]).trim();
            target.warna = wordText(cells[2]).trim();
            target.jumlahBenang = wordText(cells[3]).trim();
            target.persen = wordText(cells[4]).trim();
          }
          const sf = speckFieldFromText(wordText(cells[5]));
          if (sf) r.speck[sf.key] = speckParse(sf.key, wordText(cells[5]));
        });
      }

      const tables = Array.from(doc.getElementsByTagNameNS(WORD_NS, 'tbl'));
      const eff = tables.find((t) => wordText(t).includes('EFISIENSI'));
      if (eff) r.efisiensi = wordText(rowCells(tableRows(eff)[0])[0]).replace('EFISIENSI', '').trim();
      const sign = tables.find((t) => wordText(t).includes('DIBUAT'));
      if (sign && tableRows(sign).length > 1) {
        const cells = rowCells(tableRows(sign)[1]);
        r.dibuat = cells[0] ? wordText(cells[0]).trim() : '';
        r.disetujui = cells[1] ? wordText(cells[1]).trim() : '';
      }

      confirmModal({
        title: 'Impor Form Komposisi',
        message: `Form "${r.noForm || '(tanpa nomor)'}" dari ${file.name} akan disimpan sebagai data baru. Lanjutkan?`,
        confirmLabel: 'Ya, simpan',
        onConfirm: () => {
          r.id = uid(); r.createdAt = nowISO(); r.updatedAt = nowISO();
          db.komposisi.push(r);
          logActivity(`Mengimpor form komposisi dari Word: ${r.noForm || file.name}`);
          saveDB(); render(); toast('Form komposisi berhasil diimpor.', 'ok');
        }
      });
    } catch (err) {
      console.error('[Komposisi] importWord', err);
      toast('Gagal membaca file Word.', 'err');
    }
  }

  /* ---------- Toast ---------- */
  function toast(message, type = 'info') {
    const root = el('#toast-root');
    if (!root) return;
    const icon = { ok: '✓', warn: '!', err: '✕', info: 'i' }[type] || 'i';
    const node = document.createElement('div');
    node.className = `toast ${type}`;
    node.innerHTML = `<span class="toast-icon">${icon}</span><span>${esc(message)}</span>`;
    root.appendChild(node);
    setTimeout(() => {
      node.classList.add('out');
      setTimeout(() => node.remove(), 220);
    }, 3600);
  }

  /* ---------- Modal ---------- */
  function closeModal() { const root = el('#modal-root'); if (root) root.innerHTML = ''; }

  function modal({ title, sub = '', body, footer, small = false, wide = false }) {
    const root = el('#modal-root');
    root.innerHTML = `
      <div class="modal-overlay">
        <div class="modal ${small ? 'small' : ''} ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-head">
            <div><h3>${esc(title)}</h3>${sub ? `<div class="modal-sub">${esc(sub)}</div>` : ''}</div>
            <button class="icon-btn" type="button" data-action="close-modal" aria-label="Tutup">${ICON.close}</button>
          </div>
          <div class="modal-body">${body}</div>
          ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
        </div>
      </div>`;
    const overlay = root.querySelector('.modal-overlay');
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) event.stopPropagation();
    });
    const firstField = root.querySelector('input, select, textarea');
    if (firstField) setTimeout(() => firstField.focus(), 30);
  }

  function confirmModal({ title, message, confirmLabel = 'Ya, lanjutkan', danger = false, onConfirm }) {
    modal({
      title, small: true,
      body: `<p style="margin:0;font-size:13px;color:var(--text-soft)">${esc(message)}</p>`,
      footer: `<button class="btn" type="button" data-action="close-modal">Batal</button>
               <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-action="confirm-yes">${esc(confirmLabel)}</button>`
    });
    el('[data-action="confirm-yes"]').addEventListener('click', () => { closeModal(); onConfirm(); });
  }

  /* ---------- Filtering & sorting ---------- */
  function filterOptions(filter, module) {
    if (filter.optionsFrom) {
      const cfg = filter.optionsFrom;
      const rows = db[cfg.collection] || [];
      const seen = new Set();
      return rows.map((r) => ({
        value: String(r[cfg.value]),
        label: cfg.label ? cfg.label(r) : String(r[cfg.value])
      })).filter((o) => {
        if (!o.value || seen.has(o.value)) return false;
        seen.add(o.value); return true;
      }).sort((a, b) => a.label.localeCompare(b.label, 'id-ID'));
    }
    if (filter.options) return filter.options.map((v) => ({ value: v, label: v }));
    if (filter.from) {
      const values = (db[SCHEMAS[filter.from].collection] || [])
        .map((r) => r[filter.fromKey]).filter((v) => v !== undefined && v !== null && v !== '');
      return Array.from(new Set(values)).sort((a, b) => String(a).localeCompare(String(b), 'id-ID'))
        .map((v) => ({ value: String(v), label: String(v) }));
    }
    return [];
  }

  function filteredRows(module) {
    const s = SCHEMAS[module];
    let rows = (db[s.collection] || []).slice();
    const filters = state.filters[module] || {};
    Object.entries(filters).forEach(([key, value]) => {
      if (!value) return;
      rows = rows.filter((r) => String(r[key] ?? '') === String(value));
    });
    const q = state.search.trim().toLowerCase();
    if (q) rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    const sort = state.sort[module] || s.defaultSort;
    const col = s.columns.find((c) => c.key === sort.key);
    if (col) {
      rows.sort((a, b) => {
        const va = col.value ? col.value(a) : a[col.key];
        const vb = col.value ? col.value(b) : b[col.key];
        if (typeof va === 'number' && typeof vb === 'number') return sort.dir === 'asc' ? va - vb : vb - va;
        return sort.dir === 'asc'
          ? String(va ?? '').localeCompare(String(vb ?? ''), 'id-ID')
          : String(vb ?? '').localeCompare(String(va ?? ''), 'id-ID');
      });
    }
    return rows;
  }

  const sortOf = (module) => state.sort[module] || SCHEMAS[module].defaultSort;

  /* ---------- Render: shell ---------- */
  function updateSidebarCounts() {
    COUNT_ORDER.forEach((m) => {
      const node = el(`#count-${m}`);
      if (node) node.textContent = String((db[SCHEMAS[m].collection] || []).length);
    });
    const total = COUNT_ORDER.reduce((sum, m) => sum + db[SCHEMAS[m].collection].length, 0);
    const info = el('#storage-info');
    if (info) info.textContent = `${total} data tersimpan di browser ini`;
  }

  function setActiveNav() {
    els('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.module === state.module));
  }

  function render() {
    const s = SCHEMAS[state.module];
    el('#page-eyebrow').textContent = s ? s.eyebrow : 'RINGKASAN';
    el('#page-title').textContent = s ? s.title : 'Dashboard';
    setActiveNav();
    closeSidebar();
    if (state.module === 'dashboard') renderDashboard();
    else if (state.module === 'backup') renderBackup();
    else if (state.module === 'komposisi') renderKomposisi();
    else renderModule(state.module);
  }

  function openSidebar() {
    el('#sidebar').classList.add('open');
    el('#sidebar-backdrop').hidden = false;
  }
  function closeSidebar() {
    el('#sidebar').classList.remove('open');
    const bd = el('#sidebar-backdrop');
    if (bd) bd.hidden = true;
  }

  /* ---------- Render: dashboard ---------- */
  function renderDashboard() {
    const totalMesin = db.machines.length;
    const ready = db.machines.filter((m) => m.status === 'Ready').length;
    const aktifPerawatan = db.maintenances.filter((m) => m.status === 'Proses' || m.status === 'Terjadwal').length;
    const produk = uniqueProducts().length;
    const overdue = db.machines.filter((m) => { const d = daysUntil(m.nextService); return d !== null && d < 0; }).length;

    const kpi = (label, value, foot, icon, color, soft) => `
      <div class="kpi" style="--kpi-color:${color};--kpi-soft:${soft}">
        <span class="kpi-icon">${icon}</span>
        <div class="kpi-label">${label}</div>
        <div class="kpi-value">${value}</div>
        <div class="kpi-foot">${foot}</div>
      </div>`;

    const statusRows = ['Ready', 'Produksi', 'Standby', 'Perawatan', 'Rusak'].map((st) => {
      const n = db.machines.filter((m) => m.status === st).length;
      const pct = totalMesin ? Math.round((n / totalMesin) * 100) : 0;
      const color = { Ready: 'var(--green)', Produksi: 'var(--accent)', Standby: 'var(--blue)', Perawatan: 'var(--amber)', Rusak: 'var(--red)' }[st];
      return `<div class="bar-row"><span class="bar-label">${st}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%;--bar-color:${color}"></div></div><span class="bar-value">${n}</span></div>`;
    }).join('');

    const prosesRows = db.processes.slice().sort((a, b) => (Number(b.cycleMin) || 0) - (Number(a.cycleMin) || 0)).slice(0, 5).map((p) => {
      const max = Math.max(1, ...db.processes.map((x) => Number(x.cycleMin) || 0));
      const pct = Math.round(((Number(p.cycleMin) || 0) / max) * 100);
      return `<div class="bar-row"><span class="bar-label" title="${esc(p.name)}">${esc(p.code)}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%;--bar-color:var(--blue)"></div></div><span class="bar-value">${esc(p.cycleMin ?? '-')}</span></div>`;
    }).join('') || '<p class="muted tiny">Belum ada data proses.</p>';

    const upcoming = db.maintenances.filter((m) => m.status !== 'Selesai' && m.date)
      .sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 5);
    const upcomingHtml = upcoming.length ? upcoming.map((m) => {
      const hari = daysUntil(m.date);
      const info = hari === null ? '' : hari < 0 ? `<span class="badge bad plain">telat ${Math.abs(hari)} hari</span>` : hari === 0 ? '<span class="badge warn plain">hari ini</span>' : `<span class="badge ${hari <= 7 ? 'warn' : 'info'} plain">${hari} hari lagi</span>`;
      return `<div class="stat-row"><span><strong>${esc(machineLabel(m.machineId))}</strong><br><span class="muted tiny">${esc(m.type)} · ${fmtDate(m.date)}</span></span>${info}</div>`;
    }).join('') : '<p class="muted tiny" style="margin:0">Tidak ada perawatan terbuka.</p>';

    const timeline = db.activity.slice(0, 6).map((a) => `
      <li><div class="t-title">${esc(a.text)}</div><div class="t-meta">${relTime(a.at)}</div></li>`).join('') ||
      '<li><div class="t-title">Belum ada aktivitas.</div></li>';

    const quick = [
      ['mesin', ICON.machine, 'Data Mesin'], ['perawatan', ICON.wrench, 'Perawatan'],
      ['proses', ICON.refresh, 'Data Proses'], ['routing', ICON.refresh, 'Routing'],
      ['bom', ICON.box, 'BOM Material'], ['kualitas', ICON.check, 'Parameter Kualitas']
    ].map(([m, icon, label]) => `<button class="quick-link" type="button" data-action="goto" data-module="${m}">${icon}<span>${label}</span></button>`).join('');

    const q = state.search.trim().toLowerCase();
    const searchHtml = q ? renderSearchResults(q) : '';

    el('#main-content').innerHTML = `
      <div class="welcome-strip">
        <span class="strip-icon">⚙</span>
        <div><h2>Selamat datang di Pangkalan Data Teknik Produksi</h2>
          <p>Kelola mesin, perawatan, proses, routing, BOM, dan standar kualitas dalam satu tempat.</p></div>
        <div class="strip-actions">
          <button class="btn" type="button" data-action="goto" data-module="backup">${ICON.down} Backup data</button>
          <button class="btn" type="button" data-action="add" data-module="mesin">${ICON.plus} Tambah mesin</button>
        </div>
      </div>
      ${searchHtml}
      <div class="kpi-grid">
        ${kpi('TOTAL MESIN', totalMesin, 'Terdaftar dalam pangkalan data', ICON.machine, 'var(--accent)', 'var(--accent-soft)')}
        ${kpi('MESIN READY', ready, totalMesin ? `${Math.round(ready / totalMesin * 100)}% dari total mesin` : 'Belum ada data', ICON.check, 'var(--green)', 'var(--green-soft)')}
        ${kpi('PERAWATAN AKTIF', aktifPerawatan, overdue ? `${overdue} jadwal terlewat` : 'Semua jadwal terkendali', ICON.wrench, 'var(--amber)', 'var(--amber-soft)')}
        ${kpi('PRODUK TERDAFTAR', produk, 'Dari routing, BOM & kualitas', ICON.box, 'var(--blue)', 'var(--blue-soft)')}
      </div>
      <div class="grid-2">
        <section class="card">
          <div class="card-head"><div><h3>Komposisi Status Mesin</h3><div class="sub">Distribusi kondisi mesin saat ini</div></div></div>
          <div class="card-body"><div class="bar-list">${statusRows}</div></div>
        </section>
        <section class="card">
          <div class="card-head"><div><h3>Aktivitas Terbaru</h3><div class="sub">Perubahan data terakhir</div></div></div>
          <div class="card-body"><ul class="timeline">${timeline}</ul></div>
        </section>
      </div>
      <div class="grid-3">
        <section class="card">
          <div class="card-head"><div><h3>Perawatan Mendatang</h3><div class="sub">Yang belum selesai</div></div></div>
          <div class="card-body"><div class="stat-list">${upcomingHtml}</div></div>
        </section>
        <section class="card">
          <div class="card-head"><div><h3>Waktu Siklus Proses</h3><div class="sub">5 proses terlama (menit)</div></div></div>
          <div class="card-body"><div class="bar-list">${prosesRows}</div></div>
        </section>
        <section class="card">
          <div class="card-head"><div><h3>Akses Cepat</h3><div class="sub">Buka modul satu klik</div></div></div>
          <div class="card-body"><div class="quick-grid">${quick}</div></div>
        </section>
      </div>`;
  }

  function renderSearchResults(q) {
    const results = [];
    MODULE_ORDER.forEach((m) => {
      const s = SCHEMAS[m];
      db[s.collection].forEach((r) => {
        if (!JSON.stringify(r).toLowerCase().includes(q)) return;
        const titleCol = s.columns.find((c) => c.primary) || s.columns[0];
        const title = titleCol.value ? titleCol.value(r) : r[titleCol.key];
        const sub = s.columns.filter((c) => c !== titleCol).slice(0, 2)
          .map((c) => { const v = c.value ? c.value(r) : r[c.key]; return v ? String(v) : ''; })
          .filter(Boolean).join(' · ');
        results.push({ module: m, title: String(title || '(tanpa judul)'), sub });
      });
    });
    db.komposisi.forEach((r) => {
      if (!JSON.stringify(r).toLowerCase().includes(q)) return;
      results.push({
        module: 'komposisi',
        title: r.noForm || '(form tanpa nomor)',
        sub: `${r.customer || '-'} · ${r.noSampel || '-'}`
      });
    });
    const shown = results.slice(0, 12);
    return `<section class="card" style="margin-bottom:18px">
      <div class="card-head"><div><h3>Hasil Pencarian: "${esc(state.search)}"</h3>
      <div class="sub">${results.length} data ditemukan${results.length > shown.length ? ' · menampilkan 12 pertama' : ''}</div></div></div>
      <div class="card-body">${shown.length ? `<div class="quick-grid">${shown.map((r) => `
        <button class="quick-link" type="button" data-action="goto" data-module="${r.module}">
          ${ICON.search}<span><strong>${esc(r.title)}</strong><br><span class="muted tiny">${esc(SCHEMAS[r.module].title)} · ${esc(r.sub)}</span></span>
        </button>`).join('')}</div>` : '<p class="muted" style="margin:0">Tidak ada data yang cocok.</p>'}</div>
    </section>`;
  }

  /* ---------- Render: module table ---------- */
  function renderModule(module) {
    const s = SCHEMAS[module];
    const filters = (s.filters || []).map((f) => {
      const options = filterOptions(f, module);
      const current = (state.filters[module] || {})[f.key] || '';
      return `<label class="field-inline">${esc(f.label)}
        <select class="filter-select" data-filter="${f.key}">
          <option value="">${esc(f.label)}</option>
          ${options.map((o) => `<option value="${esc(o.value)}" ${String(current) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select></label>`;
    }).join('');

    el('#main-content').innerHTML = `
      <div class="section-head">
        <div><h2>${esc(s.title)}</h2><p>${esc(s.desc)}</p></div>
        <div class="section-actions">
          <button class="btn" type="button" data-action="export-csv" data-module="${module}">${ICON.down} Ekspor CSV</button>
          <button class="btn btn-primary" type="button" data-action="add" data-module="${module}">${ICON.plus} Tambah ${esc(s.singular)}</button>
        </div>
      </div>
      <section class="card">
        <div class="toolbar">${filters}<span class="toolbar-info" id="toolbar-info"></span></div>
        <div id="table-area"></div>
      </section>`;
    renderTableArea();
  }

  function renderTableArea() {
    const module = state.module;
    const area = el('#table-area');
    if (!area || !SCHEMAS[module]) return;
    const s = SCHEMAS[module];
    const rows = filteredRows(module);
    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const pageRows = rows.slice(start, start + PAGE_SIZE);
    const sort = sortOf(module);

    const info = el('#toolbar-info');
    if (info) info.textContent = rows.length
      ? `Menampilkan ${start + 1}–${Math.min(start + PAGE_SIZE, rows.length)} dari ${rows.length} data`
      : 'Tidak ada data';

    const head = s.columns.map((c) => {
      const active = sort.key === c.key;
      const arrow = active ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : '';
      return `<th class="sortable ${c.right ? 'right' : ''} ${c.center ? 'center' : ''}"
        data-action="sort" data-module="${module}" data-key="${c.key}"
        title="Urutkan berdasarkan ${esc(c.label)}">${esc(c.label)}${arrow}</th>`;
    }).join('') + '<th class="right">Aksi</th>';

    const body = pageRows.map((r) => `
      <tr>
        ${s.columns.map((c) => `<td class="${c.right ? 'right' : ''} ${c.center ? 'center' : ''}">${c.render ? c.render(r) : esc(r[c.key] ?? '-')}</td>`).join('')}
        <td><div class="row-actions">
          <button class="btn btn-sm btn-icon" type="button" data-action="edit" data-module="${module}" data-id="${esc(r.id)}" title="Ubah" aria-label="Ubah">${ICON.edit}</button>
          <button class="btn btn-sm btn-icon btn-danger" type="button" data-action="delete" data-module="${module}" data-id="${esc(r.id)}" title="Hapus" aria-label="Hapus">${ICON.trash}</button>
        </div></td>
      </tr>`).join('');

    const pages = pageNumbers(state.page, totalPages);
    const pager = rows.length > PAGE_SIZE ? `
      <div class="pagination">
        <span>Halaman ${state.page} dari ${totalPages}</span>
        <div class="page-buttons">
          <button class="btn btn-sm" type="button" data-action="page" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>Sebelumnya</button>
          ${pages.map((p) => p === '…' ? '<span class="muted">…</span>' :
            `<button class="page-num ${p === state.page ? 'active' : ''}" type="button" data-action="page" data-page="${p}">${p}</button>`).join('')}
          <button class="btn btn-sm" type="button" data-action="page" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''}>Berikutnya</button>
        </div>
      </div>` : '';

    area.innerHTML = rows.length ? `
      <div class="table-wrap"><table class="data-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${pager}`
      : `<div class="empty-state">${ICON.search}<strong>Belum ada data</strong>
          <div>Tambah data baru atau ubah filter/pencarian.</div>
          <div style="margin-top:14px"><button class="btn btn-primary" type="button" data-action="add" data-module="${module}">${ICON.plus} Tambah ${esc(s.singular)}</button></div>
        </div>`;
  }

  function pageNumbers(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages = new Set([1, total, current, current - 1, current + 1]);
    const list = Array.from(pages).filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const out = [];
    list.forEach((p, i) => {
      if (i > 0 && p - list[i - 1] > 1) out.push('…');
      out.push(p);
    });
    return out;
  }

  /* ---------- Render: backup ---------- */
  function renderBackup() {
    const stats = COUNT_ORDER.map((m) => {
      const s = SCHEMAS[m];
      return `<div class="stat-row"><span>${esc(s.title)}</span><b>${db[s.collection].length}</b></div>`;
    }).join('');
    const total = COUNT_ORDER.reduce((n, m) => n + db[SCHEMAS[m].collection].length, 0);

    el('#main-content').innerHTML = `
      <div class="section-head">
        <div><h2>Data &amp; Backup</h2><p>Kelola cadangan data lokal browser Anda.</p></div>
      </div>
      <div class="card" style="margin-bottom:16px">
        <div class="card-head"><div><h3>Ringkasan Penyimpanan</h3><div class="sub">Data disimpan di browser device ini (localStorage)</div></div></div>
        <div class="card-body">
          <div class="kpi" style="--kpi-color:var(--accent);--kpi-soft:var(--accent-soft);max-width:260px">
            <span class="kpi-icon">${ICON.box}</span>
            <div class="kpi-label">TOTAL RECORD</div><div class="kpi-value">${total}</div>
            <div class="kpi-foot">${db.activity.length} entri aktivitas</div>
          </div>
          <div class="stat-list">${stats}</div>
        </div>
      </div>
      <div class="backup-grid">
        <section class="card backup-card">
          <h3>Ekspor JSON</h3>
          <p>Unduh seluruh data sebagai file JSON. Simpan di tempat aman untuk cadangan atau pindah device.</p>
          <button class="btn btn-primary" type="button" data-action="export-json">${ICON.down} Unduh Backup</button>
        </section>
        <section class="card backup-card">
          <h3>Impor JSON</h3>
          <p>Pulihkan data dari file backup. Data yang ada saat ini akan ditimpa seluruhnya.</p>
          <button class="btn" type="button" data-action="import-json">${ICON.up} Pilih File Backup</button>
        </section>
        <section class="card backup-card">
          <h3>Reset ke Data Contoh</h3>
          <p>Kembalikan aplikasi ke kondisi awal berisi data contoh. Semua perubahan Anda akan hilang.</p>
          <button class="btn btn-danger" type="button" data-action="reset-data">${ICON.refresh} Reset Data</button>
        </section>
      </div>
      <div class="card" style="margin-top:16px">
        <div class="card-body modal-note">
          Tips: lakukan ekspor JSON secara berkala. Hapus data browser / gunakan mode private akan membuat data lokal hilang.
        </div>
      </div>`;
  }

  /* ---------- Form ---------- */
  function fieldOptions(field) {
    if (field.optionsFrom) {
      const cfg = field.optionsFrom;
      return (db[cfg.collection] || []).map((r) => ({ value: String(r[cfg.value]), label: cfg.label(r) }));
    }
    return (field.options || []).map((v) => ({ value: v, label: v }));
  }

  function fieldHtml(field, value) {
    const id = `f-${field.key}`;
    const v = value !== undefined && value !== null ? value :
      (field.default === 'today' ? todayISO() : (field.default || ''));
    let control;
    if (field.type === 'select') {
      const opts = fieldOptions(field);
      control = `<select id="${id}" name="${field.key}" ${field.required ? 'required' : ''}>
        <option value="">— Pilih ${esc(field.label.toLowerCase())} —</option>
        ${opts.map((o) => `<option value="${esc(o.value)}" ${String(v) === String(o.value) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
      </select>`;
    } else if (field.type === 'textarea') {
      control = `<textarea id="${id}" name="${field.key}" placeholder="${esc(field.placeholder || '')}" ${field.required ? 'required' : ''}>${esc(v)}</textarea>`;
    } else {
      control = `<input id="${id}" name="${field.key}" type="${field.type || 'text'}" value="${esc(v)}"
        placeholder="${esc(field.placeholder || '')}" ${field.required ? 'required' : ''}
        ${field.type === 'number' ? 'step="any"' : ''}>`;
    }
    return `<div class="field ${field.span === 2 ? 'span-2' : ''}">
      <label for="${id}">${esc(field.label)}${field.required ? ' <span class="req">*</span>' : ''}</label>
      ${control}
      ${field.hint ? `<span class="hint">${esc(field.hint)}</span>` : ''}
    </div>`;
  }

  function openForm(module, id) {
    const s = SCHEMAS[module];
    const record = id ? (db[s.collection] || []).find((r) => r.id === id) : null;
    if (id && !record) { toast('Data tidak ditemukan.', 'err'); return; }
    const body = `<form id="record-form" class="form-grid">
      ${s.fields.map((f) => fieldHtml(f, record ? record[f.key] : undefined)).join('')}
    </form>`;
    modal({
      title: `${record ? 'Ubah' : 'Tambah'} ${s.singular}`,
      sub: record ? `Kode/ID: ${esc(record.code || record.productCode || record.materialCode || record.id)}` : s.title,
      body,
      footer: `<button class="btn" type="button" data-action="close-modal">Batal</button>
               <button class="btn btn-primary" type="button" data-action="save" data-module="${module}" data-id="${esc(id || '')}">Simpan Data</button>`
    });
    el('#record-form').addEventListener('submit', (e) => { e.preventDefault(); saveRecord(module, id); });
  }

  function saveRecord(module, id) {
    const s = SCHEMAS[module];
    const form = el('#record-form');
    if (!form) return;
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    const obj = id ? (db[s.collection].find((r) => r.id === id) || {}) : { id: uid(), createdAt: nowISO() };
    s.fields.forEach((f) => {
      let v = String(fd.get(f.key) ?? '').trim();
      if (f.type === 'number') v = v === '' ? null : Number(v);
      obj[f.key] = v;
    });
    if (typeof obj.line === 'string') obj.line = normalizeLineValue(obj.line);
    obj.updatedAt = nowISO();
    if (id) {
      const idx = db[s.collection].findIndex((r) => r.id === id);
      if (idx >= 0) db[s.collection][idx] = obj;
      logActivity(`Mengubah data ${s.singular.toLowerCase()}: ${obj.name || obj.productName || obj.code || obj.id}`);
    } else {
      db[s.collection].push(obj);
      logActivity(`Menambah data ${s.singular.toLowerCase()}: ${obj.name || obj.productName || obj.code || obj.id}`);
    }
    saveDB();
    closeModal();
    render();
    toast(id ? 'Data berhasil diperbarui.' : 'Data berhasil disimpan.', 'ok');
  }

  function deleteRecord(module, id) {
    const s = SCHEMAS[module];
    const record = (db[s.collection] || []).find((r) => r.id === id);
    if (!record) return;
    const label = record.name || record.productName || record.code || record.materialCode || id;
    confirmModal({
      title: 'Hapus Data',
      message: `Yakin ingin menghapus "${label}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Ya, hapus', danger: true,
      onConfirm: () => {
        db[s.collection] = db[s.collection].filter((r) => r.id !== id);
        if (module === 'mesin') {
          db.maintenances.forEach((m) => { if (m.machineId === id) m.machineId = ''; });
        }
        if (module === 'proses') {
          db.routings.forEach((r) => { if (r.processId === id) r.processId = ''; });
        }
        logActivity(`Menghapus data ${s.singular.toLowerCase()}: ${label}`);
        saveDB();
        render();
        toast('Data dihapus.', 'ok');
      }
    });
  }

  /* ---------- Export / import ---------- */
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportJSON() {
    const payload = JSON.stringify({ ...db, exportedAt: nowISO(), app: 'teknik-produksi' }, null, 2);
    downloadBlob(new Blob([payload], { type: 'application/json' }), `teknik-produksi-backup-${todayISO()}.json`);
    toast('Backup JSON berhasil diunduh.', 'ok');
  }

  function exportCSV(module) {
    const s = SCHEMAS[module];
    const rows = filteredRows(module);
    const cell = (v) => {
      const text = v === null || v === undefined ? '' : String(v);
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [s.columns.map((c) => cell(c.label)).join(',')];
    rows.forEach((r) => lines.push(s.columns.map((c) => cell(c.value ? c.value(r) : r[c.key])).join(',')));
    downloadBlob(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
      `${module}-${todayISO()}.csv`);
    toast(`${rows.length} data diekspor ke CSV.`, 'ok');
  }

  async function importFile(file) {
    if (!file) return;
    let parsed;
    try { parsed = JSON.parse(await file.text()); }
    catch (_) { toast('File bukan JSON yang valid.', 'err'); return; }
    const valid = parsed && typeof parsed === 'object' &&
      ['machines', 'maintenances', 'processes', 'routings', 'bom', 'quality'].every((k) => Array.isArray(parsed[k]));
    if (!valid) { toast('Format backup tidak dikenali.', 'err'); return; }
    const count = ['machines', 'maintenances', 'processes', 'routings', 'bom', 'quality']
      .reduce((n, k) => n + parsed[k].length, 0);
    confirmModal({
      title: 'Impor Data',
      message: `File berisi ${count} data. Timpa semua data yang ada sekarang?`,
      confirmLabel: 'Ya, timpa', danger: true,
      onConfirm: () => {
        db = { ...blankDB(), ...parsed };
        db.version = 1;
        db.activity = Array.isArray(db.activity) ? db.activity : [];
        normalizeDbLines(db);
        normalizeDbJalur(db);
        normalizeDbCorak(db);
        logActivity('Data dipulihkan dari file backup JSON.');
        saveDB();
        state.module = 'dashboard'; state.search = ''; state.page = 1;
        el('#global-search').value = '';
        render();
        toast('Data berhasil dipulihkan.', 'ok');
      }
    });
  }

  /* ---------- Events ---------- */
  function gotoModule(module) {
    if (module !== 'dashboard' && module !== 'backup' && !SCHEMAS[module]) return;
    state.module = module; state.page = 1;
    state.filters[module] = {};
    state.search = '';
    el('#global-search').value = '';
    render();
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const { action, module, id, key, page } = actionEl.dataset;
        switch (action) {
          case 'close-modal': closeModal(); return;
          case 'goto': gotoModule(module); return;
          case 'add': openForm(module, null); return;
          case 'edit': openForm(module, id); return;
          case 'delete': deleteRecord(module, id); return;
          case 'save': saveRecord(module, id || null); return;
          case 'export-csv': exportCSV(module); return;
          case 'export-json': exportJSON(); return;
          case 'import-json': el('#import-file').click(); return;
          case 'komposisi-add': openKomposisiForm(null); return;
          case 'komposisi-view': openKomposisiView(id); return;
          case 'komposisi-cetak': printKomposisi(id); return;
          case 'komposisi-edit': openKomposisiForm(id); return;
          case 'komposisi-delete': deleteKomposisi(id); return;
          case 'komposisi-word': generateKomposisiWord(id); return;
          case 'komposisi-import': el('#word-file').click(); return;
          case 'save-komposisi': saveKomposisi(id || null); return;
          case 'reset-data':
            confirmModal({
              title: 'Reset Data', danger: true, confirmLabel: 'Ya, reset',
              message: 'Seluruh data akan diganti dengan data contoh. Pastikan sudah punya backup.',
              onConfirm: () => {
                db = seedDB(); saveDB();
                state.module = 'dashboard'; state.search = ''; state.page = 1;
                el('#global-search').value = '';
                render(); toast('Data dikembalikan ke kondisi awal.', 'ok');
              }
            });
            return;
          case 'page':
            state.page = Math.max(1, Number(page) || 1);
            if (state.module === 'komposisi') renderKomposisiArea(); else renderTableArea();
            return;
          case 'sort': {
            const cur = sortOf(module);
            state.sort[module] = { key, dir: cur.key === key && cur.dir === 'asc' ? 'desc' : 'asc' };
            state.page = 1; renderTableArea(); return;
          }
          default:
            return;
        }
      }

      const nav = e.target.closest('.nav-item[data-module]');
      if (nav) { gotoModule(nav.dataset.module); return; }
    });

    document.addEventListener('change', (e) => {
      if (e.target.matches('[data-filter]')) {
        state.filters[state.module] = state.filters[state.module] || {};
        state.filters[state.module][e.target.dataset.filter] = e.target.value;
        state.page = 1;
        renderTableArea();
      }
      if (e.target.id === 'import-file') {
        importFile(e.target.files[0]);
        e.target.value = '';
      }
      if (e.target.id === 'word-file') {
        importKomposisiWord(e.target.files[0]);
        e.target.value = '';
      }
    });

    el('#global-search').addEventListener('input', (e) => {
      state.search = e.target.value;
      state.page = 1;
      if (state.module === 'dashboard' || state.module === 'backup') render();
      else if (state.module === 'komposisi') renderKomposisiArea();
      else renderTableArea();
    });

    el('#theme-btn').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* abaikan */ }
    });

    el('#menu-btn').addEventListener('click', openSidebar);
    el('#sidebar-close').addEventListener('click', closeSidebar);
    el('#sidebar-backdrop').addEventListener('click', closeSidebar);

    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (e.key === '/' && !typing) { e.preventDefault(); el('#global-search').focus(); }
      if (e.key === 'Escape') { closeModal(); closeSidebar(); }
    });
  }

  function startClock() {
    const fmt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    const tick = () => { const node = el('#footer-clock'); if (node) node.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 30000);
  }

  function init() {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark' || savedTheme === 'light') document.documentElement.dataset.theme = savedTheme;
    } catch (_) { /* abaikan */ }
    MODULE_ORDER.forEach((m) => { state.sort[m] = { ...SCHEMAS[m].defaultSort }; });
    updateSidebarCounts();
    bindEvents();
    render();
    startClock();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
