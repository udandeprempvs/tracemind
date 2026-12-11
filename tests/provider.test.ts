import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OpenAIProvider, probeOutput, ProviderError } from '../src/providers/openai.js';
const schema = { type: 'object', properties: { status: { type: 'string', enum: ['ok'] } }, required: ['status'], additionalProperties: false };
const response = (text: string) => new Response(JSON.stringify({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] }));
const provider = (fetcher: typeof fetch) => new OpenAIProvider({ apiKey: 'secret-test-key', model: 'test-model', fetch: fetcher });
test('strict structured output and request bounds', async () => {
 const p = provider(async (_url, request) => {
  const body = JSON.parse(String(request?.body));
  assert.equal(body.store, false); assert.equal(body.text.format.strict, true); assert.equal(body.max_output_tokens, 512);
  return response('{"status":"ok"}');
 });
 assert.deepEqual(await p.structured('probe', probeOutput, schema), { status: 'ok' });
 await assert.rejects(p.structured('x'.repeat(32_001), probeOutput, schema), { code: 'configuration' });
});
test('invalid, refused, and extra fields are rejected', async () => {
 for (const value of ['broken', '{"status":"wrong"}', '{"status":"ok","extra":true}']) {
  await assert.rejects(provider(async () => response(value)).structured('probe', probeOutput, schema), { code: 'invalid_output' });
 }
 await assert.rejects(provider(async () => new Response('{"status":"incomplete"}')).structured('probe', probeOutput, schema), { code: 'invalid_output' });
});
test('auth and upstream errors never echo secret response bodies', async () => {
 for (const status of [401, 403, 429, 500]) {
  await assert.rejects(provider(async () => new Response('secret-test-key', { status })).structured('probe', probeOutput, schema), (error: unknown) => {
   assert(error instanceof ProviderError); assert(!String(error).includes('secret-test-key'));
   assert.equal(error.code, status < 429 ? 'authentication' : 'unavailable'); return true;
  });
 }
});
test('timeout is bounded and retryable', async () => {
 const p = new OpenAIProvider({ apiKey: 'x', model: 'x', timeoutMs: 5, fetch: async (_url, options) => new Promise((_resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('not aborted')), 200);
  options?.signal?.addEventListener('abort', () => { clearTimeout(timer); reject(options.signal?.reason); }, { once: true });
 }) });
 await assert.rejects(p.structured('probe', probeOutput, schema), { code: 'timeout', retryable: true });
});
test('malformed response envelopes are non-retryable invalid output', async () => {
 for (const value of [null, { status: 'completed', output: {} }, { status: 'completed', output: [null] }, { status: 'completed', output: [{ type: 'message', content: [null] }] }]) {
  await assert.rejects(provider(async () => new Response(JSON.stringify(value))).structured('probe', probeOutput, schema), { code: 'invalid_output', retryable: false });
 }
});
