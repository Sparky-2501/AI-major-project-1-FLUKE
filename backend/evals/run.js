/** npm run eval          full run (about 40 model calls)
 *  npm run eval -- --quick   smaller and faster */
import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { loadConfig } from '../src/config.js';
import { createLlm } from '../src/llm/index.js';
import { runSuite, verdicts } from './suite.js';

const quick = process.argv.includes('--quick');
const config = loadConfig();
const llm = createLlm(config.llm);

console.log(`Evaluating ${llm.name} / ${llm.model}${quick ? ' (quick)' : ''}. This calls the model many times.\n`);
const result = await runSuite(llm, {
  repeats: quick ? 2 : 3,
  solveCount: quick ? 8 : 20,
  onProgress: (step) => console.log(`... ${step}`),
});

const rows = verdicts(result.metrics);
console.log('');
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${String(r.value).padStart(5)}  (target ${r.target})  ${r.meaning}`);
console.log(`\nScore ordering strong > vague > wrong: ${result.metrics.scoreOrderingCorrect ? 'yes' : 'NO'}`);
console.log('Average score given:', Object.entries(result.averages).map(([k, v]) => `${k} ${v === null ? '-' : v.toFixed(1)}`).join(', '));
console.log(`Typical call: ${result.metrics.secondsPerCallMedian}s, slowest: ${result.metrics.secondsPerCallP95}s`);
if (result.problems.length) console.log('\nModel problems:\n- ' + result.problems.join('\n- '));
console.log('\nRead these yourself (numbers cannot judge them):');
for (const q of result.samples.questions) console.log(`  question: ${q}`);
const c = result.counts;
console.log(`\nSolve misses: ${c.solvePickedWrong} picked a wrong option, ${c.solveFlaggedFlawed} flagged a good question as flawed`);
for (const m of result.samples.solveMisses) console.log(`  expected ${m.expected}, got ${m.picked}${m.flawed ? ' (flawed)' : ''}: ${m.question}`);
for (const q of result.samples.followUpsForVagueAnswer) console.log(`  follow-up to a vague answer: ${q}`);

await mkdir(new URL('./results/', import.meta.url), { recursive: true });
const file = new URL(`./results/${llm.model.replace(/[^a-z0-9.-]/gi, '_')}.json`, import.meta.url);
await writeFile(file, JSON.stringify({ model: llm.model, provider: llm.name, at: new Date().toISOString(), ...result }, null, 2));
console.log(`\nSaved to evals/results/${llm.model.replace(/[^a-z0-9.-]/gi, '_')}.json. Run again with another LLM_MODEL to compare.`);
process.exit(rows.every((r) => r.pass) ? 0 : 1);
