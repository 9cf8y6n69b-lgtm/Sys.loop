const { AuditLogEvent: AE, ChannelType: CT, PermissionFlagsBits: P } = require('discord.js');
const db = require('../db');
const { card, usage, UserError, findChannel, send, owners } = require('../utils');

const TYPES = {
  ban: 'حظر عضو', unban: 'فك حظر', kick: 'طرد عضو', timeout: 'تايم أوت (إعطاء/فك)', command: 'استخدام أمر إشراف', warn: 'تحذير', automod: 'مخالفة الحماية', prison: 'السجن', blacklist: 'البلاك ليست',
  channelCreate: 'إنشاء روم', channelDelete: 'حذف روم', channelPerms: 'تعديل صلاحيات روم', thread: 'إنشاء ثريد',
  roleCreate: 'إنشاء رتبة', roleDelete: 'حذف رتبة', roleUpdate: 'تعديل رتبة', roleAdd: 'إعطاء رتبة', roleRemove: 'سحب رتبة',
  guild: 'تعديل السيرفر', invite: 'دعوات السيرفر', msgDelete: 'حذف رسالة', imgDelete: 'حذف صورة', msgEdit: 'تعديل رسالة',
  join: 'دخول عضو', leave: 'خروج عضو', nick: 'تغيير لقب', voiceJoin: 'دخول روم صوتي', voiceLeave: 'خروج من روم صوتي',
  voiceMove: 'تبديل روم صوتي', tempRoom: 'الرومات المؤقتة', voiceMute: 'ميوت صوتي', voiceDeaf: 'كتم/دفن صوتي',
};
const { punishLog, KINDS } = require('./punishlog');
const isImg = a => a.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(a.name || '');

async function L(guild, type, title, text, media = []) {
  const g = db.guild(guild.id);
  const id = g.logs.types[type] || g.logs.all; if (!id) return;
  const ch = guild.channels.cache.get(id); if (!ch?.isTextBased()) return;
  ch.send(card(`### ${title}\n${text}\n-# <t:${Math.floor(Date.now() / 1e3)}:F>`, { media, allow: { parse: [] } })).catch(() => {});
}
// ننتظر سجل التدقيق لأنه يتأخر أحياناً، ونعتمد على executorId حتى لو الحساب مو محمل
async function who(guild, type, targetId) {
  const types = [].concat(type);
  for (let n = 0; n < 4; n++) {
    await new Promise(r => setTimeout(r, 1200));
    for (const t of types) {
      try {
        const a = await guild.fetchAuditLogs({ type: t, limit: 10 });
        const e = a.entries.find(e => (!targetId || e.targetId === targetId) && Date.now() - e.createdTimestamp < 15000);
        if (e?.executorId) return { by: e.executor || { id: e.executorId }, reason: e.reason, entry: e };
      } catch (err) { console.error('[audit]', err.message); return null; } // غالباً ما عنده View Audit Log
    }
  }
  return null;
}
const U = u => u?.id ? `<@${u.id}> (\`${u.id}\`)` : 'ما ظهر في سجل التدقيق';
const permSig = c => JSON.stringify([...c.permissionOverwrites.cache.values()].map(x => [x.id, x.allow.bitfield.toString(), x.deny.bitfield.toString()]).sort());

// رومات اللوقات: اسم الروم -> الأنواع اللي تروح له
const LOG_ROOMS = {
  'mod-logs': ['ban', 'unban', 'kick', 'timeout', 'warn', 'automod', 'command', 'prison', 'blacklist'],
  'message-logs': ['msgDelete', 'imgDelete', 'msgEdit'],
  'member-logs': ['join', 'leave', 'nick'],
  'role-logs': ['roleCreate', 'roleDelete', 'roleUpdate', 'roleAdd', 'roleRemove'],
  'channel-logs': ['channelCreate', 'channelDelete', 'channelPerms', 'thread'],
  'voice-logs': ['voiceJoin', 'voiceLeave', 'voiceMove', 'voiceMute', 'voiceDeaf', 'tempRoom'],
  'server-logs': ['guild', 'invite'],
};

const commands = [{
  name: 'logs', aliases: ['رومات-اللوق'], category: 'logs', ownerOnly: true,
  async run({ msg, g }) {
    if (!owners.includes(msg.author.id)) throw new UserError('هذا الأمر لصاحب البوت فقط.');
    const guild = msg.guild, all = guild.channels.cache;
    const hidden = [
      { id: guild.id, deny: [P.ViewChannel] },
      { id: guild.members.me.id, allow: [P.ViewChannel, P.SendMessages] },
    ];
    try {
      const cat = all.find(c => c.type === CT.GuildCategory && c.name === 'LOGS')
        || await guild.channels.create({ name: 'LOGS', type: CT.GuildCategory, permissionOverwrites: hidden });
      for (const [name, types] of Object.entries(LOG_ROOMS)) {
        const ch = all.find(c => c.parentId === cat.id && c.name === name)
          || await guild.channels.create({ name, type: CT.GuildText, parent: cat.id, permissionOverwrites: hidden });
        types.forEach(t => { g.logs.types[t] = ch.id; });
        db.save();
      }
    } catch (e) {
      console.error('[logs setup]', e.message);
      throw new UserError('ما قدرت أنشئ الرومات، تأكد إن البوت عنده صلاحية Administrator.');
    }
  },
}, {
  name: 'setlog', aliases: ['لوق', 'تحديد-لوق'], category: 'settings',
  async run({ msg, args, g }) {
    const [t, c] = args;
    if (t === 'list' || t === 'انواع') {
      await send(msg, '### أنواع اللوقات\n' + Object.entries(TYPES).map(([k, v]) => `\`${k}\` — ${v}`).join('\n')); return { silent: true };
    }
    if (!t || (t !== 'all' && !TYPES[t])) throw usage(g, 'setlog <النوع|all> <#روم|off>   (setlog list لعرض الأنواع)');
    const ch = findChannel(msg.guild, c);
    if (c === 'off') { if (t === 'all') g.logs.all = null; else delete g.logs.types[t]; }
    else if (ch) { if (t === 'all') g.logs.all = ch.id; else g.logs.types[t] = ch.id; }
    else throw usage(g, 'setlog <النوع|all> <#روم|off>');
    db.save();
  },
}];

function init(client) {
  // اللي ينفذه البوت ينسجل من الأمر نفسه، وهنا اليدوي من ديسكورد
  client.on('guildBanAdd', async b => { const w = await who(b.guild, AE.MemberBanAdd, b.user.id);
    if (w?.by.id !== client.user.id) punishLog(b.guild, 'ban', { targetId: b.user.id, modId: w?.by.id, reason: w?.reason || b.reason }); });
  client.on('guildBanRemove', async b => { const w = await who(b.guild, AE.MemberBanRemove, b.user.id);
    L(b.guild, 'unban', 'فك حظر', `العضو: ${U(b.user)}\nبواسطة: ${U(w?.by)}\nالسبب: ${w?.reason || 'بدون'}`); });
  client.on('guildMemberAdd', m => L(m.guild, 'join', 'دخول عضو', `${U(m.user)}\nإنشاء الحساب: <t:${Math.floor(m.user.createdTimestamp / 1e3)}:R>`));
  client.on('guildMemberRemove', async m => {
    const w = await who(m.guild, AE.MemberKick, m.id);
    if (w) L(m.guild, 'kick', 'طرد عضو', `العضو: ${U(m.user)}\nبواسطة: ${U(w.by)}\nالسبب: ${w.reason || 'بدون'}`);
    else L(m.guild, 'leave', 'خروج عضو', U(m.user));
  });
  client.on('guildMemberUpdate', async (o, n) => {
    if (o.partial) return;
    if (o.nickname !== n.nickname) L(n.guild, 'nick', 'تغيير لقب', `${U(n.user)}\nقبل: ${o.nickname || 'لا يوجد'}\nبعد: ${n.nickname || 'لا يوجد'}`);
    if (o.communicationDisabledUntilTimestamp !== n.communicationDisabledUntilTimestamp) {
      const until = n.communicationDisabledUntilTimestamp, on = until > Date.now(), w = await who(n.guild, AE.MemberUpdate, n.id);
      if (!on) L(n.guild, 'timeout', 'فك تايم أوت', `العضو: ${U(n.user)}\nبواسطة: ${U(w?.by)}`);
      else if (w?.by.id !== client.user.id) punishLog(n.guild, 'timeout', { targetId: n.id, modId: w?.by.id, reason: w?.reason, ms: until - Date.now() });
    }
    const add = n.roles.cache.filter(r => !o.roles.cache.has(r.id)), rem = o.roles.cache.filter(r => !n.roles.cache.has(r.id));
    if (add.size || rem.size) {
      const w = await who(n.guild, AE.MemberRoleUpdate, n.id);
      if (add.size) L(n.guild, 'roleAdd', 'إعطاء رتبة', `العضو: ${U(n.user)}\nالرتبة: ${add.map(r => `<@&${r.id}>`).join(' ')}\nبواسطة: ${U(w?.by)}`);
      if (rem.size) L(n.guild, 'roleRemove', 'سحب رتبة', `العضو: ${U(n.user)}\nالرتبة: ${rem.map(r => `<@&${r.id}>`).join(' ')}\nبواسطة: ${U(w?.by)}`);
    }
  });
  client.on('channelCreate', async c => { if (!c.guild) return; const w = await who(c.guild, AE.ChannelCreate, c.id);
    L(c.guild, 'channelCreate', 'إنشاء روم', `الروم: <#${c.id}> (${c.name})\nبواسطة: ${U(w?.by)}`); });
  client.on('channelDelete', async c => { if (!c.guild) return; const w = await who(c.guild, AE.ChannelDelete, c.id);
    L(c.guild, 'channelDelete', 'حذف روم', `الروم: ${c.name}\nبواسطة: ${U(w?.by)}`); });
  client.on('channelUpdate', async (o, n) => {
    if (!n.guild || permSig(o) === permSig(n)) return;
    const w = await who(n.guild, [AE.ChannelOverwriteUpdate, AE.ChannelOverwriteCreate, AE.ChannelOverwriteDelete, AE.ChannelUpdate], n.id);
    L(n.guild, 'channelPerms', 'تعديل صلاحيات روم', `الروم: <#${n.id}> (\`${n.id}\`)\nبواسطة: ${U(w?.by)}`);
  });
  client.on('threadCreate', t => t.guild && L(t.guild, 'thread', 'إنشاء ثريد', `الثريد: <#${t.id}> (${t.name})\nبواسطة: ${U({ id: t.ownerId })}`));
  client.on('roleCreate', async r => { const w = await who(r.guild, AE.RoleCreate, r.id); L(r.guild, 'roleCreate', 'إنشاء رتبة', `الرتبة: <@&${r.id}> (${r.name})\nبواسطة: ${U(w?.by)}`); });
  client.on('roleDelete', async r => { const w = await who(r.guild, AE.RoleDelete, r.id); L(r.guild, 'roleDelete', 'حذف رتبة', `الرتبة: ${r.name}\nبواسطة: ${U(w?.by)}`); });
  client.on('roleUpdate', async (o, n) => {
    const d = []; if (o.name !== n.name) d.push(`الاسم: ${o.name} ← ${n.name}`);
    if (o.color !== n.color) d.push(`اللون: #${o.color.toString(16)} ← #${n.color.toString(16)}`);
    if (o.permissions.bitfield !== n.permissions.bitfield) d.push('تم تعديل الصلاحيات');
    if (!d.length) return; const w = await who(n.guild, AE.RoleUpdate, n.id);
    L(n.guild, 'roleUpdate', 'تعديل رتبة', `الرتبة: <@&${n.id}>\n${d.join('\n')}\nبواسطة: ${U(w?.by)}`);
  });
  client.on('guildUpdate', async (o, n) => {
    const d = []; if (o.name !== n.name) d.push(`الاسم: ${o.name} ← ${n.name}`); if (o.icon !== n.icon) d.push('تغيير الصورة');
    if (o.vanityURLCode !== n.vanityURLCode) d.push('تغيير الرابط المخصص'); if (!d.length) d.push('تعديل إعدادات');
    const w = await who(n, AE.GuildUpdate, null); L(n, 'guild', 'تعديل السيرفر', `${d.join('\n')}\nبواسطة: ${U(w?.by)}`);
  });
  client.on('inviteCreate', i => i.guild && L(i.guild, 'invite', 'إنشاء دعوة', `الكود: \`${i.code}\`\nبواسطة: ${U(i.inviter)}\nالروم: <#${i.channel?.id}>`));
  client.on('inviteDelete', i => i.guild && L(i.guild, 'invite', 'حذف دعوة', `الكود: \`${i.code}\``));
  client.on('cmdUsed', e => L(e.guild, 'command', 'استخدام أمر إشراف', `المستخدم: ${U(e.user)}\nالأمر: \`${e.cmd}\`\nالروم: <#${e.channel.id}>\n${e.args ? `المدخلات: ${e.args.slice(0, 300)}` : ''}`));
  client.on('modAction', e => {
    if (KINDS[e.type]) punishLog(e.guild, e.type, e);
    if (e.type === 'automod') L(e.guild, 'automod', 'مخالفة الحماية', `العضو: ${U({ id: e.targetId })}\nالسبب: ${e.reason}`);
  });
}
module.exports = { commands, init, TYPES };
