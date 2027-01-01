// التوب والستريك (بفكرة Teem Leo)
const db = require('../db');
const { card, row, btn, eph, send, findChannel, usage, UserError, isHigh } = require('../utils');

const DAY = 864e5, FREE_EVERY = 30 * DAY;
const day = (off = 0) => new Date(Date.now() + 3 * 36e5 + off * DAY).toISOString().slice(0, 10); // توقيت السعودية
const store = g => (g.streak ||= { channel: null, users: {} });
const userOf = (g, id) => (store(g).users[id] ||= { count: 0, best: 0, last: null, lost: null, freeAt: 0, reminded: null });
const { drawTop, standing } = require('./topboard');
const { AttachmentBuilder } = require('discord.js');
const TABS = [['streak', 'ستريك'], ['voice', 'فويس'], ['chat', 'شات'], ['points', 'نقاط']];
const topRow = () => row(...TABS.map(([k, label]) => btn(`st:top:${k}`, label)), btn('st:top:me', 'تفاعلي'));
const topFile = async (guild, g, cat, note) => ({ files: [new AttachmentBuilder(await drawTop(guild, g, cat, note), { name: 'top.png' })], components: [topRow()], attachments: [] });
// تحديث صورة التوب كل دقيقتين
async function refresh(client) {
  for (const guild of client.guilds.cache.values()) {
    const g = db.guild(guild.id), t = g.topMsg; if (!t) continue;
    try { await (await guild.channels.cache.get(t.c).messages.fetch(t.m)).edit(await topFile(guild, g, t.cat)); }
    catch (e) {
      if (e.code === 10008 || !guild.channels.cache.has(t.c)) { delete g.topMsg; db.save(); } // الرسالة انحذفت
      else console.error('[top]', e.message);
    }
  }
}
// ينكسر الستريك إذا فات يوم كامل
function expire(u) {
  if (u.count && u.last < day(-1)) { u.lost = { count: u.count, until: Date.now() + DAY }; u.count = 0; return true; }
  return false;
}
const restoreRow = id => row(btn(`st:restore:${id}`, 'استرجاع الستريك', 'heart'));

const commands = [
  { name: 'top', aliases: ['توب'], category: 'info', public: true, async run({ msg, g }) {
    let sent;
    try {
      const file = await topFile(msg.guild, g); delete file.attachments;
      sent = await msg.channel.send(file);
    } catch (e) { console.error('[top]', e); throw new UserError('ما قدرت أرسل التوب: ' + e.message); }
    // الصورة اللي تتحدث تلقائي هي اللي يرسلها الإداري
    if (isHigh(msg.member, g) || msg.member.permissions.has('Administrator')) { g.topMsg = { c: sent.channelId, m: sent.id }; db.save(); msg.delete?.().catch(() => {}); }
    return { silent: true };
  } },
  { name: 'streak', aliases: ['ستريك'], category: 'info', public: true, async run({ msg, g }) {
    const u = userOf(g, msg.author.id); expire(u); db.save();
    await send(msg, `ستريكك **${u.count}** يوم • أطول ستريك **${u.best}**`); return { silent: true };
  } },
  { name: 'setstreak', aliases: ['روم-الستريك'], category: 'settings', async run({ msg, args, g }) {
    if (args[0] === 'off') store(g).channel = null;
    else { const c = require('../utils').pickChannel(msg.guild, args, msg.channel); if (!c) throw usage(g, 'setstreak <#روم|off>'); store(g).channel = c.id; }
    db.save();
  } },
];

async function hit(msg) {
  const g = db.guild(msg.guildId);
  if (store(g).channel !== msg.channelId) return;
  const u = userOf(g, msg.author.id);
  if (u.last === day() && u.count) return;
  expire(u);
  u.count++; u.last = day(); u.best = Math.max(u.best, u.count); db.save();
  const lost = u.lost && u.lost.until > Date.now() && Date.now() - u.freeAt > FREE_EVERY;
  await msg.reply(card(`ستريكك **${u.count}** يوم${lost ? `\nانكسر ستريك **${u.lost.count}** يوم، تقدر تسترجعه خلال ٢٤ ساعة.` : ''}`,
    { rows: lost ? [restoreRow(msg.author.id)] : [] })).catch(() => {});
}

// كل ساعة: كسر المنتهي، وتذكير الساعة ٩ مساءً
async function tick(client) {
  const nine = new Date(Date.now() + 3 * 36e5).getUTCHours() === 21;
  for (const guild of client.guilds.cache.values()) {
    const g = db.guild(guild.id), s = store(g); if (!s.channel) continue;
    for (const [id, u] of Object.entries(s.users)) {
      if (expire(u)) db.save();
      else if (nine && u.count && u.last === day(-1) && u.reminded !== day()) {
        u.reminded = day(); db.save();
        const user = await client.users.fetch(id).catch(() => null);
        await user?.send(card(`ستريكك **${u.count}** يوم ينتهي بعد ٣ ساعات! أرسل رسالة في <#${s.channel}>`)).catch(() => {});
      }
    }
  }
}

function init(client) {
  client.on('messageCreate', m => { if (m.guild && !m.author.bot) hit(m).catch(e => console.error('[streak]', e)); });
  setInterval(() => refresh(client).catch(e => console.error('[top]', e)), 120000).unref();
  setInterval(() => tick(client).catch(e => console.error('[streak]', e)), 36e5).unref();
}

async function interaction(i) {
  const id = i.customId || '';
  if (id.startsWith('st:top:')) {
    const cat = id.split(':')[2], g = db.guild(i.guildId);
    if (cat === 'me') {
      const s = standing(g, i.user.id);
      await i.reply(eph('### ترتيبك\n' + TABS.map(([k, label]) => `${label}: ${s[k] ? `**#${s[k].rank}** — ${s[k].value}` : 'ما عندك نشاط للحين'}`).join('\n')));
      return true;
    }
    if (!TABS.some(([k]) => k === cat)) return true;
    await i.deferReply({ flags: 64 });
    await i.editReply({ files: (await topFile(i.guild, g, cat, '')).files });
    return true;
  }
  if (!id.startsWith('st:restore:')) return false;
  if (i.user.id !== id.split(':')[2]) { await i.reply(eph('هذا الزر مو لك.')); return true; }
  const u = userOf(db.guild(i.guildId), i.user.id);
  if (!u.lost || u.lost.until < Date.now() || Date.now() - u.freeAt < FREE_EVERY) { await i.reply(eph('ما فيه ستريك تقدر تسترجعه.')); return true; }
  u.count += u.lost.count; u.best = Math.max(u.best, u.count); u.freeAt = Date.now(); u.lost = null; db.save();
  await i.update(card(`تم استرجاع ستريكك: **${u.count}** يوم`)); return true;
}
module.exports = { commands, init, interaction };
