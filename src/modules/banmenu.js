// خيارات الباند: مخالفة قوانين / قذف / بلاك ليست
const db = require('../db');
const { card, row, btn, eph, v2, UserError } = require('../utils');

const OPTIONS = { rules: 'مخالفة قوانين', slander: 'قذف', blacklist: 'بلاك ليست' };

async function ask(msg, targetId) {
  const buttons = Object.entries(OPTIONS).map(([k, v]) => btn(`bn:${k}:${targetId}:${msg.author.id}`, v));
  const sent = await msg.reply(card(`اختر نوع العقوبة لـ <@${targetId}>`, { rows: [row(...buttons)] }));
  setTimeout(() => sent.delete().catch(() => {}), 60000);
}

async function interaction(i) {
  if (!i.customId?.startsWith('bn:')) return false;
  const [, kind, targetId, authorId] = i.customId.split(':');
  if (i.user.id !== authorId) { await i.reply(eph('الخيارات لمن كتب الأمر فقط.')); return true; }
  const g = db.guild(i.guildId), name = kind === 'blacklist' ? 'blacklist' : 'ban', cmd = i.client.commands.get(name);
  if (!require('../exec').allowed(i.member, cmd, g)) { await i.reply(eph('ما عندك صلاحية لهذا الخيار.')); return true; }
  await i.deferUpdate();
  const msg = { guild: i.guild, client: i.client, author: i.user, member: i.member, channel: i.channel };
  const args = [`<@${targetId}>`, ...OPTIONS[kind].split(' ')];
  try {
    await cmd.run({ msg, args, g, client: i.client, db });
    i.client.emit('cmdUsed', { guild: i.guild, user: i.user, cmd: name, channel: i.channel, args: args.join(' ') });
    await i.editReply(v2(`تم: **${OPTIONS[kind]}** على <@${targetId}>`));
  } catch (e) {
    if (!(e instanceof UserError)) console.error('[banmenu]', e);
    await i.followUp(eph(e instanceof UserError ? e.message : 'صار خطأ غير متوقع.'));
  }
  return true;
}
module.exports = { ask, interaction };
