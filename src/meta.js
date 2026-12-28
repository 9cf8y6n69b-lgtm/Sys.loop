// وصف كل أمر + تصنيفه + خياراته (تستخدم في help والداشبورد وأوامر السلاش)
const o = (n, t, d, r = false, x = {}) => ({ n, t, d, r, ...x });
const U = (n, d, r = true) => o(n, 'user', d, r), Ro = (n, d, r = true) => o(n, 'role', d, r), Ch = (n, d, r = false) => o(n, 'channel', d, r);
const S = (n, d, r = true, x) => o(n, 'string', d, r, x), I = (n, d, r = true, x) => o(n, 'int', d, r, x), B = (n, d) => o(n, 'bool', d), F = (n, d) => o(n, 'file', d);
const reason = S('reason', 'السبب', false);
const mt = { user: id => `<@${id}>`, role: id => `<@&${id}>`, channel: id => `<#${id}>` };

const CATS = {
  admin: 'الإدارة', roles: 'الرتب', channels: 'الرومات', voice: 'الصوتيات', messages: 'الرسائل', protection: 'الحماية',
  jail: 'السجن والبلاك ليست', welcome: 'الترحيب', tickets: 'التكت', auto: 'الأنظمة التلقائية', logs: 'اللوقات', settings: 'الإعدادات', info: 'عام',
};
const ST = ['badwords', 'spam', 'invites', 'links', 'repeat', 'imgmulti'].map(v => [v, v]);
const META = {
  top: ['info', 'التوب', []],
  streak: ['info', 'الستريك', []],
  setstreak: ['settings', 'روم الستريك', [Ch('channel', 'الروم (فاضي = إيقاف)')], o => [o.channel ? mt.channel(o.channel) : 'off']],
  staffroles: ['settings', 'رتب الإدارة', []],
  setbrand: ['settings', 'هوية البوت', []],
  setvoice: ['settings', 'الرومات المؤقتة', [Ch('creator', 'روم الإنشاء الصوتي (فاضي = ينشئ كل شي)'), Ch('panel', 'روم اللوحة')]],
  // الإدارة
  ban: ['admin', 'حظر', [U('user', 'العضو'), reason]],
  unban: ['admin', 'فك الحظر', [S('id', 'ايدي العضو'), reason]],
  timeout: ['admin', 'تايم أوت', [U('user', 'العضو'), S('duration', 'المدة مثل 10m أو 2h أو 1d'), reason]],
  untimeout: ['admin', 'فك التايم أوت', [U('user', 'العضو'), reason]],
  kick: ['admin', 'طرد', [U('user', 'العضو'), reason]],
  warn: ['admin', 'تحذير', [U('user', 'العضو'), reason]],
  warnings: ['admin', 'التحذيرات', [U('user', 'العضو (فاضي = كل السيرفر)', false)]],
  clearwarns: ['admin', 'مسح التحذيرات', [U('user', 'العضو', false), B('all', 'مسح كل تحذيرات السيرفر')], o => o.all ? ['all'] : o.user ? [mt.user(o.user)] : []],
  delwarn: ['admin', 'حذف تحذير', [I('number', 'رقم التحذير')]],
  nick: ['admin', 'تغيير الاسم', [U('user', 'العضو'), S('name', 'الاسم الجديد', false)]],
  slowmode: ['admin', 'الوضع البطيء', [S('time', 'المدة مثل 5s أو 1m أو off')]],
  blockimg: ['admin', 'منع الصور', [U('user', 'العضو')]],
  blockvoice: ['admin', 'منع الفويس', [U('user', 'العضو')]],
  // الرتب
  addrole: ['roles', 'إعطاء رتبة', [U('user', 'العضو'), Ro('role', 'الرتبة')]],
  removerole: ['roles', 'سحب رتبة', [U('user', 'العضو'), Ro('role', 'الرتبة')]],
  createrole: ['roles', 'إنشاء رتبة', [S('name', 'اسم الرتبة')]],
  deleterole: ['roles', 'حذف رتبة', [Ro('role', 'الرتبة')]],
  images: ['roles', 'رتبة الصور', [U('user', 'العضو')]],
  here: ['roles', 'رتبة الهير', [U('user', 'العضو')]],
  live: ['roles', 'رتبة اللايف', [U('user', 'العضو')]],
  customrole: ['roles', 'رتبة مخصصة', [U('user', 'العضو'), S('name', 'اسم الرتبة')]],
  delcustomrole: ['roles', 'حذف رتبة مخصصة', [U('user', 'العضو')]],
  // الرومات
  lock: ['channels', 'قفل', [Ch('channel', 'الروم (فاضي = الحالي)')]],
  ochat: ['channels', 'فتح', [Ch('channel', 'الروم (فاضي = الحالي)')]],
  rename: ['channels', 'تغيير اسم الروم', [S('name', 'الاسم الجديد'), Ch('channel', 'الروم (فاضي = الحالي)')], o => [...(o.channel ? [mt.channel(o.channel)] : []), ...o.name.split(/\s+/)]],
  // الصوتيات
  vkick: ['voice', 'طرد صوتي', [U('user', 'العضو')]],
  vmute: ['voice', 'ميوت صوتي', [U('user', 'العضو')]],
  vdeafen: ['voice', 'دفن صوتي', [U('user', 'العضو')]],
  vpull: ['voice', 'سحب', [U('user', 'العضو')]],
  // الرسائل
  clear: ['messages', 'مسح', [I('count', 'العدد من 1 إلى 100', true, { min: 1, max: 100 }), U('user', 'مسح رسائل عضو فقط', false)]],
  say: ['messages', 'قول', [Ch('channel', 'الروم', true), S('text', 'الكلام')]],
  // الحماية
  protect: ['protection', 'الحماية', [S('feature', 'نوع الحماية', true, { ch: ST }), S('state', 'التشغيل', true, { ch: [['on', 'تشغيل'], ['off', 'إيقاف']] })]],
  badword: ['protection', 'الكلمات الممنوعة', [S('action', 'الإجراء', true, { ch: [['add', 'إضافة'], ['remove', 'حذف'], ['list', 'عرض']] }), S('word', 'الكلمة', false)]],
  exempt: ['protection', 'استثناء من الحماية', [Ro('role', 'الرتبة', false), Ch('channel', 'الروم')]],
  // السجن والبلاك ليست
  setblacklist: ['jail', 'تجهيز البلاك ليست', [Ro('role', 'رتبة موجودة (فاضي = ينشئ جديدة)', false)]],
  blacklist: ['jail', 'بلاك ليست', [U('user', 'العضو'), reason]],
  unblacklist: ['jail', 'فك البلاك ليست', [U('user', 'العضو')]],
  blexempt: ['jail', 'إعفاء من البلاك ليست', [U('user', 'العضو', false), Ro('role', 'الرتبة', false)]],
  setprison: ['jail', 'تجهيز السجن', [Ch('channel', 'الروم الصوتي للسجن (فاضي = ينشئه)')]],
  prison: ['jail', 'سجن', [U('user', 'العضو'), S('duration', 'المدة مثل 30m أو 2h'), reason]],
  unprison: ['jail', 'فك السجن', [U('user', 'العضو')]],
  prisoners: ['jail', 'المسجونين', []],
  // الترحيب
  setwelcome: ['welcome', 'روم الترحيب', [Ch('channel', 'الروم')], o => [o.channel ? mt.channel(o.channel) : 'off']],
  welcomepos: ['welcome', 'مكان صورة الترحيب', [I('x', 'مركز الدائرة أفقي'), I('y', 'مركز الدائرة عمودي'), I('size', 'قطر الدائرة')]],
  testwelcome: ['welcome', 'تجربة الترحيب', []],
  welcomedm: ['welcome', 'ترحيب الخاص', [S('text', 'النص أو off')]],
  autorole: ['welcome', 'رتبة تلقائية', [Ro('role', 'الرتبة')]],
  // التكت
  ticketpanel: ['tickets', 'لوحة التكت', [Ch('channel', 'الروم (فاضي = الحالي)')]],
  ticketcat: ['tickets', 'أقسام التكت', [S('action', 'الإجراء', true, { ch: [['add', 'إضافة'], ['remove', 'حذف'], ['list', 'عرض']] }), S('name', 'اسم القسم', false), Ro('role', 'رتبة القسم', false), S('desc', 'الوصف', false), S('emoji', 'الايموجي', false)],
    o => o.action === 'add' ? ['add', o.name || '', '|', o.desc || '', '|', o.emoji || '', '|', o.role ? mt.role(o.role) : ''].join(' ').split(/\s+/) : [o.action, ...(o.name || '').split(/\s+/)].filter(Boolean)],
  ticketset: ['tickets', 'إعدادات التكت', [S('key', 'الإعداد', true, { ch: [['requests', 'روم الطلبات'], ['log', 'روم النسخ'], ['category', 'ايدي الكاتيجوري'], ['mode', 'النوع select/button'], ['panelimage', 'صورة اللوحة'], ['insideimage', 'صورة داخل التكت'], ['requestimage', 'صورة الطلبات']] }), S('value', 'القيمة (روم أو رابط أو ايدي)')],
    o => [o.key, /^\d{15,20}$/.test(o.value) && ['requests', 'log'].includes(o.key) ? mt.channel(o.value) : o.value]],
  // الأنظمة التلقائية
  autoreply: ['channels', 'رد تلقائي', [S('action', 'الإجراء', true, { ch: [['add', 'إضافة رد نصي'], ['addreact', 'إضافة رياكشن'], ['wildcard', 'تبديل: يرد لو الكلمة داخل الرسالة'], ['remove', 'حذف'], ['list', 'عرض']] }), S('trigger', 'الكلمة', false), S('response', 'الرد أو الايموجيات', false)],
    o => [o.action, ...[o.trigger, o.response].filter(Boolean).join(' | ').split(/\s+/)]],
  autoline: ['channels', 'خط تلقائي', [Ch('channel', 'الروم', true)]],
  setline: ['channels', 'صورة الخط', [S('url', 'الرابط أو default')]],
  autoreact: ['channels', 'رياكشن تلقائي', [Ch('channel', 'الروم', true), S('type', 'متى يتفاعل', true, { ch: [['text', 'رسائل نصية'], ['image', 'صور'], ['all', 'الكل'], ['off', 'إيقاف']] }), S('emojis', 'الايموجيات', false)],
    o => o.type === 'off' ? [mt.channel(o.channel), 'off'] : [mt.channel(o.channel), o.type, ...(o.emojis || '').split(/\s+/).filter(Boolean)]],
  colors: ['auto', 'الألوان', []],
  setcustomroom: ['auto', 'روم الرتب المخصصة', [Ch('channel', 'الروم')], o => [o.channel ? mt.channel(o.channel) : 'off']],
  setcustomanchor: ['auto', 'موضع الرتب المخصصة', [Ro('role', 'الرتبة')]],
  // اللوقات
  logs: ['logs', 'إنشاء رومات اللوق كاملة', []],
  setlog: ['logs', 'روم اللوق', [S('type', 'النوع أو all', true, { ac: 'logs' }), Ch('channel', 'الروم')], o => [o.type, o.channel ? mt.channel(o.channel) : 'off']],
  // الإعدادات
  setprefix: ['settings', 'البادئة', [S('prefix', 'البادئة')]],
  highrole: ['settings', 'الرتبة العليا', [Ro('role', 'الرتبة')]],
  setwarnrole: ['settings', 'رتبة التحذير', [Ro('role', 'الرتبة')]],
  setspecial: ['settings', 'الرتب الخاصة', [S('type', 'النوع', true, { ch: [['images', 'صور'], ['here', 'هير'], ['live', 'لايف']] }), Ro('role', 'الرتبة')]],
  perm: ['settings', 'صلاحية الأمر', [S('command', 'الأمر', true, { ac: 'cmds' }), Ro('role', 'الرتبة', false), B('clear', 'مسح كل رتب هذا الأمر')],
    o => [o.command, o.clear ? 'clear' : o.role ? mt.role(o.role) : ''].filter(Boolean)],
  alias: ['settings', 'إضافة اختصار', [S('short', 'الاختصار'), S('command', 'الأمر', true, { ac: 'cmds' })]],
  unalias: ['settings', 'حذف اختصار', [S('short', 'الاختصار')]],
  aliases: ['settings', 'الاختصارات', []],
  setstatus: ['settings', 'حالة البوت', [S('type', 'النوع', true, { ch: [['playing', 'يلعب'], ['streaming', 'بث'], ['watching', 'يشاهد'], ['listening', 'يستمع'], ['competing', 'يتنافس'], ['off', 'إزالة']] }), S('text', 'النص', false), S('url', 'رابط البث', false)],
    o => [o.type, ...(o.text || '').split(/\s+/).filter(Boolean), ...(o.url ? [o.url] : [])]],
  backup: ['settings', 'نسخة احتياطية', [Ch('channel', 'الروم (فاضي = الخاص)')], o => o.channel ? [mt.channel(o.channel)] : []],
  restore: ['settings', 'استرجاع', []],
  addemoji: ['settings', 'إضافة إيموجي', [S('emoji', 'الايموجي أو رابط', false), S('name', 'الاسم', false), F('file', 'صورة')]],
  rules: ['settings', 'القوانين', [Ch('channel', 'الروم (فاضي = الحالي)')]],
  id: ['info', 'البطاقة', [U('user', 'العضو', false)]],
  hide: ['channels', 'إخفاء', [Ch('channel', 'الشات')]],
  show: ['channels', 'إظهار', [Ch('channel', 'الشات')]],
  hideall: ['channels', 'إخفاء الكل', []],
  mhide: ['channels', 'إخفاء متعدد', [S('list', '#شات #شات')]],
  mshow: ['channels', 'إظهار متعدد', [S('list', '#شات #شات')]],
  line: ['channels', 'خط', []],
  cline: ['channels', 'إلغاء الخط', [Ch('channel', 'الشات')]],
  dautoreply: ['channels', 'حذف رد بالكلمة', [S('word', 'الكلمة')]],
  dreply: ['channels', 'حذف رد بالرقم', [I('number', 'رقم الرد')]],
  setrchat: ['channels', 'شات الردود', [Ch('channel', 'الشات')]],
  dltrchat: ['channels', 'حذف شات الردود', [Ch('channel', 'الشات')]],
  setpic: ['channels', 'شات صور', [Ch('channel', 'الشات')]],
  avtchats: ['channels', 'شات أفتارات', [Ch('channel', 'الشات')]],
  avtclear: ['channels', 'مسح شاتات الأفتارات', []],
  feedrate: ['channels', 'شات التقييم', [Ch('channel', 'الشات')]],
  feel: ['channels', 'روم القصايد', [Ch('channel', 'الشات')]],
  absrooms: ['channels', 'روم الغياب', [Ch('channel', 'الشات')]],
  setclear: ['channels', 'مسح تلقائي', [Ch('channel', 'الشات'), S('time', '10s أو 5m أو off')]],
  setecolor: ['channels', 'لون الإمبد', [S('color', '#ff0000')]],
  embed: ['channels', 'إمبد', [Ch('channel', 'الشات'), S('text', 'الكلام')]],
  unwarn: ['admin', 'شيل تحذيرات بعدد', []],
  setrenameguard: ['settings', 'حماية اسم الروم المؤقت', []],
  setrolelog: ['settings', 'لوق سحب الرتب', []],
  reactrole: ['settings', 'رتبة برياكشن', [S('message', 'ايدي الرسالة'), S('emoji', 'الايموجي'), Ro('role', 'الرتبة')]],
  setreport: ['settings', 'بلاغات الرومات المؤقتة', []],
  // عام
  help: ['info', 'المساعدة', []],
};
const optsUsage = (name, prefix = '!') => { const m = META[name]; return `${prefix}${name} ` + (m?.[2] || []).filter(x => x.t !== 'file').map(x => x.r ? `<${x.d}>` : `[${x.d}]`).join(' '); };
module.exports = { META, CATS, optsUsage };

// بناء مصفوفة args من الخيارات (يستخدمها السلاش والداشبورد)
function buildArgs(name, o) {
  const m = META[name]; if (!m) return [];
  if (m[3]) return m[3](o).filter(x => x !== undefined && x !== '');
  const a = [];
  for (const x of m[2]) {
    const v = o[x.n]; if (v === undefined || v === null || v === '' || x.t === 'file' || x.t === 'bool') continue;
    if (mt[x.t]) a.push(mt[x.t](v)); else a.push(...String(v).split(/\s+/).filter(Boolean));
  }
  return a;
}
module.exports.buildArgs = buildArgs;
