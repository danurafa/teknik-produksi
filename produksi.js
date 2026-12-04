/* Modul Produksi 4 Line. Dipanggil dari app.js lewat objek ctx. */
window.Produksi = (() => {
  'use strict';
  const LINES = ['Line A', 'Line B', 'Line C', 'Line D'];
  const STATUS = ['Jalan', 'Setting', 'Berhenti', 'Kosong'];
  const WHY = ['', 'Benang putus', 'Ganti benang / beam', 'Setting mesin', 'Mesin rusak', 'Listrik padam', 'Tunggu bahan', 'Lainnya'];
  const TONE = { Jalan: 'ok', Setting: 'warn', Berhenti: 'bad', Kosong: '', Proses: 'info', Antri: 'warn', Selesai: 'ok' };
  let ctx;
  const filter = { from: '', to: '' };

  const esc = (v) => ctx.esc(v);
  const num = (n) => (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const sum = (rows, k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const badge = (v) => `<span class="badge ${TONE[v] || ''}">${esc(v)}</span>`;
  const orderOf = (id) => ctx.db.prodOrders.find((o) => o.id === id);
  const doneOf = (id) => sum(ctx.db.prodLogs.filter((l) => l.orderId === id), 'good');
  const lineOf = (name) => ctx.db.prodLines.find((l) => l.id === name) || { id: name, status: 'Kosong', operator: '' };
  const match = (...v) => !ctx.search || v.join(' ').toLowerCase().includes(ctx.search);
  const reject = (g, b) => (g + b ? num(b / (g + b) * 100) + '%' : '-');
  const logRows = () => ctx.db.prodLogs
    .filter((l) => (!filter.from || l.date >= filter.from) && (!filter.to || l.date <= filter.to))
    .sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift));
  const actBtn = (action, id, label, cls = '') => `<button class="btn btn-sm ${cls}" type="button" data-action="${action}" data-id="${esc(id)}">${label}</button>`;
  const table = (heads, rows, empty) => rows.length
    ? `<div class="table-wrap"><table class="data-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : `<div class="empty-state">${empty}</div>`;

  function setLine(name, patch) {
    const next = { ...lineOf(name), ...patch };
    ctx.db.prodLines = [...ctx.db.prodLines.filter((l) => l.id !== name), next];
  }

  function commit(activity, message) {
    ctx.logActivity(activity);
    ctx.saveDB();
    ctx.closeModal();
    render(ctx);
    if (message) ctx.toast(message, 'ok');
  }

  function lineCard(name) {
    const L = lineOf(name);
    const o = ctx.db.prodOrders.find((x) => x.line === name && x.status === 'Proses');
    const done = o ? doneOf(o.id) : 0;
    const pct = o && o.target ? done / o.target * 100 : 0;
    const day = ctx.db.prodLogs.filter((l) => l.line === name && l.date === today());
    const machines = ctx.db.machines.filter((m) => m.line === name);
    return `<section class="card line-card">
      <div class="line-top"><h3>${name}</h3>${badge(L.status)}</div>
      <div class="line-job">${o ? `<strong>${esc(o.no)}</strong> · ${esc(o.customer)}<br><span class="muted">${esc(o.material)}, ${esc(o.width)} mm, ${esc(o.color)}</span>` : '<span class="muted">Belum ada SPK berjalan.</span>'}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, pct)}%"></div></div>
      <div class="line-top"><span>${o ? `${num(done)} / ${num(o.target)} m` : '0 m'}</span><strong>${num(pct)}%</strong></div>
      <div class="tiny muted">${o ? `${Math.floor(done / o.perRoll)} rol jadi · sisa ${num(Math.max(0, o.target - done))} m<br>` : ''}Hari ini ${num(sum(day, 'good'))} m · downtime ${num(sum(day, 'down'))} menit<br>
        Mesin: ${machines.length ? machines.map((m) => `${esc(m.code)} (${esc(m.jalur || '-')}, ${esc(m.status)})`).join(', ') : 'belum ada di Data Mesin'}</div>
      <div class="field"><label for="st-${name}">Status line</label><select id="st-${name}" data-prod="status" data-line="${name}">${STATUS.map((s) => `<option ${s === L.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label for="op-${name}">Operator</label><input id="op-${name}" data-prod="operator" data-line="${name}" value="${esc(L.operator)}" placeholder="Nama operator"></div>
    </section>`;
  }

  function render(context) {
    ctx = context || ctx;
    const db = ctx.db;
    const day = db.prodLogs.filter((l) => l.date === today());
    const good = sum(day, 'good');
    const kpi = (label, value, foot) => `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-foot">${foot}</div></div>`;
    const orders = db.prodOrders.filter((o) => match(o.no, o.customer, o.color, o.material, o.line, o.status))
      .sort((a, b) => String(a.no).localeCompare(String(b.no)));
    const logs = logRows().filter((l) => match(l.date, l.line, l.why, (orderOf(l.orderId) || {}).no));
    const total = logRows();
    const recap = (name, rows) => `<tr><td>${name}</td><td>${num(sum(rows, 'good'))}</td><td>${num(sum(rows, 'bad'))}</td><td>${reject(sum(rows, 'good'), sum(rows, 'bad'))}</td><td>${num(sum(rows, 'down'))}</td></tr>`;

    ctx.root.innerHTML = `
      <div class="section-head">
        <div><h2>Produksi 4 Line</h2><p>SPK, hasil per shift, reject, dan downtime pita webbing.</p></div>
        <div class="section-actions">
          <button class="btn" type="button" data-action="prod-add-order">Tambah SPK</button>
          <button class="btn btn-primary" type="button" data-action="prod-add-log">Catat hasil</button>
        </div>
      </div>
      <div class="kpi-grid">
        ${kpi('HASIL HARI INI', num(good), 'meter')}
        ${kpi('REJECT HARI INI', reject(good, sum(day, 'bad')), `${num(sum(day, 'bad'))} meter`)}
        ${kpi('DOWNTIME HARI INI', num(sum(day, 'down')), 'menit')}
        ${kpi('LINE JALAN', `${LINES.filter((l) => lineOf(l).status === 'Jalan').length}/4`, 'sesuai status line')}
      </div>
      <div class="line-grid">${LINES.map(lineCard).join('')}</div>
      <section class="card prod-block">
        <div class="card-head"><h3>SPK / Order</h3></div>
        ${table(['No. SPK', 'Customer', 'Produk', 'Line', 'Hasil / target (m)', 'Status', 'Aksi'], orders.map((o) => `<tr>
          <td class="mono">${esc(o.no)}</td><td>${esc(o.customer)}</td><td>${esc(o.material)} ${esc(o.width)} mm ${esc(o.color)}</td><td>${esc(o.line)}</td>
          <td>${num(doneOf(o.id))} / ${num(o.target)}</td><td>${badge(o.status)}</td>
          <td class="nowrap">${o.status === 'Proses' ? actBtn('prod-finish', o.id, 'Selesaikan') : actBtn('prod-start', o.id, 'Jalankan')} ${actBtn('prod-edit-order', o.id, 'Ubah')} ${actBtn('prod-del-order', o.id, 'Hapus', 'btn-danger')}</td></tr>`), 'Belum ada SPK. Klik Tambah SPK.')}
      </section>
      <section class="card prod-block">
        <div class="card-head"><h3>Laporan</h3><div class="head-actions"><button class="btn btn-sm" type="button" data-action="prod-csv">Ekspor CSV</button></div></div>
        <div class="toolbar">
          <label class="field-inline">Dari <input class="filter-input" type="date" data-prod="from" value="${filter.from}"></label>
          <label class="field-inline">Sampai <input class="filter-input" type="date" data-prod="to" value="${filter.to}"></label>
        </div>
        ${table(['Line', 'Hasil baik (m)', 'Reject (m)', '% reject', 'Downtime (menit)'], [...LINES.map((n) => recap(n, total.filter((l) => l.line === n))), recap('<strong>Total</strong>', total)], '')}
        <div class="card-head"><h3>Rincian hasil</h3></div>
        ${table(['Tanggal', 'Shift', 'Line', 'SPK', 'Baik (m)', 'Reject (m)', 'Downtime', 'Aksi'], logs.map((l) => `<tr>
          <td class="mono">${esc(l.date)}</td><td>${esc(l.shift)}</td><td>${esc(l.line)}</td><td>${esc((orderOf(l.orderId) || {}).no || '-')}</td>
          <td>${num(l.good)}</td><td>${num(l.bad)}</td><td>${num(l.down)} menit ${esc(l.why)}</td><td>${actBtn('prod-del-log', l.id, 'Hapus', 'btn-danger')}</td></tr>`), 'Belum ada hasil produksi.')}
      </section>`;
  }

  const field = (id, label, control) => `<div class="field"><label for="${id}">${label}</label>${control}</div>`;
  const input = (name, label, type, value, extra = '') => field('pf-' + name, label, `<input id="pf-${name}" name="${name}" type="${type}" value="${esc(value ?? '')}" ${extra}>`);
  const select = (name, label, options, value) => field('pf-' + name, label,
    `<select id="pf-${name}" name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`);

  function formModal(title, fields, onSave) {
    ctx.modal({
      title, body: `<form id="prod-form" class="form-grid">${fields}<button type="submit" hidden></button></form>`,
      footer: `<button class="btn" type="button" data-action="close-modal">Batal</button>
               <button class="btn btn-primary" type="button" data-action="prod-save">Simpan</button>`
    });
    const form = document.getElementById('prod-form');
    form.addEventListener('submit', (e) => { e.preventDefault(); onSave(Object.fromEntries(new FormData(form))); });
  }

  function orderForm(id) {
    const o = id ? orderOf(id) : {};
    const forms = ctx.db.komposisi;
    formModal(id ? 'Ubah SPK' : 'Tambah SPK', [
      select('komposisiId', 'Ambil dari Form Komposisi', [['', 'Tidak ada'], ...forms.map((k) => [k.id, `${k.noForm || '(tanpa nomor)'} · ${k.customer || '-'}`])], o.komposisiId),
      input('no', 'No. SPK', 'text', o.no, 'required'),
      input('customer', 'Customer', 'text', o.customer, 'required'),
      select('material', 'Bahan', ['Polyester (PES)', 'Polypropylene (PP)', 'Nylon', 'Katun'].map((v) => [v, v]), o.material),
      input('width', 'Lebar (mm)', 'number', o.width, 'required min="1" step="any"'),
      input('color', 'Warna', 'text', o.color, 'required'),
      input('target', 'Target (meter)', 'number', o.target, 'required min="1"'),
      input('perRoll', 'Meter per rol', 'number', o.perRoll || 50, 'required min="1"'),
      select('line', 'Line', LINES.map((v) => [v, v]), o.line)
    ].join(''), (v) => {
      const no = v.no.trim();
      if (ctx.db.prodOrders.some((x) => x.no === no && x.id !== id)) { ctx.toast(`No. SPK ${no} sudah dipakai.`, 'err'); return; }
      const next = { ...v, no, id: id || ctx.uid(), width: Number(v.width), target: Number(v.target), perRoll: Number(v.perRoll),
        status: id && o.line === v.line ? o.status : 'Antri' };
      ctx.db.prodOrders = [...ctx.db.prodOrders.filter((x) => x.id !== next.id), next];
      commit(`Menyimpan SPK ${no}`, 'SPK disimpan.');
    });
    const pick = document.getElementById('pf-komposisiId');
    pick.addEventListener('change', () => {
      const k = forms.find((x) => x.id === pick.value);
      if (!k) return;
      if (k.customer) document.getElementById('pf-customer').value = k.customer;
      const w = parseFloat(String(k.lebar || '').replace(',', '.'));
      if (w) document.getElementById('pf-width').value = w;
    });
  }

  function logForm() {
    const open = ctx.db.prodOrders.filter((o) => o.status === 'Proses');
    if (!open.length) { ctx.toast('Belum ada SPK berjalan. Klik Jalankan pada SPK dulu.', 'warn'); return; }
    formModal('Catat hasil produksi', [
      input('date', 'Tanggal', 'date', today(), 'required'),
      select('shift', 'Shift', ['1', '2', '3'].map((v) => [v, v]), '1'),
      select('orderId', 'Line / SPK', open.sort((a, b) => a.line.localeCompare(b.line)).map((o) => [o.id, `${o.line} · ${o.no} · ${o.customer}`])),
      input('good', 'Hasil baik (m)', 'number', '', 'required min="0" step="any"'),
      input('bad', 'Reject (m)', 'number', 0, 'min="0" step="any"'),
      input('down', 'Downtime (menit)', 'number', 0, 'min="0" max="720"'),
      select('why', 'Penyebab downtime', WHY.map((v) => [v, v || 'Tidak ada']), '')
    ].join(''), (v) => {
      if (Number(v.down) && !v.why) { ctx.toast('Pilih penyebab downtime.', 'err'); return; }
      const o = orderOf(v.orderId);
      ctx.db.prodLogs.push({ ...v, id: ctx.uid(), line: o.line, good: Number(v.good), bad: Number(v.bad), down: Number(v.down) });
      commit(`Mencatat hasil ${o.line}: ${num(v.good)} m (${o.no})`,
        doneOf(o.id) >= o.target ? 'Hasil disimpan. Target SPK tercapai.' : 'Hasil disimpan.');
    });
  }

  function exportCSV() {
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const rows = [['Tanggal', 'Shift', 'Line', 'SPK', 'Baik (m)', 'Reject (m)', 'Downtime (menit)', 'Penyebab'],
      ...logRows().map((l) => [l.date, l.shift, l.line, (orderOf(l.orderId) || {}).no, l.good, l.bad, l.down, l.why])];
    ctx.downloadBlob(new Blob(['﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), `produksi-${today()}.csv`);
  }

  function action(context, name, id) {
    ctx = context;
    const o = id ? orderOf(id) : null;
    if (name === 'prod-add-order') orderForm(null);
    else if (name === 'prod-edit-order') orderForm(id);
    else if (name === 'prod-add-log') logForm();
    else if (name === 'prod-save') { const f = document.getElementById('prod-form'); if (f.reportValidity()) f.requestSubmit(); }
    else if (name === 'prod-csv') exportCSV();
    else if (name === 'prod-start') {
      ctx.db.prodOrders.forEach((x) => { if (x.line === o.line && x.status === 'Proses') x.status = 'Antri'; });
      o.status = 'Proses';
      setLine(o.line, { status: 'Setting' });
      commit(`Menjalankan SPK ${o.no} di ${o.line}`, `${o.no} dijalankan di ${o.line}.`);
    } else if (name === 'prod-finish') {
      o.status = 'Selesai';
      setLine(o.line, { status: 'Kosong' });
      commit(`Menyelesaikan SPK ${o.no}`, 'SPK selesai.');
    } else if (name === 'prod-del-order') {
      if (ctx.db.prodLogs.some((l) => l.orderId === id)) { ctx.toast('SPK ini sudah punya hasil. Hapus hasilnya dulu.', 'warn'); return; }
      ctx.confirmModal({ title: 'Hapus SPK', message: `Hapus SPK "${o.no}"?`, danger: true, confirmLabel: 'Ya, hapus',
        onConfirm: () => { ctx.db.prodOrders = ctx.db.prodOrders.filter((x) => x.id !== id); commit(`Menghapus SPK ${o.no}`, 'SPK dihapus.'); } });
    } else if (name === 'prod-del-log') {
      ctx.confirmModal({ title: 'Hapus hasil', message: 'Hapus catatan hasil produksi ini?', danger: true, confirmLabel: 'Ya, hapus',
        onConfirm: () => { ctx.db.prodLogs = ctx.db.prodLogs.filter((x) => x.id !== id); commit('Menghapus catatan hasil produksi', 'Catatan dihapus.'); } });
    }
  }

  function change(context, target) {
    ctx = context;
    const { prod, line } = target.dataset;
    if (prod === 'from' || prod === 'to') { filter[prod] = target.value; render(); return; }
    setLine(line, { [prod]: target.value });
    ctx.saveDB();
    if (prod === 'status') { ctx.logActivity(`${line}: status ${target.value}`); ctx.saveDB(); render(); }
  }

  return { render, action, change };
})();
