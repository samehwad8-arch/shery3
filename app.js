/* معرضي (صور وفيديوهات) — HTML + CSS + JS + Supabase فقط (من غير أي build) */
'use strict';

const C = window.GALLERY_CONFIG || {};
const PAGE = 90;
const BUCKET = 'media';
const MAX_MB = Number(C.MAX_FILE_MB || 50);
const DAY = 24 * 60 * 60 * 1000;
const PART_LIMIT = 300 * 1024 * 1024; // كل ملف ZIP حوالي 300MB

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

/* ---------- أيقونات ---------- */
const P = {
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  folderPlus: '<path d="M12 10v6"/><path d="M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  checkSq: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  undo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  move: '<path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1"/><path d="M2 13h10"/><path d="m9 16 3-3-3-3"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  images: '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  folderUp: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><path d="M12 10v6"/><path d="m9 13 3-3 3 3"/>',
};
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

/* ---------- Supabase ---------- */
const configured = Boolean(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && !/YOUR-|XXX/.test(C.SUPABASE_URL + C.SUPABASE_ANON_KEY));
const sb = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
const pubUrl = (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
const fileUrl = (m) => m.url || pubUrl(m.path);
const thumbUrl = (m) => m.thumb_url || (m.thumb_path ? pubUrl(m.thumb_path) : null);

/* ---------- أدوات ---------- */
function fmtSize(b) {
  if (b < 1024) return b + ' B';
  if (b < 1024 ** 2) return (b / 1024).toFixed(0) + ' KB';
  if (b < 1024 ** 3) return (b / 1024 ** 2).toFixed(1) + ' MB';
  return (b / 1024 ** 3).toFixed(2) + ' GB';
}
function saveBlob(blob, filename) {
  const a = document.createElement('a');
  const u = URL.createObjectURL(blob);
  a.href = u; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
// قفل: صورة واحدة بس تتفك وتتضغط في نفس اللحظة (عشان ذاكرة الموبايل متخلصش وتقفل الصفحة)
let _heavy = Promise.resolve();
const heavy = (fn) => { const r = _heavy.then(fn, fn); _heavy = r.then(() => {}, () => {}); return r; };
const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
const chunk = (a, n = 100) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const LIMIT = Number(C.STORAGE_LIMIT_GB || 1) * 1024 ** 3; // إجمالي المساحة المتاحة

const isImage = (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(f.name);
const isVideo = (f) => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|3gp|mkv|avi)$/i.test(f.name);
const isMedia = (f) => isImage(f) || isVideo(f);
const VIDEO_MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', mkv: 'video/x-matroska', avi: 'video/x-msvideo' };

/* ---------- ضغط الصور (أقصى توفير بدون فرق ملحوظ بالعين) ---------- */
// بنجرّب WebP (أصغر بحوالي 30%) وJPEG، ونختار الأصغر. الأبعاد الأصلية محفوظة (لحد 4096px، حد ذاكرة الموبايل).
// لو الضغط مش هيوفر على الأقل 8% بنحتفظ بالأصل زي ما هو. الجودة 82% لـ WebP تقريبًا مش بتفرق بالعين.
const MAX_SIDE = 4096, Q_WEBP = 0.82, Q_WEBP_PNG = 0.92, Q_JPEG = 0.85, MIN_COMPRESS = 100 * 1024, MIN_GAIN = 0.92;
const WEBP_OK = (() => { try { const c = document.createElement('canvas'); c.width = c.height = 1; return c.toDataURL('image/webp').startsWith('data:image/webp'); } catch { return false; } })();
async function compressImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size < MIN_COMPRESS) return file;
  let bmp;
  try {
    bmp = await createImageBitmap(file);
    const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const cands = [];
    if (WEBP_OK) cands.push(await toBlob(c, 'image/webp', file.type === 'image/png' ? Q_WEBP_PNG : Q_WEBP));
    if (file.type === 'image/jpeg') cands.push(await toBlob(c, 'image/jpeg', Q_JPEG)); // PNG ممكن فيه شفافية فمنحوّلوش لـ JPEG
    c.width = c.height = 0;
    const best = cands.filter((b) => b && (b.type === 'image/webp' || b.type === 'image/jpeg')).sort((x, y) => x.size - y.size)[0];
    return best && best.size < file.size * MIN_GAIN ? best : file;
  } catch { return file; }
  finally { bmp && bmp.close(); }
}
async function makeThumb(file, kind) {
  const S = 480;
  let src, w = 0, h = 0, cleanup = () => {};
  if (kind === 'image') {
    let b;
    try { b = await createImageBitmap(file, { resizeWidth: 480, resizeQuality: 'medium' }); } // بيفك الصورة صغيرة من الأول = ذاكرة أقل بكتير
    catch { b = await createImageBitmap(file); }
    src = b; w = b.width; h = b.height; cleanup = () => b.close();
  } else {
    const url = URL.createObjectURL(file);
    cleanup = () => URL.revokeObjectURL(url);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    try {
      await withTimeout(new Promise((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error('video')); }), 8000);
      const seeked = new Promise((r) => { v.onseeked = () => r(); });
      v.currentTime = Math.min(1, (isFinite(v.duration) ? v.duration : 1) / 2);
      await withTimeout(seeked, 8000);
    } catch { cleanup(); return null; }
    src = v; w = v.videoWidth; h = v.videoHeight;
  }
  try {
    if (!w || !h) return null;
    const s = Math.min(1, S / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    const out = await toBlob(c, 'image/jpeg', 0.75);
    c.width = c.height = 0;
    return out;
  } finally { cleanup(); }
}

/* ---------- API ---------- */
const api = {
  listFolders: async () => must(await sb.from('folders').select('*').order('name')),
  createFolder: async (name) => must(await sb.from('folders').insert({ name }).select().single()),
  renameFolder: async (id, name) => must(await sb.from('folders').update({ name }).eq('id', id)),
  deleteFolder: async (id) => must(await sb.from('folders').delete().eq('id', id)), // الملفات بترجع لـ "الكل"
  mediaQuery(view) {
    let q = sb.from('media').select('*').in('kind', ['image', 'video']).order('created_at', { ascending: false }).order('id');
    if (view.k === 'trash') q = q.not('deleted_at', 'is', null);
    else { q = q.is('deleted_at', null); if (view.k === 'folder') q = q.eq('folder_id', view.id); }
    return q;
  },
  async listMedia(view, from, size = PAGE) { return must(await this.mediaQuery(view).range(from, from + size - 1)); },
  async listAll(view) { // كل صور العرض الحالي (لتحديد الكل)
    const out = [];
    for (let from = 0; ; from += 1000) {
      const rows = must(await this.mediaQuery(view).range(from, from + 999));
      out.push(...rows);
      if (rows.length < 1000) break;
    }
    return out;
  },
  async stats() {
    let count = 0, bytes = 0, trashBytes = 0;
    for (let from = 0; ; from += 1000) {
      const rows = must(await sb.from('media').select('size,deleted_at').order('id').range(from, from + 999));
      rows.forEach((r) => { const n = Number(r.size) || 0; count++; bytes += n; if (r.deleted_at) trashBytes += n; });
      if (rows.length < 1000) break;
    }
    return { count, bytes, trashBytes };
  },
  async moveMedia(ids, folderId) { for (const c of chunk(ids)) must(await sb.from('media').update({ folder_id: folderId }).in('id', c)); },
  async trashMedia(ids) { const t = new Date().toISOString(); for (const c of chunk(ids)) must(await sb.from('media').update({ deleted_at: t }).in('id', c)); },
  async restoreMedia(ids) { for (const c of chunk(ids)) must(await sb.from('media').update({ deleted_at: null }).in('id', c)); },
  async purgeMedia(items) {
    for (const part of chunk(items)) {
      const keys = part.flatMap((m) => [m.path, ...(m.thumb_path ? [m.thumb_path] : [])]);
      const r = await sb.storage.from(BUCKET).remove(keys);
      if (r.error) throw new Error(r.error.message);
      must(await sb.from('media').delete().in('id', part.map((m) => m.id)));
    }
  },
  async uploadFile(file, folderId, opts = {}) {
    if (!isMedia(file)) throw new Error('صور وفيديوهات فقط');
    const kind = isVideo(file) && !isImage(file) ? 'video' : 'image';
    let body = file, thumb = null;
    await heavy(async () => {
      if (kind === 'image') body = await compressImage(file); // الفيديو بيترفع زي ما هو من غير ضغط
      try { thumb = await makeThumb(file, kind); } catch { /* اختيارية */ }
    });
    if (opts.room && body.size > opts.room()) throw new Error('NOSPACE');
    if (body.size > MAX_MB * 1024 * 1024) throw new Error(`الملف أكبر من ${MAX_MB}MB (حد الخطة)`);
    const id = crypto.randomUUID();
    const origExt = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin';
    const ext = body.type === 'image/webp' && file.type !== 'image/webp' ? 'webp' : origExt;
    const path = `${id}.${ext}`;
    const name = ext === origExt ? file.name : file.name.replace(/\.[^.]+$/, '') + '.' + ext;
    const mime = body.type || file.type || (kind === 'video' ? VIDEO_MIME[ext] || 'video/mp4' : 'image/' + (ext === 'jpg' ? 'jpeg' : ext));
    const tryUp = async (p, b, ct) => {
      let last;
      for (let a = 0; a < 4; a++) { // إعادة محاولة تلقائية لو النت قطع لحظة
        try { const r = await sb.storage.from(BUCKET).upload(p, b, { contentType: ct, cacheControl: '31536000', upsert: true }); if (!r.error) return r; last = r.error; }
        catch (e) { last = e; }
        if (/exceeded|quota|maximum allowed size|too large/i.test(last.message || '')) break;
        await sleep(1500 * (a + 1) * (a + 1));
      }
      return { error: last };
    };
    const up = await tryUp(path, body, mime);
    if (up.error) throw new Error(up.error.message || 'فشل الرفع (النت)');
    let thumb_path = null, thumb_url = null;
    const tp = `thumbs/${id}.jpg`;
    if (thumb) {
      const r = await tryUp(tp, thumb, 'image/jpeg');
      if (!r.error) { thumb_path = tp; thumb_url = pubUrl(tp); }
    }
    const created_at = file.lastModified ? new Date(file.lastModified).toISOString() : new Date().toISOString();
    const ins = await sb.from('media').insert({
      id, folder_id: folderId, name, path, thumb_path, kind, mime, size: body.size, created_at,
      url: pubUrl(path), thumb_url, storage: 'supabase', bucket: null,
    });
    if (ins.error) {
      try { await sb.storage.from(BUCKET).remove([path, ...(thumb_path ? [thumb_path] : [])]); } catch { /* تجاهل */ }
      throw new Error(ins.error.message);
    }
    return Math.max(0, file.size - body.size); // المساحة اللي اتوفرت
  },
  async download(m) {
    const r = await fetch(fileUrl(m));
    if (!r.ok) throw new Error('فشل التحميل');
    saveBlob(await r.blob(), m.name);
  },
  async shareWhatsApp(m) {
    const url = fileUrl(m);
    try {
      if (m.size < 30 * 1024 * 1024 && typeof navigator.canShare === 'function') {
        const b = await (await fetch(url)).blob();
        const f = new File([b], m.name, { type: m.mime || b.type });
        if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(url), '_blank');
  },
};

/* ---------- النسخة الاحتياطية ---------- */
const lastBackup = () => Number(localStorage.getItem('lastBackupAt') || 0);
class Part {
  constructor() {
    this.chunks = []; this.size = 0; this.count = 0;
    this.done = new Promise((res) => {
      this.zip = new fflate.Zip((err, chunk, final) => {
        if (err) throw err;
        this.chunks.push(chunk);
        if (final) res(new Blob(this.chunks, { type: 'application/zip' }));
      });
    });
  }
  add(name, data, date) {
    const f = new fflate.ZipPassThrough(name);
    f.mtime = date;
    this.zip.add(f);
    f.push(data, true);
    this.size += data.length; this.count++;
  }
  finish() { this.zip.end(); return this.done; }
}
const clean = (s) => s.replace(/[\\/:*?"<>|]/g, '_').trim() || 'بدون_اسم';
async function fetchAll(table) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const data = must(await sb.from(table).select('*').order('created_at').range(from, from + 999));
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
async function backupAll(onProgress) {
  const folders = await fetchAll('folders');
  const rows = await fetchAll('media');
  const fname = new Map(folders.map((f) => [f.id, clean(f.name)]));
  const used = new Map();
  const pathFor = (m) => {
    const dir = m.deleted_at ? 'المهملات' : m.folder_id ? fname.get(m.folder_id) || 'مجلدات' : 'الكل';
    let p = `${dir}/${clean(m.name)}`;
    const n = used.get(p) || 0;
    used.set(p, n + 1);
    if (n) p = p.replace(/(\.[^./]+)?$/, ` (${n})$1`);
    return p;
  };
  const date = new Date().toISOString().slice(0, 10);
  let part = new Part(), partNo = 1, done = 0;
  for (const m of rows) {
    onProgress({ done, total: rows.length, part: partNo, name: m.name });
    const res = await fetch(fileUrl(m));
    if (!res.ok) throw new Error('فشل تحميل: ' + m.name);
    part.add(pathFor(m), new Uint8Array(await res.arrayBuffer()), new Date(m.created_at));
    done++;
    if (part.size >= PART_LIMIT) {
      saveBlob(await part.finish(), `gallery-backup-${date}-part${partNo}.zip`);
      partNo++; part = new Part();
      await sleep(900);
    }
  }
  if (part.count > 0) saveBlob(await part.finish(), `gallery-backup-${date}-part${partNo}.zip`); else partNo--;
  onProgress({ done, total: rows.length, part: partNo, name: '' });
  localStorage.setItem('lastBackupAt', String(Date.now()));
  return { files: rows.length, parts: partNo };
}

/* ---------- الحالة ---------- */
const S = { folders: [], view: { k: 'all' }, items: [], hasMore: true, loading: false, sel: new Set(), selMode: false, vi: null, gen: 0, pool: new Map(), allSel: false, stats: null };
const app = $('#app');
const overlays = $('#overlays');

let toastTimer;
function toast(t, err = false) {
  $('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (err ? ' err' : '');
  el.textContent = t;
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 3500);
}
async function run(fn, ok) {
  try { await fn(); if (ok) toast(ok); } catch (e) { toast('حصل خطأ: ' + e.message, true); }
}

/* ---------- نوافذ ---------- */
function modal(title, build) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.innerHTML = `<h2>${esc(title)}</h2>`;
  scrim.appendChild(sheet);
  const state = { locked: false };
  const close = () => { document.removeEventListener('keydown', onKey); scrim.remove(); };
  const onKey = (e) => { if (e.key === 'Escape' && !state.locked) close(); };
  document.addEventListener('keydown', onKey);
  scrim.addEventListener('click', (e) => { if (e.target === scrim && !state.locked) close(); });
  build(sheet, close, state);
  overlays.appendChild(scrim);
  return close;
}
function confirmBox(text, ok) {
  modal('تأكيد', (sheet, close) => {
    sheet.insertAdjacentHTML('beforeend', `<p>${esc(text)}</p><div class="row end"><button class="btn ghost" data-a="no">إلغاء</button><button class="btn danger" data-a="yes">تأكيد</button></div>`);
    $('[data-a=no]', sheet).onclick = close;
    $('[data-a=yes]', sheet).onclick = () => { close(); ok(); };
  });
}
function nameDialog({ title, action, initial = '', onSubmit }) {
  modal(title, (sheet, close) => {
    sheet.insertAdjacentHTML('beforeend', `<input class="input" placeholder="اسم المجلد" /><div class="row end"><button class="btn ghost" data-a="no">إلغاء</button><button class="btn primary" data-a="ok">${esc(action)}</button></div>`);
    const inp = $('.input', sheet), ok = $('[data-a=ok]', sheet);
    inp.value = initial;
    setTimeout(() => inp.focus(), 50);
    const go = async () => { const v = inp.value.trim(); if (!v) return; await onSubmit(v, close); };
    inp.oninput = () => { ok.disabled = !inp.value.trim(); };
    ok.disabled = !initial.trim();
    inp.onkeydown = (e) => e.key === 'Enter' && go();
    ok.onclick = go;
    $('[data-a=no]', sheet).onclick = close;
  });
}
function folderPicker(ids) {
  const current = ids.length === 1 ? (S.items.find((m) => m.id === ids[0]) || {}).folder_id : undefined;
  modal('نقل إلى', (sheet, close) => {
    const list = document.createElement('div');
    list.className = 'list';
    const li = (label, icon, id, disabled) => {
      const b = document.createElement('button');
      b.className = 'li'; b.disabled = disabled;
      b.innerHTML = `${ic(icon)} ${esc(label)}`;
      b.onclick = () => { close(); doMove(ids, id); };
      list.appendChild(b);
    };
    li('بدون مجلد (الكل)', 'images', null, current === null);
    S.folders.forEach((f) => li(f.name, 'folder', f.id, current === f.id));
    if (!S.folders.length) list.insertAdjacentHTML('beforeend', '<p class="muted">لسه معندكش مجلدات.</p>');
    sheet.appendChild(list);
    const add = document.createElement('button');
    add.className = 'btn ghost wide';
    add.innerHTML = `${ic('folderPlus')} مجلد جديد`;
    add.onclick = () => nameDialog({
      title: 'مجلد جديد', action: 'إنشاء',
      onSubmit: (n, closeName) => run(async () => {
        const f = await api.createFolder(n);
        await loadFolders();
        closeName(); close();
        doMove(ids, f.id);
      }),
    });
    sheet.appendChild(add);
  });
}
function backupModal(auto) {
  modal('نسخة احتياطية', (sheet, close, state) => {
    const last = lastBackup();
    let info = null;
    const view = (html) => { sheet.innerHTML = `<h2>نسخة احتياطية</h2>${html}`; };
    const confirmView = () => {
      view(`${auto ? `<p class="warn">${last ? 'عدّى أكتر من 24 ساعة على آخر نسخة احتياطية.' : 'لسه معملتش نسخة احتياطية.'}</p>` : ''}
        <p>هيتحمل على موبايلك كل الصور والفيديوهات والملفات اللي في البرنامج${info ? ` <b>(${info.count} ملف · ${fmtSize(info.bytes)})</b>` : '…'}، مترتبة في فولدرات بنفس أسماء مجلداتك.</p>
        <p class="muted">اتأكد إن فيه مساحة فاضية كفاية، وسيب الشاشة مفتوحة لحد ما يخلص.${last ? ' آخر نسخة: ' + new Date(last).toLocaleString('ar-EG') : ''}</p>
        <div class="row end"><button class="btn ghost" data-a="no">${auto ? 'ذكّرني بعد ساعة' : 'إلغاء'}</button><button class="btn primary" data-a="go" ${info && info.count ? '' : 'disabled'}>${ic('archive')} تأكيد وتحميل</button></div>`);
      $('[data-a=no]', sheet).onclick = () => { if (auto) localStorage.setItem('backupSnooze', String(Date.now() + 3600000)); close(); };
      $('[data-a=go]', sheet).onclick = start;
    };
    const start = async () => {
      state.locked = true;
      view('<p data-r="t">جاري التحميل…</p><div class="bar"><i style="width:2%"></i></div><p class="muted ell" data-r="n"></p>');
      try {
        const r = await backupAll((p) => {
          $('[data-r=t]', sheet).textContent = `جاري التحميل… (${p.done} / ${p.total}) — الجزء ${p.part}`;
          $('.bar i', sheet).style.width = (p.total ? (p.done / p.total) * 100 : 2) + '%';
          $('[data-r=n]', sheet).textContent = p.name;
        });
        state.locked = false;
        view(`<p>تم تحميل ${r.files} ملف في ${r.parts} ${r.parts === 1 ? 'ملف ZIP' : 'ملفات ZIP'}. اتأكد إنها اتحفظت على موبايلك.</p><div class="row end"><button class="btn primary" data-a="no">تمام</button></div>`);
        $('[data-a=no]', sheet).onclick = close;
      } catch (e) {
        state.locked = false;
        view(`<p class="warn">حصل خطأ: ${esc(e.message)}</p><div class="row end"><button class="btn ghost" data-a="no">إغلاق</button><button class="btn primary" data-a="again">حاول تاني</button></div>`);
        $('[data-a=no]', sheet).onclick = close;
        $('[data-a=again]', sheet).onclick = start;
      }
    };
    confirmView();
    api.stats().then((s) => { info = s; if ($('[data-a=go]', sheet)) confirmView(); }).catch(() => { info = { count: 0, bytes: 0 }; });
  });
}

/* ---------- الرسم ---------- */
function renderChrome() {
  const v = S.view;
  $('#chips').innerHTML =
    `<button data-v="all" class="${v.k === 'all' ? 'on' : ''}">الكل</button>` +
    S.folders.map((f) => `<button data-v="f:${f.id}" class="${v.k === 'folder' && v.id === f.id ? 'on' : ''}">${esc(f.name)}</button>`).join('') +
    `<button class="add" data-v="new">${ic('folderPlus')} مجلد</button>` +
    `<button data-v="trash" class="${v.k === 'trash' ? 'on' : ''}">${ic('trash')} المهملات</button>`;
  renderSubbar();
}
function renderSubbar() {
  const v = S.view;
  const folder = v.k === 'folder' ? S.folders.find((f) => f.id === v.id) : null;
  const title = v.k === 'trash' ? 'المهملات' : folder ? folder.name : 'كل الصور والفيديوهات';
  const right = S.selMode
    ? `<button class="btn ghost sm" data-a="selall">${ic('checkSq')} ${S.allSel ? 'إلغاء التحديد' : 'تحديد الكل'}</button>`
    : v.k === 'trash' && S.items.length ? `<button class="btn danger sm" data-a="emptytrash">${ic('trash')} تفريغ المهملات</button>`
    : folder ? `<span><button class="icon sm" data-a="rename" aria-label="إعادة تسمية">${ic('pencil')}</button><button class="icon sm" data-a="delfolder" aria-label="حذف المجلد">${ic('trash')}</button></span>` : '';
  $('#subbar').innerHTML = `<h2>${esc(title)}</h2>${right}`;
}
function renderQuota() {
  const el = $('#quota');
  if (!el) return;
  const st = S.stats, used = st ? st.bytes : 0;
  const left = Math.max(0, LIMIT - used), pct = Math.min(100, (used / LIMIT) * 100);
  el.innerHTML = `<div class="qrow">
      <div><small>المساحة المتوفرة</small><b>${fmtSize(LIMIT)}</b></div>
      <div><small>المستخدمة</small><b>${st ? fmtSize(used) : '…'}</b>${st ? `<span class="pct">${pct.toFixed(1)}%</span>` : ''}</div>
      <div><small>المتبقية</small><b>${st ? fmtSize(left) : '…'}</b></div>
    </div>
    <div class="bar"><i class="${pct >= 90 ? 'hot' : ''}" style="width:${Math.max(pct, st ? 0.5 : 0)}%"></i></div>` +
    (st && st.trashBytes ? `<small class="note">${fmtSize(st.trashBytes)} منها في المهملات — احذفها نهائيًا لتحرير المساحة.</small>` : '');
}
async function refreshStats() { try { S.stats = await api.stats(); } catch { /* تجاهل */ } renderQuota(); }
function renderSelbar() {
  const bar = $('#selbar');
  bar.hidden = !S.selMode;
  renderSubbar();
  if (!S.selMode) return;
  const n = S.sel.size, dis = n ? '' : 'disabled';
  bar.innerHTML = `<button class="icon" data-a="selx">${ic('x')}</button><b>${n} محدد</b><span class="grow"></span>` +
    (S.view.k === 'trash'
      ? `<button ${dis} data-a="restore">${ic('undo')} استعادة</button><button ${dis} class="danger" data-a="purge">${ic('trash')} حذف نهائي</button>`
      : `<button ${dis} data-a="move">${ic('move')} نقل</button><button ${dis} data-a="trash">${ic('trash')} حذف</button>`);
}
function makeCell(m, i) {
  const b = document.createElement('button');
  b.className = 'cell' + (S.sel.has(m.id) ? ' sel' : '');
  b.dataset.i = i; b.dataset.id = m.id;
  const src = thumbUrl(m) || (m.kind === 'image' ? fileUrl(m) : null);
  const placeholder = () => `<div class="ph">${ic(m.kind === 'file' ? 'file' : m.kind === 'video' ? 'play' : 'images')}<span>${m.kind === 'file' ? esc(m.name) : ''}</span></div>`;
  if (!src || m.kind === 'file') b.innerHTML = placeholder();
  else {
    const img = document.createElement('img');
    img.loading = 'lazy'; img.alt = ''; img.src = src;
    img.addEventListener('error', () => { img.replaceWith(Object.assign(document.createElement('div'), { className: 'ph', innerHTML: placeholder().replace(/^<div class="ph">|<\/div>$/g, '') })); }, { once: true });
    b.appendChild(img);
  }
  if (m.kind === 'video') b.insertAdjacentHTML('beforeend', `<span class="badge">${ic('play')}</span>`);
  if (S.selMode) b.insertAdjacentHTML('beforeend', `<span class="check">${S.sel.has(m.id) ? ic('check') : ''}</span>`);
  return b;
}
function renderGrid() {
  const grid = $('#grid'), empty = $('#empty');
  grid.innerHTML = '';
  const isEmpty = S.items.length === 0 && !S.loading;
  empty.hidden = !isEmpty;
  grid.hidden = S.items.length === 0;
  if (isEmpty) {
    empty.innerHTML = `${ic('images')}<p>${S.view.k === 'trash' ? 'المهملات فاضية.' : 'مفيش ملفات هنا لسه.'}</p>` + (S.view.k !== 'trash' ? `<button class="btn primary" data-a="upload">${ic('upload')} ارفع صور وفيديوهات</button> <button class="btn ghost" data-a="uploadDir">${ic('folderUp')} ارفع مجلد كامل</button>` : '');
  }
  const frag = document.createDocumentFragment();
  S.items.forEach((m, i) => frag.appendChild(makeCell(m, i)));
  grid.appendChild(frag);
  $('#loading').hidden = !S.loading;
}
function renderAll() { renderChrome(); renderSelbar(); renderGrid(); }

function buildShell() {
  app.innerHTML = `
    <header>
      <h1>معرضي</h1>
      <div class="tools">
        <button class="icon" data-a="selmode" aria-label="تحديد">${ic('checkSq')}</button>
        <button class="icon" data-a="backup" aria-label="نسخة احتياطية">${ic('archive')}</button>
        <button class="icon" data-a="uploadDir" aria-label="رفع مجلد كامل">${ic('folderUp')}</button>
        <button class="btn primary" data-a="upload">${ic('upload')} رفع</button>
      </div>
    </header>
    <section class="quota" id="quota" aria-label="المساحة"></section>
    <nav class="chips" id="chips"></nav>
    <div class="subbar" id="subbar"></div>
    <div class="empty" id="empty" hidden></div>
    <main class="grid" id="grid"></main>
    <div id="sentinel" style="height:1px"></div>
    <p class="muted center" id="loading" hidden>جاري التحميل…</p>
    <div class="selbar" id="selbar" hidden></div>
    <div class="upbar" id="upbar" hidden></div>`;
  renderQuota();
}

/* ---------- تحميل البيانات ---------- */
async function loadFolders() {
  try { S.folders = await api.listFolders(); renderChrome(); } catch (e) { toast(e.message, true); }
}
async function loadFirst() {
  const gen = ++S.gen;
  S.loading = true; S.sel = new Set(); S.selMode = false; S.pool = new Map(); S.allSel = false;
  renderAll();
  try {
    const rows = await api.listMedia(S.view, 0);
    if (gen !== S.gen) return;
    S.items = rows; S.hasMore = rows.length === PAGE;
  } catch (e) { toast(e.message, true); S.items = []; S.hasMore = false; }
  S.loading = false;
  renderAll();
}
async function loadMore() {
  if (S.loading || !S.hasMore) return;
  const gen = S.gen;
  S.loading = true; $('#loading').hidden = false;
  try {
    const from = S.items.length;
    const rows = await api.listMedia(S.view, from);
    if (gen !== S.gen) return;
    S.items.push(...rows); S.hasMore = rows.length === PAGE;
    const grid = $('#grid'), frag = document.createDocumentFragment();
    rows.forEach((m, k) => frag.appendChild(makeCell(m, from + k)));
    grid.appendChild(frag);
  } catch (e) { toast(e.message, true); }
  S.loading = false; $('#loading').hidden = true;
}
function setView(v) { S.view = v; loadFirst(); }

/* ---------- العمليات ---------- */
const removeLocal = (ids) => {
  const gone = new Set(ids);
  S.items = S.items.filter((m) => !gone.has(m.id));
  S.sel = new Set(); S.selMode = false; S.pool = new Map(); S.allSel = false;
  renderAll(); fixViewer();
  if (S.hasMore && S.items.length < PAGE) { S.items.length ? loadMore() : loadFirst(); }
};
const rowOf = (id) => S.pool.get(id) || S.items.find((m) => m.id === id);
const selected = () => [...S.sel].map(rowOf).filter(Boolean);
const doMove = (ids, folderId) => run(async () => {
  await api.moveMedia(ids, folderId);
  if (S.view.k === 'folder' && folderId !== S.view.id) removeLocal(ids);
  else { const mv = new Set(ids); S.items = S.items.map((m) => (mv.has(m.id) ? { ...m, folder_id: folderId } : m)); S.sel = new Set(); S.selMode = false; S.pool = new Map(); S.allSel = false; renderAll(); }
}, 'تم النقل');
const doTrash = (ms) => run(async () => { await api.trashMedia(ms.map((m) => m.id)); removeLocal(ms.map((m) => m.id)); }, 'اتنقلت للمهملات');
const doRestore = (ms) => run(async () => { await api.restoreMedia(ms.map((m) => m.id)); removeLocal(ms.map((m) => m.id)); }, 'تمت الاستعادة');
function askDelete(ms) { // اختيار: مهملات (ينفع ترجع) أو حذف نهائي (بيفضّي المساحة)
  modal('حذف', (sheet, close) => {
    sheet.insertAdjacentHTML('beforeend', `<p>هتحذف ${ms.length} ملف. تنقلهم للمهملات (تقدر تسترجعهم) ولا تحذفهم نهائيًا وتفضّي المساحة؟</p>
      <div class="row end wrap"><button class="btn ghost" data-a="no">إلغاء</button><button class="btn ghost" data-a="bin">${ic('trash')} للمهملات</button><button class="btn danger" data-a="now">${ic('trash')} حذف نهائي</button></div>`);
    $('[data-a=no]', sheet).onclick = close;
    $('[data-a=bin]', sheet).onclick = () => { close(); doTrash(ms); };
    $('[data-a=now]', sheet).onclick = () => { close(); askPurge(ms); };
  });
}
const askPurge = (ms) => confirmBox(`هتتحذف ${ms.length} ملف نهائيًا ومش هتقدر ترجعها. متأكد؟`, () => run(async () => { if (ms.length > 20) toast(`جاري حذف ${ms.length} ملف… سيب الصفحة مفتوحة`); await api.purgeMedia(ms); removeLocal(ms.map((m) => m.id)); refreshStats(); }, 'اتحذفت نهائيًا'));

// رفع مجلدات: كل مجلد (وكل مجلد فرعي) بيتعمل له مجلد في المعرض بنفس الاسم، وبيتستخدم الموجود لو الاسم متكرر
function folderResolver() {
  const base = S.view.k === 'folder' ? S.view.id : null, cache = new Map();
  return (f) => {
    const dirs = (f._path || f.webkitRelativePath || '').split('/').filter(Boolean).slice(0, -1);
    if (!dirs.length) return Promise.resolve(base);
    const name = dirs.join(' / ');
    if (!cache.has(name)) {
      cache.set(name, (async () => {
        const ex = S.folders.find((x) => x.name === name);
        if (ex) return ex.id;
        const nf = await api.createFolder(name);
        S.folders.push(nf);
        return nf.id;
      })());
    }
    return cache.get(name);
  };
}
async function uploadFolder(all) {
  const media = all.filter(isMedia);
  if (!media.length) return toast('مفيش صور أو فيديوهات في المجلد ده', true);
  const names = new Set(media.map((f) => (f._path || f.webkitRelativePath || '').split('/').slice(0, -1).join('/')));
  toast(`هيترفع ${media.length} ملف في ${names.size} مجلد`);
  await uploadAll(media, folderResolver());
}
// سحب وإفلات (كمبيوتر): ملفات أو مجلدات كاملة
async function filesFromDrop(dt) {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean); // لازم قبل أي await
  const out = [];
  const walk = async (en, path) => {
    if (en.isFile) {
      const f = await new Promise((res, rej) => en.file(res, rej));
      try { Object.defineProperty(f, '_path', { value: path + f.name }); } catch { /* تجاهل */ }
      out.push(f);
    } else if (en.isDirectory) {
      const r = en.createReader();
      for (;;) {
        const batch = await new Promise((res, rej) => r.readEntries(res, rej));
        if (!batch.length) break;
        for (const c of batch) await walk(c, path + en.name + '/');
      }
    }
  };
  for (const en of entries) await walk(en, '');
  return out;
}

const baseName = (n) => String(n).replace(/\.[^.]+$/, '').toLowerCase();
async function existingKeys() { // الملفات اللي اترفعت قبل كده (اسم + تاريخ التعديل) عشان الاستكمال بعد أي انقطاع
  const set = new Set();
  try {
    for (let from = 0; ; from += 1000) {
      const rows = must(await sb.from('media').select('name,created_at').order('id').range(from, from + 999));
      rows.forEach((r) => set.add(baseName(r.name) + '|' + new Date(r.created_at).getTime()));
      if (rows.length < 1000) break;
    }
  } catch { /* تجاهل */ }
  return set;
}
let upRetry = [];
async function uploadAll(all, perFile) {
  let files = all.filter(isMedia);
  if (all.length > files.length) toast(`اتجاهل ${all.length - files.length} ملف مش صورة ولا فيديو`, true);
  if (!files.length) return;
  const target = S.view.k === 'folder' ? S.view.id : null;
  const folderFor = perFile || (async () => target);
  const bar = $('#upbar');
  bar.hidden = false; bar.innerHTML = '<span>جاري التجهيز…</span>';
  // تخطّي اللي اترفع قبل كده
  const have = await existingKeys();
  const before = files.length;
  files = files.filter((f) => !(f.lastModified && have.has(baseName(f.name) + '|' + new Date(f.lastModified).getTime())));
  const skipped = before - files.length;
  if (!files.length) { bar.hidden = true; toast(`كل الملفات (${before}) مرفوعة قبل كده`); return; }
  let used = 0;
  try { S.stats = await api.stats(); used = S.stats.bytes; } catch { used = (S.stats && S.stats.bytes) || 0; }
  const st = { total: files.length, done: 0, failed: [], saved: 0, skipped, nospace: false };
  const draw = () => {
    const fin = st.done >= st.total;
    bar.hidden = false;
    bar.innerHTML = `<div class="bar"><i style="width:${(st.done / st.total) * 100}%"></i></div>
      <span>${fin ? `خلص: ${st.total - st.failed.length} نجح، ${st.failed.length} فشل${st.skipped ? ` · ${st.skipped} كانوا مرفوعين قبل كده` : ''}${st.saved > 0 ? ` · وفّرت ${fmtSize(st.saved)} بالضغط` : ''}` : `جاري الرفع ${st.done} / ${st.total} — سيب الشاشة مفتوحة`}</span>
      ${fin ? `<button class="icon sm" data-a="upclose">${ic('x')}</button>` : ''}
      ${fin && st.nospace ? '<span>المساحة خلصت. امسح من المهملات أو رقّي الخطة وكمّل.</span>' : ''}
      ${fin && st.failed.length ? `<button class="btn ghost" data-a="upretry">إعادة محاولة الفاشل (${st.failed.length})</button><ul>${st.failed.slice(0, 5).map((f) => `<li>${esc(f.name)}: ${esc(f.err)}</li>`).join('')}</ul>` : ''}`;
  };
  draw();
  // الشاشة متقفلش + تحذير قبل ما تقفل الصفحة
  let wl = null;
  try { wl = await navigator.wakeLock?.request('screen'); } catch { /* تجاهل */ }
  const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', warn);
  const room = () => LIMIT - used;
  let i = 0;
  const worker = async () => {
    while (i < files.length && !st.nospace) {
      const f = files[i++];
      try {
        const saved = await api.uploadFile(f, await folderFor(f), { room });
        st.saved += saved; used += Math.max(0, f.size - saved);
      } catch (e) {
        if (e.message === 'NOSPACE' || /quota|exceeded/i.test(e.message)) { st.nospace = true; e.message = 'المساحة خلصت'; }
        st.failed.push({ name: f.name, err: e.message, file: f, folder: perFile ? null : target });
      }
      st.done++; draw();
    }
    // لو وقفنا بسبب المساحة، الباقي يتحسب فاشل
    if (st.nospace) while (i < files.length) { const f = files[i++]; st.failed.push({ name: f.name, err: 'المساحة خلصت', file: f }); st.done++; }
  };
  await Promise.all([worker(), worker(), worker()]);
  window.removeEventListener('beforeunload', warn);
  try { wl && wl.release(); } catch { /* تجاهل */ }
  upRetry = st.failed.map((f) => f.file);
  draw();
  if (perFile) await loadFolders();
  loadFirst();
  refreshStats();
  if (!st.failed.length) { toast(`تم رفع ${st.total} ملف${st.saved > 0 ? ` · وفّرت ${fmtSize(st.saved)} بالضغط` : ''}`); bar.hidden = true; }
}

/* ---------- العارض (ملء الشاشة) ---------- */
// تقليب بالإصبع: الصورة بتتحرك مع صباعك، وبتنزلق للي بعدها/قبلها. الصور اللي جنبك بتتحمّل مقدمًا. القرصة للتكبير شغالة.
let viewerEl = null, vdrag = null, vbusy = false;
const vLoaded = new Set();
const vTrack = () => (viewerEl ? $('.track', viewerEl) : null);
const vWidth = () => (viewerEl && $('.stage', viewerEl)?.clientWidth) || window.innerWidth;
function openViewer(i) { S.vi = i; drawViewer(); }
function closeViewer() { S.vi = null; vdrag = null; vbusy = false; viewerEl?.remove(); viewerEl = null; document.body.style.overflow = ''; }
function fixViewer() {
  if (S.vi === null) return;
  if (!S.items.length) closeViewer();
  else { if (S.vi >= S.items.length) S.vi = S.items.length - 1; vbusy = false; drawViewer(); }
}
function slideInner(m) {
  if (!m) return '';
  if (m.kind === 'image') {
    const full = fileUrl(m), th = thumbUrl(m);
    return `<img src="${esc(vLoaded.has(full) || !th ? full : th)}" data-full="${esc(full)}" alt="${esc(m.name)}" draggable="false" />`;
  }
  if (m.kind === 'video') { const th = thumbUrl(m); return `<video src="${esc(fileUrl(m))}" ${th ? `poster="${esc(th)}"` : ''} controls playsinline preload="metadata"></video>`; }
  return `<div class="filebox">${ic('file')}<p>${esc(m.name)}</p></div>`;
}
function fillSlide(el, idx) {
  el.dataset.idx = idx;
  el.innerHTML = slideInner(S.items[idx]);
  const img = $('img[data-full]', el);
  if (!img) return;
  const full = img.dataset.full;
  if (img.getAttribute('src') === full) return;
  const pre = new Image(); // المصغرة تظهر فورًا، والأصلية تستبدلها أول ما تخلص تحميل
  pre.onload = () => { vLoaded.add(full); if (img.isConnected) img.src = full; };
  pre.src = full;
}
function vPreload() {
  for (const d of [-2, 2]) {
    const m = S.items[S.vi + d];
    if (m && m.kind === 'image') { const u = fileUrl(m); if (!vLoaded.has(u)) { const p = new Image(); p.onload = () => vLoaded.add(u); p.src = u; } }
  }
}
function vMeta() {
  const m = S.items[S.vi];
  if (!m || !viewerEl) return;
  $('.vtitle b', viewerEl).textContent = m.name;
  $('.vtitle small', viewerEl).textContent = `${fmtSize(m.size)} · ${S.vi + 1} / ${S.items.length}${S.hasMore ? '+' : ''}`;
  $('.nav.r', viewerEl).hidden = S.vi <= 0;
  $('.nav.l', viewerEl).hidden = S.vi >= S.items.length - 1;
}
function drawViewer() {
  const m = S.items[S.vi];
  if (!m) return closeViewer();
  if (!viewerEl) {
    viewerEl = document.createElement('div');
    viewerEl.className = 'viewer';
    viewerEl.addEventListener('pointerdown', vDown);
    viewerEl.addEventListener('pointermove', vMove);
    viewerEl.addEventListener('pointerup', vUp);
    viewerEl.addEventListener('pointercancel', vCancel);
    viewerEl.addEventListener('click', onViewerClick);
    overlays.appendChild(viewerEl);
    document.body.style.overflow = 'hidden';
  }
  const trash = S.view.k === 'trash';
  viewerEl.innerHTML = `
    <div class="vbar top"><button class="icon" data-a="vclose" aria-label="إغلاق">${ic('x')}</button>
      <div class="vtitle"><b></b><small></small></div></div>
    <div class="stage"><div class="track"></div>
      <button class="nav r" data-a="vprev" aria-label="السابق">${ic('right')}</button>
      <button class="nav l" data-a="vnext" aria-label="التالي">${ic('left')}</button>
    </div>
    <div class="vbar bottom">${trash
      ? `<button data-a="vrestore">${ic('undo')}<span>استعادة</span></button><button class="danger" data-a="vpurge">${ic('trash')}<span>حذف نهائي</span></button>`
      : `<button data-a="vshare">${ic('chat')}<span>واتساب</span></button><button data-a="vdl">${ic('download')}<span>تحميل</span></button><button data-a="vmove">${ic('move')}<span>نقل</span></button><button data-a="vtrash">${ic('trash')}<span>حذف</span></button>`}</div>`;
  const t = $('.track', viewerEl);
  for (const off of [-1, 0, 1]) { const el = document.createElement('div'); el.className = 'slide'; fillSlide(el, S.vi + off); t.appendChild(el); }
  vMeta(); vPreload();
}
function vSetX(x, anim) {
  const t = vTrack();
  if (!t) return;
  t.style.transition = anim ? 'transform .24s cubic-bezier(.2,.8,.3,1)' : 'none';
  t.style.transform = `translateX(${x}px)`;
}
function vSlide(dir) {
  if (vbusy || S.vi === null) return;
  const to = S.vi + dir;
  if (to < 0 || to >= S.items.length) return vSetX(0, true);
  const t = vTrack();
  vbusy = true;
  vSetX(-dir * vWidth(), true);
  let done = false;
  const fin = () => { if (done) return; done = true; t.removeEventListener('transitionend', onEnd); vbusy = false; if (t.isConnected) vCommit(dir); };
  const onEnd = (e) => { if (e.target === t) fin(); };
  t.addEventListener('transitionend', onEnd);
  setTimeout(fin, 360);
}
function vCommit(dir) {
  const t = vTrack();
  if (!t) return;
  S.vi += dir;
  t.querySelectorAll('video').forEach((v) => v.pause());
  const el = document.createElement('div');
  el.className = 'slide';
  if (dir > 0) { t.firstElementChild.remove(); fillSlide(el, S.vi + 1); t.appendChild(el); }
  else { t.lastElementChild.remove(); fillSlide(el, S.vi - 1); t.insertBefore(el, t.firstElementChild); }
  vSetX(0, false);
  vMeta(); vPreload();
  if (S.hasMore && S.vi >= S.items.length - 6) loadMore().then(vRefill);
}
function vRefill() { // بعد تحميل دفعة جديدة: كمّل الشريحة اللي كانت فاضية
  const t = vTrack();
  if (!t || S.vi === null) return;
  [...t.children].forEach((el, k) => { const idx = S.vi + k - 1; if (!el.firstElementChild && S.items[idx]) fillSlide(el, idx); });
  vMeta();
}
const vPrev = () => vSlide(-1);
const vNext = () => vSlide(1);

function vDown(e) {
  if (vbusy || !e.target.closest('.stage') || e.target.closest('button')) return;
  const vid = e.target.closest('video');
  if (vid && e.clientY > vid.getBoundingClientRect().bottom - 70) return; // شريط تحكم الفيديو: سيبه يشتغل عادي
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (vdrag) { vdrag.dead = true; return; } // صباع تاني = قرصة تكبير
  if (window.visualViewport && window.visualViewport.scale > 1.02) return; // مكبّرة: سيبها للتحريك العادي
  vdrag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), axis: null, dx: 0, dead: false };
}
function vMove(e) {
  const d = vdrag;
  if (!d || e.pointerId !== d.id || d.dead) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.axis) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (d.axis === 'x') { try { viewerEl.setPointerCapture(e.pointerId); } catch { /* تجاهل */ } }
  }
  if (d.axis !== 'x') return;
  d.dx = dx;
  const edge = (dx > 0 && S.vi === 0) || (dx < 0 && S.vi === S.items.length - 1);
  vSetX(edge ? dx * 0.25 : dx, false);
}
function vUp(e) {
  const d = vdrag;
  if (!d || e.pointerId !== d.id) return;
  vdrag = null;
  if (d.axis !== 'x') return;
  if (d.dead) return vSetX(0, true);
  const w = vWidth(), dt = Math.max(1, performance.now() - d.t), v = d.dx / dt;
  if (Math.abs(d.dx) > w * 0.2 || (Math.abs(v) > 0.45 && Math.abs(d.dx) > 24)) vSlide(d.dx < 0 ? 1 : -1);
  else vSetX(0, true);
}
function vCancel() { if (vdrag) { const was = vdrag.axis === 'x'; vdrag = null; if (was) vSetX(0, true); } }
function onViewerClick(e) {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const m = S.items[S.vi];
  ({
    vclose: closeViewer, vprev: vPrev, vnext: vNext,
    vshare: () => run(() => api.shareWhatsApp(m)),
    vdl: () => run(() => api.download(m), 'بدأ التحميل'),
    vmove: () => folderPicker([m.id]),
    vtrash: () => askDelete([m]), vrestore: () => doRestore([m]), vpurge: () => askPurge([m]),
  }[b.dataset.a] || (() => {}))();
}
document.addEventListener('keydown', (e) => {
  if (S.vi === null || overlays.querySelector('.scrim')) return;
  if (e.key === 'Escape') closeViewer();
  if (e.key === 'ArrowRight') vPrev();
  if (e.key === 'ArrowLeft') vNext();
});

/* ---------- الأحداث ---------- */
let pressTimer = 0, longPressed = false;
function toggleSel(id) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); S.allSel = false; renderSelbar(); const c = $(`.cell[data-id="${id}"]`); if (c) { c.classList.toggle('sel', S.sel.has(id)); const ck = $('.check', c); if (ck) ck.innerHTML = S.sel.has(id) ? ic('check') : ''; } }

function wire() {
  const input = $('#fileInput');
  input.onchange = () => { uploadAll([...input.files]); input.value = ''; };
  const dirInput = $('#dirInput');
  dirInput.onchange = () => { uploadFolder([...dirInput.files]); dirInput.value = ''; };
  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragenter', (e) => { if (hasFiles(e)) { dragDepth++; document.body.classList.add('drag'); } });
  document.addEventListener('dragleave', (e) => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('drag'); } });
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; document.body.classList.remove('drag');
    filesFromDrop(e.dataTransfer).then((fs) => (fs.some((f) => f._path && f._path.includes('/')) ? uploadFolder(fs) : uploadAll(fs))).catch((err) => toast('حصل خطأ: ' + err.message, true));
  });

  app.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell');
    if (cell) {
      if (longPressed) { longPressed = false; return; }
      if (S.selMode) toggleSel(cell.dataset.id); else openViewer(Number(cell.dataset.i));
      return;
    }
    const chip = e.target.closest('[data-v]');
    if (chip) {
      const v = chip.dataset.v;
      if (v === 'new') return nameDialog({ title: 'مجلد جديد', action: 'إنشاء', onSubmit: (n, close) => run(async () => { const f = await api.createFolder(n); close(); await loadFolders(); setView({ k: 'folder', id: f.id }); }) });
      return setView(v === 'all' ? { k: 'all' } : v === 'trash' ? { k: 'trash' } : { k: 'folder', id: v.slice(2) });
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    const folder = S.view.k === 'folder' ? S.folders.find((f) => f.id === S.view.id) : null;
    const sel = selected();
    ({
      upload: () => input.click(),
      uploadDir: () => dirInput.click(),
      selmode: () => { S.selMode = !S.selMode; S.sel = new Set(); S.pool = new Map(); S.allSel = false; renderAll(); },
      selx: () => { S.selMode = false; S.sel = new Set(); S.pool = new Map(); S.allSel = false; renderAll(); },
      selall: selectAll,
      backup: () => backupModal(false),
      upclose: () => { $('#upbar').hidden = true; },
      upretry: () => { const f = upRetry; upRetry = []; if (f.length) uploadAll(f); },
      rename: () => folder && nameDialog({ title: 'إعادة تسمية', action: 'حفظ', initial: folder.name, onSubmit: (n, close) => run(async () => { await api.renameFolder(folder.id, n); close(); await loadFolders(); }) }),
      delfolder: () => folder && confirmBox(`حذف مجلد «${folder.name}»؟ الملفات اللي جواه مش هتتمسح، هترجع لـ «الكل».`, () => run(async () => { await api.deleteFolder(folder.id); await loadFolders(); setView({ k: 'all' }); }, 'اتحذف المجلد')),
      move: () => sel.length && folderPicker(sel.map((m) => m.id)),
      trash: () => sel.length && askDelete(sel),
      emptytrash: () => run(async () => { const rows = await api.listAll({ k: 'trash' }); if (!rows.length) return toast('المهملات فاضية'); askPurge(rows); }),
      restore: () => sel.length && doRestore(sel),
      purge: () => sel.length && askPurge(sel),
    }[a] || (() => {}))();
  });

  // ضغطة مطولة = تحديد
  app.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    longPressed = false;
    pressTimer = window.setTimeout(() => { longPressed = true; if (!S.selMode) { S.selMode = true; renderSelbar(); $$cells(); } toggleSel(cell.dataset.id); }, 450);
  });
  ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach((t) => app.addEventListener(t, () => clearTimeout(pressTimer), true));
  app.addEventListener('contextmenu', (e) => { if (e.target.closest('.cell')) e.preventDefault(); });

  new IntersectionObserver((en) => en[0].isIntersecting && loadMore(), { rootMargin: '600px' }).observe($('#sentinel'));
}
// تحديد الكل: بيجيب كل صور العرض الحالي (حتى اللي لسه مش ظاهرة) مش أول 90 بس
async function selectAll() {
  if (S.allSel) { S.sel = new Set(); S.allSel = false; syncCells(); renderSelbar(); return; }
  const gen = S.gen;
  try {
    toast('جاري تحديد الكل…');
    const rows = await api.listAll(S.view);
    if (gen !== S.gen || !S.selMode) return;
    S.pool = new Map(rows.map((m) => [m.id, m]));
    S.sel = new Set(rows.map((m) => m.id));
    S.allSel = true;
    $('.toast')?.remove();
    syncCells(); renderSelbar();
  } catch (e) { toast('حصل خطأ: ' + e.message, true); }
}
function syncCells() {
  $$cells();
  document.querySelectorAll('#grid .cell').forEach((c) => {
    const on = S.sel.has(c.dataset.id);
    c.classList.toggle('sel', on);
    const ck = $('.check', c); if (ck) ck.innerHTML = on ? ic('check') : '';
  });
}
// أول ما نفعّل التحديد، نضيف مربعات الاختيار على الخلايا الموجودة
function $$cells() { document.querySelectorAll('#grid .cell').forEach((c) => { if (!$('.check', c)) c.insertAdjacentHTML('beforeend', '<span class="check"></span>'); }); }

/* ---------- تذكير النسخة الاحتياطية كل 24 ساعة ---------- */
function startBackupReminder() {
  const check = async () => {
    if (Date.now() - lastBackup() < DAY) return;
    if (Date.now() < Number(localStorage.getItem('backupSnooze') || 0)) return;
    if (overlays.querySelector('.scrim')) return;
    try { if ((await api.stats()).count > 0) backupModal(true); } catch { /* تجاهل */ }
  };
  check();
  setInterval(check, 10 * 60 * 1000);
}

/* ---------- البداية ---------- */
function init() {
  if (!configured || !window.supabase) {
    app.innerHTML = '<div class="setup"><h1>🖼️ معرضي</h1><p>لازم تضبط <code>SUPABASE_URL</code> و <code>SUPABASE_ANON_KEY</code> في ملف <code>config.js</code> الأول.</p></div>';
    return;
  }
  buildShell();
  wire();
  loadFolders();
  loadFirst();
  refreshStats();
  startBackupReminder();
}
init();
