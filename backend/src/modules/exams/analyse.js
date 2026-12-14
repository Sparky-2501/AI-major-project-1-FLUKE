const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

function group(items, key) {
  const out = {};
  for (const item of items) {
    const g = (out[item[key]] ||= { total: 0, correct: 0, wrong: 0, skipped: 0 });
    g.total += 1;
    if (item.selected === null) g.skipped += 1;
    else if (item.selected === item.answerIndex) g.correct += 1;
    else g.wrong += 1;
  }
  for (const g of Object.values(out)) g.percent = percent(g.correct, g.total);
  return out;
}

export function analyse(items, secondsUsed) {
  const answered = items.filter((i) => i.selected !== null && i.selected !== undefined);
  const correct = answered.filter((i) => i.selected === i.answerIndex).length;
  const byTopic = group(items, 'topic');
  return {
    total: items.length,
    correct,
    wrong: answered.length - correct,
    skipped: items.length - answered.length,
    scorePercent: percent(correct, items.length),
    accuracyPercent: percent(correct, answered.length),
    secondsUsed,
    averageSecondsPerQuestion: items.length ? Math.round(secondsUsed / items.length) : 0,
    byTopic,
    byLevel: group(items, 'level'),
    weakTopics: Object.entries(byTopic)
      .filter(([, g]) => g.percent < 60)
      .sort((a, b) => a[1].percent - b[1].percent)
      .map(([topic]) => topic),
  };
}
