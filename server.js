const express = require('express');
const { randomUUID } = require('crypto');
const { N, shards, shardOf } = require('./db');
const app = express();
app.use(express.json(), express.static('public'));
const h = fn => (req, res) => fn(req, res).catch(e => res.status(503).json({ error: 'Shard tidak dapat diakses', detail: e.code || e.message }));
const q = async (i, sql, p) => (await shards[i].query(sql, p))[0];
const all = sql => Promise.all(shards.map((_, i) => q(i, sql)));

// Tabel replikasi: coba replika berikutnya jika satu mati
async function replica(sql, p) {
  for (let i = 0; i < N; i++) { try { return { shard: i, rows: await q(i, sql, p) }; } catch {} }
  throw new Error('Semua replika mati');
}
app.get('/products', h(async (req, res) => {
  const r = await replica('SELECT * FROM concerts ORDER BY id');
  res.json({ dari_shard: r.shard, data: r.rows });
}));
app.get('/customers/:id', h(async (req, res) => {
  const s = shardOf(Number(req.params.id));
  const [c] = await q(s, 'SELECT * FROM customers WHERE id=?', [req.params.id]);
  c ? res.json({ shard: s, ...c }) : res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
}));
app.get('/customers', h(async (req, res) => {
  const parts = await all('SELECT * FROM customers');
  res.json({ shard_ditanya: N, data: parts.flat().sort((a, b) => a.id - b.id) });
}));
app.get('/stats', h(async (req, res) => {
  const c = await all('SELECT COUNT(*) n, SUM(balance) s FROM customers');
  const t = await all('SELECT COALESCE(SUM(revenue),0) r, COALESCE(SUM(available),0) a FROM stock');
  const per = c.map((x, i) => ({ shard: i, akun: Number(x[0].n), saldo: Number(x[0].s), pendapatan: Number(t[i][0].r), sisa_tiket: Number(t[i][0].a) }));
  res.json(per);
}));
app.get('/health', async (req, res) => res.json(await Promise.all(shards.map((_, i) =>
  q(i, 'SELECT COUNT(*) n FROM customers').then(r => ({ up: true, n: r[0].n }), () => ({ up: false }))))));

async function tx(i, work) {
  const conn = await shards[i].getConnection();
  try { await conn.beginTransaction(); await work(conn); await conn.commit(); }
  catch (e) { await conn.rollback().catch(() => {}); throw e; }
  finally { conn.release(); }
}
// SAGA: T1 potong saldo -> T2 kurangi stok -> T3 konfirmasi; C1 refund jika T2 gagal
app.post('/orders', h(async (req, res) => {
  const { customerId, concertId, qty, simulateFail } = req.body;
  if (!Number.isInteger(qty) || qty < 1 || qty > 4) return res.status(400).json({ error: 'Jumlah tiket 1 sampai 4' });
  const { rows: [k] } = await replica('SELECT * FROM concerts WHERE id=?', [concertId]);
  if (!k) return res.status(404).json({ error: 'Tiket tidak ditemukan' });
  const id = randomUUID(), total = k.price * qty, a = shardOf(customerId), b = shardOf(k.id), steps = [];
  try {
    await tx(a, async c => {
      const [u] = await c.query('UPDATE customers SET balance=balance-? WHERE id=? AND balance>=?', [total, customerId, total]);
      if (!u.affectedRows) throw new Error('Saldo tidak cukup');
      await c.query('INSERT INTO orders (id,customer_id,concert_id,qty,total,status) VALUES (?,?,?,?,?,?)', [id, customerId, k.id, qty, total, 'PENDING']);
    });
  } catch (e) { return res.status(409).json({ error: e.code || e.message, steps }); }
  steps.push({ ok: true, text: `T1: saldo dipotong di shard ${a}` });
  try {
    if (simulateFail) throw new Error('Simulasi kegagalan');
    await tx(b, async c => {
      const [u] = await c.query('UPDATE stock SET available=available-?, revenue=revenue+? WHERE concert_id=? AND available>=?', [qty, total, k.id, qty]);
      if (!u.affectedRows) throw new Error('Tiket habis');
    });
    steps.push({ ok: true, text: `T2: stok dikurangi di shard ${b}` });
  } catch (e) {
    steps.push({ ok: false, text: `T2 gagal di shard ${b}: ${e.code || e.message}` });
    await tx(a, async c => {
      await c.query('UPDATE customers SET balance=balance+? WHERE id=?', [total, customerId]);
      await c.query("UPDATE orders SET status='DIBATALKAN' WHERE id=?", [id]);
    });
    steps.push({ ok: true, text: `C1: saldo dikembalikan di shard ${a}` });
    return res.status(409).json({ error: 'Pembelian gagal, saldo dikembalikan', steps });
  }
  await q(a, "UPDATE orders SET status='BERHASIL' WHERE id=?", [id]);
  steps.push({ ok: true, text: `T3: pesanan dikonfirmasi di shard ${a}` });
  res.json({ orderId: id, total, steps });
}));
app.get('/admin/orders', h(async (req, res) => {
  const parts = await Promise.all(shards.map((_, i) => q(i, 'SELECT customer_id pelanggan, concert_id tiket, qty, total, status, created_at waktu FROM orders')));
  res.json(parts.flatMap((p, i) => p.map(x => ({ shard: i, ...x }))).sort((a, b) => b.waktu - a.waktu));
}));
app.get('/admin/stock', h(async (req, res) => {
  const { rows } = await replica('SELECT * FROM concerts ORDER BY id');
  const stok = (await all('SELECT concert_id, available FROM stock')).flat();
  res.json(rows.map(k => ({ id: k.id, kota: k.city, kategori: k.category, shard: shardOf(k.id), sisa: stok.find(x => x.concert_id === k.id)?.available })));
}));
const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => console.log(`http://localhost:${PORT} (${N} shard)`));
