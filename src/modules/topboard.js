// رسم صورة التوب: فويس / شات / ستريك / نقاط
const fs = require('fs'), path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const { ASSETS } = require('../utils');
const FONTS = path.join(ASSETS, '..', 'fonts');
GlobalFonts.registerFromPath(path.join(FONTS, 'DejaVuSans.ttf'), 'Top');
GlobalFonts.registerFromPath(path.join(FONTS, 'DejaVuSans-Bold.ttf'), 'TopBold');

const clean = s => String(s || '').normalize('NFKC').replace(/[^\u0020-\u024F\u0600-\u06FF]/g, '').trim() || 'User';
const dur = xp => { const m = Math.round(xp / 10); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
const xpList = (g, f) => Object.entries(g.xp).map(([id, u]) => [id, f(u)]);
// كل قسم: عنوان + ٣ أعمدة (الأول هو اللي يترتب عليه)
const chat = u => u.chat || 0, voice = u => u.voice || 0, pts = u => chat(u) + voice(u);
const S = (g, id) => g.streak?.users?.[id] || { count: 0, best: 0 };
const X = (g, id) => g.xp[id] || {};
const CATS = {
  points: { title: 'TOP 10 POINTS', sub: 'Points Leaderboard', cols: ['POINTS', 'STREAK', 'VOICE'], list: g => xpList(g, pts), fmt: v => String(v),
    stats: (g, id) => [pts(X(g, id)), `${S(g, id).count}d`, dur(voice(X(g, id)))] },
  voice: { title: 'TOP 10 VOICE', sub: 'Voice Activity Leaderboard', cols: ['VOICE TIME', 'CHAT XP', 'POINTS'], list: g => xpList(g, voice), fmt: dur,
    stats: (g, id) => [dur(voice(X(g, id))), chat(X(g, id)), pts(X(g, id))] },
  chat: { title: 'TOP 10 CHAT', sub: 'Chat Activity Leaderboard', cols: ['CHAT XP', 'POINTS', 'VOICE'], list: g => xpList(g, chat), fmt: v => `${v} XP`,
    stats: (g, id) => [chat(X(g, id)), pts(X(g, id)), dur(voice(X(g, id)))] },
  streak: { title: 'TOP 10 STREAK', sub: 'Streak Leaderboard', cols: ['STREAK', 'BEST', 'POINTS'], list: g => Object.entries(g.streak?.users || {}).map(([id, u]) => [id, u.count || 0]), fmt: v => `${v} يوم`,
    stats: (g, id) => [`${S(g, id).count} days`, `${S(g, id).best} days`, pts(X(g, id))] },
};
const ranked = (g, cat) => CATS[cat].list(g).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
// ترتيب العضو وقيمته في كل قسم (زر تفاعلي)
const standing = (g, id) => Object.fromEntries(Object.entries(CATS).map(([k, c]) => {
  const l = ranked(g, k), i = l.findIndex(e => e[0] === id);
  return [k, i < 0 ? null : { rank: i + 1, value: c.fmt(l[i][1]) }];
}));

const GOLD = '#f2d58b', MUTED = '#b9c6d8';
const PODIUM = [['#f5c242', '#e7b73a', '#2b1d00'], ['#d5dbe4', '#cfd6e0', '#1d2633'], ['#e58a3c', '#d9792c', '#2b1500']];

async function drawTop(guild, g, cat = 'points', note = 'Updates every 2 min') {
  const C = CATS[cat], list = ranked(g, cat).slice(0, 10), best = list[0]?.[1] || 1;
  // لو صورة الخلفية الجديدة ما انتقلت نستخدم القديمة بدل ما يطيح الأمر
  const file = ['top-bg.png', 'loop-bg.png'].map(f => path.join(ASSETS, f)).find(f => fs.existsSync(f));
  const bg = await loadImage(fs.readFileSync(file));
  const rows = await Promise.all(list.map(async ([id, v]) => {
    const m = await guild.members.fetch(id).catch(() => null);
    const u = m?.user || await guild.client.users.fetch(id).catch(() => null);
    const res = u && await fetch(u.displayAvatarURL({ extension: 'png', forceStatic: true, size: 128 })).catch(() => null);
    const img = res?.ok ? await loadImage(Buffer.from(await res.arrayBuffer())).catch(() => null) : null;
    return { name: clean(m?.displayName || u?.username), img, pct: Math.max(1, Math.round(v / best * 100)), stats: C.stats(g, id).map(String) };
  }));

  const W = 900, H = 700, c = createCanvas(W, H), x = c.getContext('2d');
  const k = Math.max(W / bg.width, H / bg.height);
  x.drawImage(bg, (W - bg.width * k) / 2, (H - bg.height * k) / 2, bg.width * k, bg.height * k);
  x.fillStyle = 'rgba(8,8,10,.6)'; x.fillRect(0, 0, W, H);

  const box = (bx, by, w, h, r, fill, line) => {
    x.beginPath(); x.roundRect(bx, by, w, h, r);
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (line) { x.strokeStyle = line; x.lineWidth = 1.5; x.stroke(); }
  };
  const write = (t, tx, ty, size, color = '#fff', align = 'left', max, font = 'TopBold') => {
    x.font = `${size}px ${font}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(String(t), tx, ty, max);
  };
  const dot = (cx, cy, r, color) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = color; x.fill(); };
  const avatar = (img, cx, cy, r) => {
    x.save(); dot(cx, cy, r, '#4e5058'); x.clip();
    if (img) x.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    x.restore();
  };

  write(C.title, W / 2, 46, 40, GOLD, 'center');
  x.fillStyle = 'rgba(242,213,139,.35)'; x.fillRect(W / 2 - 250, 75, 234, 1.5); x.fillRect(W / 2 + 16, 75, 234, 1.5);
  dot(W / 2, 76, 4, GOLD);
  write(`${C.sub} • Loop`, W / 2, 98, 15, MUTED, 'center', 600, 'Top');
  write(note, W - 22, 24, 12, MUTED, 'right', 200, 'Top');

  // منصة أول ثلاثة
  const cw = 272, y0 = 116, ch = 228;
  for (let n = 0; n < 3; n++) {
    const r = rows[n], px = 22 + n * (cw + 20), [pill, ring, ink] = PODIUM[n], cx = px + cw / 2;
    box(px, y0, cw, ch, 18, 'rgba(20,20,24,.55)', n === 0 ? 'rgba(231,183,58,.7)' : 'rgba(180,200,225,.28)');
    if (!r) continue;
    box(px + 12, y0 + 12, 44, 24, 12, pill);
    write(`#${n + 1}`, px + 34, y0 + 25, 14, ink, 'center');
    if (n === 0) { // تاج
      const tx = px + cw - 42, ty = y0 + 14;
      x.beginPath(); x.moveTo(tx, ty + 18); x.lineTo(tx, ty + 2); x.lineTo(tx + 7, ty + 9); x.lineTo(tx + 13, ty); x.lineTo(tx + 19, ty + 9); x.lineTo(tx + 26, ty + 2); x.lineTo(tx + 26, ty + 18); x.closePath();
      x.strokeStyle = GOLD; x.lineWidth = 2.5; x.stroke();
    } else write(`${r.pct}% of #1`, px + cw - 14, y0 + 25, 13, MUTED, 'right', 100, 'Top');
    avatar(r.img, cx, y0 + 82, 42);
    x.beginPath(); x.arc(cx, y0 + 82, 44, 0, Math.PI * 2); x.strokeStyle = ring; x.lineWidth = 4; x.stroke();
    write(r.name, cx, y0 + 148, 20, '#fff', 'center', cw - 30);
    box(px + 12, y0 + ch - 48, cw - 24, 38, 10, 'rgba(255,255,255,.07)');
    const sw = (cw - 24) / 3;
    r.stats.forEach((v, j) => {
      const sx = px + 12 + sw * j + sw / 2;
      write(v, sx, y0 + ch - 35, 13, j === 0 ? GOLD : '#e6eefb', 'center', sw - 8);
      write(C.cols[j], sx, y0 + ch - 19, 9, '#8fa3bd', 'center', sw - 6, 'Top');
    });
  }

  // الجدول (٤ - ١٠)
  const CX = [400, 516, 624], ty = y0 + ch + 14;
  box(22, ty, W - 44, 26, 10, 'rgba(20,20,24,.65)');
  write('RANK', 44, ty + 14, 11, '#8fa3bd'); write('MEMBER', 100, ty + 14, 11, '#8fa3bd');
  C.cols.forEach((t, j) => write(t, CX[j], ty + 14, 11, '#8fa3bd'));
  write('OF #1', W - 44, ty + 14, 11, '#8fa3bd', 'right');
  for (let n = 3; n < 10; n++) {
    const r = rows[n], y = ty + 34 + (n - 3) * 42;
    box(22, y, W - 44, 36, 12, 'rgba(20,20,24,.55)', 'rgba(180,200,225,.14)');
    write(String(n + 1).padStart(2, '0'), 44, y + 19, 15, '#9fb3cc');
    if (!r) { write('—', 122, y + 19, 15, '#4e5d73'); continue; }
    avatar(r.img, 100, y + 18, 13);
    write(r.name, 122, y + 19, 15, '#fff', 'left', 250);
    r.stats.forEach((v, j) => write(v, CX[j], y + 19, 14, j === 0 ? GOLD : '#dbe6f5', 'left', 104, j === 0 ? 'TopBold' : 'Top'));
    write(`${r.pct}%`, 846, y + 12, 13, '#dbe6f5', 'right');
    box(746, y + 22, 100, 5, 2.5, 'rgba(255,255,255,.14)');
    box(746, y + 22, Math.max(5, r.pct), 5, 2.5, GOLD);
  }
  return c.toBuffer('image/png');
}
module.exports = { drawTop, standing, CATS };
