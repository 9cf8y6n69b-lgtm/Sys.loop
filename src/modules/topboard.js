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
const CATS = {
  points: { title: 'TOP 10 POINTS', list: g => xpList(g, u => (u.chat || 0) + (u.voice || 0)), fmt: v => String(v) },
  voice: { title: 'TOP 10 VOICE', list: g => xpList(g, u => u.voice || 0), fmt: dur },
  chat: { title: 'TOP 10 CHAT', list: g => xpList(g, u => u.chat || 0), fmt: v => `${v} XP` },
  streak: { title: 'TOP 10 STREAK', list: g => Object.entries(g.streak?.users || {}).map(([id, u]) => [id, u.count || 0]), fmt: v => `${v} يوم` },
};
const ranked = (g, cat) => CATS[cat].list(g).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
// ترتيب العضو وقيمته في كل قسم (زر تفاعلي)
const standing = (g, id) => Object.fromEntries(Object.entries(CATS).map(([k, c]) => {
  const l = ranked(g, k), i = l.findIndex(e => e[0] === id);
  return [k, i < 0 ? null : { rank: i + 1, value: c.fmt(l[i][1]) }];
}));

async function drawTop(guild, g, cat = 'points') {
  const C = CATS[cat], list = ranked(g, cat).slice(0, 10);
  const bg = await loadImage(fs.readFileSync(path.join(ASSETS, 'top-bg.png')));
  const W = 960, BH = Math.round(W * bg.height / bg.width), H = BH + 450;
  const c = createCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#0c0c0e'; x.fillRect(0, 0, W, H);
  x.drawImage(bg, 0, 0, W, BH);
  const box = (bx, by, w, h, r, fill) => { x.beginPath(); x.roundRect(bx, by, w, h, r); x.fillStyle = fill; x.fill(); };
  const write = (t, tx, ty, size, color = '#fff', align = 'left', max, font = 'TopBold') => {
    x.font = `${size}px ${font}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(t, tx, ty, max);
  };
  write(C.title, W / 2, BH + 34, 34, '#fff', 'center');
  const people = await Promise.all(list.map(async ([id]) => {
    const m = await guild.members.fetch(id).catch(() => null);
    const u = m?.user || await guild.client.users.fetch(id).catch(() => null);
    const res = u && await fetch(u.displayAvatarURL({ extension: 'png', forceStatic: true, size: 64 })).catch(() => null);
    const img = res?.ok ? await loadImage(Buffer.from(await res.arrayBuffer())).catch(() => null) : null;
    return { name: clean(m?.displayName || u?.username), img };
  }));
  for (let i = 0; i < 10; i++) {
    const px = 20 + Math.floor(i / 5) * 470, y = BH + 70 + (i % 5) * 74, e = list[i];
    box(px, y, 450, 64, 16, '#1c1c21');
    write(`#${i + 1}`, px + 16, y + 33, 24, ['#f5c242', '#d5dbe4', '#e58a3c'][i] || '#8b8f99');
    if (!e) { write('—', px + 140, y + 33, 22, '#666'); continue; }
    const a = people[i];
    x.save(); x.beginPath(); x.arc(px + 96, y + 32, 24, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#4e5058'; x.fillRect(px + 72, y + 8, 48, 48);
    if (a.img) x.drawImage(a.img, px + 72, y + 8, 48, 48);
    x.restore();
    write(a.name, px + 132, y + 33, 22, '#fff', 'left', 190, 'Top');
    write(C.fmt(e[1]), px + 434, y + 33, 22, '#c9c9d0', 'right', 105);
  }
  return c.toBuffer('image/png');
}
module.exports = { drawTop, standing, CATS };
