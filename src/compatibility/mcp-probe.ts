import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const transport = new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('./mcp-server.js', import.meta.url))] });
const client = new Client({ name: 'compatibility-tester', version: '0.1.0' });
try {
  await client.connect(transport);
  assert.deepEqual((await client.listTools()).tools.map(t => t.name), ['compatibility_echo']);
  const result = await client.callTool({ name: 'compatibility_echo', arguments: { nonce: 'sdk-roundtrip' } });
  assert.deepEqual(result.structuredContent, { nonce: 'sdk-roundtrip' });
  const invalid = await client.callTool({ name: 'compatibility_echo', arguments: { nonce: '' } });
  assert.equal(invalid.isError, true);
  console.log(JSON.stringify({ status: 'pass', route: 'official-sdk-stdio', invalidInputRejected: true }));
} finally { await client.close(); }
