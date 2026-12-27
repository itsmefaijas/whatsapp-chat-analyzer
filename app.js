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

  var ALL = [], VIEW = [], lastSummary = '';
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function show(text) {
    ALL = ChatAnalyzer.parse(text);
    var s0 = ChatAnalyzer.stats(ALL);
    if (!s0.total) { $('error').hidden = false; $('error').textContent = 'No messages found. Is this a WhatsApp "Export chat" .txt or .zip file?'; $('report').hidden = true; return; }
    $('fFrom').value = iso(s0.first); $('fTo').value = iso(s0.last); $('fFrom').min = $('fTo').min = iso(s0.first); $('fFrom').max = $('fTo').max = iso(s0.last);
    var sel = $('fWho'); sel.length = 1; s0.people.forEach(function (p) { var o = el('option', p.name); o.value = p.name; sel.appendChild(o); });
    $('q').value = ''; draw();
  }
  function draw() {
    VIEW = ChatAnalyzer.filter(ALL, { from: $('fFrom').value, to: $('fTo').value, author: $('fWho').value });
    var msgs = VIEW, s = ChatAnalyzer.stats(msgs);
    if (!s.total) { $('error').hidden = false; $('error').textContent = 'No messages in this date range for this person.'; $('kpis').innerHTML = ''; return; }
    $('error').hidden = true; $('report').hidden = false;
    var hb = ChatAnalyzer.habits(msgs), quiet = ChatAnalyzer.longestSilence(msgs);
    lastSummary = ChatAnalyzer.summary(s, hb);
    $('range').textContent = s.first.toDateString() + ' → ' + s.last.toDateString();
    var k = $('kpis'); k.innerHTML = '';
    [['Messages', s.total], ['People', s.people.length], ['Active days', s.activeDays], ['Longest daily streak', s.longestStreak + ' days'], ['Media', s.media], ['Links', s.links], ['Deleted', s.deleted], ['Longest quiet spell', quiet ? quiet.days + ' days' : '–']].forEach(function (x) {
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
    var tb = $('habits'); tb.innerHTML = '';
    hb.forEach(function (p) {
      var tr = el('tr'); tr.appendChild(el('td', p.name)); tr.appendChild(el('td', n(p.started))); tr.appendChild(el('td', p.replyMinutes == null ? '–' : ChatAnalyzer.fmtMin(p.replyMinutes)));
      var td = el('td', p.longestWords ? p.longestWords + ' words' : '–'); if (p.longest) td.title = p.longest.slice(0, 400); tr.appendChild(td); tb.appendChild(tr);
    });
    var g = ChatAnalyzer.heatmap(msgs), max = 1, hm = $('heat'); g.forEach(function (r) { r.forEach(function (v) { if (v > max) max = v; }); });
    hm.innerHTML = ''; hm.appendChild(el('span'));
    for (var hcol = 0; hcol < 24; hcol++) hm.appendChild(el('span', hcol % 3 ? '' : String(hcol), 'hl'));
    [6, 0, 1, 2, 3, 4, 5].forEach(function (d) {
      hm.appendChild(el('span', DAYS[d].slice(0, 3), 'dl'));
      g[d].forEach(function (v, hcol) { var c = el('i'); c.style.opacity = v ? (0.15 + 0.85 * v / max).toFixed(2) : '0.05'; c.title = DAYS[d] + ' ' + hcol + ':00 · ' + n(v); hm.appendChild(c); });
    });
    find();
  }
  function find() {
    var r = ChatAnalyzer.search(VIEW, $('q').value, 30), ul = $('qHits'); ul.innerHTML = ''; $('qPeople').innerHTML = '';
    if (!$('q').value.trim()) { $('qOut').textContent = ''; return; }
    $('qOut').textContent = n(r.count) + ' message' + (r.count === 1 ? '' : 's') + ' mention "' + $('q').value.trim() + '"' + (r.count > 30 ? ' (latest 30 shown)' : '');
    if (r.count) hbars($('qPeople'), r.byPerson);
    r.hits.slice().reverse().forEach(function (m) { var li = el('li'); li.appendChild(el('small', m.date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + m.author)); li.appendChild(el('span', m.text.length > 280 ? m.text.slice(0, 280) + '…' : m.text)); ul.appendChild(li); });
  }
  function save(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  ['fFrom', 'fTo', 'fWho'].forEach(function (id) { $(id).addEventListener('change', draw); });
  $('fReset').onclick = function () { if (!ALL.length) return; var s0 = ChatAnalyzer.stats(ALL); $('fFrom').value = iso(s0.first); $('fTo').value = iso(s0.last); $('fWho').value = ''; draw(); };
  $('q').addEventListener('input', find);
  $('copySum').onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText(lastSummary); $('copySum').textContent = 'Copied'; setTimeout(function () { $('copySum').textContent = 'Copy summary'; }, 1200); };
  $('dlSum').onclick = function () { save('chat-summary.txt', lastSummary, 'text/plain'); };
  $('dlCsv').onclick = function () { save('chat-messages.csv', ChatAnalyzer.toCsv(VIEW), 'text/csv'); };
  $('demo').onclick = function () {
    var names = ['Aisha', 'Rahul', 'Omar'], lines = ['01/10/2026, 09:00 - Messages and calls are end-to-end encrypted.'], phrases = ['Good morning! ☀️', 'Meeting at 10 in Sohar?', 'Yes, see you there 👍', 'Can you send the invoice?', 'Sent the invoice 📄', 'Shukran 🙏', 'Lunch today? 🍛', 'Running late, traffic 🚗', '<Media omitted>', 'Inshallah tomorrow', 'Great work team 🎉', 'https://example.com/plan', 'Call me when free 📞'];
    var t = new Date(2026, 9, 1, 9, 5), seed = 7; function rnd(k) { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * k); }
    for (var i = 0; i < 420; i++) {
      t = new Date(t.getTime() + (rnd(10) < 7 ? (2 + rnd(40)) * 60000 : (5 + rnd(30)) * 3600000));
      var p = function (x) { return String(x).padStart(2, '0'); };
      lines.push(p(t.getDate()) + '/' + p(t.getMonth() + 1) + '/' + t.getFullYear() + ', ' + p(t.getHours()) + ':' + p(t.getMinutes()) + ' - ' + names[rnd(names.length)] + ': ' + phrases[rnd(phrases.length)]);
    }
    show(lines.join('\n'));
  };

  function read(file) {
    if (!file) return;
    var r = new FileReader();
    if (/\.zip$/i.test(file.name) || file.type === 'application/zip') {
      r.onload = function () { ChatAnalyzer.unzipChat(r.result).then(show, function (e) { $('error').hidden = false; $('error').textContent = e.message + '. You can also unzip it and choose the .txt file.'; }); };
      r.readAsArrayBuffer(file);
    } else { r.onload = function () { show(String(r.result)); }; r.readAsText(file); }
  }
  $('file').addEventListener('change', function () { read($('file').files[0]); });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { read(e.dataTransfer.files[0]); });
  window.__showChat = show; // used by tests
})();
