require('dotenv').config();
const express = require('express'), mysql = require('mysql2/promise'), path = require('path');
const app = express();
app.use(express.json({ limit: '100kb' }));
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost', port: +(process.env.DB_PORT || 3306),
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  charset: 'utf8mb4', connectionLimit: 10
});
// حماية بكلمة مرور (أي اسم مستخدم + ADMIN_PASSWORD)
const pw = process.env.ADMIN_PASSWORD;
app.use((req, res, next) => {
  if (!pw) return next();
  const h = req.headers.authorization || '';
  const p = Buffer.from(h.split(' ')[1] || '', 'base64').toString().split(':').slice(1).join(':');
  if (p === pw) return next();
  res.set('WWW-Authenticate', 'Basic realm="complaints"').status(401).send('Unauthorized');
});
const T = {
  workers: { table: 'workers', cols: { name: 'name', stn: 'stn', job: 'job', dept: 'dept', phone: 'phone', at: 'at' } },
  complaints: { table: 'complaints', cols: { worker: 'worker', stn: 'stn', dept: 'dept', cat: 'cat', sev: 'sev', status: 'status', desc: 'details', at: 'at' } }
};
const pick = (t, b) => { const o = {}; for (const k in t.cols) if (b[k] !== undefined)
  o[t.cols[k]] = k === 'at' ? (Number(b[k]) || Date.now()) : String(b[k]).slice(0, k === 'desc' ? 2000 : 200); return o; };
const out = (t, r) => { const o = { id: r.id }; for (const k in t.cols) o[k] = r[t.cols[k]]; return o; };
app.param('c', (req, res, next, c) => { if (!T[c]) return res.sendStatus(404); req.t = T[c]; next(); });
const h = fn => async (req, res) => { try { await fn(req, res); } catch (e) { console.error(e); res.sendStatus(500); } };
app.get('/api/:c', h(async (req, res) => {
  const [r] = await pool.query('SELECT * FROM ?? ORDER BY id DESC', [req.t.table]);
  res.json(r.map(x => out(req.t, x)));
}));
app.post('/api/:c', h(async (req, res) => {
  const d = pick(req.t, req.body); if (!d.at) d.at = Date.now();
  const [r] = await pool.query('INSERT INTO ?? SET ?', [req.t.table, d]);
  res.status(201).json({ id: r.insertId });
}));
app.patch('/api/:c/:id', h(async (req, res) => {
  const d = pick(req.t, req.body); delete d.at;
  if (Object.keys(d).length) await pool.query('UPDATE ?? SET ? WHERE id = ?', [req.t.table, d, req.params.id]);
  res.json({ ok: true });
}));
app.delete('/api/:c/:id', h(async (req, res) => {
  await pool.query('DELETE FROM ?? WHERE id = ?', [req.t.table, req.params.id]);
  res.json({ ok: true });
}));
app.use(express.static(path.join(__dirname, 'public')));
app.listen(process.env.PORT || 3000, () => console.log('Running on port ' + (process.env.PORT || 3000)));
