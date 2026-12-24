'use strict';
T('card-outage-cash', { money: 1,
  fields: [N('ad', 'Adults', 2), N('ch', 'Children', 1), N('days', 'Days without cards', 3), N('food', 'Food per adult per day', 15), N('trip', 'Transport per day, everyone', 10), N('once', 'One-off: fuel, medicine', 50), S('big', 'Smallest banknote', 5, [[1, '1'], [5, '5'], [10, '10'], [100, '100'], [500, '500']])],
  run(v) {
    const need = (v.ad + v.ch * 0.6) * v.food * v.days + v.trip * v.days + v.once, u = +v.big, notes = u === 1 ? [20, 10, 5, 1] : [u * 4, u * 2, u], share = u === 1 ? [0.4, 0.3, 0.2] : [0.4, 0.4]; let left = Math.ceil(need / u) * u; const total = left, c = notes.map((x, i) => { const k = i < share.length ? Math.floor(total * share[i] / x) : Math.ceil(left / x); left -= k * x; return k; });
    return [big(`Keep ${m(total)} in cash`, '', `For ${pl(v.ad + v.ch, 'person', 'people')} and ${pl(v.days, 'day')}.`), table(['Banknote', 'How many', 'Together'], notes.map((x, i) => [cur() + x, c[i], m(x * c[i])])), ul(['Add some coins. In an outage nobody can give change.', 'Split it over two places, and tell one other adult where it is.', 'Put a note in your calendar to check it each year, because old banknotes are sometimes withdrawn.', 'Buy a few days of food and water in advance. Then you need less cash.']), note('Do not keep large sums at home. Home insurance often covers only a small amount of cash.')];
  } });
