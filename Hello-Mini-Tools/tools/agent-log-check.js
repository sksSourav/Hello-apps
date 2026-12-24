'use strict';
T('agent-log-check', { money: 1,
  fields: [A('log', 'Paste what the assistant did (one action per line)', '09:12 Compared prices for running shoes in 4 shops\n09:15 Bought running shoes at Sportify for €89.90\n09:16 Started free trial of Sportify Plus, €9.99 per month after 14 days\n02:41 Ordered phone case at GadgetBarn €24.50\n10:05 Shared your phone number with GadgetBarn support\n10:20 Paid €89.90 at Sportify', { rows: 8 }), N('one', 'Limit for one purchase', 75), N('all', 'Limit in total', 150), X('ok', 'Shops I approved', 'Sportify, FreshCart'), TM('from', 'It should be idle from', '23:00'), TM('to', 'until', '07:00')],
  run(v) {
    const a = tm(v.from), b = tm(v.to), quiet = t => a > b ? t >= a || t < b : t >= a && t < b, shops = list(v.ok).map(x => x.toLowerCase()), seen = {}; let total = 0, flags = 0;
    const rows = lines(v.log).map(l => {
      const q = /(?:[€$£₹]|\b(?:EUR|USD|GBP|CHF|INR)\b)\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(?:[€$£₹]|\b(?:EUR|USD|GBP|CHF|INR)\b)/i.exec(l), amount = q ? parseNum((q[1] || q[2]).replace(/[.,]$/, '')) : 0, low = l.toLowerCase(), why = [];
      const repeats = /subscri|per month|monthly|\/month|\btrial\b|a month|per year|yearly/.test(low), paid = /\b(?:bought|paid|order(?:ed)?|purchased|booked|charged|renewed)\b/.test(low), t = tm((/\b\d{1,2}:\d{2}\b/.exec(l) || [''])[0].padStart(5, '0'));
      if (paid) { total += amount; if (amount > v.one) why.push('over the limit for one purchase'); if (shops.length && !shops.some(s => low.includes(s))) why.push('not a shop you approved'); const key = amount + '|' + (shops.find(s => low.includes(s)) || low.replace(/[^a-z]/g, '')); if (amount && seen[key]) why.push('same shop and amount as an earlier line, so possibly charged twice'); seen[key] = 1; if (total > v.all && total - amount <= v.all) why.push('this is where the total limit was passed'); }
      if (repeats) why.push('this will keep charging you'); if (/\b(?:shared|sent|gave|uploaded|provided)\b.*\b(?:phone|address|birth|passport|card|email|number|id)\b/.test(low)) why.push('personal details left your hands'); if (/\b(?:deleted|removed|cancel+ed|accepted|agreed|signed)\b/.test(low)) why.push('hard to undo'); if (!isNaN(t) && quiet(t)) why.push('done while it should have been idle');
      flags += !!why.length; return [l, paid ? m(amount) : '', why.length ? tone(why.join('; '), 'warn') : 'fine'];
    });
    return [big(flags ? pl(flags, 'action') + ' to look at' : 'Nothing breaks your limits', flags ? 'warn' : 'good', `Spent in total: ${m(total)} of ${m(v.all)}.`), table(['Action', 'Paid', 'Check'], rows), note('This looks for words, amounts and times. It cannot see actions that the assistant left out of its log, so compare the total with your bank statement.')];
  } });
