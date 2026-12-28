const { Events, AuditLogEvent, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits: P } = require('discord.js');
const db = require('../db');
const { card, row, btn, eph, usage, UserError, findChannel, findRole, checkRole, isHigh, idOf, getMember, parseDuration, fmtDur, sleep, dm } = require('../utils');

const conf = id => {
  const g = db.guild(id);
  g.stripLog ||= { channel: null, seq: 0, items: {} };
  g.reactRoles ||= {};
  g.report ||= { channel: null, role: null };
  g.renameGuard ||= { on: false, ms: 36e5 };
  g.guardSaved ||= {};
  return g;
};
const DANGER = P.Administrator | P.ManageGuild | P.ManageRoles | P.ManageChannels | P.ManageWebhooks | P.BanMembers | P.KickMembers | P.ModerateMembers | P.ManageMessages | P.MentionEveryone;
const usable = (guild, id) => { const r = guild.roles.cache.get(id); return r && !r.managed && id !== guild.id && r.position < guild.members.me.roles.highest.position; };
const isStaff = (i, g) => isHigh(i.member, g) || i.member.permissions.has(P.Administrator);

// يسحب رتب العضو ويحفظها عشان ترجع بعد السجن
async function strip(member) {
  const g = conf(member.guild.id);
  const ids = member.roles.cache.filter(r => usable(member.guild, r.id) && r.id !== g.prison.role && r.id !== g.blacklist.role).map(r => r.id);
  if (!ids.length) return;
  g.guardSaved[member.id] = [...new Set([...(g.guardSaved[member.id] || []), ...ids])]; db.save();
  // وحدة وحدة: إرسال القائمة كاملة ممكن يشيل رتبة السجن نفسها
  for (const id of ids) await member.roles.remove(id, 'سحب رتب السجن').catch(e => console.error('[guard strip]', e.message));
}
async function restoreSaved(guild, id) {
  const g = conf(guild.id), ids = (g.guardSaved[id] || []).filter(r => usable(guild, r));
  const m = await getMember(guild, id); if (!m) return;
  for (const r of ids) await m.roles.add(r).catch(e => console.error('[guard restore]', e.message));
  delete g.guardSaved[id]; db.save();
}

// ---------- حماية اسم الروم المؤقت ----------
async function onRename(oldC, newC) {
  if (!newC.guild || oldC.name === newC.name) return;
  const g = conf(newC.guild.id), room = g.voice?.rooms?.[newC.id];
  if (!g.renameGuard.on || !room) return;
  await sleep(1500);
  const logs = await newC.guild.fetchAuditLogs({ type: AuditLogEvent.ChannelUpdate, limit: 5 }).catch(() => null);
  const e = logs?.entries.find(x => x.target?.id === newC.id && Date.now() - x.createdTimestamp < 10000 && x.changes.some(c => c.key === 'name' && c.new === newC.name));
  const id = e?.executorId;
  if (!id || id === newC.client.user.id || id === room.owner || room.trusted.includes(id)) return;
  const m = await getMember(newC.guild, id);
  if (!m || isHigh(m, g)) return;
  await newC.setName(oldC.name, 'حماية الروم المؤقت').catch(() => {});
  const role = newC.guild.roles.cache.get(g.prison.role);
  if (!role || m.roles.highest.position >= newC.guild.members.me.roles.highest.position) return;
  g.prison.jailed[id] = { left: g.renameGuard.ms, reason: 'تغيير اسم روم مؤقت بدون توثيق', last: Date.now() }; db.save();
  await m.roles.add(role).catch(() => {});
  await strip(m);
  if (m.voice.channelId) m.voice.setChannel(g.prison.voice).catch(() => {});
  dm(m.user, `انسجنت في **${newC.guild.name}** لمدة ${fmtDur(g.renameGuard.ms)} لأنك غيرت اسم روم مؤقت وأنت مو موثق فيه.`);
  newC.client.emit('modAction', { guild: newC.guild, type: 'prison', ms: g.renameGuard.ms, modId: newC.client.user.id, targetId: id, reason: 'تغيير اسم روم مؤقت بدون توثيق' });
}

// ---------- لوق سحب الرتب ----------
const pending = new Map();
function onUpdate(o, n) {
  if (o.partial) return;
  const g = conf(n.guild.id);
  if (!g.stripLog.channel) return;
  const gone = o.roles.cache.filter(r => !n.roles.cache.has(r.id) && !r.managed && r.id !== g.prison.role && r.id !== g.blacklist.role && n.guild.roles.cache.has(r.id)).map(r => r.id);
  if (!gone.length) return;
  const key = n.guild.id + n.id;
  let p = pending.get(key);
  if (!p) {
    p = { ids: new Set() }; pending.set(key, p);
    setTimeout(async () => {
      pending.delete(key);
      const ch = n.guild.channels.cache.get(g.stripLog.channel); if (!ch) return;
      const num = String(++g.stripLog.seq);
      g.stripLog.items[num] = { user: n.id, roles: [...p.ids] };
      for (const k of Object.keys(g.stripLog.items).slice(0, -200)) delete g.stripLog.items[k];
      db.save();
      await ch.send(card(`### انسحبت رتب\n**العضو:** <@${n.id}>\n**الرتب السابقة:** ${[...p.ids].map(r => `<@&${r}>`).join(' ')}\n\nتبي ترجعها؟`,
        { rows: [row(btn(`gd:back:${num}`, 'استرجاع', 'accept'), btn(`gd:keep:${num}`, 'لا', 'decline'))] })).catch(e => console.error('[striplog]', e.message));
    }, 3000);
  }
  gone.forEach(r => p.ids.add(r));
}

// ---------- رتب الرياكشن ----------
const emojiKey = s => /^<a?:\w+:(\d+)>$/.exec(s)?.[1] || s.replace(/\uFE0F/g, '');
async function onReaction(reaction, user, add) {
  if (user.bot) return;
  const guild = reaction.message.guild; if (!guild) return;
  const roleId = conf(guild.id).reactRoles[reaction.message.id]?.[emojiKey(reaction.emoji.id || reaction.emoji.name)];
  if (!roleId || !usable(guild, roleId) || (guild.roles.cache.get(roleId).permissions.bitfield & DANGER)) return;
  const m = await getMember(guild, user.id); if (!m) return;
  await m.roles[add ? 'add' : 'remove'](roleId).catch(e => console.error('[reactrole]', e.message));
}

// يدور الرسالة بالايدي: الروم الحالي أول ثم باقي الرومات
async function findMessage(msg, id, chId) {
  const get = ch => ch?.isTextBased() ? ch.messages.fetch(id).catch(() => null) : null;
  if (chId) return get(msg.guild.channels.cache.get(chId));
  let m = await get(msg.channel);
  for (const ch of msg.guild.channels.cache.values()) {
    if (m) break;
    if (ch.id !== msg.channel.id && ch.viewable) m = await get(ch);
  }
  return m;
}

const commands = [
  { name: 'setrenameguard', aliases: ['حماية-الروم'], category: 'settings', async run({ msg, args, g }) {
    const c = conf(msg.guildId);
    if (args[0] === 'off') c.renameGuard.on = false;
    else {
      const ms = parseDuration(args[0]); if (!ms) throw usage(g, 'setrenameguard <مدة السجن 30m/2h|off>');
      if (!c.prison.role || !c.prison.voice) throw new UserError(`جهز السجن أول بالأمر ${g.prefix}setprison`);
      c.renameGuard = { on: true, ms };
    }
    db.save();
  } },
  { name: 'setrolelog', aliases: ['لوق-الرتب'], category: 'settings', async run({ msg, args, g }) {
    const c = conf(msg.guildId), ch = findChannel(msg.guild, args[0]);
    if (args[0] !== 'off' && !ch) throw usage(g, 'setrolelog <#روم|off>');
    c.stripLog.channel = ch?.id || null; db.save();
  } },
  { name: 'reactrole', aliases: ['رتبة-رياكشن'], category: 'settings', async run({ msg, args, g }) {
    const help = 'reactrole <ايدي الرسالة> <ايموجي> <@رتبة>';
    const [ref, emoji] = args, role = findRole(msg.guild, args.slice(2).join(' '));
    const link = /channels\/\d+\/(\d+)\/(\d+)/.exec(ref || ''), id = link?.[2] || /^\d{15,20}$/.exec(ref || '')?.[0];
    if (!id || !emoji || !role) throw usage(g, help);
    checkRole(msg, role);
    if (role.permissions.bitfield & DANGER) throw new UserError('هذي رتبة فيها صلاحيات إدارية، ما تنعطى بالرياكشن.');
    const target = await findMessage(msg, id, link?.[1]);
    if (!target) throw new UserError('ما لقيت الرسالة، تأكد من الايدي وإني أشوف الروم.');
    await target.react(emoji).catch(() => { throw new UserError('ما قدرت أحط هذا الرياكشن (لازم الايموجي يكون من سيرفر البوت فيه).'); });
    (conf(msg.guildId).reactRoles[target.id] ||= {})[emojiKey(emoji)] = role.id; db.save();
  } },
  { name: 'setreport', aliases: ['تجهيز-البلاغ'], category: 'settings', async run({ msg, args, g }) {
    const ch = findChannel(msg.guild, args[0]); if (!ch) throw usage(g, 'setreport <#روم البلاغات> [@رتبة الإدارة]');
    const c = conf(msg.guildId); c.report = { channel: ch.id, role: findRole(msg.guild, args[1])?.id || null }; db.save();
    await msg.channel.send(card('### بلاغ عن روم مؤقت\nادخل الروم المؤقت واضغط الزر.', { rows: [row(btn('gd:report', 'بلاغ', 'ticket'))] }));
  } },
];

const cooldown = new Map();
async function interaction(i) {
  if (!i.customId?.startsWith('gd:')) return false;
  const [, act, arg] = i.customId.split(':'), g = conf(i.guildId);
  const say = t => i.reply(eph(t));

  if (act === 'back' || act === 'keep') {
    if (!isStaff(i, g)) { await say('هذا الزر للإدارة.'); return true; }
    const item = g.stripLog.items[arg];
    if (!item) { await say('الطلب منتهي.'); return true; }
    let text = `تم رفض استرجاع رتب <@${item.user}> بواسطة <@${i.user.id}>`;
    if (act === 'back') {
      if (g.prison.jailed[item.user]) { await say('العضو مسجون، رتبه ترجع بعد فك السجن.'); return true; }
      const m = await getMember(i.guild, item.user);
      const ids = item.roles.filter(r => usable(i.guild, r) && (i.user.id === i.guild.ownerId || i.guild.roles.cache.get(r).position < i.member.roles.highest.position));
      if (!m || !ids.length) { await say('ما أقدر أرجعها (العضو طلع أو الرتب أعلى منك أو مني).'); return true; }
      if (!(await m.roles.add(ids).then(() => true).catch(() => false))) { await say('فشل الاسترجاع.'); return true; }
      text = `تم استرجاع ${ids.map(r => `<@&${r}>`).join(' ')} لـ <@${item.user}> بواسطة <@${i.user.id}>`;
    }
    delete g.stripLog.items[arg]; db.save();
    await i.update(card(text));
    return true;
  }

  if (act === 'report' || act === 'send') {
    const ch = i.member.voice.channel;
    if (!ch || !g.voice?.rooms?.[ch.id]) { await say('لازم تكون داخل روم مؤقت.'); return true; }
    if (act === 'report') {
      await i.showModal(new ModalBuilder().setCustomId('gd:send').setTitle('بلاغ').addComponents(row(
        new TextInputBuilder().setCustomId('why').setLabel('وش صار؟').setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(true))));
      return true;
    }
    if (Date.now() - (cooldown.get(i.user.id) || 0) < 120000) { await say('انتظر دقيقتين قبل بلاغ جديد.'); return true; }
    const dest = i.guild.channels.cache.get(g.report.channel);
    if (!dest) { await say('روم البلاغات غير محدد.'); return true; }
    const sent = await dest.send(card(`### بلاغ جديد${g.report.role ? ` <@&${g.report.role}>` : ''}\n**الروم:** <#${ch.id}>\n**المالك:** <@${g.voice.rooms[ch.id].owner}>\n**المبلغ:** <@${i.user.id}>\n**الموجودين:** ${ch.members.map(m => `<@${m.id}>`).join(' ')}\n**السبب:** ${i.fields.getTextInputValue('why')}`,
      { rows: [row(btn(`gd:lock:${ch.id}`, 'قفل الروم', 'close'), btn(`gd:del:${ch.id}`, 'حذف الروم', 'decline'), btn('gd:ignore', 'تجاهل', 'accept'))], allow: { roles: g.report.role ? [g.report.role] : [] } })).catch(() => null);
    if (sent) cooldown.set(i.user.id, Date.now());
    await say(sent ? 'وصل بلاغك للإدارة.' : 'ما قدرت أرسل البلاغ.');
    return true;
  }

  if (['lock', 'del', 'ignore'].includes(act)) {
    if (!isStaff(i, g) && !(g.report.role && i.member.roles.cache.has(g.report.role))) { await say('هذا الزر للإدارة.'); return true; }
    const ch = arg && g.voice?.rooms?.[arg] && i.guild.channels.cache.get(arg);
    if (act !== 'ignore' && !ch) { await say('الروم ما عاد موجود.'); return true; }
    if (act === 'lock') await ch.permissionOverwrites.edit(i.guild.roles.everyone, { Connect: false });
    if (act === 'del') { await ch.delete(); delete g.voice.rooms[arg]; db.save(); }
    await i.update(card(`تم التعامل مع البلاغ بواسطة <@${i.user.id}>: ${{ lock: 'قفل الروم', del: 'حذف الروم', ignore: 'تجاهل' }[act]}`));
    return true;
  }
  return true;
}

function init(client) {
  client.once(Events.ClientReady, () => client.guilds.cache.forEach(g => g.members.fetch().catch(e => console.error('[members]', e.message))));
  const safe = fn => (...a) => Promise.resolve(fn(...a)).catch(e => console.error('[guard]', e));
  client.on('channelUpdate', safe(onRename));
  client.on('guildMemberUpdate', safe(onUpdate));
  client.on('messageReactionAdd', safe((r, u) => onReaction(r, u, true)));
  client.on('messageReactionRemove', safe((r, u) => onReaction(r, u, false)));
}
module.exports = { commands, init, interaction, strip, restoreSaved };
