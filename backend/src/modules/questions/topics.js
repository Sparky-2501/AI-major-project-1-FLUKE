export const LEVELS = ['easy', 'medium', 'hard'];

export const TOPICS = {
  aptitude: {
    // computed: answers are calculated by code, so they are always correct
    percentages: { name: 'Percentages', computed: true },
    'profit-loss': { name: 'Profit and loss', computed: true },
    'time-speed-distance': { name: 'Time, speed and distance', computed: true },
    'time-work': { name: 'Time and work', computed: true },
    interest: { name: 'Simple and compound interest', computed: true },
    averages: { name: 'Averages', computed: true },
    ratio: { name: 'Ratio and proportion', computed: true },
    probability: { name: 'Probability', computed: true },
    'number-series': { name: 'Number series', computed: true },
    'logical-reasoning': { name: 'Logical reasoning', computed: false },
    'verbal-ability': { name: 'Verbal ability', computed: false },
  },
  cs: {
    dsa: { name: 'Data structures and algorithms', computed: false },
    oop: { name: 'Object oriented programming', computed: false },
    dbms: { name: 'Database management systems', computed: false },
    os: { name: 'Operating systems', computed: false },
    cn: { name: 'Computer networks', computed: false },
    react: { name: 'React', computed: false },
    js: { name: 'JavaScript', computed: false },
  },
};
