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
  function room() { return f.elements.q.value + f.elements.place.value; }
  var ownFor = '';                                       // 月額を入れた時の、荷物の量と場所
  document.querySelector('a[href="#rent-src"]').addEventListener('click', function () { $('rent-src').open = true; });
  $('rent').addEventListener('input', function () { own = $('rent').value !== ''; ownFor = room(); });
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

  function company(p, r, move) {
    var d = el('div', 'co'), h = el('h4'); h.appendChild(el('span', '', p.name)); h.appendChild(el('span', '', O.yen(p.total + move))); d.appendChild(h);
    d.appendChild(el('p', '', '料金がかかるのは' + O.jd(p.billedEnd) + 'まで。' + (p.notice ? '解約の連絡: ' + (p.notice < r.s ? '利用開始の前に確認' : O.jd(p.notice) + 'までに') : '')));
    p.flags.forEach(function (t) { d.appendChild(el('p', '', '※' + t)); });
    var t = el('table', 'bd'), tb = el('tbody');
    p.items.concat(move ? [['運ぶ費用(入力した額)', move]] : []).forEach(function (i) { var tr = el('tr'), th = el('th', '', i[0]); th.scope = 'row'; tr.appendChild(th); tr.appendChild(el('td', '', O.yen(i[1]))); tb.appendChild(tr); });
    t.appendChild(tb); d.appendChild(t); return d;
  }
  // 預け方1つ=1段。金額と「使う日・余分に払う日」だけを出し、内訳は開いて見る
  function way(n, title, sub, price, small) {
    var w = el('section', 'way'), h = el('h3', '', title), y = el('div', 'yen', price[0]); if (price[1]) y.appendChild(el('span', '', price[1]));
    w.appendChild($('ic').content.children[n].cloneNode(true)); h.appendChild(el('span', 'w', sub)); w.appendChild(h);
    var nt = el('div', 'nt'); (small || []).forEach(function (t) { nt.appendChild(el('small', '', t)); }); y.appendChild(nt); w.appendChild(y); return w;
  }
  // 4つとも同じ日付の目盛り。緑=使う日、しま=出した後も料金がかかる日、黒い線=出す日
  function tape(w, list, r, end, unsure) {
    var hi = Math.max.apply(0, list.map(function (p) { return +p.billedEnd; })), lo = Math.min.apply(0, list.map(function (p) { return +p.billedEnd; })), span = O.days(r.s, end), all = O.days(r.s, new Date(hi)), over = all - r.days;
    var d = el('div', 'tp'), t = el('div', 'tape'), x = el('i', 'x'), u = el('i', 'u'), m = el('i', 'm'), a = all / span * 100, q = r.days / span * 100;
    var W = (innerWidth > 700 ? Math.min(innerWidth, 920) - 122 : innerWidth - 32) / 100, px = function (s) { return s.length * 16 + 20; }, room = q * W, mx = lo < hi ? '最大' : '';
    t.setAttribute('aria-hidden', 'true'); x.style.width = a + '%'; u.style.width = m.style.left = q + '%'; t.appendChild(x); t.appendChild(u); t.appendChild(m);
    if (over > 0) {
      var L = ['出した後' + mx + over + '日', mx + '+' + over + '日', '+' + over + '日'], fit = L.filter(function (s) { return px(s) <= (a - q) * W; })[0], b = el('b', '', fit || L[2]);
      if (fit) { b.style.left = (a + q) / 2 + '%'; b.className = 'c'; }
      else if ((100 - a) * W >= px(L[2]) + 6) b.style.left = 'calc(' + a + '% + 6px)';
      else { b.style.right = 'calc(' + (100 - q) + '% + 8px)'; room -= px(L[2]) + 8; }
      t.appendChild(b);
    }
    u.textContent = ['使う' + r.days + '日', r.days + '日', ''].filter(function (s) { return !s || px(s) <= room; })[0];
    d.appendChild(t); d.appendChild(el('p', 'sr', '使うのは' + r.days + '日。' + (over > 0 ? (lo < hi ? '会社によって、' : '') + '出した後も' + (lo < hi ? '最大' : '') + over + '日、' + O.jd(new Date(hi)) + 'まで料金がかかります。' : unsure ? '' : '余分に払う日はありません。') + (unsure ? 'この日に終えられるかは確認が要ります。' : ''))); w.appendChild(d);
    return { over: over, end: new Date(hi) };
  }
  function detail(w, key, label, note, list, r, move) {
    var dt = el('details'); dt.appendChild(el('summary', '', label)); dt.open = !!opened[key]; dt.addEventListener('toggle', function () { opened[key] = dt.open; });
    dt.appendChild(el('p', 'meta', note)); list.forEach(function (p) { dt.appendChild(company(p, r, move)); }); w.appendChild(dt);
  }
  function range(l, move) { var a = l.map(function (p) { return p.total + move; }), x = Math.min.apply(0, a), y = Math.max.apply(0, a); return x === y ? [O.yen(x)] : [x.toLocaleString('ja-JP'), '〜' + O.yen(y)]; }
  var FIELDS = ['start', 'end', 'rent', 'units', 'reg', 'large', 'move', 'quote'];
  var HINT = { rent: 'h1', move: 'h2', quote: 'h3' };
  function clear() { $('err').hidden = true; FIELDS.forEach(function (i) { $(i).removeAttribute('aria-invalid'); if (HINT[i]) $(i).setAttribute('aria-describedby', HINT[i]); else $(i).removeAttribute('aria-describedby'); }); }
  function fail(msg, id) {
    var i = $(id), d = i.closest('details'); if (d) d.open = true;
    i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'err' + (HINT[id] ? ' ' + HINT[id] : ''));
    if (d) i.parentNode.appendChild($('err')); else f.querySelector('.when').after($('err'));
    $('rt').textContent = '総額の目安';
    $('err').textContent = msg; $('err').hidden = false; out.hidden = true; $('st').textContent = ''; return id;
  }

  // 直す欄があればそのidを返す
  function calc() {
    clear();
    if (!$('start').value) return fail('預ける日を入れてください。', 'start');
    if (!$('end').value) return fail('出す日を入れてください。', 'end');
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
    var mv = v.move === null ? '運ぶ費用は別' : v.move ? '運ぶ費用' + O.yen(move) + '込み' : '運ぶ費用は0円', where = $('area').options[$('area').selectedIndex].text.split('(')[0];

    // 比べる相手: 月額が仮のままの時はトランクルームを外す。箱だけの時は箱も入れる
    var g = isGuess(), cand = [['倉庫の会社の', r.mono.total + move]];
    var sure = r.trunk.filter(function (p) { return p.notice > r.s; });          // 解約の期限に間に合う会社だけ
    if (!g && sure.length) cand.push(['トランクルームの' + (sure.length < r.trunk.length ? '、解約の連絡が間に合う会社で' : '') + '一番低い額', sure[0].total + move]);
    if (!furn && r.box.length) cand.push(['箱のサービスの低いほう', r.box[0].total]);
    var c = cand.sort(function (a, b) { return a[1] - b[1]; })[0], than = c[0] + O.yen(c[1]), noMove = v.move === null && c[0].charAt(0) !== '箱', tx;
    body.appendChild(el('p', 'meta', dates(r.s, r.e))).id = 'cond';
    var say = el('p', 'say'); body.appendChild(say);
    // 50×30×40cmの箱だけで倉庫の中の大きさを超える時(家具は数えない)
    var cm = $('size').options[$('size').selectedIndex].text.match(/\d+/g), inside = cm[0] * cm[1] * cm[2] / 1e6 * v.units;
    if ((v.reg + v.large) * 0.06 > inside) body.appendChild(el('p', 'late', '箱' + (v.reg + v.large) + '個は、選んだ倉庫の大きさ(' + v.size + 'サイズ' + v.units + '台)に入りきらない計算です。倉庫の広さか台数と、トランクルームの月額も変えてください。')).id = 'full';
    var ky = el('p', 'key'); ky.setAttribute('aria-hidden', 'true'); ky.appendChild(el('span', '', '使う日')); ky.appendChild(el('span', 'kx', '出した後も料金がかかる日')); body.appendChild(ky);
    var ax = el('div', 'axis'), k = r.days / O.days(r.s, end) * 100, e1 = el('span', '', O.jd(r.s)), e2 = el('span', 'o', '出す日 ' + O.jd(r.e)), e3 = el('span', '', O.jd(end)); ax.setAttribute('aria-hidden', 'true');
    if (k > 55) e2.style.right = 100 - k + '%'; else e2.style.left = k + '%';
    if (k > 28) ax.appendChild(e1); ax.appendChild(e2); if (k < 80) { e3.className = 'z'; ax.appendChild(e3); } body.appendChild(ax);

    var A = way(0, '倉庫の会社に預ける', 'モノクラの料金。家具もOK', [O.yen(r.mono.total + move)], [where + 'の額', mv]); tape(A, [r.mono], r, end);
    detail(A, 'a', '内訳と条件', 'モノクラ(押入れ産業)の' + v.size + 'サイズ' + v.units + '台ぶん。', [r.mono], r, move); body.appendChild(A);

    var able = sure.length ? sure : r.trunk;
    var B = way(1, 'トランクルームを借りる', '家具もOK、自分で運ぶ', range(able, move), ['月額' + O.yen(v.rent) + (g ? 'は仮の額' : ''), mv]); var bt0 = tape(B, able, r, end, !sure.length);
    if (g) B.querySelector('.yen').prepend(el('i', 'kari', '仮'));
    var stale = own && ownFor !== room();
    if (g || stale) { var gp = el('p', 'tp meta'), bt = el('button', 'lnk', stale ? '月額を直す' : '見つけた部屋の月額に変える'); if (stale) gp.textContent = 'この月額は、荷物の量か場所を変える前に入れた額です。 '; bt.type = 'button'; bt.addEventListener('click', function () { $('set').open = true; $('rent').focus(); }); gp.appendChild(bt); B.appendChild(gp); }
    detail(B, 'b', r.trunk.length + '社の内訳と解約の期限', '総額の低い順。どの会社も、同じ月額' + O.yen(v.rent) + 'でそろえています。' + (sure.length < r.trunk.length ? (sure.length ? '解約の連絡が間に合わない会社は、上の金額の幅に入れていません。' : '4社とも、この日に終えられるか申し込みの時に確認が要ります。') : ''), r.trunk, r, move); body.appendChild(B);

    $('rt').textContent = r.days + '日間の総額';
    say.textContent = !sure.length ? 'この日程は、トランクルームをいつ終えられるか、申し込みの時に確認が要ります。' : bt0.over > 0 ? O.jd(r.e) + 'に出しても、トランクルームは' + (r.trunk.every(function (p) { return +p.billedEnd === +bt0.end; }) ? '' : '長い会社だと') + O.jd(bt0.end) + 'まで料金がかかります。' : 'この日程なら、トランクルームも余分に払う日はありません。';

    if (!r.box.length) body.appendChild(el('p', 'meta', '箱の数が0なので、箱で預けるサービスは出していません。'));
    else {
      var C = way(2, '箱で預ける', furn ? '箱' + (v.reg + v.large) + '個だけ。家具は別' : '箱' + (v.reg + v.large) + '個', range(r.box, 0), ['送料込み']); tape(C, r.box, r, end);
      detail(C, 'c', '2社の内訳と条件', 'ふつうの箱' + v.reg + '個、大きい箱' + v.large + '個。集荷と取り出しの送料込み。', r.box, r, 0); body.appendChild(C);
    }
    var w = way(3, '引越し会社に預ける', '会社に聞く', [v.quote === null ? '見積もり' : O.yen(v.quote)]);
    if (v.quote !== null) {
      var df = v.quote - c[1];
      tx = than + (df ? 'より' + O.yen(Math.abs(df)) + (df > 0 ? '高い' : '低い') + '額です。' : 'と同じ額です。') + (noMove ? 'こちらには運ぶ費用が入っていません。' : '');
    } else tx = '荷物を預かる分の見積もりを、' + than + (noMove ? '+運ぶ費用' : '') + 'と比べてください。';
    w.appendChild(el('p', 'tp', tx)).id = 'cmp';
    var busy = [year(r.s), year(r.e)].some(function (y) { return r.s <= Date.UTC(y, 3, 10) && r.e >= Date.UTC(y, 2, 18); });
    if (busy) w.appendChild(el('p', 'tp', '※3月18日〜4月10日にかかる日程です。この時期は一時預かりを受けられない場合があると案内している会社があります(アート引越センター)。早めに聞いてください'));
    body.appendChild(w);

    var one = O.addMonth(r.e), late = '', v2 = {}; Object.keys(v).forEach(function (k) { v2[k] = v[k]; }); v2.end = iso(one); var r2 = O.run(v2);
    if (!r2.error) {
      var a = r2.mono.total - r.mono.total, bs = able.map(function (p) { return r2.trunk.filter(function (q) { return q.id === p.id; })[0].total - p.total; });
      var lo = Math.min.apply(0, bs), hi = Math.max.apply(0, bs);
      late = '出す日が1か月延びて' + O.jd(one) + 'になると、倉庫の会社は' + (a ? O.yen(a) + '増え' : '変わらず') + '、トランクルームは' + (!hi ? '変わりません。' : !lo ? '会社によって、変わらないか、最大' + O.yen(hi) + '増えます。' : (lo === hi ? O.yen(lo) : O.yen(lo) + '〜' + O.yen(hi)) + '増えます。'); body.appendChild(el('p', 'late', late));
    }
    out.hidden = false;
    var a1 = e1.getBoundingClientRect(), a2 = e2.getBoundingClientRect(), a3 = e3.getBoundingClientRect();      // 狭い画面で重なる端の日付は隠す
    if (e1.parentNode && a1.right + 6 > a2.left) e1.remove();
    if (e3.parentNode && a2.right + 6 > a3.left) e3.remove();
    $('st').textContent = '計算し直しました。倉庫の会社 ' + O.yen(r.mono.total + move) + '、トランクルームは' + (g ? '仮の月額で' : '') + O.yen(able[0].total + move) + 'から。';
    kind = (r.days < 31 ? 'under1m' : r.days < 62 ? '1-2m' : r.days < 184 ? '2-6m' : 'over6m') + '_' + f.elements.q.value;
    return '';
  }
  var kind = '';
  function count() { clearTimeout(timer); if (kind && !sent[kind]) { sent[kind] = 1; ev('calc_run', { type: kind }); } }
  f.addEventListener('submit', function (e) {
    e.preventDefault(); pend = null;
    var bad = calc(); if (bad) { $(bad).focus(); return; }
    count(); $('st').textContent = ''; $('rt').focus({ preventScroll: true });
    $('res').scrollIntoView();
  });
  // 欄を直してすぐ結果の中を押した時は、押し終わってから計算し直す(先に作り直すと、押した物が消える)
  var down = false, pend = null;
  document.addEventListener('pointerdown', function (e) { down = $('res').contains(e.target); }, true);
  ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { down = false; setTimeout(function () { if (pend) { var p = pend; pend = null; change(p); } }, 80); }, true); });
  // 荷物の量はフォームの外にあるので、両方で受ける
  [f, document.querySelector('.pick')].forEach(function (x) { x.addEventListener('change', change); });
  function change(e) {
    if (down) { pend = e; return; }
    clearTimeout(timer);
    var t = e.target; if (t.type === 'date' && year(O.parse(t.value)) < 2000) return;   // 年を打っている途中
    if (!calc()) timer = setTimeout(count, 2000);
  }
  calc();
  window.addEventListener('pageshow', function () { setTimeout(function () { own = +$('rent').value !== guess(); if (!ownFor) ownFor = room(); calc(); }, 0); });             // 「戻る」で欄が復元された後に合わせる
})();
