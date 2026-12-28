const path = require('path');
const { PermissionFlagsBits: P } = require('discord.js');
const { UserError, owners, emo, ASSETS, send } = require('../utils');

// من الأعلى للأدنى
const STAFF = [
  ['Loop Owner', '#ffffff', [P.Administrator], 'star'],
  ['Loop Co-Owner', '#e3e7ee', [P.Administrator], 'heart'],
  ['Loop Manager', '#c9ced8', [P.ManageGuild, P.ManageChannels, P.ManageRoles, P.BanMembers, P.KickMembers, P.ManageMessages, P.ModerateMembers, P.ViewAuditLog], 'role'],
  ['Loop Admin', '#aab1bf', [P.BanMembers, P.KickMembers, P.ManageMessages, P.ModerateMembers, P.MoveMembers, P.MuteMembers, P.ViewAuditLog], 'claim'],
  ['Loop Moderator', '#8c95a6', [P.ManageMessages, P.ModerateMembers, P.MoveMembers, P.MuteMembers], 'success'],
  ['Loop Support', '#6f798c', [P.ManageMessages], 'ticket'],
];
const onlyOwner = msg => { if (!owners.includes(msg.author.id) && msg.author.id !== msg.guild.ownerId) throw new UserError('هذا الأمر لمالك البوت أو السيرفر فقط.'); };

const commands = [
  { name: 'staffroles', aliases: ['رتب-الادارة'], category: 'settings', async run({ msg }) {
    onlyOwner(msg);
    const icons = msg.guild.premiumTier >= 2; // أيقونات الرتب تحتاج بوست مستوى 2
    const made = [];
    for (const [name, color, permissions, ic] of STAFF) {
      if (msg.guild.roles.cache.some(r => r.name === name)) continue;
      const r = await msg.guild.roles.create({ name, color, permissions, hoist: true }).catch(() => null);
      if (!r) throw new UserError('ما قدرت أنشئ الرتب، تأكد من صلاحياتي.');
      if (icons && emo(ic)) await r.setIcon(path.join(ASSETS, 'emojis', `lp_${ic}.png`)).catch(() => {});
      made.push(r);
    }
    // كل رتبة جديدة تنحط تحت رتبة البوت بالترتيب
    let pos = msg.guild.members.me.roles.highest.position - 1;
    for (const r of made) await r.setPosition(Math.max(1, pos--)).catch(() => {});
    await send(msg, made.length ? `تم إنشاء: ${made.map(r => `<@&${r.id}>`).join(' ')}` : 'رتب الإدارة موجودة من قبل.');
  } },
  { name: 'setbrand', aliases: ['الهوية'], category: 'settings', async run({ msg, client }) {
    if (!owners.includes(msg.author.id)) throw new UserError('هذا الأمر لمالك البوت فقط.');
    const failed = [];
    await client.user.setUsername('System Loop').catch(() => failed.push('الاسم'));
    await client.user.setAvatar(path.join(ASSETS, 'loop-logo.png')).catch(() => failed.push('الصورة'));
    await client.user.setBanner(path.join(ASSETS, 'loop-banner.png')).catch(() => failed.push('البنر'));
    if (failed.length) throw new UserError(`ما تغير: ${failed.join('، ')} (جرب بعد شوي أو من Developer Portal).`);
  } },
];
module.exports = { commands };
