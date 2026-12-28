const { StringSelectMenuBuilder } = require('discord.js');
const { ask, busy } = require('../ask');
const db = require('../db');
const { card, row, btn, eph, emo, UserError, usage, idOf, getMember, findRole, findChannel, v2, send } = require('../utils');

const ownerRole = (g, uid) => g.custom.map[uid];
function panel(role) {
  const sel = new StringSelectMenuBuilder().setCustomId(`cr:menu:${role.id}`).setPlaceholder('تحكم في رتبتك').addOptions(
    { label: 'تعديل اسم الرتبة', value: 'name' }, { label: 'لون الرتبة', value: 'color' }, { label: 'إضافة ايموجي للرتبة', value: 'emoji' },
    { label: 'إعطاء الرتبة لشخص', value: 'give' }, { label: 'سحب الرتبة من شخص', value: 'take' }, { label: 'عرض الأشخاص', value: 'list' });
  const e = emo('role'); if (e) sel.options.forEach(o => o.setEmoji(e));
  return card(`### لوحة رتبتك\nالرتبة: <@&${role.id}>`, { rows: [row(sel)] });
}
const PROMPTS = {
  name: 'أرسل الاسم الجديد للرتبة',
  color: 'أرسل كود اللون مثل #ff0000',
  emoji: 'أرسل الايموجي اللي تبيه (أو صورة)',
  give: 'منشن الشخص اللي تبي تعطيه الرتبة',
  take: 'منشن الشخص اللي تبي تسحب منه الرتبة',
};
async function byMessage(i, role, v) {
  if (busy(i.channelId, i.user.id)) return i.reply(eph('أنا أنتظر ردك على الطلب السابق.'));
  if (v === 'emoji' && !i.guild.features.includes('ROLE_ICONS')) return i.reply(eph('ايموجي الرتبة يحتاج السيرفر بوست لفل 2.'));
  await i.reply(eph(`${PROMPTS[v]} هنا في نفس الروم، معك دقيقة.`));
  i.message.edit(panel(role)).catch(() => {});
  const m = await ask(i.channel, i.user.id);
  const say = t => i.followUp(eph(t)).catch(() => {});
  if (!m) return say('انتهى الوقت، اختر من القائمة مرة ثانية.');
  const text = m.content.trim(), file = m.attachments.first();
  try {
    if (v === 'name') { if (!text) return say('ما وصلني اسم.'); await role.setName(text.slice(0, 100)); }
    else if (v === 'color') {
      if (!/^#?[0-9a-f]{6}$/i.test(text)) return say('كود اللون غير صحيح، مثال #ff0000');
      await role.setColor(text.startsWith('#') ? text : '#' + text);
    } else if (v === 'emoji') {
      const c = /<a?:\w+:(\d+)>/.exec(text);
      if (c) await role.setIcon(`https://cdn.discordapp.com/emojis/${c[1]}.png`);
      else if (file) await role.setIcon(file.url);
      else if (/\p{Extended_Pictographic}/u.test(text)) { await role.setIcon(null); await role.setUnicodeEmoji(text); }
      else return say('هذا مو ايموجي.');
    } else {
      const uid = idOf(text), t = uid && await getMember(i.guild, uid);
      if (!t || t.user.bot || uid === i.user.id) return say('اختيار غير صالح.');
      if (v === 'take') {
        if (!t.roles.cache.has(role.id)) return say('الشخص ما عنده الرتبة.');
        await t.roles.remove(role);
      } else {
        const sent = await t.send(card(`**${i.user.tag}** يدعوك لرتبته **${role.name}** في ${i.guild.name}`, { rows: [row(btn(`cr:acc:${i.guildId}:${role.id}`, 'قبول', 'accept'), btn(`cr:dec:${i.guildId}:${role.id}`, 'رفض', 'decline'))] })).then(() => true).catch(() => false);
        return say(sent ? `تم إرسال الدعوة إلى <@${uid}>` : 'ما قدرت أرسل له خاص.');
      }
    }
    await say('تم التعديل.');
  } catch (e) { console.error('[customrole]', e.message); await say('ما قدرت أعدل، تأكد إن رتبة البوت فوق رتبتك.'); }
  finally { if (!file) m.delete().catch(() => {}); }
}

async function createFor(guild, g, member, name) {
  const role = await guild.roles.create({ name: name.slice(0, 100), reason: 'رتبة مخصصة' });
  const anchor = g.custom.anchor && guild.roles.cache.get(g.custom.anchor);
  if (anchor) await role.setPosition(Math.max(1, anchor.position - 1)).catch(() => {});
  await member.roles.add(role); g.custom.map[member.id] = role.id; db.save(); return role;
}

const commands = [
  { name: 'customrole', aliases: ['رول-مخصص', 'رتبة-مخصصة'], category: 'roles', async run({ msg, args, g }) {
    const id = idOf(args[0]), name = args.slice(1).join(' ');
    if (!id || !name) throw usage(g, 'customrole <@العضو> <اسم الرتبة>');
    if (g.custom.map[id] && msg.guild.roles.cache.has(g.custom.map[id])) throw new UserError('العضو عنده رتبة مخصصة.');
    const m = await getMember(msg.guild, id); if (!m) throw new UserError('ما لقيت العضو.');
    await createFor(msg.guild, g, m, name).catch(() => { throw new UserError('ما قدرت أنشئ الرتبة.'); });
  } },
  { name: 'delcustomrole', aliases: ['حذف-رول-مخصص'], category: 'roles', async run({ msg, args, g }) {
    const id = idOf(args[0]); if (!id || !g.custom.map[id]) throw new UserError('العضو ما عنده رتبة مخصصة.');
    await msg.guild.roles.cache.get(g.custom.map[id])?.delete().catch(() => {}); delete g.custom.map[id]; db.save();
  } },
  { name: 'setcustomroom', aliases: ['روم-رولي'], category: 'settings', async run({ msg, args, g }) {
    if (args[0] === 'off') g.custom.room = null; else { const c = require('../utils').pickChannel(msg.guild, args, msg.channel); if (!c) throw usage(g, 'setcustomroom <#روم|off>   (العضو يكتب "رولي" فيه)'); g.custom.room = c.id; }
    db.save();
  } },
  { name: 'setcustomanchor', aliases: ['موضع-الرتب-المخصصة'], category: 'settings', async run({ msg, args, g }) {
    const r = findRole(msg.guild, args.join(' ')); if (!r) throw usage(g, 'setcustomanchor <رتبة>   (الرتب الجديدة تنحط تحتها مباشرة)');
    g.custom.anchor = r.id; db.save();
  } },
];

function init(client) {
  client.on('messageCreate', async msg => {
    if (!msg.guild || msg.author.bot) return; const g = db.guild(msg.guildId);
    if (!g.custom.room || msg.channelId !== g.custom.room || msg.content.trim() !== 'رولي') return;
    const role = msg.guild.roles.cache.get(ownerRole(g, msg.author.id));
    const r = await msg.reply({ ...(role ? panel(role) : v2('ما عندك رتبة مخصصة.')), allowedMentions: { parse: [], repliedUser: false } }).catch(() => null);
    if (r) setTimeout(() => { r.delete().catch(() => {}); msg.delete().catch(() => {}); }, 120000);
  });
}

async function interaction(i) {
  const id = i.customId; if (!id?.startsWith('cr:')) return false;
  const [, act, a, b] = id.split(':');
  if (act === 'acc' || act === 'dec') { // دعوة وصلت بالخاص: cr:acc:guildId:roleId
    const guild = i.client.guilds.cache.get(a), role = guild?.roles.cache.get(b);
    if (act === 'acc' && role) { const m = await getMember(guild, i.user.id); await m?.roles.add(role).catch(() => {}); }
    await i.update(v2(act === 'acc' ? 'تم قبول الدعوة.' : 'تم رفض الدعوة.')); return true;
  }
  const g = db.guild(i.guildId);
  const roleId = act === 'm' ? b : a, role = i.guild.roles.cache.get(roleId);
  if (!role || ownerRole(g, i.user.id) !== roleId) { await i.reply(eph('هذي مو رتبتك.')); return true; }
  if (i.isStringSelectMenu() && act === 'menu') {
    const v = i.values[0];
    if (v === 'list') { const ms = role.members.map(m => `<@${m.id}>`); await i.reply(eph(`### أصحاب الرتبة (${ms.length})\n${ms.join(' ') || 'لا أحد'}`)); return true; }
    return await byMessage(i, role, v), true;
  }
  return false;
}
module.exports = { commands, init, interaction };
