const db = require('./db');
const { UserError, ok, fail, isHigh, v2 } = require('./utils');
const { ask, busy } = require('./ask');

function allowed(member, cmd, g) {
  if (isHigh(member, g)) return true;
  const roles = g.perms[cmd.name];
  if (roles && roles.length) return roles.some(r => member.roles.cache.has(r));
  return member.permissions.has('Administrator');
}
// يسأل عن الخيارات الناقصة وحدة وحدة بدل ما يرفض الأمر
async function fill(msg, cmd, args) {
  const opts = cmd.opts || [], last = opts.reduce((n, o, i) => o.r ? i : n, -1);
  if (args.length > last || !msg.channel.awaitMessages) return args;
  if (busy(msg.channel.id, msg.author.id)) return null;
  const out = [...args];
  for (let i = out.length; i <= last; i++) {
    const o = opts[i], choices = o.ch ? ` (${o.ch.map(c => c[0]).join(' / ')})` : '';
    const q = await msg.reply({ ...v2(`أرسل ${o.d}${choices}\n-# معك دقيقة، أو اكتب الغاء`), allowedMentions: { parse: [], repliedUser: false } }).catch(() => null);
    const m = await ask(msg.channel, msg.author.id);
    q?.delete().catch(() => {});
    const text = m?.content.trim();
    if (!text || ['الغاء', 'إلغاء', 'cancel'].includes(text.toLowerCase()) || text.startsWith(db.guild(msg.guild.id).prefix)) return null;
    out.push(...text.split(/\s+/));
    if (i === 0) out.splice(0, out.length, ...(await require('./easy').easy(msg, cmd, out)));
  }
  return require('./easy').easy(msg, cmd, out);
}
const LOGGED = ['admin', 'roles', 'channels', 'voice', 'messages', 'jail', 'protection'];

// تنفيذ موحد: يستخدمه امر البادئة وامر السلاش
async function exec(client, cmd, msg, args, g) {
  if (!cmd.public && !allowed(msg.member, cmd, g)) return fail(msg, 'ما عندك صلاحية لاستخدام هذا الأمر.');
  try {
    if (!msg.isSlash) args = await require('./easy').easy(msg, cmd, args);
    // أي أمر ينكتب ناقص تماماً يطلع له المثال
    if (!msg.isSlash && !(args = await fill(msg, cmd, args))) return;
    const r = await cmd.run({ msg, args, client, g, db });
    if (LOGGED.includes(cmd.category)) client.emit('cmdUsed', { guild: msg.guild, user: msg.author, cmd: cmd.name, channel: msg.channel, args: args.join(' ') });
    if (!r?.silent) await ok(msg);
  } catch (e) {
    if (e instanceof UserError) await fail(msg, e.message.startsWith('الأمر ناقص')
      ? `ناقص شي، اكتب كذا:\n\`${require('./modules/help').exampleOf(cmd, g)}\`` : e.message, 12);
    else { console.error(e); await fail(msg, 'صار خطأ غير متوقع.'); }
  }
}
module.exports = { exec, allowed };
