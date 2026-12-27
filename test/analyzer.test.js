const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../analyzer.js');

const android = [
  '25/12/2026, 21:03 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.',
  '25/12/2026, 21:03 - Faijas: Salam! Are we meeting in Sohar tomorrow? 😀',
  '25/12/2026, 21:05 - Sara: Yes, office at 10',
  'bring the laptop please 👍👍',
  '26/12/2026, 09:15 - Faijas: <Media omitted>',
  '27/12/2026, 13:40 - Sara: https://example.com plan ready'
].join('\n');

const ios = [
  '\u200e[12/25/26, 9:03:10\u202fPM] Sara: Hello there',
  '[12/25/26, 9:04:00 PM] Omar: \u200eimage omitted',
  '[12/26/26, 12:30:00 AM] Sara: Good night 🌙'
].join('\n');

test('Android format with system line and multi-line message', () => {
  const m = A.parse(android);
  assert.equal(m.length, 5);
  assert.equal(m[0].system, true);
  assert.equal(m[2].author, 'Sara');
  assert.equal(m[2].text, 'Yes, office at 10\nbring the laptop please 👍👍');
  assert.equal(m[3].media, true);
  assert.equal(m[1].date.getHours(), 21);
  assert.equal(m[1].date.getDate(), 25);
});

test('iPhone format, month-first dates, 12-hour clock', () => {
  const m = A.parse(ios);
  assert.equal(m.length, 3);
  assert.equal(m[0].author, 'Sara');
  assert.equal(m[0].date.getHours(), 21);
  assert.equal(m[0].date.getMonth(), 11);
  assert.equal(m[1].media, true);
  assert.equal(m[2].date.getHours(), 0);
  assert.equal(m[2].date.getDate(), 26);
});

test('stats', () => {
  const s = A.stats(A.parse(android));
  assert.equal(s.total, 4);
  assert.equal(s.media, 1);
  assert.equal(s.links, 1);
  assert.equal(s.people[0].messages, 2);
  assert.equal(s.activeDays, 3);
  assert.equal(s.longestStreak, 3);
  assert.equal(s.hours[21], 2);
  assert.deepEqual(s.topEmoji[0], ['👍', 2]);
  assert.ok(s.topWords.some(([w]) => w === 'sohar'));
  assert.ok(!s.topWords.some(([w]) => w === 'the'));
});

test('ambiguous dates default to day-first', () => {
  assert.equal(A.detectOrder(['01/02/2026, 10:00 - A: x']), 'DMY');
  assert.equal(A.detectOrder(['02/13/2026, 10:00 - A: x']), 'MDY');
});

const fs = require('node:fs');
const path = require('node:path');
const chat = [
  '01/12/2026, 08:00 - Faijas: Good morning, meeting today?',
  '01/12/2026, 08:10 - Sara: Yes at 10',
  '01/12/2026, 08:12 - Faijas: Great, see you at the office',
  '01/12/2026, 08:42 - Sara: Running late, traffic near Sohar roundabout today sorry',
  '05/12/2026, 20:00 - Sara: Did you send the invoice?',
  '05/12/2026, 20:05 - Faijas: Sending the invoice now',
  '06/12/2026, 07:00 - Faijas: Invoice sent'
].join('\n');

test('habits: reply times, starters, longest message', () => {
  const h = A.habits(A.parse(chat));
  const f = h.find(x => x.name === 'Faijas'), s = h.find(x => x.name === 'Sara');
  assert.equal(f.started, 2); assert.equal(s.started, 1);
  assert.equal(s.replyMinutes, 20); assert.equal(f.replyMinutes, 3.5);
  assert.match(s.longest, /roundabout/); assert.equal(A.fmtMin(90), '1.5 h'); assert.equal(A.fmtMin(0.5), '30 s');
});

test('filter, heatmap, search, silence', () => {
  const m = A.parse(chat);
  assert.equal(A.filter(m, { from: '2026-12-05' }).length, 3);
  assert.equal(A.filter(m, { to: '2026-12-01', author: 'Sara' }).length, 2);
  const g = A.heatmap(m); assert.equal(g.length, 7); assert.equal(g[2][8], 4, '1 Dec 2026 is a Tuesday');
  const r = A.search(m, 'INVOICE'); assert.equal(r.count, 3); assert.deepEqual(r.byPerson[0], ['Faijas', 2]); assert.deepEqual(r.byMonth, [['2026-12', 3]]);
  const q = A.longestSilence(m); assert.ok(q.days > 4 && q.days < 4.6);
});

test('summary and CSV', () => {
  const m = A.parse(chat), s = A.stats(m), t = A.summary(s, A.habits(m));
  assert.match(t, /7 messages, 2 people/); assert.match(t, /Faijas: 4 messages \(57%\)/);
  const csv = A.toCsv(m).trim().split('\n'); assert.equal(csv.length, 8); assert.equal(csv[1], '2026-12-01,08:00,Faijas,"Good morning, meeting today?",');
});

test('reads the chat out of an exported zip', async () => {
  for (const f of ['chat-deflate.zip', 'chat-stored.zip']) {
    const buf = fs.readFileSync(path.join(__dirname, 'fixtures', f));
    const text = await A.unzipChat(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
    const m = A.parse(text); assert.equal(m.length, 2, f); assert.equal(m[1].author, 'Omar');
  }
  await assert.rejects(A.unzipChat(new Uint8Array([1, 2, 3]).buffer));
});
