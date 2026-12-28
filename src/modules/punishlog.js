// لوق العقوبات (تحذير / تايم / سجن / باند / بلاك ليست) بنفس تصميم الصورة
const path = require('path');
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const db = require('../db');
const { fmtDur, ASSETS } = require('../utils');

const KINDS = {
  warn: ['Warn', 'lp_pen', 'Un Warn At'], timeout: ['Time Out', 'lp_off', 'Un Time Out At'],
  prison: ['Prison', 'lp_close', 'Un Prison At'], ban: ['Ban', 'lp_decline', 'Un Ban At'],
  blacklist: ['Black List', 'lp_decline', 'Un Black List At'],
};
async function punishLog(guild, type, { targetId, modId, reason, ms, url, scope }) {
  const k = KINDS[type]; if (!k) return;
  const L = db.guild(guild.id).logs;
  const chId = L.types[type] || L.types.warn || L.types.ban || L.all;
  const ch = chId && guild.channels.cache.get(chId); if (!ch?.isTextBased()) return;
  const user = id => (id ? guild.client.users.fetch(id).catch(() => null) : null);
  const [target, mod] = await Promise.all([user(targetId), user(modId)]);
  const time = ms ? fmtDur(ms) : 'No Limit';
  // مدة السجن تنحسب داخل الروم فقط، فما فيه تاريخ فك ثابت
  const until = !ms ? 'No Limit' : type === 'prison' ? `بعد ${time} داخل روم السجن` : `<t:${Math.floor((Date.now() + ms) / 1e3)}:f>`;
  const e = new EmbedBuilder().setColor(0x2f2d5b).setTitle(k[0]).setTimestamp()
    .setThumbnail(`attachment://${k[1]}.png`)
    .setDescription([
      `**To :** <@${targetId}>`, `**By :** ${modId ? `<@${modId}>` : 'ما ظهر في سجل التدقيق'}`,
      url ? `**Message :** [Click Here](${url})` : '', scope ? `**Type :** ${scope}` : '',
      `**Time :** ${time}`, `**${k[2]} :** ${until}`,
      `\`\`\`Reason : ${String(reason || 'No reason').replace(/`/g, "'").slice(0, 900)}\`\`\``,
    ].filter(Boolean).join('\n'));
  if (target) e.setAuthor({ name: target.username, iconURL: target.displayAvatarURL() });
  if (mod) e.setFooter({ text: mod.username, iconURL: mod.displayAvatarURL() });
  await ch.send({ embeds: [e], files: [new AttachmentBuilder(path.join(ASSETS, 'emojis', `${k[1]}.png`), { name: `${k[1]}.png` })], allowedMentions: { parse: [] } })
    .catch(err => console.error('[punishlog]', err.message));
}
module.exports = { punishLog, KINDS };
