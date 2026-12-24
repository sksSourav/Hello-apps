'use strict';
T('nights-here-split', { money: 1,
  fields: [N('bill', 'The bill', 186), N('days', 'Nights in this period', 30), N('fix', 'Part that is the same however many people are home', 40, '%'), R('p', 'Who was here', [X('n', 'Name'), N('n1', 'Nights here', ''), N('g', 'Nights with a guest', '')], [['Ana', 30, 0], ['Ben', 12, 0], ['Chen', 28, 10]])],
  run(v) {
    const k = v.p.length, tot = sum(v.p.map(x => x.n1 + x.g)); if (!k || !v.bill) return [note('Fill in the bill and the people.')];
    const fix = v.bill * clamp(v.fix, 0, 100) / 100, rest = v.bill - fix, r = v.p.map(x => ({ ...x, pay: fix / k + (tot ? rest * (x.n1 + x.g) / tot : rest / k), eq: v.bill / k })), late = v.p.filter(x => x.n1 > v.days || x.g > x.n1);
    let cents = Math.round(v.bill * 100) - sum(r.map(x => Math.floor(x.pay * 100))); r.forEach(x => { x.pay = (Math.floor(x.pay * 100) + (cents-- > 0 ? 1 : 0)) / 100; });
    return [late.length > 0 && html`<p class="warn">Check the nights of ${and(late.map(x => x.n))}.</p>`, big(r.map(x => `${x.n} ${m(x.pay)}`).join(', ')), table(['Name', 'Nights, with guests', 'Pays', 'Compared with equal shares'], r.map(x => [x.n, x.n1 + x.g, m(x.pay), (x.pay >= x.eq ? '+' : '') + m(x.pay - x.eq)])), p(`${m(fix)} is shared equally, for things like the connection and the fridge. ${m(rest)} is shared by ${pl(tot, 'night')}, which is ${m(tot ? rest / tot : 0)} a night.`), note('Agree on the fixed part before the bill comes. For heating, 50 to 70% is common, because an empty room is still kept warm. For water, 10 to 20% is enough.')];
  } });
