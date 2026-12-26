/*
 * Parse WhatsApp "Export chat" text files (Android and iPhone formats) and compute statistics.
 * Browser: window.ChatAnalyzer. Node: require('./analyzer.js').
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChatAnalyzer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // [date] [time] [am/pm] [separator] rest
  var LINE = /^\u200e?\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?[\s\u202f\u00a0]*([AaPp]\.?\s?[Mm]\.?)?\]?\s*(?:-\s)?(.*)$/;
  var MEDIA = /^(<Media omitted>|<attached: .*>|\u200e?(image|video|audio|sticker|GIF|document) omitted.*|null)$/i;
  var STOP = ('the a an and or but if to of in on at for with is are was were be been it this that i you he she we they me my your our ' +
    'so do did not no yes ok okay just have has had will can what when where who how all im its dont u ur also there then ' +
    'في من على إلى الى عن مع هذا هذه ان أن انا أنا انت هو هي ما لا نعم و يا كان').split(' ');
  var STOPSET = {}; STOP.forEach(function (w) { STOPSET[w] = 1; });
  var EMOJI = /\p{Extended_Pictographic}/gu;

  function detectOrder(lines) {
    var dmy = 0, mdy = 0;
    lines.forEach(function (l) {
      var m = LINE.exec(l); if (!m) return;
      if (m[1].length === 4) return;
      if (+m[1] > 12) dmy++; else if (+m[2] > 12) mdy++;
    });
    return mdy > dmy ? 'MDY' : 'DMY';
  }

  function toDate(m, order) {
    var a = +m[1], b = +m[2], c = +m[3], y, mo, d;
    if (m[1].length === 4) { y = a; mo = b; d = c; }
    else if (order === 'MDY') { mo = a; d = b; y = c; }
    else { d = a; mo = b; y = c; }
    if (y < 100) y += 2000;
    var h = +m[4], mi = +m[5], s = +(m[6] || 0);
    var ap = (m[7] || '').replace(/[.\s]/g, '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return new Date(y, mo - 1, d, h, mi, s);
  }

  /** Returns array of { date, author, text, media, system } */
  function parse(text) {
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var order = detectOrder(lines.slice(0, 2000));
    var out = [], cur = null;
    lines.forEach(function (line) {
      var m = LINE.exec(line);
      if (m && m[8] !== undefined) {
        var rest = m[8], idx = rest.indexOf(': ');
        var date = toDate(m, order);
        if (isNaN(date)) { if (cur) cur.text += '\n' + line; return; }
        if (idx > 0 && idx < 60) {
          var body = rest.slice(idx + 2).replace(/^\u200e/, '');
          cur = { date: date, author: rest.slice(0, idx).replace(/^\u200e/, '').trim(), text: body, media: MEDIA.test(body.trim()), system: false };
        } else cur = { date: date, author: null, text: rest, media: false, system: true };
        out.push(cur);
      } else if (cur && line) cur.text += '\n' + line;
    });
    return out;
  }

  function words(s) {
    return s.toLowerCase().replace(/https?:\/\/\S+/g, ' ').match(/[\p{L}\p{N}']+/gu) || [];
  }

  function stats(messages, opts) {
    opts = opts || {};
    var msgs = messages.filter(function (m) { return !m.system; });
    var people = {}, hours = new Array(24).fill(0), weekdays = new Array(7).fill(0), months = {}, wordCount = {}, emoji = {}, days = {};
    var links = 0, media = 0, deleted = 0;
    msgs.forEach(function (m) {
      var p = people[m.author] || (people[m.author] = { name: m.author, messages: 0, words: 0, media: 0, emoji: 0 });
      p.messages++;
      hours[m.date.getHours()]++;
      weekdays[m.date.getDay()]++;
      var mk = m.date.getFullYear() + '-' + String(m.date.getMonth() + 1).padStart(2, '0');
      months[mk] = (months[mk] || 0) + 1;
      days[m.date.toDateString()] = 1;
      if (m.media) { p.media++; media++; return; }
      if (/^(This message was deleted|You deleted this message|تم حذف هذه الرسالة)/.test(m.text)) { deleted++; return; }
      links += (m.text.match(/https?:\/\//g) || []).length;
      var ws = words(m.text);
      p.words += ws.length;
      ws.forEach(function (w) { if (w.length > 2 && !STOPSET[w] && !/^\d+$/.test(w)) wordCount[w] = (wordCount[w] || 0) + 1; });
      (m.text.match(EMOJI) || []).forEach(function (e) { emoji[e] = (emoji[e] || 0) + 1; p.emoji++; });
    });
    function top(obj, n) { return Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, n); }
    // longest run of consecutive days with at least one message
    var dayList = Object.keys(days).map(function (d) { return new Date(d).getTime(); }).sort(function (a, b) { return a - b; });
    var best = dayList.length ? 1 : 0, run = 1;
    for (var i = 1; i < dayList.length; i++) {
      if (Math.round((dayList[i] - dayList[i - 1]) / 86400000) === 1) { run++; if (run > best) best = run; } else run = 1;
    }
    return {
      total: msgs.length, media: media, links: links, deleted: deleted,
      first: msgs.length ? msgs[0].date : null, last: msgs.length ? msgs[msgs.length - 1].date : null,
      activeDays: dayList.length, longestStreak: best,
      people: Object.keys(people).map(function (k) { return people[k]; }).sort(function (a, b) { return b.messages - a.messages; }),
      hours: hours, weekdays: weekdays, months: top(months, 1e6).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }),
      topWords: top(wordCount, opts.words || 30), topEmoji: top(emoji, opts.emoji || 15)
    };
  }

  return { parse: parse, stats: stats, detectOrder: detectOrder };
});
