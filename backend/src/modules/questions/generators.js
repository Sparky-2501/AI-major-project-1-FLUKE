/**
 * Quantitative aptitude questions built from random numbers.
 * The answer is computed, so no model is needed and none of them can be "hallucinated".
 */
const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = (list) => list[rand(0, list.length - 1)];
const round = (n) => Math.round(n * 100) / 100;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const frac = (n, d) => {
  const g = gcd(n, d);
  return `${n / g}/${d / g}`;
};
const bySize = (level, easy, medium, hard) => ({ easy, medium, hard })[level];

function numeric(text, answer, explanation, unit = '') {
  const correct = round(answer);
  const values = new Set([correct]);
  const step = Math.max(1, round(Math.abs(correct) * 0.1));
  for (let i = 0; values.size < 4 && i < 50; i += 1) {
    const candidate = round(correct + pick([-3, -2, -1, 1, 2, 3]) * step);
    if (candidate > 0) values.add(candidate);
  }
  for (let k = 4; values.size < 4; k += 1) values.add(round(correct + k * step));
  return shuffled(text, `${correct}${unit}`, [...values].slice(1).map((v) => `${v}${unit}`), explanation);
}

function shuffled(text, correct, wrong, explanation) {
  const options = [correct, ...wrong];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = rand(0, i);
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { text, options, answerIndex: options.indexOf(correct), explanation };
}

export const generators = {
  percentages(level) {
    const base = rand(2, bySize(level, 20, 60, 200)) * 100;
    if (level === 'easy') {
      const p = rand(1, 18) * 5;
      return numeric(`What is ${p}% of ${base}?`, (base * p) / 100, `${base} x ${p} / 100 = ${(base * p) / 100}`);
    }
    const up = rand(2, 8) * 5;
    const down = rand(1, 6) * 5;
    const result = (base * (100 + up) * (100 - down)) / 10000;
    return numeric(
      `A value of ${base} is increased by ${up}% and then decreased by ${down}%. What is the final value?`,
      result,
      `${base} x ${(100 + up) / 100} x ${(100 - down) / 100} = ${round(result)}`,
    );
  },

  'profit-loss'(level) {
    const cost = rand(2, bySize(level, 10, 40, 90)) * 100;
    const gain = rand(1, 8) * 5;
    if (level !== 'hard') {
      const sell = (cost * (100 + gain)) / 100;
      return numeric(
        `An item bought for Rs ${cost} is sold at a ${gain}% profit. What is the selling price in rupees?`,
        sell,
        `${cost} x ${100 + gain} / 100 = ${sell}`,
      );
    }
    const discount = rand(1, 5) * 5;
    const marked = rand(10, 90) * 100;
    const sell = (marked * (100 - discount)) / 100;
    const profit = ((sell - cost) / cost) * 100;
    if (profit <= 0) return generators['profit-loss'](level);
    return numeric(
      `An item costing Rs ${cost} is marked at Rs ${marked} and sold at a ${discount}% discount. What is the profit percentage (2 decimals)?`,
      profit,
      `Selling price = ${sell}; profit% = (${sell} - ${cost}) / ${cost} x 100 = ${round(profit)}`,
      '%',
    );
  },

  'time-speed-distance'(level) {
    if (level === 'easy') {
      const speed = rand(6, 18) * 5;
      const hours = rand(2, 8);
      return numeric(`A car travels at ${speed} km/h for ${hours} hours. How far does it go?`, speed * hours, `${speed} x ${hours}`, ' km');
    }
    if (level === 'medium') {
      const mps = rand(2, 8) * 5;
      const seconds = rand(6, 30);
      return numeric(
        `A train running at ${(mps * 18) / 5} km/h passes a pole in ${seconds} seconds. What is its length?`,
        mps * seconds,
        `Speed = ${mps} m/s; length = ${mps} x ${seconds}`,
        ' m',
      );
    }
    const a = rand(3, 8) * 10;
    const b = a + rand(1, 4) * 10;
    const avg = (2 * a * b) / (a + b);
    return numeric(
      `A trip is made at ${a} km/h and the return over the same distance at ${b} km/h. What is the average speed (2 decimals)?`,
      avg,
      `Equal distances: 2ab/(a+b) = ${round(avg)}`,
      ' km/h',
    );
  },

  'time-work'(level) {
    const a = rand(3, bySize(level, 6, 12, 20)) * 2;
    const b = a + rand(1, 8);
    if (level !== 'hard') {
      const days = (a * b) / (a + b);
      return numeric(
        `A can finish a job in ${a} days and B in ${b} days. How many days do they take together (2 decimals)?`,
        days,
        `Combined rate 1/${a} + 1/${b}; days = ${a * b}/${a + b} = ${round(days)}`,
        ' days',
      );
    }
    const together = rand(1, Math.floor(a / 3));
    const left = (1 - together * (1 / a + 1 / b)) * b;
    return numeric(
      `A takes ${a} days and B takes ${b} days for a job. They work together for ${together} day(s), then A leaves. How many more days does B need (2 decimals)?`,
      left,
      `Remaining work = 1 - ${together}(1/${a} + 1/${b}); divide by 1/${b} = ${round(left)}`,
      ' days',
    );
  },

  interest(level) {
    const p = rand(1, bySize(level, 10, 20, 50)) * 1000;
    const r = rand(4, 15);
    const t = level === 'easy' ? rand(2, 5) : 2;
    const simple = (p * r * t) / 100;
    if (level === 'easy') {
      return numeric(`Find the simple interest on Rs ${p} at ${r}% per year for ${t} years.`, simple, `PRT/100 = ${simple}`);
    }
    const compound = p * (1 + r / 100) ** t - p;
    const answer = level === 'medium' ? compound : compound - simple;
    const ask = level === 'medium' ? 'the compound interest' : 'the difference between compound and simple interest';
    return numeric(
      `Find ${ask} on Rs ${p} at ${r}% per year for 2 years, compounded annually.`,
      answer,
      `CI = ${round(compound)}, SI = ${simple}`,
    );
  },

  averages(level) {
    const count = bySize(level, 5, 6, 8);
    const numbers = Array.from({ length: count }, () => rand(10, bySize(level, 50, 100, 500)));
    const sum = numbers.reduce((s, n) => s + n, 0);
    if (level === 'easy') {
      return numeric(`Find the average of ${numbers.join(', ')}.`, sum / count, `${sum} / ${count}`);
    }
    const avg = rand(20, 60);
    const n = rand(8, 30);
    const shift = rand(1, 3);
    return numeric(
      `The average of ${n} numbers is ${avg}. One more number is added and the average rises by ${shift}. What was added?`,
      avg + shift * (n + 1),
      `(${avg + shift} x ${n + 1}) - (${avg} x ${n}) = ${avg + shift * (n + 1)}`,
    );
  },

  ratio(level) {
    const a = rand(2, 7);
    const b = a + rand(1, 5);
    const unit = rand(5, bySize(level, 20, 100, 500));
    if (level === 'easy') {
      return numeric(
        `Rs ${(a + b) * unit} is split between X and Y in the ratio ${a}:${b}. What is X's share?`,
        a * unit,
        `${a}/${a + b} of the total`,
      );
    }
    const c = b + rand(1, 4);
    return numeric(
      `X, Y and Z share a sum in the ratio ${a}:${b}:${c}. Z gets Rs ${(c - a) * unit} more than X. What is the total?`,
      (a + b + c) * unit,
      `One part = ${unit}; total parts = ${a + b + c}`,
    );
  },

  probability(level) {
    if (level === 'easy') {
      const red = rand(2, 9);
      const blue = rand(2, 9);
      const total = red + blue;
      return shuffled(
        `A bag has ${red} red and ${blue} blue balls. What is the probability of drawing a red ball?`,
        frac(red, total),
        distinctFractions(red, total),
        `${red}/${total}`,
      );
    }
    if (level === 'medium') {
      const target = rand(4, 10);
      const ways = 6 - Math.abs(7 - target);
      return shuffled(
        `Two fair dice are rolled. What is the probability that the sum is ${target}?`,
        frac(ways, 36),
        distinctFractions(ways, 36),
        `${ways} of 36 outcomes`,
      );
    }
    const red = rand(3, 8);
    const blue = rand(3, 8);
    const total = red + blue;
    const n = red * (red - 1);
    const d = total * (total - 1);
    return shuffled(
      `A bag has ${red} red and ${blue} blue balls. Two are drawn without replacement. What is the probability both are red?`,
      frac(n, d),
      distinctFractions(n, d),
      `${red}/${total} x ${red - 1}/${total - 1}`,
    );
  },

  'number-series'(level) {
    const start = rand(2, 20);
    const step = rand(2, 9);
    let series;
    let rule;
    if (level === 'easy') {
      series = [0, 1, 2, 3, 4, 5].map((i) => start + i * step);
      rule = `add ${step} each time`;
    } else if (level === 'medium') {
      series = [0, 1, 2, 3, 4, 5].map((i) => start + (step * i * (i + 1)) / 2);
      rule = `differences are ${step}, ${2 * step}, ${3 * step}, ...`;
    } else {
      series = [start];
      for (let i = 1; i < 6; i += 1) series.push(series[i - 1] * 2 + step);
      rule = `double the term and add ${step}`;
    }
    const answer = series.pop();
    return numeric(`What comes next: ${series.join(', ')}, ?`, answer, `Rule: ${rule}`);
  },
};

/** Three wrong fractions that differ from the correct one in value, not just spelling. */
function distinctFractions(n, d) {
  const wrong = new Set();
  const correct = frac(n, d);
  const candidates = [[d - n, d], [n + 1, d], [n, d + n], [n + 2, d], [Math.max(1, n - 1), d], [n, d + 1], [1, d]];
  for (const [x, y] of candidates) {
    if (x > 0 && x <= y && frac(x, y) !== correct) wrong.add(frac(x, y));
    if (wrong.size === 3) break;
  }
  for (let k = 2; wrong.size < 3; k += 1) if (frac(1, d + k) !== correct) wrong.add(frac(1, d + k));
  return [...wrong];
}
