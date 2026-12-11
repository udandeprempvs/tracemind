import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
// Disposable compatibility entrypoint. Never register this in the product server.
const server = new McpServer({ name: 'tracemind-compatibility', version: '0.1.0' });
server.registerTool('compatibility_echo', {
  description: 'Read-only connection probe; returns the supplied nonce.',
  inputSchema: { nonce: z.string().min(1).max(80) },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true },
  outputSchema: { nonce: z.string() },
}, async ({ nonce }) => ({ content: [{ type: 'text', text: JSON.stringify({ nonce }) }], structuredContent: { nonce } }));
await server.connect(new StdioServerTransport());
