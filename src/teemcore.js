// أنظمة منقولة من Teem Leo: الرومات المؤقتة ولوقات الفويس والرسائل
const $c = {}, $f = {};
function $load(n) {
  if (!$c[n]) { const module = $c[n] = { exports: {} }; $f[n](module); }
  return $c[n].exports;
}
module.exports = $load;

$f.config = module => { module.exports = { BRAND: 'System Loop', COLOR: 0x2b2d31 }; };

$f.db = module => {
const db = require('./db');
function guild(id) {
  const g = db.guild(id);
  g.voice ||= {}; g.voice.rooms ||= {}; g.settings ||= {};
  return g;
}
module.exports = { guild, save: db.save, all: db.all };
};

$f.logsend = module => {
// لوقات تيم ليو تنرسل على رومات !setlog حق دحه
const db = require('./db');
const KEYS = { join: 'voiceJoin', leave: 'voiceLeave', move: 'voiceMove', mute: 'voiceMute', deafen: 'voiceDeaf', room: 'tempRoom', trust: 'tempRoom', msgdelete: 'msgDelete', msgimage: 'imgDelete', msgedit: 'msgEdit' };
const idFor = (guildId, key) => { const l = db.guild(guildId).logs; return l.types[KEYS[key] || key] || l.all; };
async function target(guild, key) {
  const id = idFor(guild.id, key); if (!id) return null;
  const ch = await guild.channels.fetch(id).catch(() => null);
  return ch?.isTextBased() ? ch : null;
}
async function sendLog(guild, key, payload) {
  const dest = await target(guild, key).catch(() => null);
  return dest ? dest.send({ ...payload, allowedMentions: { parse: [] } }).catch(e => { console.error('[log]', key, e.message); return null; }) : null;
}
const isLogChannel = (guildId, channelId) => { const l = db.guild(guildId).logs; return l.all === channelId || Object.values(l.types).includes(channelId); };
module.exports = { target, sendLog, isLogChannel };
};

$f.ui = module => {
// كل الواجهات: Components V2 + لون رمادي + أزرار Secondary فقط
const {
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MediaGalleryBuilder, MediaGalleryItemBuilder,
  SectionBuilder, ThumbnailBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { X } = $load('icons');

const GRAY = 0x6b7280;
const V2 = MessageFlags.IsComponentsV2;
const EPH = MessageFlags.Ephemeral;
const text = t => new TextDisplayBuilder().setContent(t);

function box({ title, body, thumb, image, images = [], rows = [], footer }) {
  const c = new ContainerBuilder().setAccentColor(GRAY);
  const head = [title && `## ${title}`, body].filter(Boolean).join('\n');
  if (head && thumb) c.addSectionComponents(new SectionBuilder().addTextDisplayComponents(text(head)).setThumbnailAccessory(new ThumbnailBuilder().setURL(thumb)));
  else if (head) c.addTextDisplayComponents(text(head));
  const imgs = [...(image ? [image] : []), ...images];
  if (imgs.length) c.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(...imgs.map(u => new MediaGalleryItemBuilder().setURL(u))));
  if (rows.length) {
    c.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
    rows.forEach(r => c.addActionRowComponents(r));
  }
  if (footer) c.addTextDisplayComponents(text(`-# ${footer}`));
  return c;
}

// pre = نص خارج الكونتينر (مثلاً منشن). eph = رسالة مخفية (للرد الأول فقط)
const msg = (c, { eph = false, files, pre } = {}) => ({
  components: [...(pre ? [text(pre)] : []), c],
  flags: V2 | (eph ? EPH : 0),
  ...(files ? { files } : {}),
});

const btn = (id, label, icon) => {
  const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(ButtonStyle.Secondary);
  if (icon && X(icon)) b.setEmoji(X(icon));
  return b;
};
const linkBtn = (url, label, icon) => {
  const b = new ButtonBuilder().setURL(url).setLabel(label).setStyle(ButtonStyle.Link);
  if (icon && X(icon)) b.setEmoji(X(icon));
  return b;
};
const row = (...c) => new ActionRowBuilder().addComponents(...c);

module.exports = { GRAY, V2, EPH, text, box, msg, btn, linkBtn, row };
};

/* ================= icons ================= */
$f.icons = module => {
// تصميم الايموجيات: كل أيقونة SVG مرسومة هنا، ويتم رفعها تلقائياً كـ Application Emojis للبوت.
// تبي تغير أيقونة؟ حط ملف PNG باسم الأيقونة داخل مجلد icons/ (مثال: icons/lock.png) وبيستخدمه البوت بدل التصميم.
const fs = require('fs');
const path = require('path');

const P = ['#a78bfa', '#6d28d9'], R = ['#f87171', '#b91c1c'], G = ['#4ade80', '#15803d'], B = ['#60a5fa', '#1d4ed8'];
const Y = ['#fbbf24', '#b45309'], K = ['#6b7280', '#1f2937'], T = ['#2dd4bf', '#0f766e'], PK = ['#f472b6', '#be185d'];

const MIC = '<rect x="24" y="10" width="16" height="28" rx="8"/><path d="M16 30a16 16 0 0 0 32 0M32 46v8"/>';
const EYE = '<path d="M8 32c6-10 14-15 24-15s18 5 24 15c-6 10-14 15-24 15S14 42 8 32z"/><circle cx="32" cy="32" r="7"/>';
const CHAT = '<path d="M10 14h44v30H30l-12 10V44h-8z"/>';
const HEAD = '<path d="M12 38V32a20 20 0 0 1 40 0v6"/><rect x="10" y="36" width="9" height="14" rx="3"/><rect x="45" y="36" width="9" height="14" rx="3"/>';
const SLASH = '<path d="M12 12l40 40"/>';
const USER = '<circle cx="24" cy="22" r="9"/><path d="M8 52c0-10 7-16 16-16"/>';
const NOTE = '<path d="M26 44V16l22-5v28"/><circle cx="20" cy="45" r="6"/><circle cx="42" cy="40" r="6"/>';

const GLYPHS = {
  lock: [R, '<rect x="17" y="29" width="30" height="21" rx="5"/><path d="M23 29v-6a9 9 0 0 1 18 0v6"/>'],
  unlock: [G, '<rect x="17" y="29" width="30" height="21" rx="5"/><path d="M23 29v-6a9 9 0 0 1 17-4"/>'],
  hide: [K, EYE + SLASH],
  show: [B, EYE],
  rename: [P, '<path d="M14 50l4-14L42 12l10 10-24 24z"/><path d="M36 18l10 10"/>'],
  limit: [B, '<circle cx="24" cy="24" r="8"/><path d="M8 50c0-9 7-15 16-15s16 6 16 15"/><circle cx="46" cy="26" r="6"/><path d="M46 36c6 1 10 5 10 11"/>'],
  region: [T, '<circle cx="32" cy="32" r="21"/><ellipse cx="32" cy="32" rx="9" ry="21"/><path d="M11 32h42"/>'],
  ptt: [Y, MIC],
  music: [PK, NOTE],
  trust: [G, '<circle cx="28" cy="22" r="9"/><path d="M10 52c0-10 8-16 18-16"/><path d="M38 44l6 6 12-13"/>'],
  untrust: [R, '<circle cx="28" cy="22" r="9"/><path d="M10 52c0-10 8-16 18-16"/><path d="M38 46h18"/>'],
  trusted: [B, '<circle cx="24" cy="24" r="8"/><path d="M8 50c0-9 7-15 16-15"/><circle cx="46" cy="26" r="6"/><path d="M40 46l5 5 10-11"/>'],
  block: [R, '<circle cx="32" cy="32" r="21"/><path d="M17 17l30 30"/>'],
  unblock: [G, '<circle cx="32" cy="32" r="21"/><path d="M22 33l7 7 14-15"/>'],
  kick: [Y, USER + '<path d="M36 44h20M48 36l8 8-8 8"/>'],
  crown: [Y, '<path d="M12 46l-2-26 14 12 8-16 8 16 14-12-2 26z"/>'],
  list: [K, '<path d="M24 18h30M24 32h30M24 46h30"/><path d="M12 18h2M12 32h2M12 46h2"/>'],
  mute: [R, MIC + SLASH],
  unmute: [G, MIC],
  deaf: [R, HEAD + SLASH],
  undeaf: [G, HEAD],
  move: [B, '<path d="M10 24h40M40 14l10 10-10 10M54 42H14M24 32l-10 10 10 10"/>'],
  join: [G, '<path d="M10 32h28M28 20l12 12-12 12"/><path d="M40 14h10a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H40"/>'],
  leave: [R, '<path d="M26 14H16a4 4 0 0 0-4 4v28a4 4 0 0 0 4 4h10"/><path d="M26 32h28M44 20l12 12-12 12"/>'],
  speaker: [K, '<path d="M10 26h10l14-12v36L20 38H10z"/><path d="M44 24a12 12 0 0 1 0 16M50 16a22 22 0 0 1 0 32"/>'],
  chat: [B, CHAT],
  chat_open: [G, CHAT + '<path d="M22 29h1M32 29h1M42 29h1"/>'],
  chat_lock: [R, CHAT + '<rect x="25" y="24" width="14" height="10" rx="2"/>'],
  chat_mute: [R, CHAT + SLASH],
  chat_unmute: [G, CHAT + '<path d="M22 29l6 6 14-12"/>'],
  clear: [P, '<path d="M32 8l6 18 18 6-18 6-6 18-6-18-18-6 18-6z"/>'],
  alert: [R, '<path d="M32 10L56 52H8z"/><path d="M32 26v12M32 45v1"/>'],
  bell: [Y, '<path d="M16 44V30a16 16 0 0 1 32 0v14l4 4H12z"/><path d="M27 54h10"/>'],
  live: [R, '<circle cx="32" cy="32" r="6"/><path d="M20 20a17 17 0 0 0 0 24M44 20a17 17 0 0 1 0 24"/>'],
  clip: [P, '<rect x="10" y="14" width="44" height="36" rx="6"/><path d="M27 24l14 8-14 8z"/>'],
  doc: [B, '<path d="M16 8h24l10 10v38H16z"/><path d="M40 8v10h10M24 32h18M24 42h18"/>'],
  check: [G, '<path d="M14 34l12 12 24-26"/>'],
  cross: [R, '<path d="M16 16l32 32M48 16L16 48"/>'],
  link: [B, '<path d="M27 37a9 9 0 0 0 13 0l9-9a9 9 0 0 0-13-13l-3 3"/><path d="M37 27a9 9 0 0 0-13 0l-9 9a9 9 0 0 0 13 13l3-3"/>'],
  shield: [P, '<path d="M32 8l20 8v16c0 12-8 20-20 24C20 52 12 44 12 32V16z"/>'],
  plus: [G, '<path d="M32 14v36M14 32h36"/>'],
  trash: [R, '<path d="M14 18h36M26 18v-6h12v6M18 18l3 36h22l3-36"/>'],
  flame: [Y, '<path d="M32 8c2 10 14 14 14 28a14 14 0 0 1-28 0c0-8 5-10 6-18 4 3 6 6 8 10 2-6 2-12 0-20z"/>'],
  coin: [Y, '<circle cx="32" cy="32" r="21"/><path d="M32 20v24M26 26h9a4 4 0 0 1 0 8h-9"/>'],
  cart: [G, '<path d="M8 12h8l6 28h24l6-20H18"/><circle cx="26" cy="50" r="3"/><circle cx="44" cy="50" r="3"/>'],
  trophy: [Y, '<path d="M20 10h24v14a12 12 0 0 1-24 0zM20 16h-8c0 8 4 12 10 12M44 16h8c0 8-4 12-10 12M32 36v10M22 54h20"/>'],
  gift: [PK, '<rect x="10" y="26" width="44" height="26" rx="4"/><path d="M8 18h48v8H8zM32 18v34M32 18c-6-10-16-6-12 0M32 18c6-10 16-6 12 0"/>'],
  clock: [K, '<circle cx="32" cy="32" r="21"/><path d="M32 18v14l9 6"/>'],
  hammer: [R, '<path d="M30 14l16 16M22 22l16-12 16 16-12 16M36 36L12 56"/>'],
  image: [B, '<rect x="10" y="12" width="44" height="40" rx="6"/><circle cx="24" cy="26" r="4"/><path d="M12 48l14-14 10 10 8-8 10 10"/>'],
  star: [Y, '<path d="M32 8l7 17 18 1-14 12 5 18-16-10-16 10 5-18L7 26l18-1z"/>'],
  ticket: [B, '<path d="M8 20h48v10a4 4 0 0 0 0 8v10H8V38a4 4 0 0 0 0-8z"/><path d="M26 20v28"/>'],
  up: [G, '<path d="M32 52V14M16 30l16-16 16 16"/>'],
  bolt: [Y, '<path d="M36 8L14 36h16l-4 20 24-30H34z"/>'],
  p_tiktok: [K, NOTE],
  p_youtube: [R, '<rect x="10" y="17" width="44" height="30" rx="9"/><path d="M28 25l11 7-11 7z"/>'],
  p_twitch: [P, '<path d="M14 12h38v26l-10 10H32l-8 8v-8H14z"/><path d="M28 22v10M38 22v10"/>'],
  p_kick: [G, '<path d="M20 14v36M20 32l22-18M28 28l18 22"/>'],
  p_instagram: [PK, '<rect x="12" y="12" width="40" height="40" rx="12"/><circle cx="32" cy="32" r="9"/><path d="M43 21h1"/>'],
  p_x: [K, '<path d="M16 14l32 36M48 14L16 50"/>'],
  p_rss: [Y, '<path d="M16 48h1M14 30a20 20 0 0 1 20 20M14 14a36 36 0 0 1 36 36"/>'],
};

// أيقونات بيضاء بخلفية شفافة (بدون مربع ملوّن)
function svg(name, bg, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 88 88"><g fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${inner}<path d="M50 -1A37 37 0 1 1 14 -1" stroke-width="4"/></g></svg>`;
}
const DEFS = Object.fromEntries(Object.entries(GLYPHS).map(([n, [bg, inner]]) => [n, svg(n, bg, inner)]));

// أيقونة بدون خلفية بلون محدد (تستخدم داخل صور الكروت)
function glyphSvg(name, color) {
  const g = GLYPHS[name];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${g[1]}</g></svg>`;
}

async function render(name) {
  const file = path.join(__dirname, '..', 'icons', name + '.png');
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const { createCanvas, loadImage } = require('@napi-rs/canvas');
  const img = await loadImage(Buffer.from(DEFS[name]));
  const c = createCanvas(128, 128);
  c.getContext('2d').drawImage(img, 0, 0, 128, 128);
  return c.toBuffer('image/png');
}

const map = {};
async function ensure(client) {
  let existing;
  try { existing = await client.application.emojis.fetch(); }
  catch (e) { console.error('[icons] تعذر جلب ايموجيات التطبيق:', e.message); return; }
  for (const name of Object.keys(DEFS)) {
    const full = 'al_' + name;
    let e = existing.find(x => x.name === full);
    if (!e) {
      try { e = await client.application.emojis.create({ attachment: await render(name), name: full }); }
      catch (err) { console.error('[icons] فشل رفع', full, err.message); continue; }
    }
    map[name] = { id: e.id, name: full };
  }
  console.log(`[icons] جاهزة: ${Object.keys(map).length}/${Object.keys(DEFS).length}`);
}
const E = n => (map[n] ? `<:${map[n].name}:${map[n].id}>` : '');
const X = n => (map[n] ? { id: map[n].id, name: map[n].name } : undefined);
const withEmoji = (builder, n) => { if (map[n]) builder.setEmoji(X(n)); return builder; };

module.exports = { ensure, E, X, withEmoji, DEFS, glyphSvg, render };
};

/* ================= textutil ================= */
$f.cards = module => {
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const { glyphSvg } = $load('icons');

// الخط: ضع ttf يدعم العربي في fonts/ (DejaVu Sans موجود افتراضياً)
const fdir = path.join(__dirname, '..', 'fonts');
let fontOk = false;
if (fs.existsSync(fdir)) {
  for (const f of fs.readdirSync(fdir)) {
    if (/\.(ttf|otf)$/i.test(f) && !/bold/i.test(f)) {
      try { GlobalFonts.registerFromPath(path.join(fdir, f), 'Main'); fontOk = true; } catch (e) { console.error('[font]', e.message); }
    }
  }
}
if (!fontOk) console.warn('[font] ما لقيت خط في fonts/ — الأسماء العربية ممكن ما تظهر');
const FONT = fontOk ? 'Main, sans-serif' : 'sans-serif';

function rr(x, px, py, w, h, r) {
  x.beginPath(); x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}
const icon = (n, c) => loadImage(Buffer.from(glyphSvg(n, c)));
function fit(x, text, maxW) {
  text = String(text ?? '');
  if (x.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && x.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}
// يشيل الرموز اللي الخط ما يدعمها (الزخرفة/الايموجي) عشان ما تطلع مربعات، ويحوّل الحروف المزخرفة لعادية
const OK = /[^\u0020-\u007E\u00A0-\u00FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u2010-\u2027\u2030-\u205E]/g;
function clean(s, fallback = 'User') {
  const t = String(s ?? '').normalize('NFKC').replace(OK, '').replace(/\s+/g, ' ').trim();
  return t || fallback;
}
function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  const p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
}
async function avatarOf(url) { try { return url ? await loadImage(url) : null; } catch { return null; } }
function circleImg(x, img, cx, cy, r) {
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
  if (img) x.drawImage(img, cx - r, cy - r, r * 2, r * 2); else { x.fillStyle = '#4e5058'; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  x.restore();
}

/* ---------- كرت الروم (اللوقات) ---------- */
async function roomCard({ name, createdAt, status, statusIcon = 'leave', members }) {
  const W = 760, row = 64, shown = members.slice(0, 8);
  const H = 150 + Math.max(1, shown.length) * row + 36 + (members.length > 8 ? 34 : 0);
  const c = createCanvas(W, H), x = c.getContext('2d');
  rr(x, 0, 0, W, H, 28); x.fillStyle = '#0f1012'; x.fill();
  x.textBaseline = 'middle';

  // العداد في كبسولة (يمين) والاسم يتقصّ على المساحة المتبقية
  const timer = fmt(Date.now() - createdAt);
  x.font = `bold 30px ${FONT}`;
  const tw = x.measureText(timer).width + 40;
  rr(x, W - 36 - tw, 30, tw, 48, 24); x.fillStyle = '#1c2a20'; x.fill();
  x.fillStyle = '#23a55a'; x.textAlign = 'center'; x.fillText(timer, W - 36 - tw / 2, 55);

  x.drawImage(await icon('speaker', '#23a55a'), 36, 34, 40, 40);
  x.textAlign = 'left'; x.fillStyle = '#ffffff'; x.font = `bold 34px ${FONT}`;
  x.fillText(fit(x, clean(name, 'Room'), W - 36 - tw - 100 - 20), 92, 54);

  if (status) {
    x.drawImage(await icon(statusIcon, '#80848e'), 92, 88, 30, 30);
    x.fillStyle = '#80848e'; x.font = `27px ${FONT}`;
    x.fillText(fit(x, clean(status, ''), W - 170), 132, 103);
  }

  let y = 140;
  const mutedI = await icon('mute', '#f23f43'), deafI = await icon('deaf', '#f23f43');
  for (const m of shown) {
    circleImg(x, await avatarOf(m.avatar), 70, y + 26, 22);
    x.fillStyle = m.highlight ? '#ffffff' : '#b5bac1'; x.font = `30px ${FONT}`;
    const nm = fit(x, clean(m.name), W - 108 - 120);
    x.textAlign = 'left'; x.fillText(nm, 108, y + 27);
    let ix = 108 + x.measureText(nm).width + 14;
    if (m.muted) { x.drawImage(mutedI, ix, y + 11, 32, 32); ix += 40; }
    if (m.deafened) x.drawImage(deafI, ix, y + 11, 32, 32);
    y += row;
  }
  if (!shown.length) { x.fillStyle = '#80848e'; x.font = `26px ${FONT}`; x.fillText('—', 108, y + 20); }
  if (members.length > 8) { x.fillStyle = '#80848e'; x.font = `26px ${FONT}`; x.fillText(`+${members.length - 8} more`, 108, y + 14); }
  return c.toBuffer('image/png');
}

/* ---------- كرت التوب (متحرك GIF أو PNG) — تصميم المنصة + جدول ---------- */
// rows: [{ name, avatar, pct, live, stats: [{ value }, { value }, { value }] }]
// cols: ['VOICE TIME', 'MESSAGES', 'POINTS']  (عناوين الأعمدة الثلاثة)
const GOLD = '#f2d58b', MUTED = '#b9c6d8';
const PODIUM = [
  { pill: '#f5c242', ring: '#e7b73a', text: '#2b1d00' },
  { pill: '#d5dbe4', ring: '#cfd6e0', text: '#1d2633' },
  { pill: '#e58a3c', ring: '#d9792c', text: '#2b1500' },
];
function flake(x, cx, cy, r, a = 1, color = '#cfe3ff') {
  x.save(); x.globalAlpha = a; x.strokeStyle = color; x.lineWidth = Math.max(1.2, r / 14); x.lineCap = 'round'; x.translate(cx, cy);
  for (let k = 0; k < 6; k++) {
    x.rotate(Math.PI / 3); x.beginPath();
    x.moveTo(0, 0); x.lineTo(0, -r);
    x.moveTo(0, -r * 0.55); x.lineTo(r * 0.22, -r * 0.8); x.moveTo(0, -r * 0.55); x.lineTo(-r * 0.22, -r * 0.8);
    x.stroke();
  }
  x.restore();
}
const iconCache = new Map();
async function iconImg(name, color) {
  const k = name + color;
  if (!iconCache.has(k)) iconCache.set(k, await icon(name, color).catch(() => null));
  return iconCache.get(k);
}

async function topCard({ title, subtitle, rows, cols = [], season = '', note = '' }, { animated = false } = {}) {
  const W = 900, H = 700;
  const base = createCanvas(W, H), x = base.getContext('2d');

  // الخلفية
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c2644'); bg.addColorStop(0.62, '#10243a'); bg.addColorStop(1, '#2a2a26');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W * 0.85, H * 0.95, 10, W * 0.85, H * 0.95, 380);
  glow.addColorStop(0, 'rgba(214,170,80,0.22)'); glow.addColorStop(1, 'rgba(214,170,80,0)');
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  for (let k = 0; k < 70; k++) {
    x.globalAlpha = 0.15 + (k % 5) * 0.06; x.fillStyle = '#ffffff';
    x.beginPath(); x.arc((k * 173) % W, (k * 97 + 31) % H, 0.8 + (k % 3) * 0.5, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  flake(x, 40, 130, 34, 0.18); flake(x, W - 32, 124, 40, 0.18); flake(x, W - 40, H - 56, 36, 0.14); flake(x, 26, H - 86, 30, 0.14);

  // العنوان
  x.textBaseline = 'middle'; x.textAlign = 'center';
  x.fillStyle = GOLD; x.font = `bold 40px ${FONT}`; x.fillText(title, W / 2, 46);
  x.strokeStyle = 'rgba(242,213,139,0.35)'; x.lineWidth = 1.5; x.beginPath();
  x.moveTo(W / 2 - 250, 76); x.lineTo(W / 2 - 16, 76); x.moveTo(W / 2 + 16, 76); x.lineTo(W / 2 + 250, 76); x.stroke();
  flake(x, W / 2, 76, 9, 0.95);
  x.fillStyle = MUTED; x.font = `15px ${FONT}`; x.fillText(clean(subtitle, ''), W / 2, 98);
  x.textAlign = 'left'; if (season) { x.fillStyle = GOLD; x.font = `bold 12px ${FONT}`; x.fillText(season, 22, 24); }
  x.textAlign = 'right'; x.fillStyle = MUTED; x.font = `12px ${FONT}`; x.fillText(note, W - 22, 24);

  const imgs = await Promise.all(rows.slice(0, 10).map(r => avatarOf(r.avatar)));
  const crown = await iconImg('crown', GOLD);

  // منصة أول ثلاثة
  const cw = 272, gap = 16, x0 = 22, y0 = 116, ch = 228;
  for (let k = 0; k < 3; k++) {
    const r = rows[k], px = x0 + k * (cw + gap), pc = PODIUM[k];
    x.fillStyle = 'rgba(255,255,255,0.045)'; rr(x, px, y0, cw, ch, 18); x.fill();
    x.strokeStyle = k === 0 ? 'rgba(231,183,58,0.7)' : 'rgba(180,200,225,0.28)'; x.lineWidth = 1.5; rr(x, px, y0, cw, ch, 18); x.stroke();
    if (!r) continue;
    x.fillStyle = pc.pill; rr(x, px + 12, y0 + 12, 44, 24, 12); x.fill();
    x.fillStyle = pc.text; x.font = `bold 14px ${FONT}`; x.textAlign = 'center'; x.fillText('#' + (k + 1), px + 34, y0 + 24);
    if (k === 0) { if (crown) x.drawImage(crown, px + cw - 44, y0 + 9, 30, 30); }
    else { x.textAlign = 'right'; x.fillStyle = MUTED; x.font = `13px ${FONT}`; x.fillText(`${r.pct}% of #1`, px + cw - 14, y0 + 24); }
    const cx = px + cw / 2, cy = y0 + 82;
    circleImg(x, imgs[k], cx, cy, 42);
    x.strokeStyle = pc.ring; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 44, 0, Math.PI * 2); x.stroke();
    x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.font = `bold 20px ${FONT}`; x.fillText(fit(x, clean(r.name), cw - 30), cx, y0 + 146);
    if (r.live) {
      x.fillStyle = 'rgba(35,165,90,0.2)'; rr(x, cx - 50, y0 + 160, 100, 18, 9); x.fill();
      x.fillStyle = '#3ddc84'; x.beginPath(); x.arc(cx - 34, y0 + 169, 3.5, 0, Math.PI * 2); x.fill();
      x.font = `bold 10px ${FONT}`; x.textAlign = 'left'; x.fillText('IN VOICE', cx - 25, y0 + 169);
    }
    // شريط الإحصائيات
    const sy = y0 + ch - 48, sw = (cw - 24) / 3;
    x.fillStyle = 'rgba(255,255,255,0.06)'; rr(x, px + 12, sy, cw - 24, 38, 10); x.fill();
    for (let j = 0; j < 3; j++) {
      const s = r.stats?.[j], sx = px + 12 + sw * j + sw / 2;
      x.textAlign = 'center';
      x.fillStyle = j === 0 ? GOLD : '#e6eefb'; x.font = `bold 13px ${FONT}`; x.fillText(fit(x, String(s?.value ?? '—'), sw - 8), sx, sy + 14);
      x.fillStyle = '#8fa3bd'; x.font = `9px ${FONT}`; x.fillText(String(cols[j] || ''), sx, sy + 29);
    }
  }

  // الجدول (4 - 10)
  const CX = [400, 516, 624], BAR = 746, ty = y0 + ch + 14;
  x.fillStyle = 'rgba(255,255,255,0.06)'; rr(x, 22, ty, W - 44, 26, 10); x.fill();
  x.fillStyle = '#8fa3bd'; x.font = `bold 11px ${FONT}`; x.textAlign = 'left';
  x.fillText('RANK', 44, ty + 13); x.fillText('MEMBER', 100, ty + 13);
  CX.forEach((c, j) => x.fillText(String(cols[j] || ''), c, ty + 13));
  x.textAlign = 'right'; x.fillText('OF #1', W - 44, ty + 13);
  let y = ty + 34;
  for (let k = 3; k < 10; k++) {
    const r = rows[k];
    x.fillStyle = 'rgba(255,255,255,0.05)'; rr(x, 22, y, W - 44, 36, 12); x.fill();
    x.strokeStyle = 'rgba(180,200,225,0.14)'; x.lineWidth = 1; rr(x, 22, y, W - 44, 36, 12); x.stroke();
    x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillStyle = '#9fb3cc'; x.font = `bold 15px ${FONT}`; x.fillText(String(k + 1).padStart(2, '0'), 44, y + 18);
    if (r) {
      circleImg(x, imgs[k], 100, y + 18, 13);
      if (r.live) { x.fillStyle = '#3ddc84'; x.beginPath(); x.arc(110, y + 27, 4, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#ffffff'; x.font = `bold 15px ${FONT}`; x.fillText(fit(x, clean(r.name), 250), 122, y + 18);
      CX.forEach((c, j) => {
        x.fillStyle = j === 0 ? GOLD : '#dbe6f5'; x.font = `${j === 0 ? 'bold ' : ''}14px ${FONT}`;
        x.fillText(fit(x, String(r.stats?.[j]?.value ?? '—'), 104), c, y + 18);
      });
      x.textAlign = 'right'; x.fillStyle = '#dbe6f5'; x.font = `bold 13px ${FONT}`; x.fillText(`${r.pct}%`, BAR + 100, y + 12);
      x.fillStyle = 'rgba(255,255,255,0.12)'; rr(x, BAR, y + 22, 100, 5, 2.5); x.fill();
      x.fillStyle = GOLD; rr(x, BAR, y + 22, Math.max(5, r.pct), 5, 2.5); x.fill();
    } else { x.fillStyle = '#4e5d73'; x.font = `15px ${FONT}`; x.fillText('—', 122, y + 18); }
    y += 42;
  }

  if (animated) {
    try {
      const GIF = require('gif-encoder-2');
      const enc = new GIF(W, H, 'neuquant', false);
      enc.setDelay(140); enc.setRepeat(0); enc.setQuality(25); enc.start();
      const c = createCanvas(W, H), cx = c.getContext('2d');
      const F = 10, ps = Array.from({ length: 26 }, (_, k) => ({ x: (k * 97) % W, y: (k * 131) % H, s: 1.4 + (k % 3), sp: 1 + (k % 2), a: 0.35 + (k % 4) * 0.1 }));
      for (let f = 0; f < F; f++) {
        cx.drawImage(base, 0, 0);
        for (const p of ps) {
          const py = (p.y + (f / F) * H * p.sp) % H, px = p.x + Math.sin((f / F) * Math.PI * 2 + p.x) * 9;
          cx.globalAlpha = p.a; cx.fillStyle = '#ffffff'; cx.beginPath(); cx.arc(px, py, p.s, 0, Math.PI * 2); cx.fill();
        }
        cx.globalAlpha = 1; enc.addFrame(cx);
      }
      enc.finish();
      return { buffer: enc.out.getData(), ext: 'gif' };
    } catch (e) { console.error('[gif]', e.message); }
  }
  return { buffer: base.toBuffer('image/png'), ext: 'png' };
}

/* ---------- بطاقة الرتبة (نفس تصميم rank_card.py) ---------- */
// have/need: [نقاط، تكت، أيام] ؛ next: اسم الرتبة التالية أو null لو وصل آخر رتبة ؛ banner: مسار صورة اختياري
const BANNER_FILE = path.join(__dirname, '..', 'assets', 'rank-banner.png');
async function rankCard({ name, rank, next, have = [], need = [], final = '' }) {
  const W = 1100, H = 620, c = createCanvas(W, H), x = c.getContext('2d');
  // الخلفية: صورة البنر (لو موجودة) مقصوصة مثل البايثون، وإلا موجات رمادية بسيطة
  let drawn = false;
  if (fs.existsSync(BANNER_FILE)) {
    try {
      const img = await loadImage(BANNER_FILE), k = img.width / 1280, sy = 285 * k, sh = Math.min(208 * k, img.height - sy);
      const sw = Math.min(img.width, sh * (W / H)), sx = (img.width - sw) / 2;
      x.drawImage(img, sx, sy, sw, sh, 0, 0, W, H); drawn = true;
    } catch (e) { console.error('[rank banner]', e.message); }
  }
  if (!drawn) {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#3a3a40'); g.addColorStop(1, '#1b1b1f');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.lineWidth = 46; x.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      x.strokeStyle = `rgba(255,255,255,${0.035 + k * 0.01})`; x.beginPath();
      x.moveTo(-40, 120 + k * 150); x.bezierCurveTo(W * 0.3, -40 + k * 130, W * 0.6, 330 + k * 120, W + 40, 90 + k * 140); x.stroke();
    }
  }
  x.fillStyle = 'rgba(14,14,16,0.8)'; x.fillRect(0, 0, W, H);

  const T = (px, py, t, size, al = 'center', col = '#f5f5f5') => {
    x.font = `bold ${size}px ${FONT}`; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(String(t), px, py);
  };
  T(W - 60, 70, fit((x.font = `bold 44px ${FONT}`, x), clean(name), 560), 44, 'right');
  T(60, 70, 'TEEM LEO', 30, 'left', '#aaaaaa');
  if (!next) { T(550, 330, final || 'وصلت أعلى رتبة، وAdmin باختيار الإدارة', 36); return c.toBuffer('image/png'); }
  T(550, 145, `${rank}  ›  ${next}`, 40);
  ['النقاط', 'التكت', 'الأيام'].forEach((label, k) => {
    const y = 220 + k * 125, h = have[k] || 0, n = need[k] || 0, left = Math.max(n - h, 0);
    T(W - 60, y, label, 32, 'right');
    T(60, y, left ? `باقي ${left.toLocaleString('en')}` : 'مكتمل', 30, 'left');
    T(550, y, `${h.toLocaleString('en')} / ${n.toLocaleString('en')}`, 28, 'center', '#b4b4b4');
    x.fillStyle = '#3e3e42'; rr(x, 60, y + 32, 980, 28, 14); x.fill();
    const w = Math.floor(980 * (n > 0 ? Math.min(h / n, 1) : 1));
    if (w >= 28) { x.fillStyle = '#f5f5f5'; rr(x, 1040 - w, y + 32, w, 28, 14); x.fill(); }   // يتعبى من اليمين
  });
  return c.toBuffer('image/png');
}


// أيقونة العقوبة (للصورة المصغرة في كارد العقوبات). تتولد مرة وحدة وتتخزن
const PUNISH = {
  warn: '#d9a21b', timeout: '#4f5bd5', untimeout: '#3ba776', ban: '#d64545', unban: '#3ba776', kick: '#e0782b', jail: '#8a5bd6', release: '#3ba776',
};
const _pi = {};
function punishIcon(kind) {
  if (_pi[kind]) return _pi[kind];
  const S = 256, c = createCanvas(S, S), x = c.getContext('2d'), col = PUNISH[kind] || '#4f5bd5';
  x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 16; x.lineCap = 'round'; x.lineJoin = 'round'; x.globalAlpha = 0.85;
  const circle = () => { x.beginPath(); x.arc(128, 128, 96, 0, Math.PI * 2); x.stroke(); };
  if (kind === 'warn') {
    x.beginPath(); x.moveTo(128, 34); x.lineTo(224, 206); x.lineTo(32, 206); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(128, 90); x.lineTo(128, 148); x.stroke(); x.beginPath(); x.arc(128, 178, 5, 0, 7); x.fill();
  } else if (kind === 'timeout' || kind === 'untimeout') {
    circle(); x.beginPath(); x.moveTo(128, 70); x.lineTo(128, 128); x.lineTo(170, 152); x.stroke();
    if (kind === 'untimeout') { x.beginPath(); x.moveTo(60, 196); x.lineTo(196, 60); x.stroke(); }
  } else if (kind === 'ban') {
    circle(); x.beginPath(); x.moveTo(60, 60); x.lineTo(196, 196); x.stroke();
  } else if (kind === 'kick') {
    x.strokeRect(50, 40, 96, 176); x.beginPath(); x.moveTo(110, 128); x.lineTo(226, 128); x.moveTo(190, 92); x.lineTo(226, 128); x.lineTo(190, 164); x.stroke();
  } else if (kind === 'jail') {
    x.strokeRect(44, 44, 168, 168); x.lineWidth = 10; for (const px of [86, 128, 170]) { x.beginPath(); x.moveTo(px, 44); x.lineTo(px, 212); x.stroke(); }
  } else {
    circle(); x.beginPath(); x.moveTo(84, 130); x.lineTo(116, 162); x.lineTo(176, 96); x.stroke();
  }
  return (_pi[kind] = c.toBuffer('image/png'));
}

module.exports = { roomCard, topCard, rankCard, punishIcon, fmt, clean };
};

/* ================= pdb ================= */
$f.voice = module => {
const {
  ActionRowBuilder, StringSelectMenuBuilder, UserSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ChannelType, MessageFlags,
} = require('discord.js');
const db = $load('db');
const { E, X } = $load('icons');
const ui = $load('ui');
const { BRAND } = $load('config');
const { sendLog } = $load('logsend');

const EPH = MessageFlags.Ephemeral;
const cooldown = new Map();

/* ---------- أدوات ---------- */
const okP = t => ui.msg(ui.box({ body: `${E('check')} ${t}` }));
const errP = t => ui.msg(ui.box({ body: `${E('cross')} ${t}` }));
const eph = p => ({ ...p, flags: p.flags | EPH });
const fromPanel = i => i.message && !i.message.flags.has(EPH);       // الضغط جا من اللوحة العامة
const resetPanel = i => fromPanel(i) && i.message.edit(panelPayload(i.guild)).catch(() => {});
async function respond(i, payload) {
  if (i.isMessageComponent() && !fromPanel(i) && !i.replied && !i.deferred) return i.update(payload);
  if (i.replied || i.deferred) { await i.editReply(payload); return resetPanel(i); }
  await i.reply(eph(payload));
  return resetPanel(i);
}
const sheet = (title, row) => ui.msg(ui.box({ title, rows: [row] }));
const menu = (id, ph, items) => new ActionRowBuilder().addComponents(
  new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(ph).addOptions(
    items.map(([value, label, description, icon]) => ({ label, value, description, ...(X(icon) ? { emoji: X(icon) } : {}) })),
  ),
);
const userPick = (action, ph) => new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId(`v:pick:${action}`).setPlaceholder(ph).setMinValues(1).setMaxValues(1));

const LOOK = ['تغيير شكل الروم', [
  ['lock', 'قفل الروم', 'منع دخول أعضاء جدد', 'lock'],
  ['open', 'فتح الروم', 'السماح للجميع بالدخول', 'unlock'],
  ['hide', 'إخفاء الروم', 'إخفاء الروم عن الأعضاء', 'hide'],
  ['show', 'إظهار الروم', 'إظهار الروم للأعضاء', 'show'],
  ['rename', 'تغيير الاسم', 'تغيير اسم الروم', 'rename'],
  ['limit', 'تغيير الحد', 'تحديد عدد الأعضاء', 'limit'],
  ['region', 'تغيير المنطقة', 'تغيير منطقة الصوت', 'region'],
  ['ptt', 'اضغط للتحدث', 'تفعيل أو إيقاف اضغط للتحدث', 'ptt'],
]];
const ACCESS = ['التحكم بالوصول للروم', [
  ['trust', 'توثيق عضو', 'السماح لعضو بالتحكم بالروم معك', 'trust'],
  ['untrust', 'إلغاء توثيق', 'سحب صلاحية التحكم من عضو', 'untrust'],
  ['trusted', 'الأعضاء الموثوقين', 'عرض من وثقتهم', 'trusted'],
  ['block', 'حظر عضو', 'منع عضو من دخول رومك', 'block'],
  ['unblock', 'فك حظر عضو', 'السماح لعضو محظور بالدخول', 'unblock'],
  ['kick', 'طرد عضو', 'فصل عضو من رومك', 'kick'],
  ['transfer', 'نقل الملكية', 'إعطاء الروم لعضو داخله', 'crown'],
  ['blocked', 'المحظورين', 'عرض من حظرتهم', 'list'],
]];
const CHATM = ['إدارة شات الروم', [
  ['unmutechat', 'السماح بالكتابة', 'فك كتم عضو في الشات', 'chat_unmute'],
  ['mutechat', 'كتم عضو بالشات', 'منع عضو من الكتابة بشات الروم', 'chat_mute'],
  ['chatopen', 'فتح الشات', 'السماح للجميع بالكتابة', 'chat_open'],
  ['chatlock', 'قفل الشات', 'الكتابة للمالك والموثوقين فقط', 'chat_lock'],
  ['autoclear', 'مسح الشات التلقائي', 'تشغيل أو إيقاف مسح الرسائل', 'clear'],
]];
const REGIONS = ['auto', 'brazil', 'hongkong', 'india', 'japan', 'rotterdam', 'russia', 'singapore', 'southafrica', 'sydney', 'us-central', 'us-east', 'us-south', 'us-west'];

/* ---------- اللوحة: 3 قوائم مباشرة مثل الصورة ---------- */
function panelPayload(guild) {
  const s = db.guild(guild.id);
  const c = ui.box({
    title: 'التحكم بالروم الخاص بك',
    body:
      'أهلاً بك في نظام الرومات المؤقتة. لو تبي تعدّل تفاصيل رومك اختر اللي تحتاجه من القوائم تحت.\n' +
      (s.voice.creator ? `ادخل <#${s.voice.creator}> عشان تنشئ رومك، وبعدها تتحكم فيه من هنا.\n` : '') +
      '\n### أوامر الروم\nاستخدم القوائم تحت للتحكم بالروم أو بالأعضاء.',
    thumb: s.settings.panelImage,
    footer: `${BRAND} • ${guild.name}`,
  });
  c.addActionRowComponents(
    menu('v:panel:look', 'تغيير شكل الروم', LOOK[1]),
    menu('v:panel:access', 'التحكم بالوصول للروم', ACCESS[1]),
    menu('v:panel:chat', 'إدارة شات الروم', CHATM[1]),
    new ActionRowBuilder().addComponents(new (require('discord.js').ButtonBuilder)().setCustomId('rp:new').setLabel('إبلاغ عن تخريب').setStyle(4)),
  );
  return ui.msg(c);
}

/* ---------- لوقات الرومات ---------- */
const kv = (...a) => a.filter(Boolean).join('\n');
async function roomLog(guild, key, title, icon, lines, footer) {
  await sendLog(guild, key, ui.msg(ui.box({ title: `${E(icon)} ${title}`, body: kv(...lines), footer: footer || BRAND })));
}

/* ---------- الغرف ---------- */
function getCtx(i) {
  const g = db.guild(i.guildId), rooms = g.voice.rooms;
  const cur = i.member.voice?.channelId;
  const can = id => rooms[id] && (rooms[id].owner === i.user.id || rooms[id].trusted.includes(i.user.id));
  const id = can(cur) ? cur : Object.keys(rooms).find(k => rooms[k].owner === i.user.id);
  if (!id) return null;
  const ch = i.guild.channels.cache.get(id);
  if (!ch) return null;
  return { g, ch, r: rooms[id], isOwner: rooms[id].owner === i.user.id };
}
const NO_ROOM = 'لازم تكون مالك روم مؤقت (أو موثوق فيه) عشان تستخدم هذا.';
const ONLY_OWNER = 'هذا الأمر لمالك الروم فقط.';

async function onVoice(oldS, newS) {
  const guild = newS.guild, g = db.guild(guild.id), v = g.voice;
  if (newS.channelId && newS.channelId === v.creator && oldS.channelId !== newS.channelId) {
    const m = newS.member;
    const ban = v.bans?.[m.id];
    if (ban && (!ban.until || ban.until > Date.now())) return m.voice.disconnect().catch(() => {});
    const last = cooldown.get(m.id) || 0;
    if (Date.now() - last < 5000) return m.voice.disconnect().catch(() => {});
    cooldown.set(m.id, Date.now());
    const creator = newS.channel;
    const ch = await guild.channels.create({
      name: `${m.displayName}'s Room`.slice(0, 90), type: ChannelType.GuildVoice, parent: v.category || creator.parentId, userLimit: 0,
      permissionOverwrites: [{ id: m.id, allow: ['ViewChannel', 'Connect', 'Speak', 'SendMessages'] }],
    });
    v.rooms[ch.id] = { owner: m.id, trusted: [], blocked: [], autoClear: false, createdAt: Date.now() };
    db.save();
    const moved = await m.voice.setChannel(ch).then(() => true).catch(() => false);
    if (!moved) { await ch.delete().catch(() => {}); delete v.rooms[ch.id]; db.save(); return; }
    const cat = ch.parent;
    roomLog(guild, 'room', 'تم إنشاء روم مؤقت', 'check', [
      `**المالك:** <@${m.id}> • \`${m.id}\``, `**الروم:** <#${ch.id}> • \`${ch.id}\``,
      `**الكاتجوري:** ${cat ? `${cat.name} • \`${cat.id}\`` : '—'}`, `**أُنشئ من:** <#${creator.id}> • \`${creator.id}\``,
      '**الحد الابتدائي:** بدون حد', `**الوقت:** <t:${Math.floor(Date.now() / 1000)}:F> (<t:${Math.floor(Date.now() / 1000)}:R>)`,
    ], `Room ID: ${ch.id}`);
  }
  if (oldS.channelId && v.rooms[oldS.channelId] && oldS.channelId !== newS.channelId) {
    const ch = oldS.channel;
    if (ch && ch.members.size === 0) {
      const r = v.rooms[ch.id];
      delete v.rooms[ch.id]; db.save();
      await ch.delete().catch(() => {});
      roomLog(guild, 'room', 'تم حذف الروم المؤقت', 'trash', [
        `**الروم:** \`${ch.name}\` • \`${ch.id}\``, `**المالك:** <@${r.owner}>`, `**الوقت:** <t:${Math.floor(Date.now() / 1000)}:F>`,
      ], `Room ID: ${ch.id}`);
    }
  }
}

function start(client) {
  client.once(require('discord.js').Events.ClientReady, async () => {
    for (const [gid, g] of Object.entries(db.all())) {
      const guild = client.guilds.cache.get(gid); if (!guild) continue;
      for (const id of Object.keys(g.voice?.rooms || {})) {
        const ch = await guild.channels.fetch(id).catch(() => null);
        if (!ch) delete g.voice.rooms[id];
        else if (ch.members.size === 0) { delete g.voice.rooms[id]; await ch.delete().catch(() => {}); }
      }
    }
    db.save();
  });
  setInterval(async () => {   // مسح الشات التلقائي كل 10 دقايق
    for (const [gid, g] of Object.entries(db.all())) {
      const guild = client.guilds.cache.get(gid); if (!guild) continue;
      for (const [id, r] of Object.entries(g.voice?.rooms || {})) {
        if (!r.autoClear) continue;
        const ch = guild.channels.cache.get(id);
        if (ch?.bulkDelete) await ch.bulkDelete(100, true).catch(() => {});
      }
    }
  }, 10 * 60 * 1000);
}

/* ---------- التفاعلات ---------- */
async function handle(i) {
  const [, kind, arg] = i.customId.split(':');
  if (i.isStringSelectMenu() && (kind === 'panel' || kind === 'act')) return act(i, i.values[0]);
  if (i.isUserSelectMenu() && kind === 'pick') return pick(i, arg, i.values[0]);
  if (i.isModalSubmit()) {
    const ctx = getCtx(i); if (!ctx) return i.reply(eph(errP(NO_ROOM)));
    const val = i.fields.getTextInputValue('v');
    if (arg === 'rename') {
      await i.deferReply({ flags: EPH });
      const res = await Promise.race([
        ctx.ch.setName(val.slice(0, 90)).then(() => 'ok', () => 'fail'),
        new Promise(done => setTimeout(done, 8000, 'slow')),
      ]);
      return i.editReply(res === 'ok' ? okP(`تم تغيير اسم الروم إلى **${val.slice(0, 90)}**`)
        : errP(res === 'slow' ? 'ديسكورد يسمح بتغيير الاسم مرتين كل 10 دقايق، بيتغير بعد شوي.' : 'ما قدرت أغير الاسم.'));
    }
    if (arg === 'limit') {
      const n = Math.max(0, Math.min(99, parseInt(val) || 0)); await ctx.ch.setUserLimit(n);
      return i.reply(eph(okP(n ? `تم تحديد الحد بـ **${n}** أعضاء` : 'تم إلغاء الحد')));
    }
  }
}
function modal(id, title, label, ph) {
  return new ModalBuilder().setCustomId(`v:modal:${id}`).setTitle(title).addComponents(
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('v').setLabel(label).setPlaceholder(ph).setStyle(TextInputStyle.Short).setRequired(true)),
  );
}

async function act(i, action) {
  const ctx = getCtx(i);
  if (!ctx) return respond(i, errP(NO_ROOM));
  const { ch, r, isOwner } = ctx;
  const everyone = i.guild.roles.everyone, edit = p => ch.permissionOverwrites.edit(everyone, p);
  // ديسكورد يعطي ٣ ثواني للرد، فنأجل قبل أي تعديل (النوافذ ما تتأجل)
  if (!['rename', 'limit'].includes(action)) await (fromPanel(i) ? i.deferReply({ flags: EPH }) : i.deferUpdate());
  // القفل والإخفاء لازم يشمل الرتب اللي عندها سماح صريح، وإلا ما يتأثرون
  const gate = async (perm, off) => {
    r.gated ||= {};
    if (off) {
      const ids = [...ch.permissionOverwrites.cache.values()]
        .filter(o => o.type === 0 && o.id !== everyone.id && o.allow.has(perm) && !i.guild.roles.cache.get(o.id)?.managed).map(o => o.id);
      r.gated[perm] = [...new Set([...(r.gated[perm] || []), ...ids])];
      await edit({ [perm]: false });
      for (const id of ids) await ch.permissionOverwrites.edit(id, { [perm]: false });
    } else {
      await edit({ [perm]: null });
      for (const id of r.gated[perm] || []) await ch.permissionOverwrites.edit(id, { [perm]: true }).catch(() => {});
      delete r.gated[perm];
    }
    db.save();
  };

  switch (action) {
    case 'lock': await gate('Connect', true); return respond(i, okP('تم قفل الروم'));
    case 'open': await gate('Connect', false); return respond(i, okP('تم فتح الروم'));
    case 'hide': await gate('ViewChannel', true); return respond(i, okP('تم إخفاء الروم'));
    case 'show': await gate('ViewChannel', false); return respond(i, okP('تم إظهار الروم'));
    case 'rename': await i.showModal(modal('rename', 'تغيير اسم الروم', 'الاسم الجديد', 'رومي')); return resetPanel(i);
    case 'limit': await i.showModal(modal('limit', 'تغيير الحد', 'عدد الأعضاء (0 = بدون حد)', '5')); return resetPanel(i);
    case 'region': return respond(i, sheet('تغيير المنطقة', menu('v:act:setregion', 'اختر منطقة الصوت', REGIONS.map(x => [x, x === 'auto' ? 'تلقائي' : x, 'منطقة الصوت', 'region']))));
    case 'ptt': {
      const on = ch.permissionOverwrites.cache.get(everyone.id)?.deny.has('UseVAD');
      await edit({ UseVAD: on ? null : false });
      return respond(i, okP(`اضغط للتحدث الحين **${on ? 'متوقف' : 'شغّال'}**`));
    }
    case 'trust': case 'untrust': case 'transfer':
      if (!isOwner) return respond(i, errP(ONLY_OWNER));
    // eslint-disable-next-line no-fallthrough
    case 'block': case 'unblock': case 'kick': case 'mutechat': case 'unmutechat': {
      const ph = { trust: 'اختر عضو لتوثيقه', untrust: 'اختر عضو لإلغاء توثيقه', transfer: 'اختر المالك الجديد', block: 'اختر عضو لحظره', unblock: 'اختر عضو لفك حظره', kick: 'اختر عضو لطرده', mutechat: 'اختر عضو لكتمه بالشات', unmutechat: 'اختر عضو لفك كتمه' }[action];
      return respond(i, sheet(ph, userPick(action, ph)));
    }
    case 'trusted': return respond(i, listP('الأعضاء الموثوقين', r.trusted));
    case 'blocked': return respond(i, listP('المحظورين', r.blocked));
    case 'chatopen': await gate('SendMessages', false); return respond(i, okP('تم فتح الشات للجميع'));
    case 'chatlock': await gate('SendMessages', true); return respond(i, okP('تم قفل الشات، الكتابة لك وللموثوقين فقط'));
    case 'autoclear': r.autoClear = !r.autoClear; db.save(); return respond(i, okP(`مسح الشات التلقائي الحين **${r.autoClear ? 'شغّال' : 'متوقف'}** (كل 10 دقايق)`));
    default:
      if (REGIONS.includes(action)) { await ch.setRTCRegion(action === 'auto' ? null : action).catch(() => {}); return respond(i, okP(`تم تغيير المنطقة إلى **${action}**`)); }
  }
}
const listP = (title, ids) => ui.msg(ui.box({ title, body: ids.length ? ids.map(x => `<@${x}>`).join('\n') : 'ما فيه أحد.' }));

async function pick(i, action, uid) {
  const ctx = getCtx(i);
  if (!ctx) return respond(i, errP(NO_ROOM));
  const { ch, r, isOwner } = ctx;
  if (['trust', 'untrust', 'transfer'].includes(action) && !isOwner) return respond(i, errP(ONLY_OWNER));
  if (uid === r.owner && action !== 'unmutechat') return respond(i, errP('ما تقدر تسوي هذا لمالك الروم.'));
  const m = await i.guild.members.fetch(uid).catch(() => null);
  if (!m || m.user.bot) return respond(i, errP('اختر عضو حقيقي.'));
  const po = ch.permissionOverwrites;
  const drop = a => { a.splice(0, a.length, ...a.filter(x => x !== uid)); };
  const AR = { trust: 'توثيق', untrust: 'إلغاء توثيق', block: 'حظر', unblock: 'فك حظر', kick: 'طرد', transfer: 'نقل ملكية', mutechat: 'كتم بالشات', unmutechat: 'فك كتم بالشات' };
  const log = () => roomLog(i.guild, 'trust', AR[action], 'trusted', [
    `**الإجراء:** ${AR[action]}`, `**الروم:** <#${ch.id}>`, `**المالك:** <@${r.owner}>`, `**العضو:** <@${uid}>`, `**بواسطة:** <@${i.user.id}>`, `**الوقت:** <t:${Math.floor(Date.now() / 1000)}:F>`,
  ], `Room ID: ${ch.id}`);

  switch (action) {
    case 'trust':
      await po.edit(uid, { ViewChannel: true, Connect: true, SendMessages: true });
      drop(r.blocked); if (!r.trusted.includes(uid)) r.trusted.push(uid);
      db.save(); log(); return respond(i, okP(`<@${uid}> صار يقدر يتحكم بروم معك`));
    case 'untrust': await po.delete(uid).catch(() => {}); drop(r.trusted); db.save(); log(); return respond(i, okP(`تم سحب صلاحية <@${uid}>`));
    case 'block':
      await po.edit(uid, { Connect: false }); drop(r.trusted); if (!r.blocked.includes(uid)) r.blocked.push(uid);
      if (m.voice.channelId === ch.id) await m.voice.disconnect().catch(() => {});
      db.save(); log(); return respond(i, okP(`تم حظر <@${uid}> من رومك`));
    case 'unblock': await po.delete(uid).catch(() => {}); drop(r.blocked); db.save(); log(); return respond(i, okP(`<@${uid}> يقدر يدخل مرة ثانية`));
    case 'kick':
      if (m.voice.channelId !== ch.id) return respond(i, errP('هذا العضو مو داخل رومك.'));
      await m.voice.disconnect().catch(() => {}); log(); return respond(i, okP(`تم فصل <@${uid}>`));
    case 'transfer': {
      if (m.voice.channelId !== ch.id) return respond(i, errP('المالك الجديد لازم يكون داخل الروم.'));
      const old = r.owner;
      await po.edit(uid, { ViewChannel: true, Connect: true, Speak: true, SendMessages: true });
      await po.edit(old, { ViewChannel: true, Connect: true, Speak: true, SendMessages: true });
      r.owner = uid; drop(r.trusted); if (!r.trusted.includes(old)) r.trusted.push(old);
      db.save(); log(); return respond(i, okP(`<@${uid}> الحين مالك الروم`));
    }
    case 'mutechat': await po.edit(uid, { SendMessages: false }); log(); return respond(i, okP(`<@${uid}> ما يقدر يكتب بشات الروم`));
    case 'unmutechat': await po.edit(uid, { SendMessages: null }); log(); return respond(i, okP(`<@${uid}> يقدر يكتب مرة ثانية`));
  }
}

module.exports = { start, onVoice, handle, panelPayload };
};

/* ================= sticky ================= */
$f.msglog = module => {
// لوق حذف رسالة / تعديل رسالة / حذف صورة (مع إظهار الصورة). يحتاج Message Content Intent عشان يشوف النص
const { AttachmentBuilder, AuditLogEvent } = require('discord.js');
const ui = $load('ui');
const { E } = $load('icons');
const { BRAND } = $load('config');
const { sendLog, target, isLogChannel } = $load('logsend');
const db = $load('db');

const cache = new Map();           // id -> {author, channelId, content, files:[{name,buf}], at}
let bytes = 0;
const MAXB = 60 * 1024 * 1024, MAXN = 4000;
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function trim() {
  while ((cache.size > MAXN || bytes > MAXB) && cache.size) {
    const [k, v] = cache.entries().next().value;
    bytes -= v.files.reduce((s, f) => s + f.buf.length, 0); cache.delete(k);
  }
}

async function onCreate(m) {
  if (!m.guildId || m.author?.bot || isLogChannel(m.guildId, m.channelId)) return;
  const entry = { author: { id: m.author.id, tag: m.author.username }, channelId: m.channelId, content: m.content || '', files: [], at: Date.now() };
  cache.set(m.id, entry);
  for (const a of [...m.attachments.values()].slice(0, 4)) {
    if (!a.contentType?.startsWith('image/') || a.size > 8 * 1024 * 1024) continue;
    try {
      const buf = Buffer.from(await (await fetch(a.url)).arrayBuffer());
      const ext = (a.name || 'img.png').split('.').pop().slice(0, 5);
      entry.files.push({ name: `img${entry.files.length}.${ext}`, buf }); bytes += buf.length;
    } catch { /* تجاهل */ }
  }
  trim();
}

const delCounts = new Map();
async function deleter(guild, authorId, channelId) {
  try {
    await new Promise(r => setTimeout(r, 1000));
    const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.MessageDelete, limit: 6 });
    // ديسكورد يجمع الحذف المتكرر في سجل واحد ويزيد العداد بس
    const e = logs.entries.find(x => {
      if (x.targetId !== authorId || x.extra?.channel?.id !== channelId) return false;
      const old = delCounts.get(x.id), count = x.extra.count;
      delCounts.set(x.id, count);
      return old === undefined ? Date.now() - x.createdTimestamp < 8000 : count > old;
    });
    return e?.executorId ? { id: e.executorId } : null;
  } catch { return null; }
}

async function onDelete(m) {
  if (!m.guildId || isLogChannel(m.guildId, m.channelId)) return;
  const e = cache.get(m.id);
  const author = e?.author || (m.author && !m.author.bot ? { id: m.author.id, tag: m.author.username } : null);
  if (!author) return;
  if (m.author?.bot) return;
  const guild = m.guild || (m.client.guilds.cache.get(m.guildId)); if (!guild) return;
  const content = e?.content ?? m.content ?? '';
  const files = e?.files || [];
  if (e) { bytes -= files.reduce((s, f) => s + f.buf.length, 0); cache.delete(m.id); }
  const by = await deleter(guild, author.id, m.channelId);
  const hasImg = files.length > 0;
  const key = hasImg && (await target(guild, 'msgimage')) ? 'msgimage' : 'msgdelete';
  const c = ui.box({
    title: `${E(hasImg ? 'image' : 'trash')} ${hasImg ? 'حذف صورة' : 'حذف رسالة'}`,
    body: [
      `**الكاتب:** <@${author.id}> (${author.tag}) \`${author.id}\``, `**الروم:** <#${m.channelId}>`, `**الحاذف:** ${by ? `<@${by.id}> \`${by.id}\`` : `الكاتب نفسه غالباً <@${author.id}> \`${author.id}\``}`,
      `**الوقت:** <t:${Math.floor(Date.now() / 1000)}:F>`,
      content ? `**المحتوى:**\n${cut(content, 1500)}` : (e ? '' : '**المحتوى:** غير متاح (الرسالة قديمة أو Message Content Intent مو مفعّل)'),
    ].filter(Boolean).join('\n'),
    images: files.map(f => `attachment://${f.name}`), footer: BRAND,
  });
  await sendLog(guild, key, ui.msg(c, { files: files.map(f => new AttachmentBuilder(f.buf, { name: f.name })) }));
}

async function onUpdate(o, n) {
  if (!n.guildId || n.author?.bot || isLogChannel(n.guildId, n.channelId)) return;
  const e = cache.get(n.id);
  const before = e?.content ?? o.content ?? '', after = n.content ?? '';
  if (before === after || (!before && !after)) return;
  if (e) e.content = after;
  const guild = n.guild || n.client.guilds.cache.get(n.guildId); if (!guild) return;
  const c = ui.box({
    title: `${E('rename')} تعديل رسالة`,
    body: [
      `**الكاتب:** <@${n.author?.id || e?.author.id}>`, `**الروم:** <#${n.channelId}> • [الرسالة](https://discord.com/channels/${n.guildId}/${n.channelId}/${n.id})`,
      `**قبل:**\n${before ? cut(before, 900) : '(غير متاح)'}`, `**بعد:**\n${cut(after, 900)}`,
    ].join('\n'),
    footer: BRAND,
  });
  await sendLog(guild, 'msgedit', ui.msg(c));
}

module.exports = { onCreate, onDelete, onUpdate };
};

/* ================= logs ================= */
$f.voicelogs = module => {
const { AttachmentBuilder, AuditLogEvent } = require('discord.js');
const ui = $load('ui');
const { E } = $load('icons');
const { roomCard } = $load('cards');
const { BRAND } = $load('config');
const { sendLog } = $load('logsend');

const TYPES = {
  join: { title: 'دخول عضو', icon: 'join', statusIcon: 'join' },
  leave: { title: 'خروج / فصل عضو', icon: 'leave', statusIcon: 'leave' },
  move: { title: 'نقل عضو', icon: 'move', statusIcon: 'move' },
  mute: { title: 'ميوت عضو', icon: 'mute', statusIcon: 'mute' },
  unmute: { title: 'فك ميوت', icon: 'unmute', statusIcon: 'unmute', cfg: 'mute' },
  deafen: { title: 'دفن عضو', icon: 'deaf', statusIcon: 'deaf' },
  undeafen: { title: 'فك دفن', icon: 'undeaf', statusIcon: 'undeaf', cfg: 'deafen' },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function auditBy(guild, type, { targetId, destId, keys } = {}) {
  await sleep(1200);
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 8 });
    const now = Date.now();
    const e = logs.entries.find(x => now - x.createdTimestamp < 6000
      && (!targetId || x.target?.id === targetId)
      && (!destId || x.extra?.channel?.id === destId)
      && (!keys || x.changes?.some(c => keys.includes(c.key))));
    return e?.executorId ? (e.executor || { id: e.executorId }) : null;
  } catch { return null; }
}

const snapshot = (channel, hid) => (channel ? [...channel.members.values()].map(m => ({
  name: m.displayName, avatar: m.displayAvatarURL({ extension: 'png', size: 64 }),
  muted: m.voice.mute || m.voice.selfMute, deafened: m.voice.deaf || m.voice.selfDeaf, highlight: m.id === hid,
})) : []);

async function emit(type, { guild, member, roomChannel, byUser, statusText, from, to }) {
  const t = TYPES[type];
  const png = await roomCard({
    name: roomChannel?.name || 'Unknown room', createdAt: roomChannel?.createdTimestamp || Date.now(),
    status: statusText, statusIcon: t.statusIcon, members: snapshot(roomChannel, member.id),
  });
  const lines = type === 'move'
    ? [`${E('leave')} **من:** ${from ? `<#${from.id}>` : '`unknown`'}`, `${E('join')} **إلى:** ${to ? `<#${to.id}>` : '`unknown`'}`]
    : [`${E('speaker')} **الروم:** ${roomChannel ? `<#${roomChannel.id}>` : '`unknown`'}`];
  const by = byUser || member.user;
  const c = ui.box({
    title: `${E(t.icon)} ${t.title}`,
    body: [`${E('trusted')} **العضو:** <@${member.id}> (${member.displayName})`, ...lines, `${E('shield')} **بواسطة:** <@${by.id}> \`${by.id}\``].join('\n'),
    image: 'attachment://card.png', footer: `${BRAND} • ${guild.name}`,
  });
  await sendLog(guild, t.cfg || type, ui.msg(c, { files: [new AttachmentBuilder(png, { name: 'card.png' })] }));
}

async function onVoice(o, n) {
  const guild = n.guild || o.guild, member = n.member || o.member;
  if (!member) return;

  if (o.channelId !== n.channelId) {
    if (!o.channelId) return emit('join', { guild, member, roomChannel: n.channel, statusText: `${member.displayName} دخل` });
    if (!n.channelId) {
      const by = await auditBy(guild, AuditLogEvent.MemberDisconnect);
      return emit('leave', { guild, member, roomChannel: o.channel, byUser: by, statusText: `${member.displayName} طلع من الروم` });
    }
    const by = await auditBy(guild, AuditLogEvent.MemberMove, { destId: n.channelId });
    await emit('move', { guild, member, roomChannel: n.channel, from: o.channel, to: n.channel, byUser: by, statusText: `${member.displayName} انتقل` });
    return;
  }

  const ch = n.channel; if (!ch) return;
  const server = async (type, keys, label, action, revert, active) => {
    const by = await auditBy(guild, AuditLogEvent.MemberUpdate, { targetId: member.id, keys });
    await emit(type, { guild, member, roomChannel: ch, byUser: by, statusText: `${label} بواسطة ${by?.username || member.displayName}` });
  };
  if (o.serverMute !== n.serverMute) return server(n.serverMute ? 'mute' : 'unmute', ['mute'], n.serverMute ? 'ميوت' : 'فك ميوت', 'Voice Mute', () => member.voice.setMute(false), n.serverMute);
  if (o.serverDeaf !== n.serverDeaf) return server(n.serverDeaf ? 'deafen' : 'undeafen', ['deaf'], n.serverDeaf ? 'دفن' : 'فك دفن', 'Voice Deafen', () => member.voice.setDeaf(false), n.serverDeaf);
  if (o.selfMute !== n.selfMute) return emit(n.selfMute ? 'mute' : 'unmute', { guild, member, roomChannel: ch, statusText: `${n.selfMute ? 'ميوت' : 'فك ميوت'} ذاتي` });
  if (o.selfDeaf !== n.selfDeaf) return emit(n.selfDeaf ? 'deafen' : 'undeafen', { guild, member, roomChannel: ch, statusText: `${n.selfDeaf ? 'دفن' : 'فك دفن'} ذاتي` });
}

module.exports = { onVoice };
};

/* ================= lockdown ================= */
