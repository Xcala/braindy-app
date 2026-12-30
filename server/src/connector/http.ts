// Remote Braindy connector: MCP over Streamable HTTP at /mcp, stateless (one server per request), behind OAuth.
// Admins get every tool; clients get only clientTools.ts, scoped to their brands.
import { Hono } from 'hono';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { registerTools } from './tools.js';
import { registerClientTools } from './clientTools.js';
import { API, tokenUser } from './oauth.js';

export const mcp = new Hono();

mcp.all('/mcp', async (c) => {
  const who = await tokenUser(c.req.header('authorization'));
  if (!who) {
    c.header('WWW-Authenticate', `Bearer resource_metadata="${API}/.well-known/oauth-protected-resource"`);
    return c.json({ error: 'unauthorized' }, 401);
  }
  const server = new McpServer({ name: 'braindy-app', version: '2.1.0' });
  // The admin gets the full connector; a client only the tools for their own brands (clientTools.ts).
  if (who.admin) registerTools(server, { mode: 'remote', uid: who.uid, producer: who.producer });
  else registerClientTools(server, who.uid, who.producer);
  // Files can travel inside the message (base64), so the body limit sits just under Cloud Run's 32 MB.
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true, maxRequestBodySize: 30 * 1024 ** 2 });
  await server.connect(transport);
  return transport.handleRequest(c.req.raw);
});
