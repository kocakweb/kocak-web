/* Backend KOCAK (Vercel Serverless Function) -> /api/kocak?a=data|login|register|save
   Env yang dibutuhkan (Vercel > Settings > Environment Variables):
     ADMIN_PASSWORD  password admin (rahasia, hanya di server)
     AUTH_SECRET     string acak panjang untuk menandatangani token login
     KV_REST_API_URL + KV_REST_API_TOKEN  (otomatis dari integrasi Upstash Redis; UPSTASH_REDIS_REST_* juga didukung) */
const crypto = require('crypto');
const U = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const T = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const DEFAULT_FIELDS = [{k:'peran',label:'Peran',required:true},{k:'judul_film',label:'Judul film',required:true,showIf:1},{k:'nama',label:'Nama',required:true},{k:'instansi',label:'Instansi',required:true},{k:'telepon',label:'Telepon',required:true},{k:'medsos',label:'Media sosial',required:true}];

const CF = `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/stream`;
const CFH = { Authorization: 'Bearer ' + process.env.CF_API_TOKEN };
const noCF = () => !process.env.CF_ACCOUNT_ID || !process.env.CF_API_TOKEN || !process.env.CF_CUSTOMER_CODE;

const R2 = () => ({ id: process.env.R2_ACCOUNT_ID, ak: process.env.R2_ACCESS_KEY_ID, sk: process.env.R2_SECRET_ACCESS_KEY, bk: process.env.R2_BUCKET });
const noR2 = () => Object.values(R2()).some(v => !v);
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
// URL bertanda tangan (AWS SigV4, query-string) untuk R2: akses sementara tanpa membocorkan kunci rahasia
const sigv4 = ({ method, host, path, expires, ak, sk, region, now = new Date() }) => {
  const d = now.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = d.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const q = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${ak}/${scope}`, 'X-Amz-Date': d, 'X-Amz-Expires': String(expires), 'X-Amz-SignedHeaders': 'host' };
  const qs = Object.keys(q).sort().map(k => `${encodeURIComponent(k)}=${encodeURIComponent(q[k])}`).join('&');
  const canon = [method, path, qs, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', d, scope, crypto.createHash('sha256').update(canon).digest('hex')].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + sk, day), region), 's3'), 'aws4_request');
  return `https://${host}${path}?${qs}&X-Amz-Signature=${hmac(key, sts).toString('hex')}`;
};
const presign = (method, key, expires) => { const c = R2(); return sigv4({ method, host: `${c.id}.r2.cloudflarestorage.com`, path: `/${c.bk}/${key}`, expires, ak: c.ak, sk: c.sk, region: 'auto' }); };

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

    if (a === 'tus') {                        // admin: minta URL upload satu-kali ke Cloudflare Stream (tus, file besar OK)
      if (!authed(req)) return res.status(401).json({ error: 'Sesi habis' });
      if (noCF()) return res.status(500).json({ error: 'Cloudflare Stream belum diatur (CF_ACCOUNT_ID, CF_API_TOKEN, CF_CUSTOMER_CODE)' });
      const b64 = s => Buffer.from(String(s)).toString('base64');
      const nm = /filename (\S+)/.exec(req.headers['upload-metadata'] || '');
      const meta = ['maxDurationSeconds ' + b64(7200), 'requiresignedurls', 'name ' + (nm ? nm[1] : b64('film-kocak'))];
      if (process.env.ALLOWED_ORIGINS) meta.push('allowedorigins ' + b64(process.env.ALLOWED_ORIGINS));
      const r = await fetch(CF + '?direct_user=true', { method: 'POST', headers: { ...CFH, 'Tus-Resumable': '1.0.0', 'Upload-Length': req.headers['upload-length'], 'Upload-Metadata': meta.join(',') } });
      const loc = r.headers.get('location');
      if (!loc) return res.status(502).json({ error: 'Cloudflare menolak permintaan upload (' + r.status + ')' });
      res.setHeader('Location', loc); res.setHeader('Tus-Resumable', '1.0.0');
      res.setHeader('X-Video-Uid', (loc.match(/[0-9a-f]{32}/) || [''])[0]);
      return res.status(201).end();
    }

    if (a === 'r2up') {                       // admin: URL upload sementara (PUT) langsung ke R2
      if (!authed(req)) return res.status(401).json({ error: 'Sesi habis' });
      if (noR2()) return res.status(500).json({ error: 'R2 belum diatur (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET)' });
      const ext = /^[a-z0-9]{2,4}$/.test(req.query.ext || '') ? req.query.ext : 'mp4';
      const key = `films/${crypto.randomBytes(8).toString('hex')}.${ext}`;
      return res.json({ key, url: presign('PUT', key, 7200) });
    }

    if (a === 'play') {                       // publik: link tayang sementara dibuat per permintaan
      if (!(await limit(req, 'play', 60, 3600))) return res.status(429).json({ error: 'Terlalu banyak permintaan, coba lagi nanti' });
      const f = ((await jget('kocak:films')) || []).find(x => String(x.id) === String(req.query.id) && x.status !== 'draft' && (x.r2 || x.stream));
      if (!f) return res.status(404).json({ error: 'Film tidak ditemukan' });
      if (f.r2) {
        if (noR2()) return res.status(500).json({ error: 'R2 belum diatur' });
        return res.json({ video: presign('GET', f.r2, 3 * 3600) });   // berlaku 3 jam
      }
      if (noCF()) return res.status(500).json({ error: 'Cloudflare Stream belum diatur' });
      const r = await fetch(`${CF}/${f.stream}/token`, { method: 'POST', headers: { ...CFH, 'Content-Type': 'application/json' }, body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 6 * 3600 }) });
      const j = await r.json();
      if (!j.success) return res.status(502).json({ error: 'Gagal membuat token tayang' });
      return res.json({ src: `https://customer-${process.env.CF_CUSTOMER_CODE}.cloudflarestream.com/${j.result.token}/iframe?autoplay=true&primaryColor=%23cc5b43` });
    }

    if (a === 'delstream') {                  // admin: hapus video di Cloudflare (supaya biaya penyimpanan berhenti)
      if (!authed(req)) return res.status(401).json({ error: 'Sesi habis' });
      if (b.r2) {                             // hapus file film di R2
        if (noR2() || !/^films\/[0-9a-f]{16}\.[a-z0-9]{2,4}$/.test(b.r2)) return res.status(400).json({ error: 'Kunci file tidak valid' });
        await fetch(presign('DELETE', b.r2, 60), { method: 'DELETE' });
        return res.json({ ok: true });
      }
      if (!/^[0-9a-f]{32}$/.test(b.uid || '')) return res.status(400).json({ error: 'ID video tidak valid' });
      await fetch(`${CF}/${b.uid}`, { method: 'DELETE', headers: CFH });
      return res.json({ ok: true });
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
module.exports.sigv4 = sigv4; // diekspor hanya untuk pengujian
