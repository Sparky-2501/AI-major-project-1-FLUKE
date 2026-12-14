export const WEEKS_PER_MONTH = 4.33;

/** Add calendar months, clamping 31 Jan + 1 month to the end of February. */
export function addMonths(date, n) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

/** The model plans the content; dates are always calculated here. */
export function scheduleMonths(months, start = new Date()) {
  return months.map((month, i) => {
    const startDate = addMonths(start, i);
    const endDate = addMonths(start, i + 1);
    const total = month.tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
    let done = 0;
    const tasks = month.tasks.map((t) => {
      done += t.estimatedHours;
      return { ...t, dueDate: new Date(startDate.getTime() + (endDate - startDate) * (done / total)) };
    });
    return { title: month.title, focus: month.focus, startDate, endDate, tasks };
  });
}

export function progress(months, now = new Date()) {
  const tasks = months.flatMap((m) => m.tasks);
  const hours = (list) => list.reduce((sum, t) => sum + t.estimatedHours, 0);
  const done = tasks.filter((t) => t.status === 'done');
  return {
    totalTasks: tasks.length,
    doneTasks: done.length,
    percent: tasks.length ? Math.round((hours(done) / hours(tasks)) * 100) : 0,
    overdueTasks: tasks.filter((t) => t.status !== 'done' && t.dueDate < now).length,
  };
}

export function checkPlan(plan, monthCount, hoursPerWeek) {
  if (plan.months.length !== monthCount) return `Expected exactly ${monthCount} months, got ${plan.months.length}`;
  const budget = Math.ceil(hoursPerWeek * WEEKS_PER_MONTH * 1.1);
  for (const [i, month] of plan.months.entries()) {
    const total = month.tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
    if (total > budget) return `Month ${i + 1} has ${total} hours; the limit is ${budget}`;
  }
  return null;
}
