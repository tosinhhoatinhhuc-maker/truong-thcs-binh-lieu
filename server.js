const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = process.env.PORT || 3003;
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const SUPABASE_URL = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_KEY = String(process.env.SUPABASE_KEY || '').trim();
const hasSupabase = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

function sbHeaders(extra = {}) {
  const headers = {
    apikey: SUPABASE_KEY,
    'Content-Type': 'application/json',
    ...extra
  };
  if (SUPABASE_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  return headers;
}

async function sbGetStore(id) {
  if (!hasSupabase()) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/school_portal_store?id=eq.${encodeURIComponent(id)}&select=data`, {
      headers: sbHeaders()
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0].data : null;
  } catch (e) {
    console.error('[Supabase] Loi doc store:', e.message);
    return null;
  }
}

async function sbUpsertStore(id, data) {
  if (!hasSupabase()) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/school_portal_store?on_conflict=id`, {
      method: 'POST',
      headers: sbHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ id, data, updated_at: new Date().toISOString() })
    });
    if (!res.ok) console.error('[Supabase] Loi ghi store:', res.status, await res.text());
  } catch (e) {
    console.error('[Supabase] Loi ghi store:', e.message);
  }
}

async function sbUpsertFile(name, base64, mimeType) {
  if (!hasSupabase()) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/school_portal_files?on_conflict=name`, {
      method: 'POST',
      headers: sbHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ name, content_base64: base64, mime_type: mimeType })
    });
    if (!res.ok) console.error('[Supabase] Loi luu file:', res.status, await res.text());
  } catch (e) {
    console.error('[Supabase] Loi luu file:', e.message);
  }
}

async function ensureUploadFile(relPath) {
  const cleanRel = String(relPath || '').replace(/^\/+/, '');
  if (!cleanRel.startsWith('uploads/')) return false;
  const fullPath = path.join(PUBLIC_DIR, cleanRel);
  if (!fullPath.startsWith(PUBLIC_DIR)) return false;
  if (fs.existsSync(fullPath)) return true;
  if (!hasSupabase()) return false;
  const fileName = path.basename(cleanRel);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/school_portal_files?name=eq.${encodeURIComponent(fileName)}&select=content_base64`, {
      headers: sbHeaders()
    });
    if (!res.ok) return false;
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows[0]?.content_base64) return false;
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(fullPath, Buffer.from(rows[0].content_base64, 'base64'));
    return true;
  } catch (e) {
    console.error('[Supabase] Loi tai file:', e.message);
    return false;
  }
}

const sessions = new Map();
try {
  if (fs.existsSync(SESSIONS_FILE)) {
    const savedSess = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
    Object.entries(savedSess).forEach(([k, v]) => sessions.set(k, v));
  }
} catch {}
function saveSessions() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const obj = Object.fromEntries(sessions);
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj, null, 2), 'utf8');
    sbUpsertStore('sessions', obj);
  } catch {}
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

function initDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = {
      settings: {
        schoolName: 'TRƯỜNG TH VÀ THCS BÌNH LIÊU',
        slogan1: 'HÔM NAY EM TỰ HÀO VỀ NHÀ TRƯỜNG',
        slogan2: 'NGÀY MAI NHÀ TRƯỜNG TỰ HÀO VỀ EM',
        address: 'Thôn Bình Công - xã Bình Liêu - Thành phố Quảng Ninh',
        phone: '0917314228',
        email: 'lienhe@th-thcsbinhlieu.edu.vn',
        facebookUrl: 'https://www.facebook.com/',
        welcomeText: 'CHÀO MỪNG BẠN ĐẾN VỚI CỔNG THÔNG TIN ĐIỆN TỬ TRƯỜNG TH VÀ THCS BÌNH LIÊU',
        primaryColor: '#5b9e22',
        fontFamily: "'Be Vietnam Pro', sans-serif",
        schoolNameColor: '#166534',
        sloganColor: '#b45309',
        textColor: '#0f172a',
        welcomeColor: '#3f7214',
        bgBodyColor: '#f4f7f2',
        bgCardColor: '#ffffff',
        bannerLayout: 'style-1',
        fullBannerUrl: '',
        logoUrl: 'assets/logo.png',
        bannerStaticUrl: 'assets/school-photo.jpg',
        bannerDynamicUrls: ['assets/hao-khi-viet-nam-21-12-2026.jpg', 'assets/ngoai-khoa-hat-then-12-12-2026.jpg'],
        googleVerificationCode: 'jmikHjNEOlyWbJNXKYUMCnKg8pVaVitPAZhKF8hGkDg'
      },
      users: [
        {
          id: 'u-admin',
          username: 'admin',
          fullName: 'Quản trị viên Nhà trường',
          role: 'admin',
          permissions: ['tin-tuc', 'van-ban', 'albums', 'videos', 'tai-nguyen', 'thoi-khoa-bieu', 'media', 'settings', 'users'],
          passwordHash: hashPassword('binhlieu2026')
        },
        {
          id: 'u-gv1',
          username: 'giaovien1',
          fullName: 'Giáo viên Tổ Chuyên môn',
          role: 'teacher',
          permissions: ['tin-tuc', 'albums', 'media'],
          passwordHash: hashPassword('gv2026')
        }
      ],
      posts: [],
      blocks: {},
      staff: [],
      media: [],
      timetables: {}
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readDb() { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8').replace(/^\uFEFF/, '')); }
function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  sbUpsertStore('main', db);
}

function parseCookies(req) {
  const list = {};
  if (req.headers.cookie) {
    req.headers.cookie.split(';').forEach((c) => {
      const p = c.split('=');
      list[p.shift().trim()] = decodeURIComponent(p.join('='));
    });
  }
  return list;
}

function extractZipEntry(buf, targetName) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) return null;
  const totalEntries = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) break;
    const compMethod = buf.readUInt16LE(offset + 10);
    const compSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const name = buf.slice(offset + 46, offset + 46 + nameLen).toString('utf8');
    if (name === targetName) {
      const lNameLen = buf.readUInt16LE(localOffset + 26);
      const lExtraLen = buf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const raw = buf.slice(dataStart, dataStart + compSize);
      return compMethod === 0 ? raw : (compMethod === 8 ? zlib.inflateRawSync(raw) : null);
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

function decodeXmlEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function colRefToIndex(ref) {
  const letters = (ref || '').replace(/\d+/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) idx = idx * 26 + (letters.charCodeAt(i) - 64);
  return idx - 1;
}

function parseXlsxToCsvAndCheck(fileBuf) {
  const ssBuf = extractZipEntry(fileBuf, 'xl/sharedStrings.xml');
  const shBuf = extractZipEntry(fileBuf, 'xl/worksheets/sheet1.xml');
  if (!shBuf) throw new Error('Không đọc được sheet1.xml trong tệp Excel');

  const shared = [];
  if (ssBuf) {
    const ssStr = ssBuf.toString('utf8');
    const siMatches = ssStr.match(/<si\b[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const tMatches = si.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g) || [];
      const joined = tMatches.map(t => decodeXmlEntities(t.replace(/<t(?:\s[^>]*)?>|<\/t>/g, ''))).join('');
      shared.push(joined);
    }
  }

  const shStr = shBuf.toString('utf8');
  const rowMatches = shStr.match(/<row\b[\s\S]*?<\/row>/g) || [];
  const rows = [];
  for (const rXml of rowMatches) {
    const cells = [];
    const cMatches = rXml.match(/<c\b[\s\S]*?(?:\/>|<\/c>)/g) || [];
    for (const cXml of cMatches) {
      const refM = cXml.match(/\br="([A-Z]+\d+)"/);
      if (!refM) continue;
      const colIdx = colRefToIndex(refM[1]);
      const typeM = cXml.match(/\bt="([^"]+)"/);
      const cType = typeM ? typeM[1] : '';
      let val = '';
      if (cType === 'inlineStr') {
        const isM = cXml.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/);
        val = isM ? decodeXmlEntities(isM[1]) : '';
      } else {
        const vM = cXml.match(/<v>([\s\S]*?)<\/v>/);
        if (vM) val = cType === 's' ? (shared[Number(vM[1])] || '') : decodeXmlEntities(vM[1]);
      }
      cells[colIdx] = String(val).trim();
    }
    if (cells.some(Boolean)) rows.push(cells);
  }
  const csvLines = rows.map(r => {
    const full = Array.from({ length: r.length }, (_, i) => {
      const cell = (r[i] || '').replace(/\r?\n/g, ' ');
      return /[",]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
    });
    return full.join(',');
  });
  const csvText = csvLines.join('\n');
  const conflicts = checkCsvTeacherConflicts(rows);
  return { csvText, conflicts };
}

function checkCsvTeacherConflicts(rowsOrCsv) {
  let rows = rowsOrCsv;
  if (typeof rowsOrCsv === 'string') {
    const sep = rowsOrCsv.includes(';') && !rowsOrCsv.includes(',') ? ';' : ',';
    rows = rowsOrCsv.split(/\r?\n/).filter(l => l.trim()).map(line => {
      const out = []; let cur = ''; let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') { inQ = !inQ; continue; }
        if (ch === sep && !inQ) { out.push(cur.trim()); cur = ''; continue; }
        cur += ch;
      }
      out.push(cur.trim());
      return out;
    });
  }
  let classes = [];
  let dayIdx = 0;
  let periodIdx = 1;
  let classStartIdx = 2;
  let curSession = 'Sáng';
  let curDay = '';
  const conflicts = [];

  for (const r of rows) {
    const joined = r.join(' ').trim();
    if (/BUỔI CHIỀU/i.test(joined)) { curSession = 'Chiều'; continue; }
    if (/BUỔI SÁNG/i.test(joined)) { curSession = 'Sáng'; continue; }
    const dPos = r.findIndex(c => /^(Ngày|Thứ)$/i.test((c || '').trim()));
    const pPos = r.findIndex(c => /^Tiết$/i.test((c || '').trim()));
    if (pPos !== -1 && r.length > pPos + 1) {
      dayIdx = dPos !== -1 ? dPos : 0;
      periodIdx = pPos;
      classStartIdx = pPos + 1;
      classes = r.slice(classStartIdx).map(c => (c || '').trim()).filter(Boolean);
      continue;
    }
    const dayCell = (r[dayIdx] || '').trim();
    if (/^Thứ\s*\d/i.test(dayCell)) curDay = dayCell;
    const periodCell = (r[periodIdx] || '').trim();
    if (!classes.length || !periodCell || (!/^(Tiết\s*)?\d+$/i.test(periodCell) && !/^KTCK/i.test(periodCell))) continue;

    const teacherMap = new Map();
    for (let i = 0; i < classes.length; i++) {
      const cell = (r[classStartIdx + i] || '').trim();
      if (!cell || cell === '-' || cell === '—') continue;
      let gv = '';
      const dashM = cell.match(/[-–]\s*([^-–()]+)$/);
      const parenM = cell.match(/\(([^()]+)\)\s*$/);
      if (dashM) gv = dashM[1].trim();
      else if (parenM) gv = parenM[1].trim();
      if (!gv || /^(NGHỈ|TRỐNG|TỰ HỌC|CHÀO CỜ|SHL)$/i.test(gv)) continue;
      const key = gv.toUpperCase();
      if (!teacherMap.has(key)) teacherMap.set(key, []);
      teacherMap.get(key).push(`${classes[i]} (${cell})`);
    }
    for (const [gv, items] of teacherMap.entries()) {
      if (items.length > 1) {
        conflicts.push({ session: curSession, day: curDay || '?', period: periodCell, teacher: gv, details: items });
      }
    }
  }
  return conflicts;
}

function getSessionUser(req) {
  const sid = parseCookies(req).sid;
  if (!sid || !sessions.has(sid)) return null;
  return readDb().users.find((u) => u.id === sessions.get(sid)) || null;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 100 * 1024 * 1024) reject(new Error('Tệp vượt quá giới hạn (~75MB)'));
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch (e) { reject(e); }
    });
  });
}

function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

const eduNewsCache = { ts: 0, key: '', data: null };

function fetchRssXml(url) {
  return new Promise((resolve) => {
    const req = https.get(url, { timeout: 6000, headers: { 'User-Agent': 'Mozilla/5.0' } }, (r) => {
      if (r.statusCode !== 200) { r.resume(); return resolve(''); }
      let xml = '';
      r.on('data', (c) => (xml += c));
      r.on('end', () => resolve(xml));
    });
    req.on('error', () => resolve(''));
    req.on('timeout', () => { req.destroy(); resolve(''); });
  });
}

function parseRssItems(xml, limit = 6) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = itemRegex.exec(xml)) !== null && items.length < limit) {
    const block = m[1];
    const title = (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) || block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
    const link = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '#';
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
    const cleanTitle = title.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
    let dateStr = '';
    if (pubDate) {
      const d = new Date(pubDate);
      if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString('vi-VN');
    }
    if (cleanTitle) items.push({ title: cleanTitle, link: link.trim(), date: dateStr });
  }
  return items;
}

function extractLocationFromAddress(address = '') {
  const parts = String(address).split(/[-,]/).map((s) => s.trim()).filter(Boolean);
  const provinceRaw = parts.length ? parts[parts.length - 1] : 'Quảng Ninh';
  const province = provinceRaw.replace(/^(tỉnh|thành phố|tp\.?)\s+/i, '').trim() || 'Quảng Ninh';
  const localityPart = parts.find((p) => /^(xã|phường|thị trấn|huyện|quận|thị xã)\s+/i.test(p)) || (parts.length > 1 ? parts[parts.length - 2] : '');
  const locality = localityPart.replace(/^(xã|phường|thị trấn|huyện|quận|thị xã)\s+/i, '').trim();
  return { province, locality };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml'
};

const server = http.createServer(async (req, res) => {
  const urlPath = req.url.split('?')[0];

  if (urlPath === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('User-agent: *\nAllow: /\nSitemap: /sitemap.xml\n');
  }

  if (urlPath === '/sitemap.xml') {
    const pages = ['', 'gioi-thieu.html', 'tin-tuc.html', 'van-ban.html', 'albums.html', 'videos.html', 'tai-nguyen.html', 'lich-lam-viec.html', 'thoi-khoa-bieu.html', 'lien-he.html'];
    const host = req.headers.host || `localhost:${PORT}`;
    const urls = pages.map((p) => `<url><loc>http://${host}/${p}</loc></url>`).join('');
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    return res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  }

  try {
    if (urlPath === '/api/login' && req.method === 'POST') {
      const { username, password } = await readJsonBody(req);
      const user = readDb().users.find((u) => u.username === username);
      if (!user || !verifyPassword(password || '', user.passwordHash)) {
        return sendJson(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu' });
      }
      const sid = crypto.randomBytes(24).toString('hex');
      sessions.set(sid, user.id);
      saveSessions();
      return sendJson(res, 200, { ok: true, user: { username: user.username, fullName: user.fullName, role: user.role, permissions: user.permissions } }, { 'Set-Cookie': `sid=${sid}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax` });
    }

    if (urlPath === '/api/logout' && req.method === 'POST') {
      const sid = parseCookies(req).sid;
      if (sid) { sessions.delete(sid); saveSessions(); }
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; Path=/; Max-Age=0' });
    }

    if (urlPath === '/api/me' && req.method === 'GET') {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: 'Chưa đăng nhập' });
      return sendJson(res, 200, { username: user.username, fullName: user.fullName, role: user.role, permissions: user.permissions, cloudDbConnected: hasSupabase() });
    }

    if (urlPath === '/robots.txt' && req.method === 'GET') {
      const host = req.headers.host || 'localhost:3003';
      const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
      const txt = `User-agent: *\nAllow: /\nSitemap: ${proto}://${host}/sitemap.xml\n`;
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(txt);
    }

    if (urlPath === '/sitemap.xml' && req.method === 'GET') {
      const host = req.headers.host || 'localhost:3003';
      const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
      const base = `${proto}://${host}`;
      const today = new Date().toISOString().slice(0, 10);
      const pages = ['', '/gioi-thieu.html', '/tin-tuc.html', '/van-ban.html', '/albums.html', '/videos.html', '/tai-nguyen.html', '/lich-lam-viec.html', '/thoi-khoa-bieu.html', '/lien-he.html'];
      const dbData = readDb();
      const postUrls = (dbData.posts || []).map((p) => {
        const mapPage = {
          'tin-tuc': '/tin-tuc.html',
          'van-ban': '/van-ban.html',
          'gioi-thieu': '/gioi-thieu.html',
          'albums': '/albums.html',
          'videos': '/videos.html',
          'tai-nguyen': '/tai-nguyen.html',
          'lich-lam-viec': '/lich-lam-viec.html'
        };
        const pathP = mapPage[p.target] || '/tin-tuc.html';
        return `${pathP}?post=${encodeURIComponent(p.id)}`;
      });
      const allPaths = Array.from(new Set([...pages, ...postUrls]));
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allPaths.map((p) => `  <url><loc>${base}${p.replace(/&/g, '&amp;')}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>`;
      res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
      return res.end(xml);
    }

    if (urlPath === '/api/backup' && req.method === 'GET') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ quản trị viên mới được sao lưu dữ liệu' });
      const db = readDb();
      const fname = `school-portal-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const payload = Buffer.from(JSON.stringify(db, null, 2), 'utf8');
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fname}"`,
        'Content-Length': payload.length
      });
      return res.end(payload);
    }

    if (urlPath === '/api/backup' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ quản trị viên mới được khôi phục dữ liệu' });
      const incoming = await readJsonBody(req);
      if (!incoming || typeof incoming !== 'object' || !incoming.settings) {
        return sendJson(res, 400, { error: 'Tệp sao lưu không hợp lệ (thiếu settings)' });
      }
      const curDb = readDb();
      const nextDb = {
        settings: incoming.settings || curDb.settings,
        users: Array.isArray(incoming.users) && incoming.users.length ? incoming.users : curDb.users,
        posts: Array.isArray(incoming.posts) ? incoming.posts : curDb.posts,
        staff: Array.isArray(incoming.staff) ? incoming.staff : curDb.staff,
        blocks: incoming.blocks && typeof incoming.blocks === 'object' ? incoming.blocks : curDb.blocks,
        timetables: incoming.timetables && typeof incoming.timetables === 'object' ? incoming.timetables : curDb.timetables,
        media: Array.isArray(incoming.media) ? incoming.media : curDb.media
      };
      writeDb(nextDb);
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/edu-news' && req.method === 'GET') {
      const settings = readDb().settings || {};
      const { province, locality } = extractLocationFromAddress(settings.address || 'Quảng Ninh');
      const cacheKey = `${province}|${locality}`;
      if (eduNewsCache.data && eduNewsCache.key === cacheKey && (Date.now() - eduNewsCache.ts) < 15 * 60 * 1000) {
        return sendJson(res, 200, eduNewsCache.data);
      }
      const qMinistry = encodeURIComponent('"Bộ Giáo dục và Đào tạo" OR "giáo dục"');
      const qLocal = encodeURIComponent(`"giáo dục" "${province}"${locality ? ` OR "${locality}"` : ''}`);
      const [xmlMin, xmlLoc] = await Promise.all([
        fetchRssXml(`https://news.google.com/rss/search?q=${qMinistry}+when:3d&hl=vi&gl=VN&ceid=VN:vi`),
        fetchRssXml(`https://news.google.com/rss/search?q=${qLocal}+when:14d&hl=vi&gl=VN&ceid=VN:vi`)
      ]);
      const ministryNews = parseRssItems(xmlMin, 6);
      const localNews = parseRssItems(xmlLoc, 6);
      const payload = {
        province,
        locality,
        ministryNews: ministryNews.length ? ministryNews : [{ title: 'Thông tin chỉ đạo mới từ Bộ Giáo dục và Đào tạo', link: 'https://moet.gov.vn', date: new Date().toLocaleDateString('vi-VN') }],
        localNews: localNews.length ? localNews : [{ title: `Tin tức giáo dục tại ${province}${locality ? ' - ' + locality : ''}`, link: 'https://news.google.com', date: new Date().toLocaleDateString('vi-VN') }],
        fetchedAt: new Date().toLocaleTimeString('vi-VN')
      };
      eduNewsCache.ts = Date.now();
      eduNewsCache.key = cacheKey;
      eduNewsCache.data = payload;
      return sendJson(res, 200, payload);
    }

    if (urlPath === '/api/settings' && req.method === 'GET') {
      return sendJson(res, 200, readDb().settings);
    }

    if (urlPath === '/api/settings' && req.method === 'PUT') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới được đổi giao diện & banner' });
      const body = await readJsonBody(req);
      const db = readDb();
      db.settings = { ...db.settings, ...body };
      writeDb(db);
      return sendJson(res, 200, db.settings);
    }

    if (urlPath === '/api/upload' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('media'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền tải tệp lên Kho Media' });
      }
      const { fileName, dataUrl, externalUrl } = await readJsonBody(req);
      if (externalUrl) {
        const cleanUrl = String(externalUrl).trim();
        if (!/^https?:\/\//i.test(cleanUrl)) {
          return sendJson(res, 400, { error: 'Link phải bắt đầu bằng http:// hoặc https://' });
        }
        const label = String(fileName || '').trim() || cleanUrl.split('/').pop()?.split('?')[0] || 'Liên kết ngoài';
        const item = { id: 'm-' + Date.now(), name: label, url: cleanUrl, isLink: true, uploadedBy: user.fullName, date: new Date().toLocaleDateString('vi-VN') };
        const db = readDb();
        db.media.unshift(item);
        writeDb(db);
        return sendJson(res, 201, item);
      }
      const safeName = Date.now() + '-' + String(fileName || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
      const base64 = String(dataUrl || '').split(',')[1];
      if (!base64) return sendJson(res, 400, { error: 'Dữ liệu tệp không hợp lệ' });
      fs.writeFileSync(path.join(UPLOADS_DIR, safeName), Buffer.from(base64, 'base64'));
      const uploadMime = MIME[path.extname(safeName).toLowerCase()] || 'application/octet-stream';
      await sbUpsertFile(safeName, base64, uploadMime);
      const item = { id: 'm-' + Date.now(), name: fileName, url: 'uploads/' + safeName, uploadedBy: user.fullName, date: new Date().toLocaleDateString('vi-VN') };
      const db = readDb();
      db.media.unshift(item);
      writeDb(db);
      return sendJson(res, 201, item);
    }

    if (urlPath === '/api/media' && req.method === 'GET') {
      return sendJson(res, 200, readDb().media);
    }

    if (urlPath.startsWith('/api/media/') && req.method === 'DELETE') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('media'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền xóa tệp' });
      }
      const id = urlPath.replace('/api/media/', '');
      const db = readDb();
      const item = db.media.find((m) => m.id === id);
      if (item && item.url && !/^https?:\/\//i.test(item.url)) {
        const diskPath = path.join(PUBLIC_DIR, item.url);
        if (diskPath.startsWith(UPLOADS_DIR) && fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
      }
      db.media = db.media.filter((m) => m.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/posts' && req.method === 'GET') {
      return sendJson(res, 200, readDb().posts);
    }

    if (urlPath === '/api/posts' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: 'Vui lòng đăng nhập' });
      const body = await readJsonBody(req);
      if (user.role !== 'admin' && !user.permissions.includes(body.target)) {
        return sendJson(res, 403, { error: 'Bạn không có quyền đăng vào mục này' });
      }
      const db = readDb();
      const nowMs = Date.now();
      const post = {
        id: 'p-' + nowMs,
        createdAt: nowMs,
        target: body.target || 'tin-tuc',
        mediaCategory: String(body.mediaCategory || '').trim(),
        newsCategory: String(body.newsCategory || '').trim(),
        subTab: String(body.subTab || '').trim(),
        title: String(body.title || '').trim(),
        htmlContent: String(body.htmlContent || ''),
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        docCode: String(body.docCode || '').trim(),
        docIssuer: String(body.docIssuer || '').trim(),
        resGroup: String(body.resGroup || '').trim(),
        resGrade: String(body.resGrade || '').trim(),
        morningText: String(body.morningText || '').trim(),
        afternoonText: String(body.afternoonText || '').trim(),
        imageUrl: body.imageUrl || '',
        author: user.fullName,
        date: new Date().toLocaleDateString('vi-VN')
      };
      db.posts.unshift(post);
      writeDb(db);
      return sendJson(res, 201, post);
    }

    if (urlPath.startsWith('/api/posts/') && req.method === 'PUT') {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: 'Vui lòng đăng nhập' });
      const id = urlPath.replace('/api/posts/', '');
      const body = await readJsonBody(req);
      const db = readDb();
      const post = db.posts.find((p) => p.id === id);
      if (!post) return sendJson(res, 404, { error: 'Không tìm thấy bài viết' });
      if (body.title !== undefined) post.title = String(body.title).trim();
      if (body.mediaCategory !== undefined) post.mediaCategory = String(body.mediaCategory).trim();
      if (body.newsCategory !== undefined) post.newsCategory = String(body.newsCategory).trim();
      if (body.htmlContent !== undefined) post.htmlContent = String(body.htmlContent);
      if (body.docCode !== undefined) post.docCode = String(body.docCode).trim();
      if (body.docIssuer !== undefined) post.docIssuer = String(body.docIssuer).trim();
      if (body.resGroup !== undefined) post.resGroup = String(body.resGroup).trim();
      if (body.resGrade !== undefined) post.resGrade = String(body.resGrade).trim();
      if (body.morningText !== undefined) post.morningText = String(body.morningText).trim();
      if (body.afternoonText !== undefined) post.afternoonText = String(body.afternoonText).trim();
      if (Array.isArray(body.attachments)) post.attachments = body.attachments;
      writeDb(db);
      return sendJson(res, 200, post);
    }

    if (urlPath.startsWith('/api/posts/') && req.method === 'DELETE') {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: 'Vui lòng đăng nhập' });
      const id = urlPath.replace('/api/posts/', '');
      const db = readDb();
      db.posts = db.posts.filter((p) => p.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/staff' && req.method === 'GET') {
      return sendJson(res, 200, readDb().staff || []);
    }

    if (urlPath === '/api/staff' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền thêm cán bộ' });
      const body = await readJsonBody(req);
      const db = readDb();
      if (!db.staff) db.staff = [];
      const item = {
        id: 'st-' + Date.now(),
        name: String(body.name || '').trim(),
        role: String(body.role || '').trim(),
        unit: String(body.unit || '').trim(),
        photoUrl: String(body.photoUrl || 'assets/logo.png').trim(),
        bio: String(body.bio || '').trim()
      };
      db.staff.push(item);
      writeDb(db);
      return sendJson(res, 201, item);
    }

    if (urlPath.startsWith('/api/staff/') && req.method === 'PUT') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền sửa' });
      const id = urlPath.replace('/api/staff/', '');
      const body = await readJsonBody(req);
      const db = readDb();
      const item = (db.staff || []).find((s) => s.id === id);
      if (!item) return sendJson(res, 404, { error: 'Không tìm thấy cán bộ' });
      if (body.name !== undefined) item.name = String(body.name).trim();
      if (body.role !== undefined) item.role = String(body.role).trim();
      if (body.unit !== undefined) item.unit = String(body.unit).trim();
      if (body.photoUrl !== undefined) item.photoUrl = String(body.photoUrl || 'assets/logo.png').trim();
      if (body.bio !== undefined) item.bio = String(body.bio).trim();
      writeDb(db);
      return sendJson(res, 200, item);
    }

    if (urlPath.startsWith('/api/staff/') && req.method === 'DELETE') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền xóa' });
      const id = urlPath.replace('/api/staff/', '');
      const db = readDb();
      db.staff = (db.staff || []).filter((s) => s.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/blocks' && req.method === 'GET') {
      return sendJson(res, 200, readDb().blocks || {});
    }

    if (urlPath === '/api/blocks' && req.method === 'PUT') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền sửa/xóa khối nội dung' });
      const { blockId, title, html, afternoonHtml, imageUrl, attachments, deleted } = await readJsonBody(req);
      if (!blockId) return sendJson(res, 400, { error: 'Thiếu blockId' });
      const db = readDb();
      if (!db.blocks) db.blocks = {};
      db.blocks[blockId] = { title, html, afternoonHtml, imageUrl, attachments: Array.isArray(attachments) ? attachments : undefined, deleted: !!deleted };
      writeDb(db);
      return sendJson(res, 200, db.blocks[blockId]);
    }

    if (urlPath === '/api/users' && req.method === 'GET') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền' });
      return sendJson(res, 200, readDb().users.map((u) => ({ id: u.id, username: u.username, fullName: u.fullName, role: u.role, permissions: u.permissions })));
    }

    if (urlPath === '/api/users' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền' });
      const body = await readJsonBody(req);
      const db = readDb();
      if (db.users.some((u) => u.username === body.username)) return sendJson(res, 400, { error: 'Tên đăng nhập đã tồn tại' });
      const newUser = {
        id: 'u-' + Date.now(),
        username: String(body.username || '').trim(),
        fullName: String(body.fullName || '').trim(),
        role: body.role === 'admin' ? 'admin' : 'teacher',
        permissions: Array.isArray(body.permissions) ? body.permissions : ['tin-tuc'],
        passwordHash: hashPassword(String(body.password || '123456'))
      };
      db.users.push(newUser);
      writeDb(db);
      return sendJson(res, 201, { id: newUser.id, username: newUser.username, fullName: newUser.fullName, role: newUser.role, permissions: newUser.permissions });
    }

    if (urlPath === '/api/users/reset-password' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền đặt lại mật khẩu' });
      const { userId, newPassword } = await readJsonBody(req);
      if (!newPassword || String(newPassword).length < 6) {
        return sendJson(res, 400, { error: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
      }
      const db = readDb();
      const target = db.users.find((u) => u.id === userId);
      if (!target) return sendJson(res, 404, { error: 'Không tìm thấy tài khoản' });
      target.passwordHash = hashPassword(String(newPassword));
      writeDb(db);
      return sendJson(res, 200, { ok: true, message: `Đã đặt lại mật khẩu cho ${target.username}` });
    }

    if (urlPath.startsWith('/api/users/') && req.method === 'DELETE') {
      const user = getSessionUser(req);
      if (!user || user.role !== 'admin') return sendJson(res, 403, { error: 'Chỉ Quản trị viên mới có quyền xóa tài khoản' });
      const id = urlPath.replace('/api/users/', '');
      if (id === user.id) return sendJson(res, 400, { error: 'Không thể tự xóa tài khoản đang đăng nhập' });
      const db = readDb();
      db.users = db.users.filter((u) => u.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/change-password' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: 'Chưa đăng nhập' });
      const { oldPassword, newPassword } = await readJsonBody(req);
      if (!newPassword || String(newPassword).length < 6) {
        return sendJson(res, 400, { error: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
      }
      const db = readDb();
      const target = db.users.find((u) => u.id === user.id);
      if (!target || target.passwordHash !== hashPassword(String(oldPassword || ''))) {
        return sendJson(res, 400, { error: 'Mật khẩu hiện tại không đúng' });
      }
      target.passwordHash = hashPassword(String(newPassword));
      writeDb(db);
      return sendJson(res, 200, { ok: true, message: 'Đã đổi mật khẩu thành công!' });
    }

    if (urlPath === '/api/forgot-password' && req.method === 'POST') {
      const { username, contact } = await readJsonBody(req);
      const db = readDb();
      const target = db.users.find((u) => u.username === String(username || '').trim());
      const st = db.settings || {};
      const cleanContact = String(contact || '').trim().toLowerCase();
      const regEmail = String(st.email || '').trim().toLowerCase();
      const regPhone = String(st.phone || '').replace(/\s+/g, '');
      const cleanPhone = cleanContact.replace(/\s+/g, '');
      const matched = target && cleanContact && (cleanContact === regEmail || (regPhone && cleanPhone === regPhone));
      if (!matched) {
        return sendJson(res, 400, { error: 'Tên đăng nhập hoặc Gmail / SĐT không khớp với thông tin đã đăng ký trên web.' });
      }
      const resendKey = process.env.RESEND_API_KEY || '';
      if (resendKey && cleanContact.includes('@')) {
        const tempPw = 'Truong@' + crypto.randomInt(100000, 999999);
        const mailPayload = JSON.stringify({
          from: process.env.MAIL_FROM || 'onboarding@resend.dev',
          to: [st.email],
          subject: `[${st.schoolName || 'Website Trường'}] Mật khẩu tạm thời`,
          html: `<p>Mật khẩu mới tạm thời cho tài khoản <strong>${target.username}</strong> là: <strong>${tempPw}</strong></p><p>Vui lòng đăng nhập và đổi lại mật khẩu ngay trong Bảng điều khiển.</p>`
        });
        const sent = await new Promise((resolve) => {
          const r = https.request('https://api.resend.com/emails', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(mailPayload) }
          }, (resp) => resolve(resp.statusCode >= 200 && resp.statusCode < 300));
          r.on('error', () => resolve(false));
          r.write(mailPayload);
          r.end();
        });
        if (sent) {
          target.passwordHash = hashPassword(tempPw);
          writeDb(db);
          return sendJson(res, 200, { ok: true, message: `✅ Đã gửi mật khẩu mới tới Gmail ${st.email}!` });
        }
      }
      return sendJson(res, 400, {
        error: `Thông tin khớp, nhưng máy chủ miễn phí chưa gắn dịch vụ gửi Email/SMS tự động (RESEND_API_KEY). Vui lòng liên hệ Quản trị viên qua ${st.email || 'Gmail'} hoặc SĐT ${st.phone || ''} để cấp lại mật khẩu.`
      });
    }

    if (urlPath === '/api/timetable' && req.method === 'GET') {
      return sendJson(res, 200, readDb().timetables || {});
    }

    if (urlPath === '/api/timetable' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('thoi-khoa-bieu'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền cập nhật Thời khóa biểu' });
      }
      const { level, schoolYear, weekKey, weekLabel, csvText, fileUrl } = await readJsonBody(req);
      const db = readDb();
      if (!db.timetables[schoolYear]) db.timetables[schoolYear] = {};
      db.timetables[schoolYear][weekKey] = { level: String(level || 'all'), weekLabel, csvText: csvText || '', fileUrl: fileUrl || '', updatedBy: user.fullName, updatedAt: new Date().toLocaleDateString('vi-VN') };
      writeDb(db);
      return sendJson(res, 201, { ok: true });
    }

    if (urlPath === '/api/timetable' && req.method === 'DELETE') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('thoi-khoa-bieu'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền xóa Thời khóa biểu' });
      }
      const { schoolYear, weekKey } = await readJsonBody(req);
      const db = readDb();
      if (db.timetables[schoolYear] && db.timetables[schoolYear][weekKey]) {
        delete db.timetables[schoolYear][weekKey];
        if (Object.keys(db.timetables[schoolYear]).length === 0) delete db.timetables[schoolYear];
        writeDb(db);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/admissions/info' && req.method === 'GET') {
      const db = readDb();
      const st = db.settings || {};
      const cfg = st.admissionConfig || {
        enabled: true,
        title: 'TIẾP NHẬN HỒ SƠ TUYỂN SINH ĐẦU CẤP & CHUYỂN TRƯỜNG TRỰC TUYẾN',
        note: 'Phụ huynh điền đầy đủ thông tin bên dưới và đính kèm ảnh chụp giấy tờ (Giấy khai sinh, Thông tin cư trú/Học bạ). Sau khi nộp sẽ nhận Mã hồ sơ để tra cứu kết quả.',
        portalUrl: 'https://quangninh.tsdc.edu.vn'
      };
      return sendJson(res, 200, { ...cfg, schoolName: st.schoolName || '' });
    }

    if (urlPath === '/api/admissions/detail-for-edit' && req.method === 'GET') {
      const qs = new URL(req.url, 'http://localhost').searchParams;
      const code = String(qs.get('code') || '').trim().toLowerCase();
      const verify = String(qs.get('verify') || '').trim().replace(/\s+/g, '');
      const item = (readDb().admissions || []).find((a) => String(a.code || '').toLowerCase() === code);
      if (!item) return sendJson(res, 404, { error: 'Không tìm thấy hồ sơ' });
      const okVerify = verify && (verify === String(item.phone || '').replace(/\s+/g, '') || (item.personalId && verify === String(item.personalId).replace(/\s+/g, '')));
      if (!okVerify) return sendJson(res, 403, { error: 'Số điện thoại hoặc Số định danh xác nhận không khớp!' });
      if (!/bổ sung/i.test(item.status || '')) return sendJson(res, 400, { error: 'Hồ sơ này không ở trạng thái Cần bổ sung.' });
      return sendJson(res, 200, item);
    }

    if (urlPath === '/api/admissions/supplement' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const code = String(body.code || '').trim().toLowerCase();
      const verify = String(body.verify || body.phone || '').trim().replace(/\s+/g, '');
      const db = readDb();
      const item = (db.admissions || []).find((a) => String(a.code || '').toLowerCase() === code);
      if (!item) return sendJson(res, 404, { error: 'Không tìm thấy hồ sơ để bổ sung' });
      const okVerify = verify && (verify === String(item.phone || '').replace(/\s+/g, '') || (item.personalId && verify === String(item.personalId).replace(/\s+/g, '')));
      if (!okVerify) return sendJson(res, 403, { error: 'SĐT hoặc Số định danh xác nhận không khớp!' });
      const savedFiles = Array.isArray(item.attachments) ? item.attachments.slice() : [];
      const rawAtts = Array.isArray(body.attachments) ? body.attachments.slice(0, 5) : [];
      for (const att of rawAtts) {
        const base64 = String(att?.dataUrl || '').split(',')[1];
        if (!base64) continue;
        const safeName = Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + String(att.fileName || 'bosung.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
        if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        fs.writeFileSync(path.join(UPLOADS_DIR, safeName), Buffer.from(base64, 'base64'));
        const uploadMime = MIME[path.extname(safeName).toLowerCase()] || 'application/octet-stream';
        await sbUpsertFile(safeName, base64, uploadMime);
        savedFiles.push({ name: att.fileName || safeName, url: 'uploads/' + safeName });
      }
      ['type', 'level', 'routeType', 'studentName', 'dob', 'gender', 'personalId', 'studentCode', 'prevSchool', 'address', 'parentName', 'phone', 'email', 'note'].forEach((k) => {
        if (body[k] !== undefined && String(body[k]).trim() !== '') item[k] = String(body[k]).trim();
      });
      if (body.extra && typeof body.extra === 'object') {
        item.extra = { ...(item.extra || {}), ...body.extra };
      }
      item.attachments = savedFiles;
      item.status = 'Chờ tiếp nhận';
      item.updatedAt = new Date().toLocaleString('vi-VN');
      writeDb(db);
      return sendJson(res, 200, { ok: true, code: item.code, status: item.status, updatedAt: item.updatedAt });
    }

    if (urlPath === '/api/admissions/lookup' && req.method === 'GET') {
      const qRaw = String(new URL(req.url, 'http://localhost').searchParams.get('q') || '').trim();
      if (!qRaw) return sendJson(res, 400, { error: 'Vui lòng nhập Mã hồ sơ, SĐT hoặc Số định danh' });
      const qLower = qRaw.toLowerCase();
      const qDigits = qRaw.replace(/\s+/g, '');
      const list = readDb().admissions || [];
      const matches = list
        .filter((a) =>
          String(a.code || '').toLowerCase() === qLower ||
          (qDigits.length >= 8 && String(a.phone || '').replace(/\s+/g, '') === qDigits) ||
          (qDigits.length >= 9 && String(a.personalId || '').replace(/\s+/g, '') === qDigits)
        )
        .map((a) => ({
          code: a.code,
          type: a.type,
          level: a.level,
          routeType: a.routeType,
          studentName: a.studentName,
          status: a.status,
          adminNote: a.adminNote || '',
          createdAt: a.createdAt,
          updatedAt: a.updatedAt || a.createdAt
        }));
      return sendJson(res, 200, matches);
    }

    if (urlPath === '/api/admissions' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const db = readDb();
      const cfg = (db.settings && db.settings.admissionConfig) || { enabled: true };
      if (cfg.enabled === false) {
        return sendJson(res, 403, { error: 'Hiện tại nhà trường đang tạm đóng tiếp nhận hồ sơ trực tuyến.' });
      }
      const studentName = String(body.studentName || '').trim();
      const phone = String(body.phone || '').trim();
      if (!studentName || !phone) {
        return sendJson(res, 400, { error: 'Vui lòng nhập đầy đủ Họ tên học sinh và Số điện thoại liên hệ.' });
      }
      if (!Array.isArray(db.admissions)) db.admissions = [];
      const yr = new Date().getFullYear();
      const code = `HS${yr}-${String(db.admissions.length + 1).padStart(4, '0')}`;
      const savedFiles = [];
      const rawAtts = Array.isArray(body.attachments) ? body.attachments.slice(0, 5) : [];
      for (const att of rawAtts) {
        const base64 = String(att?.dataUrl || '').split(',')[1];
        if (!base64) continue;
        const safeName = Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '-' + String(att.fileName || 'hoso.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
        if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        fs.writeFileSync(path.join(UPLOADS_DIR, safeName), Buffer.from(base64, 'base64'));
        const uploadMime = MIME[path.extname(safeName).toLowerCase()] || 'application/octet-stream';
        await sbUpsertFile(safeName, base64, uploadMime);
        savedFiles.push({ name: att.fileName || safeName, url: 'uploads/' + safeName });
      }
      const item = {
        id: 'adm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        code,
        type: String(body.type || 'Tuyển sinh đầu cấp').trim(),
        level: String(body.level || 'Lớp 6').trim(),
        routeType: String(body.routeType || 'Đúng tuyến').trim(),
        studentName,
        dob: String(body.dob || '').trim(),
        gender: String(body.gender || '').trim(),
        personalId: String(body.personalId || '').trim(),
        studentCode: String(body.studentCode || '').trim(),
        prevSchool: String(body.prevSchool || '').trim(),
        address: String(body.address || '').trim(),
        parentName: String(body.parentName || '').trim(),
        phone,
        email: String(body.email || '').trim(),
        note: String(body.note || '').trim(),
        extra: (body.extra && typeof body.extra === 'object') ? body.extra : {},
        attachments: savedFiles,
        status: 'Chờ tiếp nhận',
        adminNote: '',
        createdAt: new Date().toLocaleString('vi-VN'),
        updatedAt: new Date().toLocaleString('vi-VN')
      };
      db.admissions.unshift(item);
      writeDb(db);
      return sendJson(res, 201, { ok: true, code: item.code, status: item.status, createdAt: item.createdAt });
    }

    if (urlPath === '/api/admissions' && req.method === 'GET') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('tuyen-sinh'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền xem danh sách hồ sơ tuyển sinh' });
      }
      const db = readDb();
      return sendJson(res, 200, { items: db.admissions || [], config: (db.settings && db.settings.admissionConfig) || { enabled: true } });
    }

    if (urlPath === '/api/admissions/config' && req.method === 'PUT') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('tuyen-sinh'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền cấu hình Tuyển sinh' });
      }
      const body = await readJsonBody(req);
      const db = readDb();
      if (!db.settings) db.settings = {};
      db.settings.admissionConfig = {
        enabled: body.enabled !== false,
        title: String(body.title || '').trim(),
        note: String(body.note || '').trim(),
        portalUrl: String(body.portalUrl || 'https://quangninh.tsdc.edu.vn').trim()
      };
      writeDb(db);
      return sendJson(res, 200, { ok: true, config: db.settings.admissionConfig });
    }

    if (urlPath.startsWith('/api/admissions/') && req.method === 'PUT') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('tuyen-sinh'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền cập nhật hồ sơ' });
      }
      const id = decodeURIComponent(urlPath.slice('/api/admissions/'.length));
      const { status, adminNote } = await readJsonBody(req);
      const db = readDb();
      if (!Array.isArray(db.admissions)) db.admissions = [];
      const item = db.admissions.find((a) => a.id === id);
      if (!item) return sendJson(res, 404, { error: 'Không tìm thấy hồ sơ' });
      if (status) item.status = String(status).trim();
      item.adminNote = String(adminNote || '').trim();
      item.updatedAt = new Date().toLocaleString('vi-VN');
      item.updatedBy = user.fullName;
      writeDb(db);
      return sendJson(res, 200, { ok: true, item });
    }

    if (urlPath.startsWith('/api/admissions/') && req.method === 'DELETE') {
      const user = getSessionUser(req);
      if (!user || (user.role !== 'admin' && !user.permissions.includes('tuyen-sinh'))) {
        return sendJson(res, 403, { error: 'Bạn không có quyền xóa hồ sơ' });
      }
      const id = decodeURIComponent(urlPath.slice('/api/admissions/'.length));
      const db = readDb();
      db.admissions = (db.admissions || []).filter((a) => a.id !== id);
      writeDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/parse-tkb-xlsx' && req.method === 'POST') {
      const user = getSessionUser(req);
      if (!user) return sendJson(res, 401, { error: 'Chưa đăng nhập' });
      const body = await readJsonBody(req);
      if (body.csvText) {
        const conflicts = checkCsvTeacherConflicts(body.csvText);
        return sendJson(res, 200, { ok: true, csvText: body.csvText, conflicts });
      }
      if (!body.fileUrl) return sendJson(res, 400, { error: 'Thiếu đường dẫn tệp Excel' });
      const rel = String(body.fileUrl).replace(/^\/+/, '');
      const fullPath = path.join(PUBLIC_DIR, rel);
      if (rel.startsWith('uploads/')) await ensureUploadFile(rel);
      if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath)) {
        return sendJson(res, 404, { error: 'Không tìm thấy tệp Excel trên máy chủ' });
      }
      const buf = fs.readFileSync(fullPath);
      const { csvText, conflicts } = parseXlsxToCsvAndCheck(buf);
      return sendJson(res, 200, { ok: true, csvText, conflicts });
    }
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }

  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.join(PUBLIC_DIR, rel);
  if (rel.startsWith('uploads/') && !fs.existsSync(filePath)) {
    await ensureUploadFile(rel);
  }
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('404 Not Found');
  }
  const ext = path.extname(filePath).toLowerCase();
  const mimeType = MIME[ext] || 'application/octet-stream';
  if (ext === '.html') {
    let html = fs.readFileSync(filePath, 'utf8');
    if (rel !== 'admin.html' && rel !== 'login.html') {
      html = html.replace(/<meta\s+name=["']viewport["']\s+content=["'][^"']*["']\s*\/?>/i, '<meta name="viewport" content="width=1280">');
    }
    const st = readDb().settings || {};
    const curName = st.schoolName || '';
    if (curName) {
      html = html.replace(/Trường TH và THCS Bình Liêu/gi, curName);
    }
    const gCode = st.googleVerificationCode || 'jmikHjNEOlyWbJNXKYUMCnKg8pVaVitPAZhKF8hGkDg';
    if (gCode && !html.includes('google-site-verification')) {
      const safeCode = String(gCode).replace(/[^a-zA-Z0-9_-]/g, '');
      if (safeCode) {
        html = html.replace('</head>', `  <meta name="google-site-verification" content="${safeCode}">\n</head>`);
      }
    }
    if (curName && !html.includes('EducationalOrganization')) {
      const safeTitle = curName.replace(/"/g, '&quot;');
      const safeDesc = `${curName} - Cổng thông tin điện tử chính thức${st.address ? ' tại ' + String(st.address).replace(/"/g, '&quot;') : ''}`;
      const ogTags = !html.includes('og:title')
        ? `  <meta property="og:type" content="website">\n  <meta property="og:title" content="${safeTitle}">\n  <meta property="og:description" content="${safeDesc}">\n`
        : '';
      const schemaObj = {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: curName,
        address: st.address || '',
        telephone: st.phone || '',
        email: st.email || ''
      };
      html = html.replace('</head>', `${ogTags}  <script type="application/ld+json">${JSON.stringify(schemaObj)}</script>\n</head>`);
    }
    const buf = Buffer.from(html, 'utf8');
    res.writeHead(200, {
      'Content-Type': mimeType,
      'Content-Length': buf.length
    });
    return res.end(buf);
  }
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
    if (isNaN(start) || start >= total || end >= total || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      return res.end();
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': (end - start) + 1,
      'Content-Type': mimeType
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }
  res.writeHead(200, {
    'Content-Type': mimeType,
    'Content-Length': total,
    'Accept-Ranges': 'bytes'
  });
  fs.createReadStream(filePath).pipe(res);
});

async function startServer() {
  initDb();
  if (hasSupabase()) {
    console.log('[Supabase] Dang dong bo du lieu tu dam may...');
    const cloudDb = await sbGetStore('main');
    if (cloudDb && typeof cloudDb === 'object' && cloudDb.settings) {
      fs.writeFileSync(DB_FILE, JSON.stringify(cloudDb, null, 2), 'utf8');
      console.log('[Supabase] Da tai du lieu website tu dam may.');
    } else {
      await sbUpsertStore('main', readDb());
      console.log('[Supabase] Da khoi tao du lieu ban dau len dam may.');
    }
    const cloudSess = await sbGetStore('sessions');
    if (cloudSess && typeof cloudSess === 'object') {
      Object.entries(cloudSess).forEach(([k, v]) => sessions.set(k, v));
      try { fs.writeFileSync(SESSIONS_FILE, JSON.stringify(Object.fromEntries(sessions), null, 2), 'utf8'); } catch {}
    }
  }
  server.listen(PORT, () => {
    console.log(`Ban 3 (Web App Pro + CMS) dang chay tai http://localhost:${PORT}`);
  });
}

startServer();
