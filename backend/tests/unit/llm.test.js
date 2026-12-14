import { describe, expect, it } from 'vitest';
import { fakeLlm } from '../helpers/fakeLlm.js';
import { generateJson } from '../../src/llm/generateJson.js';
import { questionSchema } from '../../src/llm/schemas.js';
import { ollamaProvider } from '../../src/llm/providers/ollama.js';
import { openAiCompatibleProvider } from '../../src/llm/providers/openaiCompatible.js';
import { createLlm } from '../../src/llm/index.js';

const good = { question: 'Q?', skill: 'React' };
const ask = (llm, extra) => generateJson(llm, { system: 's', prompt: 'p', schema: questionSchema, ...extra });

describe('JSON validation with one repair', () => {
  it('accepts fenced JSON and ignores a think block', async () => {
    const llm = fakeLlm().push(`<think>{x}</think>\n\`\`\`json\n${JSON.stringify(good)}\n\`\`\``);
    await expect(ask(llm)).resolves.toEqual(good);
    expect(llm.calls).toHaveLength(1);
  });

  it('repairs an invalid reply once', async () => {
    const llm = fakeLlm().push('not json', good);
    await expect(ask(llm)).resolves.toEqual(good);
    expect(llm.calls[1].messages.at(-1).content).toContain('rejected');
  });

  it('applies extra rules and gives up after one retry', async () => {
    const llm = fakeLlm().push(good, good, good);
    await expect(ask(llm, { extraCheck: () => 'nope' })).rejects.toMatchObject({ status: 502 });
    expect(llm.calls).toHaveLength(2);
  });
});

describe('providers', () => {
  const reply = (body, status = 200) => async () => new Response(JSON.stringify(body), { status });
  const config = { ollamaUrl: 'http://x', model: 'm', numCtx: 8192, timeoutMs: 1000, baseUrl: 'http://y/v1', apiKey: 'k' };
  const input = { system: 's', messages: [{ role: 'user', content: 'u' }], schema: questionSchema };

  it('sends the schema to Ollama and returns the content', async () => {
    let sent;
    const llm = ollamaProvider(config, async (url, init) => {
      sent = { url, body: JSON.parse(init.body) };
      return reply({ message: { content: 'hi' } })();
    });
    await expect(llm.chat(input)).resolves.toBe('hi');
    expect(sent.url).toBe('http://x/api/chat');
    expect(sent.body.format).toEqual(questionSchema);
    expect(sent.body.messages[0].role).toBe('system');
  });

  it('reports 503 when the model is unreachable or errors', async () => {
    const down = ollamaProvider(config, async () => {
      throw new TypeError('fetch failed');
    });
    await expect(down.chat(input)).rejects.toMatchObject({ status: 503 });
    await expect(openAiCompatibleProvider(config, reply({}, 401)).chat(input)).rejects.toMatchObject({ status: 503 });
  });

  it('reads a hosted reply and rejects unknown providers', async () => {
    const llm = openAiCompatibleProvider(config, reply({ choices: [{ message: { content: 'yo' } }] }));
    await expect(llm.chat(input)).resolves.toBe('yo');
    expect(() => createLlm({ provider: 'nope' })).toThrow('Unknown');
  });

  it('retries a hosted model once on a rate limit, then succeeds', async () => {
    let calls = 0;
    const llm = openAiCompatibleProvider({ ...config, retryDelayMs: 0 }, async () => {
      calls += 1;
      return calls === 1 ? new Response('slow down', { status: 429 }) : reply({ choices: [{ message: { content: 'ok' } }] })();
    });
    await expect(llm.chat(input)).resolves.toBe('ok');
    expect(calls).toBe(2);
  });

  it('gives up after one retry with a machine-readable code', async () => {
    const llm = openAiCompatibleProvider({ ...config, retryDelayMs: 0 }, reply({}, 503));
    await expect(llm.chat(input)).rejects.toMatchObject({ status: 503, code: 'ai_unavailable' });
  });

  it('omits JSON mode when it is switched off', async () => {
    let body;
    const llm = openAiCompatibleProvider({ ...config, jsonMode: false }, async (_url, init) => {
      body = JSON.parse(init.body);
      return reply({ choices: [{ message: { content: 'x' } }] })();
    });
    await llm.chat(input);
    expect(body.response_format).toBeUndefined();
  });

  it('tells a slow Ollama apart from an unreachable one, and can be pinged', async () => {
    const slow = ollamaProvider(config, async () => {
      throw Object.assign(new Error('t'), { name: 'TimeoutError' });
    });
    await expect(slow.chat(input)).rejects.toMatchObject({ code: 'ai_unavailable', message: expect.stringContaining('did not answer') });
    expect(await ollamaProvider(config, async () => new Response('{}')).ping()).toBe(true);
    expect(await ollamaProvider(config, async () => { throw new Error('x'); }).ping()).toBe(false);
  });
});
