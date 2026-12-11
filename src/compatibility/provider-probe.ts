import { OpenAIProvider, probeOutput } from '../providers/openai.js';
const provider = new OpenAIProvider({ apiKey: process.env.OPENAI_API_KEY ?? process.env.openai_key ?? '', model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini' });
const output = await provider.structured('Return status ok. This is a connection probe; no user data is supplied.', probeOutput, { type: 'object', properties: { status: { type: 'string', enum: ['ok'] } }, required: ['status'], additionalProperties: false });
console.log(JSON.stringify({ status: 'pass', model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini', output }));
