// بلاغ التخريب في الرومات المؤقتة (منقول من Teem Leo)
const { ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits: P, MessageFlags } = require('discord.js');
const db = require('../db');
const { card, row, btn, eph, dm, isHigh, parseDuration } = require('../utils');

const cool = new Map();
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const conf = id => { const g = db.guild(id); g.reports ||= {}; g.report ||= { channel: null, role: null }; g.voice ||= {}; g.voice.rooms ||= {}; g.voice.bans ||= {}; return g; };
const canReview = (i, g) => isHigh(i.member, g) || i.member.permissions.has(P.ManageChannels) || !!(g.report.role && i.member.roles.cache.has(g.report.role));
const input = (id, label, long, max) => row(new TextInputBuilder().setCustomId(id).setLabel(label)
  .setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(true).setMaxLength(max));
const modal = (id, title, field) => new ModalBuilder().setCustomId(id).setTitle(title).addComponents(field);

function view(rep, mention) {
  const by = rep.handler ? ` — <@${rep.handler}>` : '';
  const status = { open: 'قيد المراجعة', accepted: 'مقبول', rejected: 'مرفوض', closed: 'مغلق' }[rep.status] + by;
  const text = [
    `### بلاغ #${rep.id}${mention ? ` <@&${mention}>` : ''}`,
    `**الروم:** <#${rep.roomId}> (${cut(rep.roomName, 40)})`, `**المالك:** <@${rep.ownerId}>`,
    `**المبلّغ:** <@${rep.reporter}> • <t:${Math.floor(rep.at / 1000)}:R>`, `**السالفة:**\n> ${cut(rep.reason, 500).replace(/\n/g, '\n> ')}`,
    `**الأعضاء وقت البلاغ:** ${cut(rep.members.map(m => `<@${m.id}>`).join(' '), 700)}`, `**الحالة:** ${status}`,
    rep.rejectReason ? `**سبب الرفض:** ${rep.rejectReason}` : '',
    rep.status === 'accepted' ? `**العضو المستهدف:** <@${rep.target}>` : '',
    rep.actions.length ? `**الإجراءات:**\n${rep.actions.slice(-6).join('\n')}` : '',
  ].filter(Boolean).join('\n');
  const a = (k, label, key) => btn(`rp:act:${rep.id}:${k}`, label, key);
  let rows = [];
  if (rep.status === 'open') rows = [row(btn(`rp:acc:${rep.id}`, 'قبول', 'accept'), btn(`rp:rej:${rep.id}`, 'رفض', 'decline'))];
  if (rep.status === 'accepted') rows = [
    row(a('view', 'عرض الروم'), a('lock', 'قفل الروم'), a('rename', 'إعادة الاسم', 'rename'), a('delete', 'حذف الروم', 'close'), a('warn', 'تحذير المالك')),
    row(new StringSelectMenuBuilder().setCustomId(`rp:tgt:${rep.id}`).setPlaceholder('اختر العضو المستهدف')
      .addOptions(rep.members.slice(0, 25).map(m => ({ label: cut(m.name, 100), value: m.id, default: m.id === rep.target })))),
    row(a('dc', 'فصل العضو'), a('ban', 'باند الرومات', 'decline'), a('timeout', 'تايم أوت'), a('unban', 'فك الباند', 'accept'), a('close', 'إغلاق البلاغ')),
  ];
  return card(text, { rows, allow: { roles: mention ? [mention] : [] } });
}

async function start(i) {
  const g = conf(i.guildId), room = i.member.voice?.channelId;
  if (!room || !g.voice.rooms[room]) return i.reply(eph('لازم تكون داخل روم مؤقت عشان تبلّغ.'));
  if (!g.report.channel) return i.reply(eph(`نظام البلاغات غير مفعّل. الإدارة تكتب \`${g.prefix}setreport\``));
  if (Date.now() - (cool.get(i.user.id) || 0) < 120000) return i.reply(eph('انتظر دقيقتين قبل بلاغ جديد.'));
  return i.showModal(modal(`rp:newm:${room}`, 'بلاغ على الروم', input('why', 'وش السالفة؟', true, 500)));
}

async function submit(i, room) {
  const g = conf(i.guildId), r = g.voice.rooms[room], ch = i.guild.channels.cache.get(room);
  if (!r || !ch || i.member.voice?.channelId !== room) return i.reply(eph('لازم تكون داخل الروم وقت إرسال البلاغ.'));
  const dest = i.guild.channels.cache.get(g.report.channel);
  if (!dest) return i.reply(eph('روم البلاغات غير موجود، بلّغ الإدارة.'));
  const members = [...ch.members.values()].filter(m => !m.user.bot).map(m => ({ id: m.id, name: m.displayName }));
  if (!members.some(m => m.id === r.owner)) members.unshift({ id: r.owner, name: 'مالك الروم' });
  const rep = { id: Math.random().toString(36).slice(2, 8), roomId: room, roomName: ch.name, ownerId: r.owner, reporter: i.user.id,
    reason: i.fields.getTextInputValue('why').trim(), members, status: 'open', target: r.owner, actions: [], at: Date.now() };
  if (!(await dest.send(view(rep, g.report.role)).catch(e => (console.error('[report]', e.message), null)))) return i.reply(eph('ما قدرت أرسل البلاغ.'));
  g.reports[rep.id] = rep; db.save(); cool.set(i.user.id, Date.now());
  return i.reply(eph('تم إرسال بلاغك للإدارة، بنرد عليك بالخاص.'));
}

async function banRooms(i, g, rep, ms) {
  const m = await i.guild.members.fetch(rep.target).catch(() => null);
  if (m && isHigh(m, g)) return i.reply(eph('ما تقدر تطبق هذا على الإدارة.'));
  g.voice.bans[rep.target] = { until: ms ? Date.now() + ms : null };
  if (m?.voice.channelId === rep.roomId) await m.voice.disconnect().catch(() => {});
  const when = ms ? `لين <t:${Math.floor((Date.now() + ms) / 1000)}:f>` : 'دائم';
  if (m) dm(m.user, `تم منعك من الرومات المؤقتة (${when}) بسبب بلاغ على **${rep.roomName}**`);
  return done(i, rep, `منع <@${rep.target}> من الرومات (${when})`);
}
function done(i, rep, text) {
  rep.actions.push(`<@${i.user.id}>: ${text}`); db.save();
  return i.update(view(rep));
}

async function act(i, g, rep, action) {
  const ch = i.guild.channels.cache.get(rep.roomId);
  const no = t => i.reply(eph(t)), gone = () => no('الروم ما عاد موجود.');
  const target = () => i.guild.members.fetch(rep.target).catch(() => null);
  if (action === 'view') return ch ? no(`**الروم:** <#${ch.id}>\n**الموجودين:** ${ch.members.map(m => `<@${m.id}>`).join(' ') || '—'}\n**الحد:** ${ch.userLimit || 'بدون'}`) : gone();
  if (action === 'lock') { if (!ch) return gone(); await ch.permissionOverwrites.edit(i.guild.roles.everyone, { Connect: false }); return done(i, rep, 'قفل الروم'); }
  if (action === 'rename') {
    if (!ch) return gone();
    const o = await i.guild.members.fetch(rep.ownerId).catch(() => null);
    ch.setName(`${o?.displayName || 'User'}'s Room`.slice(0, 90)).catch(() => {}); return done(i, rep, 'إعادة اسم الروم');
  }
  if (action === 'delete') { if (!ch) return gone(); delete g.voice.rooms[rep.roomId]; db.save(); await ch.delete().catch(() => {}); return done(i, rep, 'حذف الروم'); }
  if (action === 'warn') {
    const u = await i.client.users.fetch(rep.ownerId).catch(() => null);
    if (u) await dm(u, `وصلنا بلاغ على رومك **${rep.roomName}**: ${rep.reason}\nالتزم بقوانين السيرفر.`);
    return done(i, rep, `تحذير <@${rep.ownerId}>`);
  }
  if (action === 'dc') {
    const m = await target();
    if (!m || m.voice.channelId !== rep.roomId) return no('العضو مو داخل الروم.');
    if (isHigh(m, g)) return no('ما تقدر تطبق هذا على الإدارة.');
    await m.voice.disconnect().catch(() => {}); return done(i, rep, `فصل <@${m.id}>`);
  }
  if (action === 'ban') return banRooms(i, g, rep, 0);
  if (action === 'timeout') return i.showModal(modal(`rp:tom:${rep.id}`, 'تايم أوت من الرومات', input('d', 'المدة مثل 30m أو 2h أو 7d', false, 10)));
  if (action === 'unban') {
    if (!g.voice.bans[rep.target]) return no('هذا العضو ما عليه منع.');
    delete g.voice.bans[rep.target]; return done(i, rep, `فك المنع عن <@${rep.target}>`);
  }
  if (action === 'close') {
    rep.status = 'closed'; rep.handler = i.user.id;
    const u = await i.client.users.fetch(rep.reporter).catch(() => null);
    if (u) dm(u, `تمت معالجة بلاغك عن **${rep.roomName}**، شكراً لك.`);
    db.save(); return i.update(view(rep));
  }
}

async function interaction(i) {
  if (!i.customId?.startsWith('rp:')) return false;
  const [, kind, id, action] = i.customId.split(':');
  if (kind === 'new') { await start(i); return true; }
  if (kind === 'newm') { await submit(i, id); return true; }
  const g = conf(i.guildId), rep = g.reports[id];
  if (!rep) { await i.reply(eph('هذا البلاغ ما عاد موجود.')); return true; }
  if (!canReview(i, g)) { await i.reply(eph('ما عندك صلاحية.')); return true; }
  const dmReporter = async t => { const u = await i.client.users.fetch(rep.reporter).catch(() => null); if (u) await dm(u, t); };
  if (kind === 'acc' || kind === 'rej' || kind === 'rejm') {
    if (rep.status !== 'open') { await i.reply(eph('هذا البلاغ تم التعامل معه.')); return true; }
    if (kind === 'rej') { await i.showModal(modal(`rp:rejm:${id}`, 'سبب رفض البلاغ', input('why', 'السبب', true, 300))); return true; }
    rep.status = kind === 'acc' ? 'accepted' : 'rejected'; rep.handler = i.user.id;
    if (kind === 'rejm') rep.rejectReason = i.fields.getTextInputValue('why').trim();
    db.save(); await i.update(view(rep));
    await dmReporter(kind === 'acc' ? `تم قبول بلاغك عن **${rep.roomName}**` : `تم رفض بلاغك عن **${rep.roomName}**\nالسبب: ${rep.rejectReason}`);
    return true;
  }
  if (rep.status !== 'accepted') { await i.reply(eph('البلاغ مغلق أو ما انقبل.')); return true; }
  if (kind === 'tgt') { rep.target = i.values[0]; db.save(); await i.update(view(rep)); }
  else if (kind === 'tom') {
    const ms = parseDuration(i.fields.getTextInputValue('d'));
    if (!ms) await i.reply(eph('مدة غير صحيحة.')); else await banRooms(i, g, rep, ms);
  } else await act(i, g, rep, action);
  return true;
}
module.exports = { interaction, start };
