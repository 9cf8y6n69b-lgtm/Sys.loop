// قوائم الباند والبلاك ليست: تظهر فقط للي كتب الأمر
const db = require('../db');
const { card, row, btn, eph, v2, UserError } = require('../utils');

const MENUS = {
  ban: { rules: 'مخالفة قوانين', slander: 'قذف', blacklist: 'بلاك ليست' },
  bl: { tickets: 'بلاك ليست من التكت', voice: 'بلاك ليست من الفويسات', server: 'بلاك ليست من السيرفر' },
};
const pending = new Map(); // منفذ + عضو + قائمة -> { reason, url }
const options = (menu, target, author, prompt) => card(`اختر لـ <@${target}>`,
  { rows: [row(...Object.entries(MENUS[menu]).map(([k, v]) => btn(`bn:${menu}:${k}:${target}:${author}:${prompt}`, v)))] });

async function ask(msg, targetId, menu = 'ban', reason = '') {
  const key = msg.author.id + targetId + menu;
  pending.set(key, { reason, url: msg.url });
  // أمر السلاش رده مخفي أصلاً
  if (msg.isSlash) return msg.reply(options(menu, targetId, msg.author.id, '0'));
  const sent = await msg.reply(card(`<@${msg.author.id}> اضغط لعرض الخيارات`, { rows: [row(btn(`bn:open:${menu}:${targetId}:${msg.author.id}`, 'الخيارات'))] }));
  setTimeout(() => sent.delete().catch(() => {}), 60000);
}

async function interaction(i) {
  if (!i.customId?.startsWith('bn:')) return false;
  const p = i.customId.split(':');
  if (p[1] === 'open') {
    const [, , menu, targetId, authorId] = p;
    if (i.user.id !== authorId) { await i.reply(eph('الخيارات لمن كتب الأمر فقط.')); return true; }
    const m = options(menu, targetId, authorId, i.message.id);
    await i.reply({ ...m, flags: m.flags | eph('x').flags }); return true;
  }
  const [, menu, kind, targetId, authorId, prompt] = p;
  if (i.user.id !== authorId) { await i.reply(eph('الخيارات لمن كتب الأمر فقط.')); return true; }
  const g = db.guild(i.guildId), name = menu === 'bl' || kind === 'blacklist' ? 'blacklist' : 'ban', cmd = i.client.commands.get(name);
  if (!require('../exec').allowed(i.member, cmd, g)) { await i.reply(eph('ما عندك صلاحية لهذا الخيار.')); return true; }
  await i.deferUpdate();
  const saved = pending.get(authorId + targetId + menu) || {};
  const msg = { guild: i.guild, client: i.client, author: i.user, member: i.member, channel: i.channel, url: saved.url };
  if (name === 'blacklist') msg.scope = menu === 'bl' ? kind : 'server';
  const reason = menu === 'bl' ? saved.reason || 'بدون سبب' : MENUS.ban[kind];
  const args = [`<@${targetId}>`, ...reason.split(' ')];
  try {
    await cmd.run({ msg, args, g, client: i.client, db });
    i.client.emit('cmdUsed', { guild: i.guild, user: i.user, cmd: name, channel: i.channel, args: args.join(' ') });
    pending.delete(authorId + targetId + menu);
    await i.editReply(v2(`تم: **${MENUS[menu][kind]}** على <@${targetId}>`));
    if (prompt !== '0') await i.channel.messages.delete(prompt).catch(() => {});
  } catch (e) {
    if (!(e instanceof UserError)) console.error('[banmenu]', e);
    await i.followUp(eph(e instanceof UserError ? e.message : 'صار خطأ غير متوقع.'));
  }
  return true;
}
module.exports = { ask, interaction };
