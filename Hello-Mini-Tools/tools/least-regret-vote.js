'use strict';
T('least-regret-vote', {
  fields: [X('q', 'What are you choosing?', 'Dinner on Friday'), R('o', 'Options. Everyone gives 0 (please no) to 5 (great)', [X('n', 'Option'), ...[1, 2, 3, 4, 5, 6].map(i => N('p' + i, 'Person ' + i, ''))], [['Pizza', 3, 4, 3, 3], ['Sushi', 5, 5, 5, 0], ['Indian', 4, 3, 3, 4], ['Burgers', 2, 1, 5, 4]], { col: 78, raw: 1 })],
  run(v) {
    const ks = [1, 2, 3, 4, 5, 6].map(i => 'p' + i), last = ks.findLastIndex(k => v.o.some(x => x[k] > 0)) + 1; if (v.o.length < 2 || !last) return [note('Add at least two options and some scores.')];
    const r = v.o.map(x => { const s = ks.slice(0, last).map(k => clamp(x[k], 0, 5)); return { n: x.n, s, lo: Math.min(...s), avg: sum(s) / s.length, no: s.filter(y => y === 0).length }; }), w = [...r].sort((a, b) => b.lo - a.lo || b.avg - a.avg), pop = [...r].sort((a, b) => b.avg - a.avg)[0], best = w[0];
    return [big(`${best.n}`, best.lo >= 3 ? 'good' : best.lo ? 'warn' : 'bad', best.lo >= 3 ? 'Nobody minds this one.' : best.lo ? `The least happy person gives it ${best.lo}.` : 'Someone says no to every option. Add a new one.'), table(['Option', 'Least happy person', 'Average'], w.map(x => [x.n, x.lo === 0 ? tone('0, please no', 'bad') : x.lo, n(x.avg, 1)])), pop.n !== best.n && p(`An ordinary vote would choose ${pop.n}, with an average of ${n(pop.avg, 1)}. But ${pl(pop.s.filter(x => x <= 1).length, 'person', 'people')} would hardly enjoy it.`), note('An empty box counts as 0 for anyone who scored something else. This works best when people give their scores without seeing the others.')];
  } });
