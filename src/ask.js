// ينتظر رد العضو بنفس الروم لمدة دقيقة
const waiting = new Set();
async function ask(channel, userId) {
  const key = channel.id + userId;
  if (waiting.has(key)) return null;
  waiting.add(key);
  try {
    const got = await channel.awaitMessages({ filter: m => m.author.id === userId, max: 1, time: 60000 });
    return got.first() || null;
  } catch { return null; } finally { waiting.delete(key); }
}
module.exports = { ask, busy: (c, u) => waiting.has(c + u) };
