'use strict';
T('night-leak-test', { money: 1,
  fields: [N('a', 'Water meter before bed', 812.436, 'm³'), N('b', 'Water meter in the morning', 812.499, 'm³'), N('h', 'Hours between', 8), N('fl', 'Toilet flushes in the night', 1), N('l', 'Litres per flush', 6), N('p', 'Price per m³, with sewage', 4.2)],
  run(v) {
    const L = (v.b - v.a) * 1000 - v.fl * v.l, ph = L / Math.max(0.1, v.h), yr = ph * 8.76; if (v.b < v.a) return [note('The morning reading should not be lower than the evening one.')];
    const bad = ph > 0.5;
    return [big(bad ? `You lose about ${n(ph, 1)} litres an hour` : 'No leak found', bad ? 'bad' : 'good', bad ? `That is ${n(yr)} m³ or ${m(yr * v.p)} a year.` : 'Any difference is smaller than a meter can show in one night.'), bad && [h('Find it in three steps'), ol(['Close the valve of every toilet and read the meter for 30 minutes. If it stops, one of them is leaking. Put food colouring in each tank and wait 15 minutes: colour in the bowl shows which.', 'Toilets fine? Close the main valve inside the house. If the meter still turns, the leak is between the meter and the house. Call the water company.', 'If it stops at the main valve, look at the water softener, the boiler overflow, garden taps and damp spots.'])], note('Test when nothing is planned: no dishwasher, no softener rinsing, no garden watering. Some water companies pay back part of the cost of a hidden leak. Ask.')];
  } });
