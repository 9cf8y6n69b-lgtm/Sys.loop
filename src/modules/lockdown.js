const db = require('../db');
const { UserError, usage, getMember, idOf, findRole, parseDuration, fmtDur, checkHierarchy, applyOverwrite, dm, send, log, isHigh, sleep, pickChannel } = require('../utils');
const { PermissionFlagsBits: P, ChannelType } = require('discord.js');

const BL_DENY = { ViewChannel: false, Connect: false, SendMessages: false };
const roleOf = (guild, id) => guild.roles.cache.get(id);

const SCOPE = { tickets: 'التكت', voice: 'الفويسات', server: 'السيرفر' };
// المسجلين قبل التحديث يعتبرون بلاك ليست من السيرفر
const scopesOf = (g, id) => g.blacklist.list.includes(id) ? g.blacklist.scopes?.[id] || ['server'] : [];
function forget(g, id) {
  g.blacklist.list = g.blacklist.list.filter(x => x !== id); delete g.blacklist.scopes?.[id]; db.save();
}
// رومات لوحة التكت (واللوحات القديمة ندورها في آخر الرسائل)
async function panels(guild, g) {
  const saved = (g.tickets.panels ||= []);
  if (!saved.length) {
    for (const ch of guild.channels.cache.values()) {
      if (!ch.isTextBased() || ch.isThread() || !ch.viewable) continue;
      const ms = await ch.messages.fetch({ limit: 20 }).catch(() => null);
      if (ms?.some(m => m.author.id === guild.client.user.id && m.components.some(r => r.components?.some(c => c.customId?.startsWith('tk:open'))))) saved.push(ch.id);
    }
    db.save();
  }
  return saved.map(id => guild.channels.cache.get(id)).filter(Boolean);
}
// صلاحية خاصة بالعضو نفسه عشان ما تغلبها صلاحيات رتبه
async function hide(guild, g, id, scope, undo) {
  const list = scope === 'tickets' ? await panels(guild, g)
    : [...guild.channels.cache.values()].filter(c => !c.isThread() && (scope === 'server' || c.isVoiceBased()));
  // false = منع، null = إرجاع الوضع الطبيعي
  const v = undo ? null : false;
  for (const ch of list) {
    await ch.permissionOverwrites.edit(id, { ViewChannel: v, Connect: v, SendMessages: v }).catch(e => console.error('[blacklist]', ch.name, e.message));
    await sleep(250);
  }
}

const commands = [
  // ---------- البلاك ليست ----------
  { name: 'setblacklist', aliases: ['تجهيز-بلاك-ليست'], category: 'settings', async run({ msg, args, g }) {
    let role = findRole(msg.guild, args.join(' ')) || roleOf(msg.guild, g.blacklist.role);
    if (!role) role = await msg.guild.roles.create({ name: 'Blacklist', permissions: [], reason: 'نظام البلاك ليست' });
    g.blacklist.role = role.id; db.save();
    await applyOverwrite(msg.guild, role, BL_DENY);
  } },
  { name: 'blacklist', aliases: ['بلاك-ليست', 'بلاك'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]), reason = args.slice(1).join(' ');
    if (!id) throw usage(g, 'blacklist <@العضو> [السبب]');
    const m = await getMember(msg.guild, id); if (!m) throw new UserError('ما لقيت العضو.');
    if (g.blacklist.exemptUsers.includes(id) || m.roles.cache.some(r => g.blacklist.exemptRoles.includes(r.id))) throw new UserError('العضو معفي من البلاك ليست.');
    checkHierarchy(msg, m);
    const scope = msg.scope || (msg.id === 'dash' ? 'server' : null);
    if (!scope) { await require('./banmenu').ask(msg, id, 'bl', reason); return { silent: true }; }
    const had = scopesOf(g, id);
    (g.blacklist.scopes ||= {})[id] = [...new Set([...had, scope])];
    if (!g.blacklist.list.includes(id)) g.blacklist.list.push(id); db.save();
    if (scope !== 'tickets' && m.voice.channelId) m.voice.disconnect().catch(() => {});
    dm(m.user, `تم إضافتك للبلاك ليست (${SCOPE[scope]}) في **${msg.guild.name}**${reason ? `\nالسبب: ${reason}` : ''}`);
    log(msg, 'blacklist', id, reason, { scope: SCOPE[scope] });
    await hide(msg.guild, g, id, scope, false);
  } },
  { name: 'unblacklist', aliases: ['فك-بلاك-ليست', 'فك-بلاك'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]); if (!id) throw usage(g, 'unblacklist <@العضو>');
    if (!g.blacklist.list.includes(id)) throw new UserError('العضو مو في البلاك ليست.');
    const scopes = scopesOf(g, id);
    forget(g, id);
    const m = await getMember(msg.guild, id); if (m && g.blacklist.role) await m.roles.remove(g.blacklist.role).catch(() => {});
    for (const s of scopes) await hide(msg.guild, g, id, s, true);
  } },
  { name: 'blexempt', aliases: ['اعفاء-بلاك-ليست'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]), r = findRole(msg.guild, args.join(' '));
    const tog = (a, v) => { const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); };
    if (id) tog(g.blacklist.exemptUsers, id); else if (r) tog(g.blacklist.exemptRoles, r.id); else throw usage(g, 'blexempt <@عضو | رتبة>   (مرة تضيف ومرة تحذف)');
    db.save();
  } },
  // ---------- السجن ----------
  { name: 'setprison', aliases: ['تجهيز-السجن'], category: 'settings', async run({ msg, args, g }) {
    const vc = pickChannel(msg.guild, args, msg.guild.channels.cache.get(g.prison.voice))
      || (!args.length && await msg.guild.channels.create({ name: 'السجن', type: ChannelType.GuildVoice }).catch(() => null));
    if (!vc?.isVoiceBased()) throw new UserError(`ما لقيت روم صوتي. اكتب \`${g.prefix}setprison\` بدون شي وأنا أنشئه.`);
    let role = roleOf(msg.guild, g.prison.role) || await msg.guild.roles.create({ name: 'Prison', permissions: [], reason: 'نظام السجن' });
    g.prison.role = role.id; g.prison.voice = vc.id; db.save();
    await applyOverwrite(msg.guild, role, { ViewChannel: false, Connect: false, SendMessages: false }, [vc.id]);
    await vc.permissionOverwrites.edit(role, { ViewChannel: true, Connect: true, Speak: false, Stream: false });
  } },
  { name: 'prison', aliases: ['سجن'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]), ms = parseDuration(args[1]), reason = args.slice(2).join(' ') || 'بدون سبب';
    const role = roleOf(msg.guild, g.prison.role), vc = msg.guild.channels.cache.get(g.prison.voice);
    if (!id || !ms) throw usage(g, 'prison <@العضو> <المدة 30m/2h/1d> [السبب]');
    if (!role || !vc) throw new UserError(`جهز السجن أول بالأمر ${g.prefix}setprison`);
    const m = await getMember(msg.guild, id); if (!m) throw new UserError('ما لقيت العضو.');
    checkHierarchy(msg, m);
    g.prison.jailed[id] = { left: ms, reason, last: Date.now() }; db.save();
    await m.roles.add(role).catch(() => { throw new UserError('ما قدرت أعطيه رتبة السجن.'); });
    await require('./guard').strip(m);
    if (m.voice.channelId) m.voice.setChannel(vc).catch(() => {});
    dm(m.user, `تم سجنك في **${msg.guild.name}** لمدة ${fmtDur(ms)}\nالسبب: ${reason}\nادخل الروم الصوتي للسجن، والمدة تنحسب فقط وأنت فيه.`);
    log(msg, 'prison', id, reason, { ms });
  } },
  { name: 'unprison', aliases: ['فك-سجن'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]); if (!id || !g.prison.jailed[id]) throw new UserError('العضو مو مسجون.');
    await release(msg.guild, g, id);
  } },
  { name: 'prisoners', aliases: ['المسجونين'], category: 'admin', async run({ msg, g }) {
    const e = Object.entries(g.prison.jailed); if (!e.length) throw new UserError('ما فيه مسجونين.');
    await send(msg, '### المسجونين\n' + e.map(([u, j]) => `<@${u}> — باقي ${fmtDur(j.left)} — ${j.reason}`).join('\n')); return { silent: true };
  } },
];

async function release(guild, g, id) {
  delete g.prison.jailed[id]; db.save();
  const m = await getMember(guild, id);
  if (m && g.prison.role) { await m.roles.remove(g.prison.role).catch(() => {}); dm(m.user, `انتهت مدة سجنك في **${guild.name}**.`); }
  await require('./guard').restoreSaved(guild, id);
}

function init(client) {
  // رومات جديدة تنخفي عن البلاك ليست والسجن
  client.on('channelCreate', async c => {
    if (!c.guild || c.isThread()) return; const g = db.guild(c.guild.id);
    const r = g.prison.role && c.guild.roles.cache.get(g.prison.role);
    if (r) await c.permissionOverwrites.edit(r, BL_DENY).catch(() => {});
    for (const id of g.blacklist.list) {
      const s = scopesOf(g, id);
      if (s.includes('server') || (s.includes('voice') && c.isVoiceBased())) await c.permissionOverwrites.edit(id, BL_DENY).catch(() => {});
    }
  });
  // رجوع رتبة السجن اذا انسحبت بالغلط
  client.on('guildMemberUpdate', async (o, m) => {
    const g = db.guild(m.guild.id);
    if (g.prison.jailed[m.id] && g.prison.role && !m.roles.cache.has(g.prison.role)) await m.roles.add(g.prison.role).catch(() => {});
  });
  // طلع ورجع وهو مسجون أو بلاك ليست: باند نهائي
  client.on('guildMemberAdd', async m => {
    const g = db.guild(m.guild.id), jailed = !!g.prison.jailed[m.id];
    if (!jailed && !g.blacklist.list.includes(m.id)) return;
    const reason = `طلع من السيرفر ورجع وعليه ${jailed ? 'سجن' : 'بلاك ليست'}`;
    await dm(m.user, `تم حظرك نهائياً من **${m.guild.name}**\nالسبب: ${reason}`);
    try { await m.guild.members.ban(m.id, { reason }); }
    catch (e) { console.error('[rejoin ban]', e.message); if (jailed && g.prison.role) await m.roles.add(g.prison.role).catch(() => {}); return; }
    delete g.prison.jailed[m.id]; delete g.guardSaved?.[m.id]; forget(g, m.id);
    client.emit('modAction', { guild: m.guild, type: 'ban', modId: client.user.id, targetId: m.id, reason });
  });
  client.on('voiceStateUpdate', (o, n) => {
    const g = db.guild(n.guild.id), s = scopesOf(g, n.id);
    if (n.channelId && (s.includes('voice') || s.includes('server'))) n.disconnect().catch(() => {});
    if (g.prison.jailed[n.id]) g.prison.jailed[n.id].last = Date.now(); // لا يحسب وقت خارج الروم
  });
  // مؤقت السجن: يحسب فقط وهو داخل روم السجن
  setInterval(async () => {
    for (const guild of client.guilds.cache.values()) {
      const g = db.guild(guild.id); let dirty = false;
      for (const [id, j] of Object.entries(g.prison.jailed)) {
        const now = Date.now(), inside = guild.voiceStates.cache.get(id)?.channelId === g.prison.voice;
        if (inside) { j.left -= now - j.last; dirty = true; }
        j.last = now;
        if (j.left <= 0) await release(guild, g, id);
      }
      if (dirty) db.save();
    }
  }, 10000).unref();
}
module.exports = { commands, init };
