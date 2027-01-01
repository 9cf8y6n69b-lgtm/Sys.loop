// عقوبات الخروج والرجوع: الرتب هذي فقط ترجع للعضو، وباقي الرتب ما تسترجع
const db = require('../db');

const WARN = ['1588359458646524024', '1588359513910673451']; // تحذير، تحذير ١
const JAIL = '1587211663550189731';      // سجن: باند يوم
const BLACKLIST = '1587211717572562996'; // بلاك ليست: باند أسبوع
const KEPT = [...WARN, JAIL, BLACKLIST];
const DAY = 24 * 3600000;

const state = id => { const g = db.guild(id); g.tempbans ||= {}; return g; };
const kept = m => KEPT.filter(id => m.roles.cache.has(id));
const roleOk = (guild, id) => { const r = guild.roles.cache.get(id); return r && !r.managed && r.position < guild.members.me.roles.highest.position; };

function remember(g, id, roles) {
  if (roles.length) g.leftRoles[id] = roles; else delete g.leftRoles[id];
  db.save();
}
// المدة بالأيام، أو 0 اذا ما عليه سجن ولا بلاك ليست (سواء بالرتبة أو بأوامر البوت)
function banDays(g, id) {
  const r = g.leftRoles[id] || [];
  if (r.includes(BLACKLIST) || g.blacklist.list.includes(id)) return 7;
  return r.includes(JAIL) || g.prison.jailed[id] ? 1 : 0;
}
async function giveBack(m, g) {
  const ids = new Set(g.leftRoles[m.id] || []);
  if (g.prison.jailed[m.id]) ids.add(JAIL);
  for (const id of ids) if (roleOk(m.guild, id)) await m.roles.add(id, 'رجوع رتبة العقوبة').catch(e => console.error('[leavepunish role]', e.message));
}
// ينادى أول ما يدخل العضو. يرجع true اذا تبند
async function onJoin(m) {
  const g = state(m.guild.id), days = banDays(g, m.id);
  // served = خلصت مدة الباند (أو فكه إداري) فما يتبند مرة ثانية على نفس الخروج
  if (days && !g.tempbans[m.id]?.served) {
    const reason = `طلع ورجع وعليه ${days === 7 ? 'بلاك ليست (باند أسبوع)' : 'سجن (باند يوم)'}`;
    g.tempbans[m.id] = { until: Date.now() + days * DAY, reason }; db.save();
    await m.send(`تم حظرك من **${m.guild.name}** لمدة ${days === 7 ? 'أسبوع' : 'يوم'}\nالسبب: ${reason}`).catch(() => {});
    try {
      await m.guild.members.ban(m.id, { reason });
      m.client.emit('modAction', { guild: m.guild, type: 'ban', modId: m.client.user.id, targetId: m.id, reason, ms: days * DAY });
      return true;
    } catch (e) { // ما قدر يبند: على الأقل ترجع له رتبة العقوبة
      console.error('[leavepunish ban]', e.message);
      delete g.tempbans[m.id]; db.save();
      await giveBack(m, g);
      return false;
    }
  }
  await giveBack(m, g);
  // رجع بعد الباند: تنسجل له سابقة
  const old = g.tempbans[m.id];
  if (old?.reason) (g.priors ||= []).push({ user: m.id, reason: old.reason, at: Date.now() });
  delete g.tempbans[m.id]; db.save();
  return false;
}
async function expire(client) {
  for (const guild of client.guilds.cache.values()) {
    const g = state(guild.id);
    for (const [id, b] of Object.entries(g.tempbans)) {
      if (!b.until || b.until > Date.now()) continue;
      try { await guild.members.unban(id, 'انتهت مدة الباند المؤقت'); }
      catch (e) { if (e.code !== 10026) { console.error('[leavepunish unban]', e.message); continue; } } // 10026 = مو مبند أصلاً
      g.tempbans[id] = { served: true, reason: b.reason }; db.save();
    }
  }
}
function init(client) {
  // نسجل أصحاب رتب العقوبة مسبقاً، عشان ما يضيعون بعد إعادة تشغيل البوت
  client.on(require('discord.js').Events.ClientReady, async () => {
    for (const guild of client.guilds.cache.values()) {
      const members = await guild.members.fetch().catch(e => (console.error('[leavepunish]', e.message), null));
      if (!members) continue;
      const g = state(guild.id);
      for (const m of members.values()) { const r = kept(m); if (r.length) remember(g, m.id, r); }
    }
    await expire(client);
    setInterval(() => expire(client), 60000).unref();
  });
  client.on('guildMemberUpdate', (o, n) => {
    const g = state(n.guild.id), r = kept(n);
    // ما نمسح السجل إلا اذا انسحبت الرتبة فعلاً
    if (r.length || (!o.partial && kept(o).length)) remember(g, n.id, r);
  });
  client.on('guildMemberRemove', m => {
    const g = state(m.guild.id);
    if (m.user.bot || m.partial || g.tempbans[m.id]?.until) return;
    delete g.tempbans[m.id];
    remember(g, m.id, kept(m));
  });
  // فك الباند (يدوي أو تلقائي) = انتهت العقوبة
  client.on('guildBanRemove', b => {
    const g = state(b.guild.id);
    if (banDays(g, b.user.id)) { g.tempbans[b.user.id] = { served: true, reason: g.tempbans[b.user.id]?.reason }; db.save(); }
  });
}
module.exports = { init, onJoin };
