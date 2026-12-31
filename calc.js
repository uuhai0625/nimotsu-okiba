/* 料金の決まりと計算。画面とbuildの両方で使う。金額は税込(保証料は非課税)。
   出典と確認日は build/build.mjs の SRC。料金が変わったらここを直して build し直す。 */
(function (root) {
  'use strict';
  var DAY = 86400000;
  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
  }
  function mi(d) { return d.getUTCFullYear() * 12 + d.getUTCMonth(); }           // 月の通し番号
  function monthEnd(i) { return new Date(Date.UTC(Math.floor(i / 12), i % 12 + 1, 0)); }
  function dim(i) { return monthEnd(i).getUTCDate(); }
  function days(a, b) { return Math.round((b - a) / DAY) + 1; }                   // 両端を含む
  function addMonth(d) { var i = mi(d) + 1; return new Date(Date.UTC(Math.floor(i / 12), i % 12, Math.min(d.getUTCDate(), dim(i)))); }

  /* 初月の日割り。base30: 30日で割る(ハローストレージの約款)。それ以外はその月の日数 */
  function prorate(rent, s, base30) {
    var n = dim(mi(s)), left = n - s.getUTCDate() + 1;
    if (s.getUTCDate() === 1) return rent;
    var b = base30 ? 30 : n;
    return Math.floor(rent * Math.min(left, b) / b);
  }
  function pack(name, id, items, end, o) {
    o = o || {};
    var t = 0; items = items.filter(function (x) { return x[1]; });
    items.forEach(function (x) { t += x[1]; });
    return { id: id, name: name, items: items, total: t, billedEnd: end, notice: o.notice || null, flags: o.flags || [] };
  }

  /* ---- 自分で借りるトランクルーム ---- */
  function trunk(id, s, e, rent, place) {
    var a = mi(s), last = mi(e), first = s.getUTCDate() === 1, outdoor = place === 'out', full, items = [], flags = [];
    if (id === 'hello') {
      last = Math.max(last, a + 1);                       // 最短=申し込み月〜翌月末
      full = last - a; var used = last - a + 1;
      items = [['使用料(初月)', prorate(rent, s, true)], ['使用料(' + full + 'か月分)', rent * full],
        ['管理費 2,200円×' + used, 2200 * used], ['事務手数料(月額1か月分)', rent],
        ['鍵代', outdoor ? 4400 : 3080], ['セキュリティ登録料(屋内)', outdoor ? 0 : 1100], ['安心保証パック 880円×' + used, 880 * used]];
      var inYear = first ? full + 1 : full;               // 契約期間1年は、月の途中からなら翌月から数える
      if (inYear >= 12) items.push(['更新料(月額0.5か月分)', Math.floor(rent / 2)]);
    } else if (id === 'quraz') {
      if (!first) last = Math.max(last, a + 1);           // 月の途中からなら翌月末まで
      full = last - a;
      items = [['使用料(初月)', prorate(rent, s)], ['使用料(' + full + 'か月分)', rent * full], ['セキュリティカード代', 2970]];
    } else if (id === 'kase') {
      last = Math.max(last, a + 1); full = last - a;      // 申し込み月は無料、最低1か月分
      items = [['使用料(' + full + 'か月分。申し込み月は無料)', rent * full], ['管理費 1,100円×' + full, 1100 * full],
        ['事務手数料(月額1か月分)', rent], ['鍵代(屋外)', outdoor ? 5500 : 0]];
    } else if (id === 'inaba') {
      if (!first) last = Math.max(last, a + 1);
      full = last - a; var n = full + 1;
      items = [['使用料(初月)', prorate(rent, s)], ['使用料(' + full + 'か月分)', rent * full], ['管理料 1,100円×' + n, 1100 * n], ['鍵の交換手数料(保証金から引かれる)', 5500]];
      flags.push('ほかに保証金として月額の3か月分(非課税。' + yen(Math.round(rent * 3 / 1.1)) + '〜' + yen(rent * 3) + ')を先に預け、解約の翌月末に鍵の交換手数料などを引いて戻ります。月の16日以降に始めると、翌々月分の使用料も先に払う場合があります');
    }
    if (monthEnd(last - 1) <= s) flags.push('解約の連絡の期限が、利用開始の前か当日になります。この日に終えられるか、申し込みの時に確認してください');
    return pack(T[id], id, items, monthEnd(last), { notice: monthEnd(last - 1), flags: flags });
  }
  var T = { hello: 'ハローストレージ', quraz: 'キュラーズ', kase: '加瀬のレンタルボックス', inaba: 'イナバボックス' };

  /* ---- 倉庫の会社に預ける(押入れ産業 モノクラ) ---- */
  var MONO = { S: [9900, 9900, 7700], M: [14850, 13200, 11000], L: [18700, 16500, 13200], LH: [22000, 19800, 15950] };
  function mono(s, e, size, area, units) {
    var rent = MONO[size][area], a = mi(s), last = mi(e), sum = 0, i;
    for (i = a; i <= last; i++) {
      var n = dim(i), from = i === a ? s.getUTCDate() : 1, to = i === last ? e.getUTCDate() : n;
      sum += rent * (to - from + 1) / n;
    }
    sum = Math.floor(sum + 1e-6);                      // 足し算の誤差で1円減るのを防ぐ
    var full = new Date(addMonth(s) - DAY), min = e < full || sum < rent, g = Math.max(1, last - a);   // 1か月未満は1か月分、1か月からは日割り(公式の質問)
    var end = min ? full : e;
    if (end < e) end = e;
    var w = new Date(e - 7 * DAY);                      // 解約は1週間前まで(荷物を出す日から数える)
    return pack('モノクラ(押入れ産業)', 'mono', [
      [min ? '保管料(1か月未満でも1か月分)' : '保管料(日割りで精算)', (min ? rent : sum) * units],
      ['契約時・解約時の作業料 3,300円×2', 6600 * units], ['保証料 500円×' + g, 500 * g * units]], end, { notice: w });
  }

  /* ---- 箱で預ける ---- */
  var BOX = {
    minikura: { name: 'minikura(HAKOプラン)', m: [320, 520], d: [10, 17], out: [1100, 1320] },
    sumapo: { name: 'サマリーポケット(エコノミー)', m: [399, 595], d: [12.9, 19.2], out: [1100, 1320] }
  };
  function box(id, s, e, reg, large) {
    var b = BOX[id], a = mi(s), n = mi(e) - a, left = dim(a) - s.getUTCDate() + 1, used = left;      // 初月は月末までの日割り(minikuraの公式の例)
    var st = 0, out = 0, early = 0;
    [reg, large].forEach(function (q, k) {
      if (!q) return;
      st += q * (Math.floor(b.d[k] * used + 1e-6) + b.m[k] * n);
      if (id === 'minikura' && n >= 12) st -= q * (k ? 40 : 20) * (n - 11);   // 13か月目から300円/480円
      out += q * b.out[k];
      if (n < 3) early += q * (id === 'sumapo' ? 1760 : 980 + b.m[k] * (2 - n));
    });
    return pack(b.name, id, [['保管料', st], ['取り出し送料', out], ['早く出す時の追加料金', early]], monthEnd(mi(e)),
      { flags: n < 3 ? ['預けた月から3か月たたないうちに箱ごと出すと、追加料金がかかります'] : id === 'minikura' && days(s, e) >= 365 ? ['1年以上預けた箱は、取り出し送料が無料です。ちょうど1年の時は、無料になる日を確認してください'] : [] });
  }

  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function jd(d) { return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; }

  /* v: {start,end,rent,place,size,area,units,reg,large,move,quote} */
  function run(v) {
    var s = parse(v.start), e = parse(v.end);
    if (!s || !e) return { error: '預ける日と出す日を入れてください。' };
    if (e < s) return { error: '出す日は、預ける日と同じ日か、後の日付にしてください。' };
    if (days(s, e) > 365) return { error: '計算できるのは1年までです。それより長い時は、各社の見積もりで比べてください。' };
    var r = { s: s, e: e, days: days(s, e), move: v.move };
    r.mono = mono(s, e, v.size, v.area, v.units);
    r.trunk = Object.keys(T).map(function (k) { return trunk(k, s, e, v.rent, v.place); }).sort(function (x, y) { return x.total - y.total; });
    r.box = v.reg + v.large ? Object.keys(BOX).map(function (k) { return box(k, s, e, v.reg, v.large); }).sort(function (x, y) { return x.total - y.total; }) : [];
    return r;
  }
  var api = { run: run, trunk: trunk, mono: mono, box: box, parse: parse, addMonth: addMonth, days: days, yen: yen, jd: jd, MONO: MONO, BOX: BOX, T: T };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Okiba = api;
})(this);
