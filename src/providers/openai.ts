import { z } from 'zod';
export class ProviderError extends Error {
  constructor(public readonly code: 'configuration' | 'authentication' | 'timeout' | 'unavailable' | 'invalid_output', public readonly retryable = false) { super(`Analysis provider: ${code}`); }
}
export const probeOutput = z.object({ status: z.literal('ok') }).strict();
export interface AnalysisProvider {
  structured<T>(input: string, schema: z.ZodType<T>, jsonSchema: Record<string, unknown>): Promise<T>;
}
export class OpenAIProvider implements AnalysisProvider {
  constructor(private readonly options: { apiKey: string; model: string; timeoutMs?: number; maxOutputTokens?: number; fetch?: typeof fetch }) {
    if (!options.apiKey || !options.model) throw new ProviderError('configuration');
    if (options.timeoutMs !== undefined && (!Number.isSafeInteger(options.timeoutMs) || options.timeoutMs < 1 || options.timeoutMs > 120_000)) throw new ProviderError('configuration');
  }
  async structured<T>(input: string, schema: z.ZodType<T>, jsonSchema: Record<string, unknown>): Promise<T> {
    if (Buffer.byteLength(input) > 32_000) throw new ProviderError('configuration');
    try {
      const response = await (this.options.fetch ?? fetch)('https://api.openai.com/v1/responses', {
        method: 'POST', headers: { Authorization: `Bearer ${this.options.apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 20_000),
        body: JSON.stringify({ model: this.options.model, store: false, input, max_output_tokens: this.options.maxOutputTokens ?? 512, text: { format: { type: 'json_schema', name: 'analysis_result', strict: true, schema: jsonSchema } } }),
      });
      if (response.status === 401 || response.status === 403) throw new ProviderError('authentication');
      if (!response.ok) throw new ProviderError('unavailable', response.status === 429 || response.status >= 500);
      const envelope = z.object({
        status: z.literal('completed'),
        output: z.array(z.object({ type: z.string(), content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional() })),
      }).safeParse(await response.json());
      if (!envelope.success) throw new ProviderError('invalid_output');
      const body = envelope.data;
      const text = body.output?.filter(i => i.type === 'message').flatMap(i => i.content ?? []).filter(c => c.type === 'output_text').map(c => c.text ?? '').join('');
      const parsed = schema.safeParse(JSON.parse(text ?? ''));
      if (!parsed.success) throw new ProviderError('invalid_output');
      return parsed.data;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)) throw new ProviderError('timeout', true);
      if (error instanceof SyntaxError) throw new ProviderError('invalid_output');
      // Never include HTTP bodies, headers, credentials or input in errors.
      throw new ProviderError('unavailable', true);
    }
  }
}
