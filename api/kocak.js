/* Backend KOCAK (Vercel Serverless Function) -> /api/kocak?a=data|login|register|save
   Env yang dibutuhkan (Vercel > Settings > Environment Variables):
     ADMIN_PASSWORD  password admin (rahasia, hanya di server)
     AUTH_SECRET     string acak panjang untuk menandatangani token login
     KV_REST_API_URL + KV_REST_API_TOKEN  (otomatis dari integrasi Upstash Redis; UPSTASH_REDIS_REST_* juga didukung) */
const crypto = require('crypto');
const U = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const T = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const DEFAULT_FIELDS = [{k:'peran',label:'Peran',required:true},{k:'judul_film',label:'Judul film',required:true,showIf:1},{k:'nama',label:'Nama',required:true},{k:'instansi',label:'Instansi',required:true},{k:'telepon',label:'Telepon',required:true},{k:'medsos',label:'Media sosial',required:true}];

const redis = async (...c) => {
  const r = await fetch(U, { method: 'POST', headers: { Authorization: 'Bearer ' + T }, body: JSON.stringify(c) });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
};
const jget = async k => { const v = await redis('GET', k); return v ? JSON.parse(v) : null; };
const hall = async k => {
  const r = await redis('HGETALL', k), o = {};
  if (Array.isArray(r)) for (let i = 0; i < r.length; i += 2) o[r[i]] = JSON.parse(r[i + 1]);
  else if (r) for (const x in r) o[x] = JSON.parse(r[x]);
  return o;
};
const sign = p => crypto.createHmac('sha256', process.env.AUTH_SECRET || '').update(p).digest('base64url');
const sha = s => crypto.createHash('sha256').update(String(s ?? '')).digest();
const authed = req => {
  const [p, s] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
  if (!p || !s || !process.env.AUTH_SECRET) return false;
  const e = sign(p);
  if (s.length !== e.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(e))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch (_) { return false; }
};
const limit = async (req, name, max, ttl) => {
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim(), k = `kocak:rl:${name}:${ip}`;
  const n = await redis('INCR', k); if (n === 1) await redis('EXPIRE', k, ttl); return n <= max;
};

module.exports = async (req, res) => {
  const a = req.query.a, b = req.body || {};
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!U || !T) return res.status(500).json({ error: 'Database belum terhubung (env Redis belum ada)' });

    if (a === 'data') {                       // publik = film non-draft, dokumentasi, konfigurasi form
      const adm = req.query.admin && authed(req);   // admin = + semua film, pendaftar, presensi
      if (req.query.admin && !adm) return res.status(401).json({ error: 'Sesi tidak valid' });
      let [films, docs, cfg, meta] = await Promise.all([jget('kocak:films'), jget('kocak:docs'), jget('kocak:cfg'), jget('kocak:meta')]);
      if (!adm && films) films = films.filter(f => f.status !== 'draft');
      const out = { films, docs, cfg, meta };
      if (adm) [out.users, out.att] = await Promise.all([hall('kocak:users'), hall('kocak:att')]);
      return res.json(out);
    }

    if (a === 'login') {
      if (!process.env.ADMIN_PASSWORD || !process.env.AUTH_SECRET) return res.status(500).json({ error: 'ADMIN_PASSWORD / AUTH_SECRET belum diatur di Vercel' });
      if (!(await limit(req, 'login', 10, 900))) return res.status(429).json({ error: 'Terlalu banyak percobaan, coba lagi 15 menit lagi' });
      if (!crypto.timingSafeEqual(sha(b.password), sha(process.env.ADMIN_PASSWORD))) return res.status(401).json({ error: 'Password salah' });
      const p = Buffer.from(JSON.stringify({ exp: Date.now() + 12 * 36e5 })).toString('base64url');
      return res.json({ token: p + '.' + sign(p) });
    }

    if (a === 'register') {                   // publik, tapi divalidasi terhadap konfigurasi form
      if (!(await limit(req, 'reg', 20, 3600))) return res.status(429).json({ error: 'Terlalu banyak pendaftaran dari jaringan ini' });
      const meta = (await jget('kocak:meta')) || {};
      if (meta.tutup) return res.status(403).json({ error: meta.pesanTutup || 'Pendaftaran sudah ditutup' });
      const cfg = (await jget('kocak:cfg')) || DEFAULT_FIELDS, d = b.data || {}, u = {};
      for (const f of cfg) {
        if (f.type === 'section') continue;
        for (const k of [f.k, f.k + '_lainnya']) { const v = String(d[k] ?? '').trim().slice(0, 500); if (v) u[k] = v; }
        if (f.required && !f.showIf && !u[f.k]) return res.status(400).json({ error: 'Field "' + f.label + '" wajib diisi' });
      }
      u._status = 'pending'; u._at = new Date().toISOString();
      for (let i = 0; i < 8; i++) {
        const code = 'KCK-' + crypto.randomBytes(5).toString('hex').slice(0, 6).toUpperCase();
        if ((await redis('HSETNX', 'kocak:users', code, JSON.stringify(u))) === 1) return res.json({ code });
      }
      return res.status(500).json({ error: 'Gagal membuat kode unik' });
    }

    if (a === 'lookup') {                     // ambil kembali tiket: SEMUA field verifikasi harus cocok
      if (!(await limit(req, 'lk', 15, 3600))) return res.status(429).json({ error: 'Terlalu banyak percobaan, coba lagi nanti' });
      const meta = (await jget('kocak:meta')) || {}, d = b.data || {};
      const ks = String(meta.lookup ?? 'telepon,nama').split(',').map(s => s.trim()).filter(Boolean);
      if (!ks.length) return res.status(404).json({ error: 'Fitur ini tidak aktif' });
      const norm = v => { let s = String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''); if (/^\d{8,}$/.test(s)) s = s.replace(/^(62|0)/, ''); return s; };
      if (ks.some(k => !norm(d[k]))) return res.status(400).json({ error: 'Lengkapi semua isian' });
      const all = await hall('kocak:users');
      const tickets = Object.entries(all).filter(([, u]) => ks.every(k => norm(u[k]) === norm(d[k]))).slice(0, 5)
        .map(([code, u]) => ({ code, nama: u.nama || '', status: u._status || 'pending' }));
      return res.json({ tickets });
    }

    if (a === 'save') {                       // khusus admin
      if (!authed(req)) return res.status(401).json({ error: 'Sesi habis' });
      const w = [];
      for (const k of ['films', 'docs']) if (Array.isArray(b[k])) w.push(redis('SET', 'kocak:' + k, JSON.stringify(b[k])));
      if ('cfg' in b) w.push(b.cfg ? redis('SET', 'kocak:cfg', JSON.stringify(b.cfg)) : redis('DEL', 'kocak:cfg'));
      if ('meta' in b) w.push(b.meta ? redis('SET', 'kocak:meta', JSON.stringify(b.meta)) : redis('DEL', 'kocak:meta'));
      for (const h of ['users', 'att']) if (b[h]) {
        for (const [c, v] of Object.entries(b[h].set || {})) w.push(redis('HSET', 'kocak:' + h, c, JSON.stringify(v)));
        for (const c of b[h].del || []) w.push(redis('HDEL', 'kocak:' + h, c));
      }
      await Promise.all(w);
      return res.json({ ok: true });
    }
    res.status(404).json({ error: 'Aksi tidak dikenal' });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
