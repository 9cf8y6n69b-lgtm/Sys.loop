const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const fs = require('fs'), path = require('path');
const { AttachmentBuilder, StringSelectMenuBuilder, MessageFlags } = require('discord.js');
const db = require('../db');
const { card, row, eph, UserError, findChannel } = require('../utils');

const ASSETS = path.join(__dirname, '..', '..', 'assets');
const MAX = 24; // القائمة تشيل 25 خيار مع إزالة اللون
// يدور الرتب المسماة بأرقام
const colorRoles = guild => Array.from({ length: MAX }, (_, i) => {
  const role = guild.roles.cache.find(r => r.name.trim() === String(i + 1));
  return role && { n: i + 1, role };
}).filter(Boolean);

// خلفية الألوان والمربعات فوقها، 11 بكل صف
GlobalFonts.registerFromPath(path.join(ASSETS, 'colors-font.ttf'), 'Colors');
async function drawImage(list) {
  const bg = await loadImage(fs.readFileSync(path.join(ASSETS, 'colors-bg.png')));
  const c = createCanvas(bg.width, bg.height), x = c.getContext('2d');
  x.drawImage(bg, 0, 0);
  const per = 11, size = 62, gapX = 18, gapY = 28, left = 111, rows = Math.ceil(list.length / per);
  // صفين: نفس مكان التصميم، ثلاث صفوف: نوسطها عشان ما تطلع برا الصورة
  const top = rows <= 2 ? 96 : (bg.height - rows * size - (rows - 1) * gapY) / 2;
  list.forEach((e, i) => {
    const px = left + (i % per) * (size + gapX), py = top + Math.floor(i / per) * (size + gapY);
    const hex = `#${(e.role.color || 0x99aab5).toString(16).padStart(6, '0')}`;
    x.beginPath(); x.roundRect(px, py, size, size, 14); x.fillStyle = hex; x.fill();
    x.lineWidth = 2.5; x.strokeStyle = '#111'; x.stroke();
    x.font = '32px Colors'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 4; x.lineJoin = 'round'; x.strokeText(String(e.n), px + size / 2, py + size / 2 + 1);
    x.fillStyle = '#fff'; x.fillText(String(e.n), px + size / 2, py + size / 2 + 1);
  });
  return new AttachmentBuilder(c.toBuffer('image/png'), { name: 'colors.png' });
}

const commands = [{
  name: 'colors', aliases: ['الوان', 'ألوان'], category: 'auto',
  async run({ msg }) {
    const list = colorRoles(msg.guild);
    if (!list.length) throw new UserError('ما لقيت رتب بأسماء أرقام (1، 2، 3...). سو الرتب وسمها بالأرقام وحط لكل وحدة لونها.');
    const sel = new StringSelectMenuBuilder().setCustomId('col:pick').setPlaceholder(`choose from ${list[0].n} to ${list.at(-1).n}`)
      .addOptions(...list.map(e => ({ label: String(e.n), value: String(e.n) })), { label: 'إزالة لوني', value: 'none' });
    await msg.channel.send({ files: [await drawImage(list)], components: [row(sel)] });
    msg.delete().catch(() => {}); return { silent: true };
  },
}];

async function interaction(i) {
  if (!i.isStringSelectMenu() || i.customId !== 'col:pick') return false;
  const v = i.values[0], all = colorRoles(i.guild).map(e => e.role);
  const target = v === 'none' ? null : all.find(r => r.name.trim() === v);
  if (v !== 'none' && !target) return i.reply(eph('هذا اللون ما عاد موجود.')), true;
  try {
    const rem = i.member.roles.cache.filter(r => all.some(a => a.id === r.id) && r.id !== target?.id);
    if (rem.size) await i.member.roles.remove(rem);
    if (target && !i.member.roles.cache.has(target.id)) await i.member.roles.add(target);
    await i.reply(eph(target ? `تم تغيير لونك إلى <@&${target.id}>` : 'تم إزالة لونك.'));
  } catch { await i.reply(eph('ما قدرت أعدل رتبتك، تأكد أن رتبة البوت فوق رتب الألوان.')); }
  return true;
}
module.exports = { commands, interaction };
