const { Events, ChannelType } = require('discord.js');
const load = require('../teemcore');
const db = require('../db');
const { findChannel, UserError } = require('../utils');

const commands = [{ name: 'setvoice', aliases: ['رومات-مؤقتة'], category: 'settings', async run({ msg, args, g }) {
  if (args[0] === 'off') { if (g.voice) g.voice.creator = null; db.save(); return; }
  let creator = args[0] ? findChannel(msg.guild, args[0]) || msg.guild.channels.cache.find(c => c.type === ChannelType.GuildVoice && c.name === args.join(' ')) : null;
  let panelCh = findChannel(msg.guild, args[1]);
  if (!args[0]) creator = msg.guild.channels.cache.get(g.voice?.creator) || null; // مجهز من قبل: نرسل اللوحة بس
  if (args[0] && creator?.type !== ChannelType.GuildVoice) throw new UserError(`ما لقيت روم صوتي. اكتب \`${g.prefix}setvoice\` بدون شي وأنا أنشئ الرومات.`);
  if (!creator) { // ينشئ كل شي لحاله
    try {
      const cat = await msg.guild.channels.create({ name: 'الرومات المؤقتة', type: ChannelType.GuildCategory });
      creator = await msg.guild.channels.create({ name: '➕ إنشاء روم', type: ChannelType.GuildVoice, parent: cat.id });
      panelCh = await msg.guild.channels.create({ name: 'التحكم-بالروم', type: ChannelType.GuildText, parent: cat.id });
    } catch { throw new UserError('ما قدرت أنشئ الرومات، اعطني صلاحية Manage Channels.'); }
  }
  const v = load('db').guild(msg.guildId).voice;
  v.creator = creator.id; v.category = creator.parentId; db.save();
  const panel = panelCh || msg.channel;
  await panel.send({ files: [require('../utils').imgFile('control-cover.png', 'control.png')] }).then(() => panel.send(load('voice').panelPayload(msg.guild))).catch(() => { throw new UserError('ما قدرت أرسل اللوحة.'); });
} }];

function init(client) {
  const voice = load('voice'), logs = load('voicelogs'), msgs = load('msglog');
  const err = e => console.error('[teem]', e);
  voice.start(client);
  client.once(Events.ClientReady, () => load('icons').ensure(client).catch(err));
  client.on(Events.VoiceStateUpdate, (o, n) => { voice.onVoice(o, n).catch(err); logs.onVoice(o, n).catch(err); });
  client.on(Events.MessageCreate, m => msgs.onCreate(m).catch(err));
  client.on(Events.MessageDelete, m => msgs.onDelete(m).catch(err));
  client.on(Events.MessageUpdate, (o, n) => msgs.onUpdate(o, n).catch(err));
}
async function interaction(i) {
  if (!i.customId?.startsWith('v:')) return false;
  await load('voice').handle(i); return true;
}
module.exports = { commands, init, interaction };
