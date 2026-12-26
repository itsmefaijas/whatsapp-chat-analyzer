(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function n(x) { return Number(x).toLocaleString('en-US'); }

  function hbars(box, rows) {
    box.innerHTML = '';
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat(1));
    rows.forEach(function (r) {
      var row = el('div', null, 'hbar'); row.appendChild(el('span', r[0]));
      var bar = el('i'); bar.style.width = (r[1] / max * 100) + '%'; var wrap = el('span'); wrap.appendChild(bar); row.appendChild(wrap);
      row.appendChild(el('span', n(r[1]))); box.appendChild(row);
    });
  }
  function vbars(box, axis, values, labels) {
    box.innerHTML = ''; axis.innerHTML = '';
    var max = Math.max.apply(null, values.concat(1));
    values.forEach(function (v, i) {
      var b = el('div'); b.style.height = (v / max * 100) + '%'; b.title = labels[i] + ': ' + n(v); box.appendChild(b);
      axis.appendChild(el('span', values.length > 24 && i % 3 ? '' : labels[i]));
    });
  }

  function show(text) {
    var msgs = ChatAnalyzer.parse(text), s = ChatAnalyzer.stats(msgs);
    if (!s.total) { $('error').hidden = false; $('error').textContent = 'No messages found. Is this a WhatsApp "Export chat" .txt file?'; $('report').hidden = true; return; }
    $('error').hidden = true; $('report').hidden = false;
    $('range').textContent = s.first.toDateString() + ' → ' + s.last.toDateString();
    var k = $('kpis'); k.innerHTML = '';
    [['Messages', s.total], ['People', s.people.length], ['Active days', s.activeDays], ['Longest daily streak', s.longestStreak + ' days'], ['Media', s.media], ['Links', s.links], ['Deleted', s.deleted]].forEach(function (x) {
      var d = el('div', x[0], 'kpi'); d.appendChild(el('b', typeof x[1] === 'number' ? n(x[1]) : x[1])); k.appendChild(d);
    });
    hbars($('people'), s.people.slice(0, 15).map(function (p) { return [p.name, p.messages]; }));
    vbars($('hours'), $('hoursAxis'), s.hours, s.hours.map(function (_, i) { return String(i); }));
    hbars($('week'), [6, 0, 1, 2, 3, 4, 5].map(function (i) { return [DAYS[i], s.weekdays[i]]; }));
    vbars($('months'), $('monthsAxis'), s.months.map(function (m) { return m[1]; }), s.months.map(function (m) { return m[0].slice(2); }));
    var w = $('words'); w.innerHTML = '';
    var maxW = s.topWords.length ? s.topWords[0][1] : 1;
    s.topWords.forEach(function (x) { var sp = el('span', x[0]); sp.style.fontSize = (0.85 + x[1] / maxW * 1.4) + 'rem'; sp.title = n(x[1]); w.appendChild(sp); });
    var e = $('emoji'); e.innerHTML = '';
    s.topEmoji.forEach(function (x) { var sp = el('span', x[0], 'emo'); sp.appendChild(el('small', ' ' + n(x[1]))); e.appendChild(sp); });
  }

  function read(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () { show(String(r.result)); };
    r.readAsText(file);
  }
  $('file').addEventListener('change', function () { read($('file').files[0]); });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { read(e.dataTransfer.files[0]); });
  window.__showChat = show; // used by tests
})();
