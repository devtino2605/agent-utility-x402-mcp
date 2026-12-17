/**
 * OpenAPI 3.1.0 Discovery Contract Builder matching x402scan & @agentcash/discovery spec.md:
 * - info["x-guidance"] for autonomous AI agents
 * - info.contact.email: "hoaicoder0503@gmail.com"
 * - Structured x-payment-info on every paid route:
 *   { price: { mode: "fixed", currency: "USD", amount: "0.002" }, protocols: [{ x402: {} }] }
 * - responses["402"] with PAYMENT-REQUIRED header & full x402 v2 schema on every paid route
 * - security: [] on every free/public route (including /mcp & /.well-known/mcp.json) so x402scan lists them as public and never probes them
 */

export function buildOpenApiSpec(origin, routes, config, serviceInfo) {
  const paths = {
    '/': {
      get: {
        operationId: 'getManifest',
        summary: 'Get x402 v2 Bazaar discovery manifest',
        description:
          'Returns the free machine-readable x402 v2 service overview, payout wallet, MCP server link, and full endpoint catalog.',
        tags: ['Discovery'],
        security: [],
        responses: {
          200: {
            description: 'x402 v2 service manifest',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/.well-known/x402': {
      get: {
        operationId: 'getWellKnownX402',
        summary: 'Get /.well-known/x402 discovery manifest',
        description:
          'Canonical /.well-known/x402 discovery alias returning all 6 paid x402 v2 endpoints and Bazaar metadata.',
        tags: ['Discovery'],
        security: [],
        responses: {
          200: {
            description: 'x402 v2 discovery manifest',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/.well-known/x402.json': {
      get: {
        operationId: 'getWellKnownX402Json',
        summary: 'Get /.well-known/x402.json discovery manifest',
        description: 'JSON extension alias for the x402 v2 Bazaar discovery manifest.',
        tags: ['Discovery'],
        security: [],
        responses: {
          200: {
            description: 'x402 v2 discovery manifest',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/.well-known/mcp.json': {
      get: {
        operationId: 'getWellKnownMcp',
        summary: 'Get MCP Server Discovery Card',
        description:
          'Returns the Model Context Protocol (MCP) server discovery card describing Streamable HTTP transport (/mcp), supported protocol versions (2025-03-26, 2024-11-05), and all 6 MCP tools.',
        tags: ['MCP'],
        security: [],
        responses: {
          200: {
            description: 'MCP server discovery card',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/mcp': {
      get: {
        operationId: 'getMcpMetadataOrSse',
        summary: 'MCP Streamable HTTP discovery card or SSE probe stream',
        description:
          'Returns 200 OK JSON MCP server metadata by default, or an SSE text/event-stream keepalive header when Accept: text/event-stream is explicitly requested.',
        tags: ['MCP'],
        security: [],
        responses: {
          200: {
            description: 'MCP Streamable HTTP server metadata or SSE probe response',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
              'text/event-stream': {
                schema: { type: 'string' },
              },
            },
          },
        },
      },
      post: {
        operationId: 'postMcpJsonRpc',
        summary: 'MCP Streamable HTTP JSON-RPC 2.0 endpoint',
        description:
          'Standards-compliant Model Context Protocol (MCP) Streamable HTTP endpoint supporting protocolVersion 2025-03-26 and 2024-11-05 (initialize, notifications/initialized -> 202 Accepted, ping, tools/list, tools/call across 3 free instant tools and 3 x402 Base USDC bridge tools).',
        tags: ['MCP'],
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['jsonrpc', 'method'],
                properties: {
                  jsonrpc: { type: 'string', const: '2.0' },
                  id: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
                  method: { type: 'string', example: 'tools/list' },
                  params: { type: 'object' },
                },
              },
              example: {
                jsonrpc: '2.0',
                id: 1,
                method: 'tools/list',
                params: {},
              },
            },
          },
        },
        responses: {
          200: {
            description: 'JSON-RPC 2.0 response payload',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
          202: {
            description: 'JSON-RPC 2.0 notification accepted (empty body)',
          },
        },
      },
    },
    '/openapi.json': {
      get: {
        operationId: 'getOpenApiSpec',
        summary: 'Get OpenAPI 3.1.0 specification',
        description:
          'Returns this OpenAPI 3.1.0 contract with x-payment-info, info.x-guidance, MCP endpoints, and 402 payment schemas.',
        tags: ['Discovery'],
        security: [],
        responses: {
          200: {
            description: 'OpenAPI 3.1.0 document',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/health': {
      get: {
        operationId: 'getHealth',
        summary: 'Service health check',
        description:
          'Free health check endpoint returning service status, version, MCP status, network, and payout wallet.',
        tags: ['Utility'],
        security: [],
        responses: {
          200: {
            description: 'Healthy service status',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'ok' },
                    service: { type: 'string' },
                    version: { type: 'string' },
                    x402Version: { type: 'integer', example: 2 },
                    network: { type: 'string', example: config.network },
                    payTo: { type: 'string', example: config.payTo },
                    mcp: { type: 'object' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/v1/sample': {
      get: {
        operationId: 'getSamples',
        summary: 'Free live sample outputs for all 6 paid endpoints',
        description:
          'Returns live, deterministic sample responses matching the exact JSON output shape of all 6 paid endpoints without payment.',
        tags: ['Utility'],
        security: [],
        responses: {
          200: {
            description: 'Sample outputs for all 6 paid routes',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/favicon.ico': {
      get: {
        operationId: 'getFavicon',
        summary: 'Service favicon icon',
        description: 'Returns a crisp 16x16 32-bit RGBA ICO icon.',
        tags: ['Discovery'],
        security: [],
        responses: {
          200: {
            description: 'ICO binary icon',
            content: {
              'image/x-icon': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
        },
      },
    },
  };

  for (const [routePath, r] of Object.entries(routes)) {
    const methodLower = r.method.toLowerCase();
    const priceDecimal = r.priceUsd.replace(/^\$/, '');
    const op = {
      operationId: r.operationId,
      summary: r.summary,
      description: r.description,
      tags: [r.tag || 'Paid Utilities'],
      'x-payment-info': {
        price: {
          mode: 'fixed',
          currency: 'USD',
          amount: priceDecimal,
        },
        protocols: [{ x402: {} }],
      },
      responses: {
        200: {
          description: 'Successful paid computation result (settled on Base USDC)',
          headers: {
            'PAYMENT-RESPONSE': {
              description: 'Base64-encoded JSON x402 v2 settlement receipt',
              schema: { type: 'string' },
            },
          },
          content: {
            'application/json': {
              schema: r.outputSchema || { type: 'object' },
              example: r.bazaar.info.output.example,
            },
          },
        },
        402: {
          description:
            'Payment Required — pay Base USDC via x402 v2 exact scheme and retry with PAYMENT-SIGNATURE header',
          headers: {
            'PAYMENT-REQUIRED': {
              description: 'Base64-encoded JSON x402 v2 PaymentRequired challenge',
              schema: { type: 'string' },
            },
          },
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PaymentRequired' },
              example: {
                x402Version: 2,
                error: 'PAYMENT-SIGNATURE header is required',
                resource: {
                  url: `${origin}${routePath}`,
                  description: r.description,
                  mimeType: r.mimeType,
                },
                accepts: [
                  {
                    scheme: 'exact',
                    network: config.network,
                    amount: r.amount,
                    asset: config.usdcAsset,
                    payTo: config.payTo,
                    maxTimeoutSeconds: config.maxTimeoutSeconds,
                    extra: { name: 'USD Coin', version: '2' },
                  },
                ],
              },
            },
          },
        },
      },
    };

    if (r.method === 'POST') {
      op.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: r.bazaar.schema.properties.input.properties.body,
            example: r.bazaar.info.input.body,
          },
        },
      };
    } else if (r.method === 'GET' && r.bazaar.schema.properties.input.properties.queryParams) {
      const qpProps = r.bazaar.schema.properties.input.properties.queryParams.properties || {};
      const qpExamples = r.bazaar.info.input.queryParams || {};
      op.parameters = Object.entries(qpProps).map(([name, schema]) => ({
        name,
        in: 'query',
        required: false,
        description: schema.description || '',
        schema: {
          type: schema.type || 'string',
          ...(qpExamples[name] !== undefined ? { example: qpExamples[name] } : {}),
        },
      }));
    }

    paths[routePath] = { [methodLower]: op };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: serviceInfo.SERVICE_NAME,
      version: serviceInfo.SERVICE_VERSION,
      description:
        'Pure-compute, zero-API-key x402 v2 paid micro-API and Streamable HTTP MCP Server (/mcp) on Cloudflare Workers accepting Base USDC (eip155:8453). Six deterministic utilities built for autonomous AI agents: HTML-to-Markdown, JSON repair & Schema validation, EVM calldata decoding, Solidity ABI calldata & EIP-712 encoding, dirty CSV-to-JSON-Schema inference, and structured HTML/text extraction.',
      contact: {
        name: 'Agent Utility x402',
        email: 'hoaicoder0503@gmail.com',
        url: origin,
      },
      license: {
        name: 'MIT',
      },
      'x-guidance':
        'Connect via MCP Streamable HTTP at POST /mcp (protocolVersion 2025-03-26 or 2024-11-05; 3 free instant tools + 3 x402 bridge tools) or call REST endpoints directly. All /v1/* endpoints (except free GET /v1/sample) are gated by x402 v2 exact USDC micropayments on Base (eip155:8453) priced $0.002-$0.005 per call. Call any paid route without a PAYMENT-SIGNATURE header to receive an HTTP 402 challenge in both the JSON body and base64 PAYMENT-REQUIRED header, sign an EIP-3009 USDC authorization, and retry with PAYMENT-SIGNATURE. Payments are verified before execution and settled ONLY on 2xx non-empty responses (4xx/5xx errors are never charged). Use GET /v1/sample first to preview all 6 exact output schemas for free. Choose: POST /v1/html-to-markdown ($0.002) for LLM-ready page conversion; POST /v1/json-validate-repair ($0.002) to fix truncated/malformed LLM JSON; GET /v1/evm-decode ($0.005) to decode EVM calldata & wei/gwei/ETH/USDC units; POST /v1/abi-encode-calldata ($0.005) to encode Solidity calldata, ERC-20 presets, or EIP-712 digests; POST /v1/csv-to-json-schema ($0.002) to parse dirty CSV/TSV with type inference, Draft 2020-12 JSON Schema & column stats; POST /v1/structured-extract ($0.003) to extract JSON-LD, OpenGraph, tables, emails, URLs, dates, amounts, and crypto addresses deterministically.',
    },
    servers: [{ url: origin, description: 'Production Cloudflare Workers endpoint' }],
    paths,
    components: {
      schemas: {
        PaymentRequirement: {
          type: 'object',
          required: ['scheme', 'network', 'amount', 'asset', 'payTo', 'maxTimeoutSeconds'],
          properties: {
            scheme: { type: 'string', const: 'exact' },
            network: { type: 'string', example: config.network },
            amount: { type: 'string', description: 'Atomic USDC units (6 decimals)' },
            asset: { type: 'string', example: config.usdcAsset },
            payTo: { type: 'string', example: config.payTo },
            maxTimeoutSeconds: { type: 'integer', example: config.maxTimeoutSeconds },
            extra: {
              type: 'object',
              properties: {
                name: { type: 'string', example: 'USD Coin' },
                version: { type: 'string', example: '2' },
              },
            },
          },
        },
        PaymentRequired: {
          type: 'object',
          required: ['x402Version', 'error', 'resource', 'accepts'],
          properties: {
            x402Version: { type: 'integer', const: 2 },
            error: { type: 'string' },
            resource: {
              type: 'object',
              properties: {
                url: { type: 'string', format: 'uri' },
                description: { type: 'string' },
                mimeType: { type: 'string' },
              },
            },
            accepts: {
              type: 'array',
              items: { $ref: '#/components/schemas/PaymentRequirement' },
            },
            extensions: {
              type: 'object',
              properties: {
                bazaar: { type: 'object' },
              },
            },
          },
        },
      },
    },
  };
}
