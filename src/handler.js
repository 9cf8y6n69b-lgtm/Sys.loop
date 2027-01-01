const db = require('./db');
const { exec, allowed } = require('./exec');
const { idOf } = require('./utils');

// أوامر العقوبات تنكتب بدون بادئة: تايم @العضو 10m السبب
const PLAIN = new Set(['تايم', 'فك-تايم', 'تحذير', 'باند', 'فك-باند', 'طرد', 'سجن', 'فك-سجن', 'داون', 'فك-داون', 'سوابق', 'بلاك', 'فك-بلاك']);

module.exports = client => client.on('messageCreate', async msg => {
  if (msg.author.bot || !msg.guild || !msg.member) return;
  const g = db.guild(msg.guildId);
  const prefixed = msg.content.startsWith(g.prefix);
  let text = (prefixed ? msg.content.slice(g.prefix.length) : msg.content).trim();
  text = text.replace(/^فك\s+(داون|تايم|باند|سجن|بلاك)(?=\s|$)/, 'فك-$1');
  const [first, ...args] = text.split(/\s+/);
  if (!first) return;
  let n = first.toLowerCase();
  // الكلام العادي ما يعتبر أمر إلا إذا بعد الكلمة منشن أو ايدي
  if (!prefixed && (!PLAIN.has(n) || !idOf(args[0]))) return;
  n = g.aliases[n] || n;
  const cmd = client.commands.get(n) || client.aliasMap.get(n);
  if (!cmd || (!prefixed && !allowed(msg.member, cmd, g))) return;
  exec(client, cmd, msg, args, g);
});
