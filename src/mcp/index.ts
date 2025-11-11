#!/usr/bin/env node

/**
 * WhaTap MXQL MCP Server
 *
 * Provides tools for querying WhaTap monitoring data via MCP protocol.
 * This allows Claude Code to directly interact with WhaTap API.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { AuthManager } from '../core/auth/AuthManager';
import { SessionStore } from '../core/auth/SessionStore';
import { WhatapClient } from '../core/client/WhatapClient';
import { MxqlExecutor, TimeRanges } from '../core/executor/MxqlExecutor';
import * as os from 'os';
import * as path from 'path';

// Session directory
const SESSION_DIR = path.join(os.homedir(), '.whatap-mxql');

// Global session manager
let sessionStore: SessionStore | null = null;
let authManager: AuthManager | null = null;

/**
 * Get or create SessionStore
 */
function getSessionStore(): SessionStore {
  if (!sessionStore) {
    sessionStore = new SessionStore(SESSION_DIR);
  }
  return sessionStore;
}

/**
 * Get or create AuthManager
 */
async function getAuthManager(): Promise<AuthManager> {
  if (!authManager) {
    authManager = new AuthManager(getSessionStore());
    try {
      await authManager.loadSession();
    } catch (error) {
      // No session loaded yet
    }
  }
  return authManager;
}

/**
 * Require authentication
 * If no session exists, try to login using environment variables
 */
async function requireAuth(): Promise<AuthManager> {
  const manager = await getAuthManager();
  try {
    const session = manager.getSession();
    if (!session) {
      throw new Error('No session');
    }
    return manager;
  } catch (error) {
    // Try auto-login from environment variables
    const email = process.env.WHATAP_EMAIL;
    const password = process.env.WHATAP_PASSWORD;
    const serviceUrl = process.env.WHATAP_SERVICE_URL || 'https://service.whatap.io';

    if (email && password) {
      console.error('Auto-login using environment variables...');
      try {
        await manager.login({ email, password, serviceUrl });
        console.error('Auto-login successful');
        return manager;
      } catch (loginError: any) {
        throw new Error(`Auto-login failed: ${loginError.message}. Please login using the login tool.`);
      }
    }

    throw new Error('Not authenticated. Please login first using the login tool or set WHATAP_EMAIL and WHATAP_PASSWORD environment variables.');
  }
}

/**
 * Create MCP Server
 */
const server = new Server(
  {
    name: 'whatap-mxql',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/**
 * List available tools
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'login',
        description: 'Login to WhaTap service and store session',
        inputSchema: {
          type: 'object',
          properties: {
            email: {
              type: 'string',
              description: 'WhaTap account email',
            },
            password: {
              type: 'string',
              description: 'WhaTap account password',
            },
            serviceUrl: {
              type: 'string',
              description: 'WhaTap service URL',
              default: 'https://service.whatap.io',
            },
          },
          required: ['email', 'password'],
        },
      },
      {
        name: 'getProjects',
        description: 'Get list of all accessible WhaTap projects',
        inputSchema: {
          type: 'object',
          properties: {
            filter: {
              type: 'string',
              description: 'Filter by product type (e.g., MOBILE, BROWSER, APM)',
            },
          },
        },
      },
      {
        name: 'executeMxql',
        description: 'Execute MXQL query and return results',
        inputSchema: {
          type: 'object',
          properties: {
            pcode: {
              type: 'number',
              description: 'Project code',
            },
            mxql: {
              type: 'string',
              description: 'MXQL query string',
            },
            stime: {
              type: 'number',
              description: 'Start time (Unix timestamp in milliseconds)',
            },
            etime: {
              type: 'number',
              description: 'End time (Unix timestamp in milliseconds)',
            },
            limit: {
              type: 'number',
              description: 'Result limit (default: 100)',
              default: 100,
            },
          },
          required: ['pcode', 'mxql'],
        },
      },
      {
        name: 'getCategory',
        description: 'Get category data (convenience method for CATEGORY queries)',
        inputSchema: {
          type: 'object',
          properties: {
            pcode: {
              type: 'number',
              description: 'Project code',
            },
            category: {
              type: 'string',
              description: 'Category name (e.g., app_counter, db_postgresql_counter)',
            },
            timeRange: {
              type: 'string',
              description: 'Time range preset (1h, 6h, 24h, 7d, 30d)',
              default: '1h',
            },
            limit: {
              type: 'number',
              description: 'Result limit (default: 100)',
              default: 100,
            },
          },
          required: ['pcode', 'category'],
        },
      },
      {
        name: 'getCategories',
        description: 'Get list of all available categories for a project',
        inputSchema: {
          type: 'object',
          properties: {
            pcode: {
              type: 'number',
              description: 'Project code',
            },
            stime: {
              type: 'number',
              description: 'Start time (Unix timestamp in milliseconds)',
            },
            etime: {
              type: 'number',
              description: 'End time (Unix timestamp in milliseconds)',
            },
          },
          required: ['pcode'],
        },
      },
    ],
  };
});

/**
 * Handle tool calls
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'login': {
        const { email, password, serviceUrl = 'https://service.whatap.io' } = args as {
          email: string;
          password: string;
          serviceUrl?: string;
        };

        const manager = await getAuthManager();
        await manager.login({ email, password, serviceUrl });

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                message: 'Successfully logged in',
                email,
                serviceUrl,
              }, null, 2),
            },
          ],
        };
      }

      case 'getProjects': {
        const { filter } = args as { filter?: string };

        const manager = await requireAuth();
        const client = new WhatapClient(manager);
        const projects = await client.getProjects();

        let filteredProjects = projects;
        if (filter) {
          filteredProjects = projects.filter(
            (p) => p.productType.toUpperCase() === filter.toUpperCase()
          );
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                count: filteredProjects.length,
                projects: filteredProjects,
              }, null, 2),
            },
          ],
        };
      }

      case 'executeMxql': {
        const { pcode, mxql, stime, etime, limit = 100 } = args as {
          pcode: number;
          mxql: string;
          stime?: number;
          etime?: number;
          limit?: number;
        };

        const manager = await requireAuth();
        const client = new WhatapClient(manager);
        const executor = new MxqlExecutor(client);

        const timeRange = stime && etime
          ? { start: stime, end: etime }
          : TimeRanges.lastHour();

        const result = await executor.execute(pcode, mxql, timeRange, limit);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                rowCount: result.rowCount,
                executionTimeMs: result.executionTimeMs,
                data: result.data,
                query: result.query,
              }, null, 2),
            },
          ],
        };
      }

      case 'getCategory': {
        const { pcode, category, timeRange = '1h', limit = 100 } = args as {
          pcode: number;
          category: string;
          timeRange?: string;
          limit?: number;
        };

        const manager = await requireAuth();
        const client = new WhatapClient(manager);
        const executor = new MxqlExecutor(client);

        // Parse time range to get start and end timestamps
        const now = Date.now();
        let stime: number;
        let etime: number = now;

        switch (timeRange) {
          case '6h':
            stime = now - 6 * 3600000;
            break;
          case '24h':
            stime = now - 86400000;
            break;
          case '7d':
            stime = now - 7 * 86400000;
            break;
          case '30d':
            stime = now - 30 * 86400000;
            break;
          case '1h':
          default:
            stime = now - 3600000;
        }

        const result = await executor.getCategory(
          pcode,
          category,
          { start: stime, end: etime },
          limit
        );

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                category,
                timeRange,
                rowCount: result.rowCount,
                executionTimeMs: result.executionTimeMs,
                data: result.data,
              }, null, 2),
            },
          ],
        };
      }

      case 'getCategories': {
        const { pcode, stime, etime } = args as {
          pcode: number;
          stime?: number;
          etime?: number;
        };

        const manager = await requireAuth();
        const client = new WhatapClient(manager);

        const result = await client.getCategories(pcode, stime, etime);

        if (!result.ok) {
          throw new Error(`Failed to get categories: ${result.msg}`);
        }

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                pcode,
                data: result.data,
              }, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: false,
            error: error.message,
            tool: name,
          }, null, 2),
        },
      ],
      isError: true,
    };
  }
});

/**
 * Start server
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('WhaTap MXQL MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
