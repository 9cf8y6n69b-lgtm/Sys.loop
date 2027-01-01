// داون: يسحب رتب الإدارة ويحفظها، وفك داون يرجعها. ومعه عرض السوابق
const { PermissionFlagsBits: P } = require('discord.js');
const db = require('../db');
const { UserError, usage, idOf, getMember, send, dm } = require('../utils');

const ADMIN = [P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.ManageMessages, P.ManageWebhooks, P.ManageNicknames,
  P.BanMembers, P.KickMembers, P.ModerateMembers, P.MuteMembers, P.DeafenMembers, P.MoveMembers, P.MentionEveryone, P.ViewAuditLog];
const list = ids => ids.map(id => `<@&${id}>`).join(' ');
const above = (msg, role) => msg.author.id === msg.guild.ownerId || msg.member.roles.highest.position > role.position;
const editable = (guild, r) => !r.managed && r.position < guild.members.me.roles.highest.position;

const commands = [
  { name: 'down', aliases: ['داون'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]), reason = args.slice(1).join(' ') || 'بدون سبب';
    if (!id) throw usage(g, 'داون <@العضو> [السبب]');
    const m = await getMember(msg.guild, id); if (!m) throw new UserError('ما لقيت العضو.');
    if (id === msg.author.id || id === msg.guild.ownerId || m.user.bot) throw new UserError('ما يمدي تسوي داون لهذا العضو.');
    if (!above(msg, m.roles.highest)) throw new UserError('رتبته أعلى منك أو مثلك.');
    const jailed = g.guardSaved?.[id] || []; // رتب المسجون محفوظة من قبل
    const take = [...new Set([...m.roles.cache.keys(), ...jailed])].map(r => msg.guild.roles.cache.get(r))
      .filter(r => r && r.id !== msg.guild.id && editable(msg.guild, r) && ADMIN.some(p => r.permissions.has(p, false))).map(r => r.id);
    if (!take.length) throw new UserError('ما عنده رتب إدارية أقدر أسحبها.');
    const held = take.filter(r => m.roles.cache.has(r));
    if (held.length) await m.roles.remove(held, `داون بواسطة ${msg.author.tag}`).catch(() => { throw new UserError('ما قدرت أسحب رتبه.'); });
    if (g.guardSaved?.[id]) g.guardSaved[id] = jailed.filter(r => !take.includes(r));
    (g.down ||= {})[id] = { roles: [...new Set([...(g.down[id]?.roles || []), ...take])], by: msg.author.id, reason, at: Date.now() };
    db.save();
    await dm(m.user, `تم سحب صلاحياتك في **${msg.guild.name}**\nالسبب: ${reason}`);
    await send(msg, `### داون\n<@${id}>\nالسبب: ${reason}\nالرتب المسحوبة: ${list(take)}`);
  } },
  { name: 'undown', aliases: ['فك-داون', 'فكداون'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]), rec = g.down?.[id];
    if (!rec) throw new UserError('هذا العضو ما عليه داون.');
    if (id === msg.author.id) throw new UserError('ما يمدي تفك نفسك.');
    const m = await getMember(msg.guild, id); if (!m) throw new UserError('العضو مو موجود، رتبه محفوظة لين يرجع.');
    const roles = rec.roles.map(r => msg.guild.roles.cache.get(r)).filter(Boolean);
    if (roles.some(r => !above(msg, r))) throw new UserError('فيه رتبة محفوظة أعلى من رتبتك.');
    if (roles.some(r => !editable(msg.guild, r))) throw new UserError('ارفع رتبة البوت فوق الرتب المحفوظة.');
    const ids = roles.map(r => r.id);
    if (g.prison.jailed[id]) (g.guardSaved ||= {})[id] = [...new Set([...(g.guardSaved[id] || []), ...ids])]; // ترجع مع الإفراج
    else if (ids.length) await m.roles.add(ids).catch(() => { throw new UserError('ما قدرت أرجع الرتب.'); });
    delete g.down[id]; db.save();
  } },
  { name: 'priors', aliases: ['سوابق'], category: 'admin', async run({ msg, args, g }) {
    const id = idOf(args[0]); if (!id) throw usage(g, 'سوابق <@العضو>');
    const p = (g.priors || []).filter(x => x.user === id), w = g.warns.filter(x => x.user === id).length;
    await send(msg, `### سوابق <@${id}> (${p.length})\n` + (p.slice(-10).map(x => `<t:${Math.floor(x.at / 1000)}:d> — ${x.reason}`).join('\n') || 'ما عليه سوابق.') + `\nالتحذيرات: **${w}**`);
    return { silent: true };
  } },
];
module.exports = { commands };
