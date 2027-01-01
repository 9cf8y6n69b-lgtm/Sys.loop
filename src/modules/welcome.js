const path = require('path'), fs = require('fs');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { AttachmentBuilder } = require('discord.js');
const db = require('../db');
const { card, usage, UserError, findChannel, pickChannel, findRole, send } = require('../utils');

const invites = new Map(); // guildId -> Map(code -> {uses, max, by})
const gone = new Map();    // دعوات انحذفت للتو (دعوة الاستخدام الواحد تنحذف مع دخول العضو)
const queue = new Map();   // دخول عدة أعضاء بنفس اللحظة
const info = i => ({ uses: i.uses || 0, max: i.maxUses || 0, by: i.inviterId });
async function snapshot(guild) {
  const prev = invites.get(guild.id)?.get('vanity');
  const list = await guild.invites.fetch({ cache: false });
  const map = new Map(list.map(i => [i.code, info(i)]));
  if (guild.vanityURLCode) {
    const v = await guild.fetchVanityData().catch(() => null);
    // لو فشل الجلب نخلي آخر عدد معروف، عشان ما ينحسب الدخول التالي على الرابط المخصص بالغلط
    if (v) map.set('vanity', { uses: v.uses, max: 0, by: 'vanity' });
    else if (prev) map.set('vanity', prev);
  }
  return map;
}
async function cacheInvites(guild) {
  try { invites.set(guild.id, await snapshot(guild)); }
  catch (e) { console.error('[invites] تأكد من صلاحية Manage Server:', e.message); }
}
async function detect(guild, retry = true) {
  try {
    const old = invites.get(guild.id), cur = await snapshot(guild);
    if (!old) { invites.set(guild.id, cur); return null; }
    // الدعوات الشخصية أولاً
    for (const [code, i] of cur) if (code !== 'vanity' && i.uses > (old.get(code)?.uses || 0)) { invites.set(guild.id, cur); return i.by || null; }
    const lost = [...old, ...(gone.get(guild.id) || [])]
      .find(([code, i]) => code !== 'vanity' && !cur.has(code) && i.max && i.uses === i.max - 1);
    if (lost) { invites.set(guild.id, cur); gone.delete(guild.id); return lost[1].by || null; }
    // ديسكورد أحياناً يتأخر بتحديث العداد: نعيد المحاولة مرة
    if (retry) { await new Promise(r => setTimeout(r, 2000)); return detect(guild, false); }
    invites.set(guild.id, cur);
    // الرابط المخصص فقط اذا زاد عداده فعلاً
    return old.has('vanity') && cur.get('vanity')?.uses > old.get('vanity').uses ? 'vanity' : null;
  } catch (e) { console.error('[invites]', e.message); return null; }
}
function findInviter(guild) {
  const p = (queue.get(guild.id) || Promise.resolve()).then(() => detect(guild));
  queue.set(guild.id, p);
  return p;
}
async function makeImage(user, pos) {
  const bg = await loadImage(fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'welcome.png')));
  const c = createCanvas(bg.width, bg.height), x = c.getContext('2d');
  x.drawImage(bg, 0, 0);
  const res = await fetch(user.displayAvatarURL({ extension: 'png', forceStatic: true, size: 512 }));
  if (!res.ok) throw new Error('avatar http ' + res.status);
  const av = await loadImage(Buffer.from(await res.arrayBuffer())), r = pos.size / 2;
  x.save(); x.beginPath(); x.arc(pos.x, pos.y, r, 0, Math.PI * 2); x.clip();
  x.drawImage(av, pos.x - r, pos.y - r, pos.size, pos.size); x.restore();
  return new AttachmentBuilder(c.toBuffer('image/png'), { name: 'welcome.png' });
}
// رسالة عادية: نص + صورة مرفقة (بدون ايمبيد)
async function sendWelcome(member, by, report = false) {
  const g = db.guild(member.guild.id), ch = member.guild.channels.cache.get(g.welcome.channel);
  if (!ch) { if (report) throw new UserError('روم الترحيب غير موجود.'); return; }
  let file = null;
  try { file = await makeImage(member.user, g.welcome.pos); }
  catch (e) { console.error('[welcome] فشل رسم الصورة:', e); if (report) throw new UserError('فشل رسم الصورة: ' + e.message); }
  const who = by === 'vanity' ? 'رابط السيرفر المخصص' : by ? `<@${by}>` : 'غير معروف';
  const text = `**hey : <@${member.id}>\nby : ${who}\nWelcome server ${member.guild.name}**`;
  await ch.send({ content: text, files: file ? [file] : [], allowedMentions: { users: [...new Set([member.id, ...(/^\d+$/.test(by || '') ? [by] : [])])] } })
    .catch(e => { console.error('[welcome] فشل الإرسال:', e); if (report) throw new UserError('ما قدرت أرسل في روم الترحيب: ' + e.message); });
}
const roleOk = (guild, id) => { const r = guild.roles.cache.get(id); return r && !r.managed && r.position < guild.members.me.roles.highest.position; };

const commands = [
  { name: 'setwelcome', aliases: ['ترحيب'], category: 'settings', async run({ msg, args, g }) {
    if (args[0] === 'off') g.welcome.channel = null;
    else { const c = pickChannel(msg.guild, args, msg.channel); if (!c) throw usage(g, 'setwelcome [#روم|off]'); g.welcome.channel = c.id; }
    db.save();
  } },
  { name: 'welcomepos', aliases: ['مكان-الصورة'], category: 'settings', async run({ args, g }) {
    const [x, y, s] = args.map(Number);
    if (![x, y, s].every(n => n > 0)) throw usage(g, 'welcomepos <x المركز> <y المركز> <القطر>   (الصورة 1000×606)');
    g.welcome.pos = { x, y, size: s }; db.save();
  } },
  { name: 'testwelcome', aliases: ['تجربة-ترحيب'], category: 'settings', async run({ msg, g }) {
    if (!g.welcome.channel) throw new UserError('حدد روم الترحيب أول.');
    await sendWelcome(msg.member, msg.author.id, true);
  } },
  { name: 'welcomedm', aliases: ['خاص-الدخول'], category: 'settings', async run({ args, g }) {
    if (!args.length) throw usage(g, 'welcomedm <النص|off>   (المتغيرات: {user} {server})');
    g.welcome.dm = args[0] === 'off' ? '' : args.join(' '); db.save();
  } },
  { name: 'autorole', aliases: ['رتبة-تلقائية'], category: 'settings', async run({ msg, args, g }) {
    const r = findRole(msg.guild, args.join(' ')); if (!r) throw usage(g, 'autorole <الرتبة>   (مرة تضيف ومرة تحذف)');
    const a = g.welcome.autoroles, i = a.indexOf(r.id); i < 0 ? a.push(r.id) : a.splice(i, 1); db.save();
  } },
];

function init(client) {
  client.on(require('discord.js').Events.ClientReady, () => client.guilds.cache.forEach(cacheInvites));
  client.on('inviteCreate', i => i.guild && invites.get(i.guild.id)?.set(i.code, info(i)));
  client.on('inviteDelete', i => {
    const id = i.guild?.id, old = invites.get(id)?.get(i.code);
    if (!old) return;
    if (!gone.has(id)) gone.set(id, new Map());
    gone.get(id).set(i.code, old);
    setTimeout(() => gone.get(id)?.delete(i.code), 10000);
  });
  client.on('guildCreate', cacheInvites);

  client.on('guildMemberAdd', async m => {
    const g = db.guild(m.guild.id); if (m.user.bot) return;
    // نحسب الداعي أول (حتى للي بيتبند) عشان عداد الدعوات يبقى صحيح
    const inviter = await findInviter(m.guild);
    if (await require('./leavepunish').onJoin(m)) return; // تبند
    const add = g.welcome.autoroles.filter(id => roleOk(m.guild, id));
    if (add.length) await m.roles.add(add).catch(() => {});
    if (g.welcome.dm) m.send(card(g.welcome.dm.replace(/{user}/g, `<@${m.id}>`).replace(/{server}/g, m.guild.name))).catch(() => {});
    sendWelcome(m, inviter);
  });
}
module.exports = { commands, init };
