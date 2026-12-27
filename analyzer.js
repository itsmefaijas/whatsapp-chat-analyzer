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


  var DAY_MS = 86400000;
  /** Keep messages in a date range (inclusive, 'YYYY-MM-DD' strings or Dates) and optionally from one person. */
  function filter(messages, o) {
    o = o || {};
    var from = o.from ? new Date(o.from + (typeof o.from === 'string' ? 'T00:00:00' : '')) : null;
    var to = o.to ? new Date(o.to + (typeof o.to === 'string' ? 'T23:59:59' : '')) : null;
    return messages.filter(function (m) { return (!from || m.date >= from) && (!to || m.date <= to) && (!o.author || m.author === o.author); });
  }
  function median(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; }
  /**
   * Conversation habits per person: median reply time (minutes, replies within `gapHours`),
   * how many conversations they started (first message after a quiet gap), and their longest message.
   */
  function habits(messages, gapHours) {
    var gap = (gapHours || 6) * 3600000, msgs = messages.filter(function (m) { return !m.system; }), out = {}, prev = null;
    msgs.forEach(function (m) {
      var p = out[m.author] || (out[m.author] = { name: m.author, replies: [], started: 0, longest: '', longestWords: 0 });
      if (!prev || m.date - prev.date >= gap) p.started++;
      else if (prev.author !== m.author) p.replies.push((m.date - prev.date) / 60000);
      if (!m.media) { var w = words(m.text).length; if (w > p.longestWords) { p.longestWords = w; p.longest = m.text; } }
      prev = m;
    });
    return Object.keys(out).map(function (k) { var p = out[k]; return { name: p.name, replyMinutes: median(p.replies), replies: p.replies.length, started: p.started, longest: p.longest, longestWords: p.longestWords }; })
      .sort(function (a, b) { return b.started - a.started; });
  }
  /** 7 x 24 counts: rows Sunday..Saturday, columns hour 0..23. */
  function heatmap(messages) {
    var g = []; for (var d = 0; d < 7; d++) g.push(new Array(24).fill(0));
    messages.forEach(function (m) { if (!m.system) g[m.date.getDay()][m.date.getHours()]++; });
    return g;
  }
  /** Messages containing a word or phrase (case-insensitive), with counts per person and per month. */
  function search(messages, q, limit) {
    q = String(q || '').trim().toLowerCase(); if (!q) return { count: 0, byPerson: [], byMonth: [], hits: [] };
    var byP = {}, byM = {}, hits = [];
    messages.forEach(function (m) {
      if (m.system || m.media || m.text.toLowerCase().indexOf(q) < 0) return;
      byP[m.author] = (byP[m.author] || 0) + 1;
      var mk = m.date.getFullYear() + '-' + String(m.date.getMonth() + 1).padStart(2, '0'); byM[mk] = (byM[mk] || 0) + 1;
      hits.push(m);
    });
    var pairs = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }); };
    return { count: hits.length, byPerson: pairs(byP).sort(function (a, b) { return b[1] - a[1]; }), byMonth: pairs(byM).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }), hits: hits.slice(-(limit || 50)) };
  }
  /** The quietest gap between two messages, in days, with its dates. */
  function longestSilence(messages) {
    var msgs = messages.filter(function (m) { return !m.system; }), best = null;
    for (var i = 1; i < msgs.length; i++) { var g = msgs[i].date - msgs[i - 1].date; if (!best || g > best.ms) best = { ms: g, from: msgs[i - 1].date, to: msgs[i].date }; }
    return best ? { days: Math.round(best.ms / DAY_MS * 10) / 10, from: best.from, to: best.to } : null;
  }
  /** Plain-text summary to share or save. */
  function summary(s, h) {
    var L = ['WhatsApp chat summary', s.first.toDateString() + ' to ' + s.last.toDateString(), s.total + ' messages, ' + s.people.length + (s.people.length === 1 ? ' person, ' : ' people, ') + s.activeDays + ' active days, longest streak ' + s.longestStreak + ' days', ''];
    s.people.slice(0, 10).forEach(function (p) {
      var x = (h || []).filter(function (y) { return y.name === p.name; })[0];
      L.push(p.name + ': ' + p.messages + ' messages (' + Math.round(p.messages / s.total * 100) + '%)' + (x && x.replyMinutes != null ? ', replies in ~' + fmtMin(x.replyMinutes) : '') + (x ? ', started ' + x.started + ' chats' : ''));
    });
    var bh = s.hours.indexOf(Math.max.apply(null, s.hours));
    L.push('', 'Busiest hour: ' + bh + ':00', 'Top words: ' + s.topWords.slice(0, 10).map(function (w) { return w[0]; }).join(', '), 'Top emoji: ' + s.topEmoji.slice(0, 8).map(function (e) { return e[0]; }).join(' '));
    return L.join('\n');
  }
  function fmtMin(m) { if (m == null) return '–'; if (m < 1) return Math.round(m * 60) + ' s'; if (m < 60) return Math.round(m) + ' min'; if (m < 1440) return (Math.round(m / 6) / 10) + ' h'; return (Math.round(m / 144) / 10) + ' days'; }
  /** CSV of every message: date, time, author, text, media. */
  function toCsv(messages) {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, p = function (n) { return String(n).padStart(2, '0'); };
    return ['date,time,author,text,media'].concat(messages.filter(function (m) { return !m.system; }).map(function (m) {
      var d = m.date; return [d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), p(d.getHours()) + ':' + p(d.getMinutes()), m.author, m.media ? '' : m.text, m.media ? 'yes' : ''].map(q).join(',');
    })).join('\n') + '\n';
  }
  /** Read the chat .txt out of an exported .zip (stored or deflated), in the browser or Node 18+. Resolves to text. */
  function unzipChat(buf) {
    var u = new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength), eocd = -1;
    for (var i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return Promise.reject(new Error('Not a zip file'));
    var n = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), pick = null, dec = new TextDecoder();
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      var name = dec.decode(u.subarray(off + 46, off + 46 + nl));
      if (/\.txt$/i.test(name) && !/__MACOSX/.test(name) && (!pick || /_chat\.txt$|WhatsApp Chat/i.test(name))) pick = { method: method, csize: csize, lho: lho };
      off += 46 + nl + xl + cl;
    }
    if (!pick) return Promise.reject(new Error('No .txt chat inside this zip'));
    var start = pick.lho + 30 + dv.getUint16(pick.lho + 26, true) + dv.getUint16(pick.lho + 28, true), data = u.slice(start, start + pick.csize);
    if (pick.method === 0) return Promise.resolve(dec.decode(data));
    if (pick.method !== 8 || typeof DecompressionStream === 'undefined') return Promise.reject(new Error('This zip uses a compression the browser cannot read'));
    var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).arrayBuffer().then(function (ab) { return dec.decode(ab); });
  }

  return { parse: parse, stats: stats, detectOrder: detectOrder, filter: filter, habits: habits, heatmap: heatmap, search: search, longestSilence: longestSilence, summary: summary, fmtMin: fmtMin, toCsv: toCsv, unzipChat: unzipChat };
});
