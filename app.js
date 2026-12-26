(function () {
  'use strict';
  var O = window.Okiba, $ = function (id) { return document.getElementById(id); }, f = $('f'), out = $('out'), sent = {}, opened = {}, timer;
  function ev(name, p) { if (window.gtag) window.gtag('event', name, p || {}); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function num(id, min, max) { var i = $(id), t = i.value; if (i.validity.badInput) return NaN; if (t === '') return null; var n = +t; if (id === 'units' || id === 'reg' || id === 'large') { if (n % 1) return NaN; } else n = Math.floor(n); return isNaN(n) || n < min || n > max ? NaN : n; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var now = new Date(), s0 = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 14));
  if (!$('start').value) { $('start').value = iso(s0); $('end').value = iso(new Date(+s0 + 29 * 864e5)); }

  // [倉庫の広さ, 台数, 箱, 大きい箱, 仮の月額(屋内), 仮の月額(屋外)]。月額は広さ帯ごとの実測の中央値から(出典は画面に記載)
  var Q = { box: ['S', 1, 10, 0, 7000, 4000], one: ['L', 1, 10, 1, 21000, 11000], many: ['L', 2, 20, 2, 35000, 22000] };
  var own = false;                                       // 本人が月額を入れたか。入れた後は上書きも仮の扱いもしない
  function guess() { return Q[f.elements.q.value][f.elements.place.value === 'out' ? 5 : 4]; }
  function isGuess() { return !own && +$('rent').value === guess(); }
  function rentPreset() { if (!own) $('rent').value = guess(); }
  $('rent').addEventListener('input', function () { own = $('rent').value !== ''; });
  function preset() { var p = Q[f.elements.q.value]; $('size').value = p[0]; $('units').value = p[1]; $('reg').value = p[2]; $('large').value = p[3]; rentPreset(); }
  Array.prototype.forEach.call(f.elements.q, function (r) { r.addEventListener('change', preset); });
  Array.prototype.forEach.call(f.elements.place, function (r) { r.addEventListener('change', rentPreset); });

  // 預ける日を後ろへ動かしたら、出す日も同じ日数だけずらす
  var span = 30;
  function year(d) { return d ? d.getUTCFullYear() : 0; }
  $('start').addEventListener('change', function () {
    var s = O.parse($('start').value), e = O.parse($('end').value);
    if (year(s) >= 2000 && e && e < s) $('end').value = iso(new Date(+s + (span - 1) * 864e5));
  });
  function dates(s, e) { var y = year(s) !== year(e); return (y ? year(s) + '年' : '') + O.jd(s) + '〜' + (y ? year(e) + '年' : '') + O.jd(e); }

  function row(p, r, move, end) {
    var d = el('div', 'row'), h = el('div', 'rh'), total = p.total + (move || 0);
    h.appendChild(el('b', '', p.name)); h.appendChild(el('span', 'yen', O.yen(total))); d.appendChild(h);
    var bar = el('div', 'bar'), x = el('i', 'x'), u = el('i', 'u'), span = O.days(r.s, end), b = O.days(r.s, p.billedEnd);
    x.style.width = b / span * 100 + '%'; u.style.width = r.days / span * 100 + '%'; bar.setAttribute('aria-hidden', 'true'); bar.appendChild(x); bar.appendChild(u); d.appendChild(bar);
    d.appendChild(el('p', '', b > r.days ? '使うのは' + r.days + '日、料金がかかるのは' + O.jd(p.billedEnd) + 'まで' : '料金がかかるのは' + O.jd(p.billedEnd) + 'まで'));
    if (p.notice) d.appendChild(el('p', '', '解約の連絡: ' + (p.notice < r.s ? '利用開始の前に確認' : O.jd(p.notice) + 'までに')));
    p.flags.forEach(function (t) { d.appendChild(el('p', '', '※' + t)); });
    var dt = el('details'), key = p.id, t = el('table', 'bd'), tb = el('tbody'); dt.appendChild(el('summary', '', '内訳を見る')); dt.open = !!opened[key]; dt.addEventListener('toggle', function () { opened[key] = dt.open; });
    p.items.concat(move ? [['運ぶ費用(入力した額)', move]] : []).forEach(function (i) { var tr = el('tr'); tr.appendChild(el('td', '', i[0])); tr.appendChild(el('td', '', O.yen(i[1]))); tb.appendChild(tr); });
    t.appendChild(tb); dt.appendChild(t); d.appendChild(dt); return d;
  }
  function way(title, note, list, r, move, end) {
    var w = el('section', 'way'); w.appendChild(el('h3', '', title)); w.appendChild(el('p', 'meta', note));
    list.forEach(function (p) { w.appendChild(row(p, r, move, end)); }); return w;
  }
  var FIELDS = ['start', 'end', 'rent', 'units', 'reg', 'large', 'move', 'quote'];
  function clear() { $('err').hidden = true; FIELDS.forEach(function (i) { $(i).removeAttribute('aria-invalid'); if (i !== 'rent') $(i).removeAttribute('aria-describedby'); }); }
  function fail(msg, id) {
    var i = $(id), d = i.closest('details'); if (d) d.open = true;
    i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', id === 'rent' ? 'err h1' : 'err');
    $('err').textContent = msg; $('err').hidden = false; out.hidden = true; $('st').textContent = ''; return id;
  }

  // 直す欄があればそのidを返す
  function calc() {
    clear(); $('rent').setAttribute('aria-describedby', 'h1');
    var v = { start: $('start').value, end: $('end').value, rent: num('rent', 500, 500000), place: f.elements.place.value, size: $('size').value, area: +$('area').value,
      units: num('units', 1, 20), reg: num('reg', 0, 200), large: num('large', 0, 200), move: num('move', 0, 5000000), quote: num('quote', 0, 5000000) };
    if (v.rent === null || isNaN(v.rent)) return fail('トランクルームの月額は、500〜500,000の数字で入れてください。', 'rent');
    if (v.units === null || isNaN(v.units)) return fail('倉庫の台数は、1〜20の整数で入れてください。', 'units');
    if (isNaN(v.reg)) return fail('ふつうの箱の数は、0〜200の整数で入れてください。', 'reg');
    if (isNaN(v.large)) return fail('大きい箱の数は、0〜200の整数で入れてください。', 'large');
    if (isNaN(v.move)) return fail('運ぶ費用は、0以上の数字で入れてください。分からなければ空欄にします。', 'move');
    if (isNaN(v.quote)) return fail('引越し会社の見積もりは、0以上の数字で入れてください。分からなければ空欄にします。', 'quote');
    v.reg = v.reg || 0; v.large = v.large || 0;
    var r = O.run(v); if (r.error) return fail(r.error, O.parse(v.start) ? 'end' : 'start');
    span = r.days;
    var move = v.move || 0, end = r.trunk.concat([r.mono], r.box).reduce(function (m, p) { return p.billedEnd > m ? p.billedEnd : m; }, r.e), furn = f.elements.q.value !== 'box';
    var body = $('body'); body.textContent = '';
    var moveNote = v.move === null ? '運ぶ費用は入っていません。' : v.move ? '運ぶ費用' + O.yen(move) + 'を足しています。' : '運ぶ費用は0円で計算しています。';

    // 比べる相手: 月額が仮のままの時はトランクルームを外す。箱だけの時は箱も入れる
    var g = isGuess(), cand = [['A(倉庫の会社)', r.mono.total + move]];
    var sure = r.trunk.filter(function (p) { return p.notice > r.s; });          // 解約の期限に間に合う会社だけ
    if (!g && sure.length) cand.push(['B(トランクルーム)の' + (sure.length < r.trunk.length ? '、解約の連絡が間に合う会社で' : '') + '一番低い額', sure[0].total + move]);
    if (!furn && r.box.length) cand.push(['C(箱)の低いほう', r.box[0].total]);
    var c = cand.sort(function (a, b) { return a[1] - b[1]; })[0], sum = el('p', 'sum');
    var tx = r.days + '日間(' + dates(r.s, r.e) + ')。';
    if (g) tx += 'Bは、月額' + O.yen(v.rent) + 'と仮に置いた額です。見つけた部屋の月額に書き換えると変わります。';
    var than = c[0] + O.yen(c[1]), noMove = v.move === null && c[0].charAt(0) !== 'C';
    if (v.quote !== null) {
      var df = v.quote - c[1];
      tx += '引越し会社の見積もり' + O.yen(v.quote) + 'は、' + than + (df ? 'より' + O.yen(Math.abs(df)) + (df > 0 ? '高い' : '低い') + '額です。' : 'と同じ額です。') + (noMove ? 'こちらには運ぶ費用が入っていないので、' : '') + '見積もりに含まれる作業も確かめて比べてください。';
    } else tx += '引越し会社に頼むなら、荷物を預かる分の見積もりを、' + than + (noMove ? '+運ぶ費用' : '') + 'と比べてください。';
    sum.textContent = tx; body.appendChild(sum);
    var key = el('p', 'key'); key.appendChild(el('span', '', '使う期間')); key.appendChild(el('span', 'kx', '使わないのに料金がかかる期間')); body.appendChild(key);

    body.appendChild(way('A 倉庫の会社に預ける', '家具も預けられます。' + v.size + 'サイズ' + v.units + '台ぶん。' + moveNote, [r.mono], r, move, end));
    body.appendChild(way('B トランクルームを自分で借りる', '家具も置けます(広さしだい)。どの会社も、入力した月額' + O.yen(v.rent) + 'と仮にそろえた額です。' + moveNote, r.trunk, r, move, end));
    if (!r.box.length) body.appendChild(el('p', 'meta', '箱の数が0なので、箱で預けるサービスは出していません。'));
    else body.appendChild(way('C 箱で預ける', (furn ? '箱に入る物だけの額です。家具・家電の置き場は別に要ります。' : '箱に入る物だけ。') + 'ふつうの箱' + v.reg + '個、大きい箱' + v.large + '個。集荷と取り出しの送料込み。', r.box, r, 0, end));
    var w = el('section', 'way'); w.appendChild(el('h3', '', 'D 引越し会社に預かってもらう'));
    var h = el('div', 'rh'); h.appendChild(el('b', '', '見積もりの額')); h.appendChild(el('span', 'yen', v.quote === null ? '未入力' : O.yen(v.quote))); w.appendChild(h);
    w.appendChild(el('p', 'meta', '料金を公開している会社が少ないため、額は出していません。引っ越しを頼む会社に、保管料と、預ける時・出す時の作業代を合わせた額を聞いてください。'));
    var busy = [year(r.s), year(r.e)].some(function (y) { return r.s <= Date.UTC(y, 3, 10) && r.e >= Date.UTC(y, 2, 18); });
    if (busy) w.appendChild(el('p', '', '※3月18日〜4月10日にかかる日程です。この時期は一時預かりを受けられない場合があると案内している会社があります(アート引越センター)。早めに聞いてください'));
    body.appendChild(w);

    var one = O.addMonth(r.e), late = '', v2 = {}; Object.keys(v).forEach(function (k) { v2[k] = v[k]; }); v2.end = iso(one); var r2 = O.run(v2);
    if (!r2.error) {
      var a = r2.mono.total - r.mono.total, bs = r.trunk.map(function (p) { return r2.trunk.filter(function (q) { return q.id === p.id; })[0].total - p.total; });
      var lo = Math.min.apply(0, bs), hi = Math.max.apply(0, bs);
      late = '出す日が1か月延びて' + O.jd(one) + 'になると、Aは' + O.yen(a) + '増え、Bは' + (!hi ? '変わりません。' : !lo ? '会社によって、変わらないか、最大' + O.yen(hi) + '増えます。' : (lo === hi ? O.yen(lo) : O.yen(lo) + '〜' + O.yen(hi)) + '増えます。'); body.appendChild(el('p', 'sum', late)).style.marginTop = '16px';
    }
    out.hidden = false;
    $('st').textContent = '計算し直しました。A ' + O.yen(r.mono.total + move) + '、Bは' + (g ? '仮の月額で' : '') + O.yen(r.trunk[0].total + move) + 'から。';
    kind = (r.days < 31 ? 'under1m' : r.days < 62 ? '1-2m' : r.days < 184 ? '2-6m' : 'over6m') + '_' + f.elements.q.value;
    return '';
  }
  var kind = '';
  function count() { clearTimeout(timer); if (kind && !sent[kind]) { sent[kind] = 1; ev('calc_run', { type: kind }); } }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = calc(); if (bad) { $(bad).focus(); return; }
    count(); $('st').textContent = ''; $('rt').focus({ preventScroll: true });
    if (window.matchMedia('(max-width:860px)').matches) $('res').scrollIntoView();
  });
  f.addEventListener('change', function (e) {
    clearTimeout(timer);
    var t = e.target; if (t.type === 'date' && year(O.parse(t.value)) < 2000) return;   // 年を打っている途中
    if (!calc()) timer = setTimeout(count, 2000);
  });
  calc();
  window.addEventListener('pageshow', function () { setTimeout(function () { own = +$('rent').value !== guess(); calc(); }, 0); });             // 「戻る」で欄が復元された後に合わせる
})();
