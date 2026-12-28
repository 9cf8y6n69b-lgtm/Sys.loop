const { Events, ChannelType } = require('discord.js');
const load = require('../teemcore');
const db = require('../db');
const { findChannel, usage, UserError } = require('../utils');

const commands = [{ name: 'setvoice', aliases: ['رومات-مؤقتة'], category: 'settings', async run({ msg, args, g }) {
  if (args[0] === 'off') { if (g.voice) g.voice.creator = null; db.save(); return; }
  const creator = findChannel(msg.guild, args[0]);
  if (!creator || creator.type !== ChannelType.GuildVoice) throw usage(g, 'setvoice <ايدي روم الإنشاء الصوتي|off> [#روم اللوحة]');
  const v = load('db').guild(msg.guildId).voice;
  v.creator = creator.id; v.category = creator.parentId; db.save();
  const panel = findChannel(msg.guild, args[1]) || msg.channel;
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
