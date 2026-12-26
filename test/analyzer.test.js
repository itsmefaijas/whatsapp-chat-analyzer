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
