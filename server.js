require('dotenv').config();
const express = require('express'), path = require('path'), { Pool, types } = require('pg');
types.setTypeParser(20, v => Number(v)); // BIGINT -> number
const app = express();
app.use(express.json({ limit: '100kb' }));
const ssl = process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false;
const pool = new Pool(process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL, ssl }
  : { host: process.env.DB_HOST || 'localhost', port: +(process.env.DB_PORT || 5432),
      user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, ssl });
// ===== تسجيل الدخول: بريد حصري + ADMIN_PASSWORD =====
const crypto = require('crypto');
const EMAIL = (process.env.ALLOWED_EMAIL || 'servicecommercialdrova@gmail.com').trim().toLowerCase();
const pw = process.env.ADMIN_PASSWORD;
if (!pw) { console.error('ADMIN_PASSWORD is required'); process.exit(1); }
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('s:' + pw).digest('hex');
app.set('trust proxy', 1);
const sign = v => crypto.createHmac('sha256', SECRET).update(v).digest('hex');
const eq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const authed = req => {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return false;
  const [exp, sig] = m[1].split('.');
  return !!(exp && sig && Date.now() < +exp && eq(sig, sign('sid|' + exp)));
};
const tries = new Map();
app.get('/login', (req, res) => authed(req) ? res.redirect('/') : res.sendFile(path.join(__dirname, 'views', 'login.html')));
app.post('/login', (req, res) => {
  const now = Date.now(); let t = tries.get(req.ip);
  if (!t || now - t.t > 900000) t = { n: 0, t: now };
  if (t.n >= 5) return res.status(429).json({ error: 'محاولات كثيرة. حاول بعد 15 دقيقة.' });
  const b = req.body || {};
  const ok = eq(String(b.email || '').trim().toLowerCase(), EMAIL) & eq(String(b.password || ''), pw);
  if (!ok) { t.n++; tries.set(req.ip, t); return res.status(401).json({ error: 'البريد أو كلمة المرور غير صحيحة.' }); }
  tries.delete(req.ip);
  const exp = now + 12 * 3600 * 1000;
  res.setHeader('Set-Cookie', `sid=${exp}.${sign('sid|' + exp)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200${req.secure ? '; Secure' : ''}`);
  res.json({ ok: true });
});
app.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
  res.json({ ok: true });
});
app.use((req, res, next) => {
  if (authed(req)) return next();
  if (req.path.startsWith('/api')) return res.status(401).json({ error: 'unauthorized' });
  res.redirect('/login');
});
const T = {
  workers: { table: 'workers', cols: { name: 'name', stn: 'stn', job: 'job', dept: 'dept', phone: 'phone', at: 'at' } },
  complaints: { table: 'complaints', cols: { worker: 'worker', stn: 'stn', dept: 'dept', cat: 'cat', sev: 'sev', status: 'status', desc: 'details', at: 'at' } }
};
const pick = (t, b) => { const o = {}; for (const k in t.cols) if (b[k] !== undefined)
  o[t.cols[k]] = k === 'at' ? (Number(b[k]) || Date.now()) : String(b[k]).slice(0, k === 'desc' ? 2000 : 200); return o; };
const out = (t, r) => { const o = { id: r.id }; for (const k in t.cols) o[k] = r[t.cols[k]]; return o; };
app.param('c', (req, res, next, c) => { if (!T[c]) return res.sendStatus(404); req.t = T[c]; next(); });
app.param('id', (req, res, next, id) => { if (!/^\d+$/.test(id)) return res.sendStatus(400); next(); });
const h = fn => async (req, res) => { try { await fn(req, res); } catch (e) { console.error(e); res.sendStatus(500); } };
app.get('/api/:c', h(async (req, res) => {
  const r = await pool.query(`SELECT * FROM ${req.t.table} ORDER BY id DESC`);
  res.json(r.rows.map(x => out(req.t, x)));
}));
app.post('/api/:c', h(async (req, res) => {
  const d = pick(req.t, req.body); if (!d.at) d.at = Date.now();
  const ks = Object.keys(d);
  const r = await pool.query(
    `INSERT INTO ${req.t.table} (${ks.map(k => `"${k}"`).join(',')}) VALUES (${ks.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING id`,
    ks.map(k => d[k]));
  res.status(201).json({ id: r.rows[0].id });
}));
app.patch('/api/:c/:id', h(async (req, res) => {
  const d = pick(req.t, req.body); delete d.at;
  const ks = Object.keys(d);
  if (ks.length) await pool.query(
    `UPDATE ${req.t.table} SET ${ks.map((k, i) => `"${k}"=$${i + 1}`).join(',')} WHERE id=$${ks.length + 1}`,
    [...ks.map(k => d[k]), req.params.id]);
  res.json({ ok: true });
}));
app.delete('/api/:c/:id', h(async (req, res) => {
  await pool.query(`DELETE FROM ${req.t.table} WHERE id=$1`, [req.params.id]);
  res.json({ ok: true });
}));
app.use(express.static(path.join(__dirname, 'public')));
// إنشاء الجداول تلقائيًا عند التشغيل (لا حاجة لتنفيذ schema.sql يدويًا)
const schema = require('fs').readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
pool.query(schema).then(() => {
  app.listen(process.env.PORT || 3000, () => console.log('Running on port ' + (process.env.PORT || 3000)));
}).catch(e => { console.error('Database error:', e.message); process.exit(1); });
