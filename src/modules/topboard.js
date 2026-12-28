// رسم صورة التوب: فويس / شات / ستريك / نقاط
const fs = require('fs'), path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const { ASSETS } = require('../utils');
const FONTS = path.join(ASSETS, '..', 'fonts');
GlobalFonts.registerFromPath(path.join(FONTS, 'DejaVuSans.ttf'), 'Top');
GlobalFonts.registerFromPath(path.join(FONTS, 'DejaVuSans-Bold.ttf'), 'TopBold');

const clean = s => String(s || '').normalize('NFKC').replace(/[^\u0020-\u024F\u0600-\u06FF]/g, '').trim() || 'User';
const rank = entries => entries.filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
const dur = xp => { const m = Math.round(xp / 10); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

async function drawTop(guild, g) {
  const xp = Object.entries(g.xp);
  const panels = [
    ['فويس', rank(xp.map(([id, u]) => [id, u.voice || 0])), dur],
    ['شات', rank(xp.map(([id, u]) => [id, u.chat || 0])), v => `${v} XP`],
    ['ستريك', rank(Object.entries(g.streak?.users || {}).map(([id, u]) => [id, u.count || 0])), v => `${v} يوم`],
    ['نقاط', rank(xp.map(([id, u]) => [id, (u.chat || 0) + (u.voice || 0)])), v => String(v)],
  ];
  const W = 1200, H = 860, c = createCanvas(W, H), x = c.getContext('2d');
  const bg = await loadImage(fs.readFileSync(path.join(ASSETS, 'loop-bg.png')));
  const k = Math.max(W / bg.width, H / bg.height);
  x.drawImage(bg, (W - bg.width * k) / 2, (H - bg.height * k) / 2, bg.width * k, bg.height * k);
  x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 0, W, H);
  const box = (bx, by, w, h, r, fill) => { x.beginPath(); x.roundRect(bx, by, w, h, r); x.fillStyle = fill; x.fill(); };
  const write = (t, tx, ty, size, color = '#fff', align = 'left', max, font = 'TopBold') => {
    x.font = `${size}px ${font}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(t, tx, ty, max);
  };
  write('LOOP TOP', W / 2, 46, 44, '#fff', 'center');
  const avatars = new Map();
  for (const id of new Set(panels.flatMap(p => p[1].map(e => e[0])))) {
    const m = await guild.members.fetch(id).catch(() => null);
    const u = m?.user || await guild.client.users.fetch(id).catch(() => null);
    const res = u && await fetch(u.displayAvatarURL({ extension: 'png', forceStatic: true, size: 64 })).catch(() => null);
    const img = res?.ok ? await loadImage(Buffer.from(await res.arrayBuffer())).catch(() => null) : null;
    avatars.set(id, { name: clean(m?.displayName || u?.username), img });
  }
  for (const [n, [title, list, fmt]] of panels.entries()) {
    const px = 30 + (n % 2) * 580, py = 92 + Math.floor(n / 2) * 378;
    box(px, py, 560, 362, 24, 'rgba(20,20,24,.82)');
    write(title, px + 280, py + 34, 30, '#fff', 'center');
    for (let i = 0; i < 5; i++) {
      const y = py + 66 + i * 58, e = list[i];
      box(px + 16, y, 528, 50, 14, 'rgba(255,255,255,.07)');
      write(`#${i + 1}`, px + 34, y + 26, 22, ['#f5c242', '#d5dbe4', '#e58a3c'][i] || '#8b8f99');
      if (!e) { write('—', px + 140, y + 26, 22, '#666'); continue; }
      const a = avatars.get(e[0]);
      x.save(); x.beginPath(); x.arc(px + 108, y + 25, 19, 0, Math.PI * 2); x.clip();
      x.fillStyle = '#4e5058'; x.fillRect(px + 89, y + 6, 38, 38);
      if (a.img) x.drawImage(a.img, px + 89, y + 6, 38, 38);
      x.restore();
      write(a.name, px + 140, y + 26, 22, '#fff', 'left', 240, 'Top');
      write(fmt(e[1]), px + 526, y + 26, 22, '#c9c9d0', 'right', 140);
    }
  }
  return c.toBuffer('image/png');
}
module.exports = { drawTop };
