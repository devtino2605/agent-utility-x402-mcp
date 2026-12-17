/**
 * Agent Utility & Structured Web/JSON/Crypto Toolkit API
 * x402 v2 Paid Micro-API on Cloudflare Workers (Base USDC, CAIP-2 eip155:8453)
 * Zero external API keys. Zero runtime npm bloat. Pure Web Standards ESM.
 */

import { getFaviconIcoBytes, FAVICON_SVG } from './favicon.js';
import {
  encodeAbiCalldata,
  computeSelector,
  keccak256Utf8,
  keccak256Hex,
  computeEip712Hashes,
} from './abi-encode.js';
import { parseCsvToJsonSchema } from './csv-schema.js';
import { extractStructuredData } from './structured-extract.js';
import { buildOpenApiSpec } from './openapi.js';
import {
  MCP_SERVER_INFO,
  MCP_PROTOCOL_VERSIONS,
  MCP_TOOLS,
  buildMcpDiscoveryCard,
  handleMcpRequest,
  inspectEvmSelectorFree,
  checkJsonSyntaxFree,
  buildX402ServiceCatalog,
} from './mcp.js';

export {
  getFaviconIcoBytes,
  FAVICON_SVG,
  encodeAbiCalldata,
  computeSelector,
  keccak256Utf8,
  keccak256Hex,
  computeEip712Hashes,
  parseCsvToJsonSchema,
  extractStructuredData,
  buildOpenApiSpec,
  MCP_SERVER_INFO,
  MCP_PROTOCOL_VERSIONS,
  MCP_TOOLS,
  buildMcpDiscoveryCard,
  handleMcpRequest,
  inspectEvmSelectorFree,
  checkJsonSyntaxFree,
  buildX402ServiceCatalog,
};

export const DEFAULTS = Object.freeze({
  PAY_TO: '0x5137c33a731194ed2447ab46869ee8077fef6246',
  NETWORK: 'eip155:8453',
  USDC_ASSET: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  FACILITATOR_URL: 'https://api.cdp.coinbase.com/platform/v2/x402',
  MAX_TIMEOUT_SECONDS: 300,
  SERVICE_NAME: 'Agent Utility & Structured Web/JSON/Crypto Toolkit API',
  SERVICE_VERSION: '2.1.0',
  CONTACT_EMAIL: 'hoaicoder0503@gmail.com',
});

const CORS_HEADERS = Object.freeze({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-Id, PAYMENT-SIGNATURE, X-PAYMENT',
  'Access-Control-Expose-Headers':
    'Mcp-Session-Id, MCP-Protocol-Version, PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE, EXTENSION-RESPONSES',
});

// ---------------------------------------------------------------------------
// Route Catalog & x402 v2 Bazaar Discovery Metadata
// ---------------------------------------------------------------------------

export const ROUTES = Object.freeze({
  '/v1/html-to-markdown': {
    operationId: 'htmlToMarkdown',
    summary: 'Convert HTML or public URL to LLM-ready Markdown',
    tag: 'Web & Extraction',
    method: 'POST',
    priceUsd: '$0.002',
    amount: '2000', // 0.002 USDC (6 decimals)
    description:
      'Convert raw HTML or a public webpage URL into clean LLM-ready Markdown with extracted links and page metadata.',
    mimeType: 'application/json',
    bazaar: {
      info: {
        input: {
          type: 'http',
          method: 'POST',
          bodyType: 'json',
          body: {
            html: '<h1>Hello Agent</h1><p>Visit <a href="https://example.com">Example</a>.</p>',
            url: 'https://example.com',
            includeLinks: true,
          },
        },
        output: {
          type: 'json',
          example: {
            markdown: '# Hello Agent\n\nVisit [Example](https://example.com).',
            metadata: {
              title: 'Hello Agent',
              description: '',
              canonical: null,
              wordCount: 4,
              charCount: 48,
            },
            links: [{ text: 'Example', href: 'https://example.com' }],
          },
        },
      },
      schema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          input: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'http' },
              method: { type: 'string', const: 'POST' },
              bodyType: { type: 'string', const: 'json' },
              body: {
                type: 'object',
                properties: {
                  html: {
                    type: 'string',
                    description: 'Raw HTML string to convert to Markdown',
                  },
                  url: {
                    type: 'string',
                    format: 'uri',
                    description: 'Public HTTP(S) URL to fetch and convert',
                  },
                  includeLinks: {
                    type: 'boolean',
                    description: 'Include extracted link array (default true)',
                  },
                },
              },
            },
            required: ['type', 'method', 'bodyType', 'body'],
          },
          output: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'json' },
              example: { type: 'object' },
            },
            required: ['type'],
          },
        },
        required: ['input', 'output'],
      },
    },
  },

  '/v1/json-validate-repair': {
    operationId: 'jsonValidateRepair',
    summary: 'Repair malformed LLM JSON and validate JSON Schema',
    tag: 'Data & Schema',
    method: 'POST',
    priceUsd: '$0.002',
    amount: '2000', // 0.002 USDC (6 decimals)
    description:
      'Repair malformed or LLM-truncated JSON (trailing commas, single quotes, comments, unquoted keys, Python literals) and validate against an optional JSON Schema.',
    mimeType: 'application/json',
    bazaar: {
      info: {
        input: {
          type: 'http',
          method: 'POST',
          bodyType: 'json',
          body: {
            input: "{ name: 'Alice', active: True, tags: ['ai',], }",
            schema: {
              type: 'object',
              required: ['name', 'active'],
              properties: {
                name: { type: 'string' },
                active: { type: 'boolean' },
                tags: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
        output: {
          type: 'json',
          example: {
            repaired: true,
            repairsApplied: [
              'unquoted_keys',
              'single_quotes',
              'python_literals',
              'trailing_commas',
            ],
            data: { name: 'Alice', active: true, tags: ['ai'] },
            valid: true,
            errors: [],
          },
        },
      },
      schema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          input: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'http' },
              method: { type: 'string', const: 'POST' },
              bodyType: { type: 'string', const: 'json' },
              body: {
                type: 'object',
                required: ['input'],
                properties: {
                  input: {
                    type: 'string',
                    description: 'Raw or malformed JSON string',
                  },
                  schema: {
                    type: 'object',
                    description: 'Optional JSON Schema object for validation',
                  },
                },
              },
            },
            required: ['type', 'method', 'bodyType', 'body'],
          },
          output: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'json' },
              example: { type: 'object' },
            },
            required: ['type'],
          },
        },
        required: ['input', 'output'],
      },
    },
  },

  '/v1/evm-decode': {
    operationId: 'evmDecode',
    summary: 'Decode EVM calldata, 4-byte selectors & wei/gwei/ETH/USDC units',
    tag: 'Onchain & EVM',
    method: 'GET',
    priceUsd: '$0.005',
    amount: '5000', // 0.005 USDC (6 decimals)
    description:
      'Decode Ethereum/Base transaction calldata, 4-byte ABI function selectors (50+ built-in DeFi/ERC20/EIP-3009 signatures + custom signature support), and exact BigInt wei/gwei/ETH/USDC conversions.',
    mimeType: 'application/json',
    bazaar: {
      info: {
        input: {
          type: 'http',
          method: 'GET',
          queryParams: {
            calldata:
              '0xa9059cbb0000000000000000000000005137c33a731194ed2447ab46869ee8077fef624600000000000000000000000000000000000000000000000000000000000f4240',
            wei: '1000000000000000000',
          },
        },
        output: {
          type: 'json',
          example: {
            calldata: {
              selector: '0xa9059cbb',
              signature: 'transfer(address,uint256)',
              name: 'transfer',
              category: 'ERC-20',
              args: [
                {
                  index: 0,
                  name: 'to',
                  type: 'address',
                  value: '0x5137c33a731194ed2447ab46869ee8077fef6246',
                },
                {
                  index: 1,
                  name: 'amount',
                  type: 'uint256',
                  value: '1000000',
                },
              ],
            },
            units: {
              wei: '1000000000000000000',
              gwei: '1000000000',
              eth: '1',
            },
          },
        },
      },
      schema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          input: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'http' },
              method: { type: 'string', const: 'GET' },
              queryParams: {
                type: 'object',
                properties: {
                  calldata: {
                    type: 'string',
                    description: '0x-prefixed EVM transaction calldata',
                  },
                  selector: {
                    type: 'string',
                    description: '0x-prefixed 4-byte function selector',
                  },
                  signature: {
                    type: 'string',
                    description:
                      'Optional ABI function signature e.g. transfer(address,uint256)',
                  },
                  wei: { type: 'string', description: 'Amount in wei' },
                  gwei: { type: 'string', description: 'Amount in gwei' },
                  eth: { type: 'string', description: 'Amount in ETH' },
                  usdc: {
                    type: 'string',
                    description: 'Atomic USDC units (6 decimals) or decimal USDC',
                  },
                },
              },
            },
            required: ['type', 'method', 'queryParams'],
          },
          output: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'json' },
              example: { type: 'object' },
            },
            required: ['type'],
          },
        },
        required: ['input', 'output'],
      },
    },
  },
  '/v1/abi-encode-calldata': {
    operationId: 'abiEncodeCalldata',
    summary: 'Encode Solidity ABI calldata, ERC-20 presets, or EIP-712 typed-data hashes',
    tag: 'Onchain & EVM',
    method: 'POST',
    priceUsd: '$0.005',
    amount: '5000', // 0.005 USDC (6 decimals)
    description:
      'Pure-compute Ethereum Keccak-256 selector & Solidity ABI calldata encoder supporting arbitrary signatures, ERC-20/ERC-721/WETH presets, dynamic arrays/strings/bytes, and EIP-712 domainSeparator/structHash/digest computation.',
    mimeType: 'application/json',
    bazaar: {
      info: {
        input: {
          type: 'http',
          method: 'POST',
          bodyType: 'json',
          body: {
            signature: 'transfer(address,uint256)',
            args: ['0x5137c33a731194ed2447ab46869ee8077fef6246', '1000000'],
          },
        },
        output: {
          type: 'json',
          example: {
            selector: '0xa9059cbb',
            signature: 'transfer(address,uint256)',
            name: 'transfer',
            types: ['address', 'uint256'],
            encodedArgs:
              '0x0000000000000000000000005137c33a731194ed2447ab46869ee8077fef624600000000000000000000000000000000000000000000000000000000000f4240',
            calldata:
              '0xa9059cbb0000000000000000000000005137c33a731194ed2447ab46869ee8077fef624600000000000000000000000000000000000000000000000000000000000f4240',
            byteLength: 68,
          },
        },
      },
      schema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          input: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'http' },
              method: { type: 'string', const: 'POST' },
              bodyType: { type: 'string', const: 'json' },
              body: {
                type: 'object',
                properties: {
                  signature: {
                    type: 'string',
                    description: 'Solidity function signature e.g. transfer(address,uint256)',
                  },
                  args: {
                    type: 'array',
                    description: 'Ordered argument values matching signature types',
                    items: {},
                  },
                  preset: {
                    type: 'string',
                    enum: [
                      'erc20_transfer',
                      'erc20_approve',
                      'erc20_transferFrom',
                      'erc20_balanceOf',
                      'erc20_allowance',
                      'erc721_safeTransferFrom',
                      'weth_withdraw',
                    ],
                    description: 'Optional built-in ERC-20/ERC-721/WETH preset name',
                  },
                  params: {
                    type: 'object',
                    description: 'Named parameters when using a preset',
                  },
                  eip712: {
                    type: 'object',
                    description:
                      'Optional EIP-712 typed data object { domain, primaryType, types, message } to compute domainSeparator, structHash, and digest',
                  },
                },
              },
            },
            required: ['type', 'method', 'bodyType', 'body'],
          },
          output: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'json' },
              example: { type: 'object' },
            },
            required: ['type'],
          },
        },
        required: ['input', 'output'],
      },
    },
  },

  '/v1/csv-to-json-schema': {
    operationId: 'csvToJsonSchema',
    summary: 'Parse dirty CSV/TSV into typed JSON, Draft 2020-12 JSON Schema & column stats',
    tag: 'Data & Schema',
    method: 'POST',
    priceUsd: '$0.002',
    amount: '2000', // 0.002 USDC (6 decimals)
    description:
      'Parse messy CSV/TSV/semicolon/pipe data (BOM, quoted multiline fields, ragged rows) into typed JSON rows with automatic type inference, Draft 2020-12 JSON Schema generation, and per-column summary statistics.',
    mimeType: 'application/json',
    bazaar: {
      info: {
        input: {
          type: 'http',
          method: 'POST',
          bodyType: 'json',
          body: {
            csv: 'id,name,score,active\n1,Alice,98.5,true\n2,Bob,87.0,false',
            normalizeHeaders: true,
          },
        },
        output: {
          type: 'json',
          example: {
            delimiter: ',',
            rowCount: 2,
            columnCount: 4,
            headers: ['id', 'name', 'score', 'active'],
            rows: [
              { id: 1, name: 'Alice', score: 98.5, active: true },
              { id: 2, name: 'Bob', score: 87, active: false },
            ],
            jsonSchema: {
              $schema: 'https://json-schema.org/draft/2020-12/schema',
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  name: { type: 'string' },
                  score: { type: 'number' },
                  active: { type: 'boolean' },
                },
                required: ['id', 'name', 'score', 'active'],
                additionalProperties: false,
              },
            },
            stats: {
              score: {
                type: 'number',
                nullable: false,
                nullCount: 0,
                nonNullCount: 2,
                distinctCount: 2,
                min: 87,
                max: 98.5,
                mean: 92.75,
              },
            },
          },
        },
      },
      schema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          input: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'http' },
              method: { type: 'string', const: 'POST' },
              bodyType: { type: 'string', const: 'json' },
              body: {
                type: 'object',
                required: ['csv'],
                properties: {
                  csv: {
                    type: 'string',
                    description: 'Raw CSV, TSV, semicolon, or pipe-delimited string',
                  },
                  delimiter: {
                    type: 'string',
                    description: 'Optional single-character delimiter override (auto-detected if omitted)',
                  },
                  hasHeader: {
                    type: 'boolean',
                    description: 'Whether the first row contains column headers (default true)',
                  },
                  normalizeHeaders: {
                    type: 'boolean',
                    description: 'Convert headers to lowercase snake_case (default false)',
                  },
                  maxRows: {
                    type: 'integer',
                    description: 'Maximum data rows to parse (default 5000, max 10000)',
                  },
                },
              },
            },
            required: ['type', 'method', 'bodyType', 'body'],
          },
          output: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'json' },
              example: { type: 'object' },
            },
            required: ['type'],
          },
        },
        required: ['input', 'output'],
      },
    },
  },

  '/v1/structured-extract': {
    operationId: 'structuredExtract',
    summary: 'Extract JSON-LD, OpenGraph, tables, emails, URLs, dates, amounts & crypto addresses',
    tag: 'Web & Extraction',
    method: 'POST',
    priceUsd: '$0.003',
    amount: '3000', // 0.003 USDC (6 decimals)
    description:
      'Deterministically extract structured entities (JSON-LD, OpenGraph/Twitter meta, HTML tables, emails, URLs, dates, monetary/crypto amounts, EVM/Solana addresses, and phone numbers) from raw HTML, plain text, or a public URL with zero LLM hallucination.',
    mimeType: 'application/json',
    bazaar: {
      info: {
        input: {
          type: 'http',
          method: 'POST',
          bodyType: 'json',
          body: {
            html: '<html><head><title>Invoice</title></head><body><p>Contact ops@example.com before 2026-12-31 to pay $250.00 (250 USDC) to 0x5137c33a731194ed2447ab46869ee8077fef6246.</p></body></html>',
          },
        },
        output: {
          type: 'json',
          example: {
            meta: { title: 'Invoice', description: '', canonical: null, openGraph: {}, twitter: {} },
            jsonLd: [],
            tables: [],
            emails: ['ops@example.com'],
            urls: [],
            dates: ['2026-12-31'],
            amounts: [
              { raw: '$250.00', value: 250, currency: 'USD' },
              { raw: '250 USDC', value: 250, currency: 'USDC' },
            ],
            cryptoAddresses: {
              evm: ['0x5137c33a731194ed2447ab46869ee8077fef6246'],
              solana: [],
            },
            phones: [],
            counts: {
              jsonLd: 0,
              tables: 0,
              emails: 1,
              urls: 0,
              dates: 1,
              amounts: 2,
              evmAddresses: 1,
              solanaAddresses: 0,
              phones: 0,
            },
          },
        },
      },
      schema: {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        type: 'object',
        properties: {
          input: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'http' },
              method: { type: 'string', const: 'POST' },
              bodyType: { type: 'string', const: 'json' },
              body: {
                type: 'object',
                properties: {
                  html: {
                    type: 'string',
                    description: 'Raw HTML document or fragment to extract from',
                  },
                  text: {
                    type: 'string',
                    description: 'Plain text to extract entities from',
                  },
                  url: {
                    type: 'string',
                    format: 'uri',
                    description: 'Optional public HTTP(S) URL to fetch and extract from',
                  },
                },
              },
            },
            required: ['type', 'method', 'bodyType', 'body'],
          },
          output: {
            type: 'object',
            properties: {
              type: { type: 'string', const: 'json' },
              example: { type: 'object' },
            },
            required: ['type'],
          },
        },
        required: ['input', 'output'],
      },
    },
  },
});

// ---------------------------------------------------------------------------
// Base64 JSON Helpers (UTF-8 safe for Workers & Node 18+)
// ---------------------------------------------------------------------------

export function encodeBase64Json(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeBase64Json(b64) {
  if (!b64 || typeof b64 !== 'string') {
    throw new Error('Missing base64 payload');
  }
  const normalized = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function getConfig(env = {}) {
  return {
    payTo: env.PAY_TO || DEFAULTS.PAY_TO,
    network: env.NETWORK || DEFAULTS.NETWORK,
    usdcAsset: env.USDC_ASSET || DEFAULTS.USDC_ASSET,
    facilitatorUrl: (env.FACILITATOR_URL || DEFAULTS.FACILITATOR_URL).replace(
      /\/+$/,
      ''
    ),
    facilitatorAuthToken: env.FACILITATOR_AUTH_TOKEN || '',
    maxTimeoutSeconds:
      Number.parseInt(env.MAX_TIMEOUT_SECONDS, 10) ||
      DEFAULTS.MAX_TIMEOUT_SECONDS,
  };
}

// ---------------------------------------------------------------------------
// x402 v2 Protocol Helpers (PaymentRequired, Verify, Settle)
// ---------------------------------------------------------------------------

export function buildPaymentRequirements(routeConfig, config) {
  return {
    scheme: 'exact',
    network: config.network,
    amount: routeConfig.amount,
    asset: config.usdcAsset,
    payTo: config.payTo,
    maxTimeoutSeconds: config.maxTimeoutSeconds,
    extra: {
      name: 'USD Coin',
      version: '2',
    },
  };
}

export function buildPaymentRequired(
  resourceUrl,
  routeConfig,
  config,
  errorMessage = 'PAYMENT-SIGNATURE header is required'
) {
  const requirement = buildPaymentRequirements(routeConfig, config);
  return {
    x402Version: 2,
    error: errorMessage,
    resource: {
      url: resourceUrl,
      description: routeConfig.description,
      mimeType: routeConfig.mimeType,
    },
    accepts: [requirement],
    extensions: {
      bazaar: routeConfig.bazaar,
    },
  };
}

function create402Response(resourceUrl, routeConfig, config, errorMessage) {
  const paymentRequired = buildPaymentRequired(
    resourceUrl,
    routeConfig,
    config,
    errorMessage
  );
  const encoded = encodeBase64Json(paymentRequired);
  return jsonResponse(paymentRequired, 402, {
    'PAYMENT-REQUIRED': encoded,
  });
}

async function callFacilitator(
  endpoint,
  paymentPayload,
  paymentRequirements,
  config,
  fetchFn = fetch
) {
  const url = `${config.facilitatorUrl}/${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (config.facilitatorAuthToken) {
    headers.Authorization = `Bearer ${config.facilitatorAuthToken}`;
  }

  const send = async (payloadObj) => {
    const body = {
      x402Version: payloadObj.x402Version || 2,
      paymentPayload: payloadObj,
      paymentRequirements,
    };
    const res = await fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text };
    }
    return { ok: res.ok, status: res.status, data: parsed };
  };

  let result = await send(paymentPayload);

  // Compatibility fallback for strict CDP v2 schema validators when optional siblings
  // (e.g., extra extension fields) trigger HTTP 400 on /verify or /settle.
  if (
    !result.ok &&
    result.status === 400 &&
    paymentPayload &&
    paymentPayload.accepted &&
    paymentPayload.payload &&
    (paymentPayload.extensions || paymentPayload.resource)
  ) {
    const leanPayload = {
      x402Version: paymentPayload.x402Version || 2,
      payload: paymentPayload.payload,
      accepted: paymentPayload.accepted,
    };
    if (endpoint === 'settle' && paymentPayload.resource) {
      leanPayload.resource = paymentPayload.resource;
    }
    const retry = await send(leanPayload);
    if (retry.ok || retry.status !== 400) {
      result = retry;
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Endpoint 1: HTML / URL -> LLM-Ready Markdown + Links + Metadata
// ---------------------------------------------------------------------------

const HTML_ENTITIES = Object.freeze({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: '--',
  hellip: '...',
  copy: '(c)',
  reg: '(R)',
  trade: '(TM)',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  bull: '*',
});

function decodeHtmlEntities(str) {
  return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(HTML_ENTITIES, lower)
      ? HTML_ENTITIES[lower]
      : match;
  });
}

function isPrivateOrBlockedHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.startsWith('fc') ||
    h.startsWith('fd') ||
    h.startsWith('fe80')
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

function resolveUrl(href, baseUrl) {
  if (!href) return '';
  const trimmed = href.trim();
  if (/^(javascript:|data:|mailto:|tel:|#)/i.test(trimmed)) return trimmed;
  if (!baseUrl) return trimmed;
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return trimmed;
  }
}

function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

export function htmlToMarkdown(rawHtml, options = {}) {
  const { baseUrl = null, includeLinks = true } = options;
  if (typeof rawHtml !== 'string' || !rawHtml.trim()) {
    throw new Error('HTML content must be a non-empty string');
  }

  // Extract metadata before stripping <head>
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml);
  const ogTitleMatch =
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/i.exec(
      rawHtml
    ) ||
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["'][^>]*>/i.exec(
      rawHtml
    );
  const descMatch =
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/i.exec(
      rawHtml
    ) ||
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["'][^>]*>/i.exec(
      rawHtml
    );
  const canonicalMatch =
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["'][^>]*>/i.exec(
      rawHtml
    ) ||
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["'][^>]*>/i.exec(
      rawHtml
    );
  const langMatch = /<html[^>]+lang=["']([^"']+)["']/i.exec(rawHtml);

  // Extract body if present
  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(rawHtml);
  let doc = bodyMatch ? bodyMatch[1] : rawHtml;

  // Strip non-content boilerplate blocks
  doc = doc
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<(script|style|noscript|svg|iframe|template|head|canvas)[^>]*>[\s\S]*?<\/\1>/gi,
      ''
    );

  // Preserve <pre><code> blocks via placeholders
  const codeBlocks = [];
  doc = doc.replace(
    /<pre[^>]*>\s*<code(?:\s+class=["'][^"']*language-([a-z0-9_+-]+)[^"']*["'])?[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi,
    (_, lang, code) => {
      const idx = codeBlocks.length;
      const clean = decodeHtmlEntities(code.replace(/<[^>]+>/g, '')).replace(
        /^\n+|\n+$/g,
        ''
      );
      codeBlocks.push(`\n\n\`\`\`${lang || ''}\n${clean}\n\`\`\`\n\n`);
      return `@@CODEBLOCK_${idx}@@`;
    }
  );
  doc = doc.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, code) => {
    const idx = codeBlocks.length;
    const clean = decodeHtmlEntities(code.replace(/<[^>]+>/g, '')).replace(
      /^\n+|\n+$/g,
      ''
    );
    codeBlocks.push(`\n\n\`\`\`\n${clean}\n\`\`\`\n\n`);
    return `@@CODEBLOCK_${idx}@@`;
  });

  // Extract links while converting anchors
  const links = [];
  const seenLinks = new Set();
  doc = doc.replace(
    /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_, rawHref, inner) => {
      const href = resolveUrl(decodeHtmlEntities(rawHref), baseUrl);
      const text = stripTags(inner);
      if (href && !href.startsWith('javascript:')) {
        const key = `${text}||${href}`;
        if (!seenLinks.has(key)) {
          seenLinks.add(key);
          links.push({ text: text || href, href });
        }
      }
      if (!text) return href ? `<${href}>` : '';
      return `[${text}](${href})`;
    }
  );

  // Images
  doc = doc.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcM = /src=["']([^"']+)["']/i.exec(tag);
    const altM = /alt=["']([^"']*)["']/i.exec(tag);
    if (!srcM) return '';
    const src = resolveUrl(decodeHtmlEntities(srcM[1]), baseUrl);
    const alt = altM ? decodeHtmlEntities(altM[1]).trim() : '';
    return `![${alt}](${src})`;
  });

  // Tables -> Markdown tables
  doc = doc.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_, tableInner) => {
    const rows = [];
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trM;
    while ((trM = trRegex.exec(tableInner)) !== null) {
      const cells = [];
      const cellRegex = /<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi;
      let cellM;
      while ((cellM = cellRegex.exec(trM[1])) !== null) {
        cells.push(stripTags(cellM[2]).replace(/\|/g, '\\|'));
      }
      if (cells.length > 0) rows.push(cells);
    }
    if (rows.length === 0) return '';
    const colCount = Math.max(...rows.map((r) => r.length));
    const padRow = (r) =>
      `| ${Array.from({ length: colCount }, (_, i) => r[i] || '').join(' | ')} |`;
    const sep = `| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`;
    const lines = [padRow(rows[0]), sep, ...rows.slice(1).map(padRow)];
    return `\n\n${lines.join('\n')}\n\n`;
  });

  // Headings
  for (let level = 1; level <= 6; level++) {
    const re = new RegExp(`<h${level}[^>]*>([\\s\\S]*?)<\\/h${level}>`, 'gi');
    doc = doc.replace(re, (_, inner) => {
      const text = stripTags(inner);
      return text ? `\n\n${'#'.repeat(level)} ${text}\n\n` : '';
    });
  }

  // Blockquotes
  doc = doc.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const text = stripTags(inner);
    return text ? `\n\n> ${text}\n\n` : '';
  });

  // Ordered & unordered lists
  doc = doc.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner) => {
    let n = 1;
    const items = [];
    const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let m;
    while ((m = liRe.exec(inner)) !== null) {
      const t = stripTags(m[1]);
      if (t) items.push(`${n++}. ${t}`);
    }
    return items.length ? `\n\n${items.join('\n')}\n\n` : '';
  });
  doc = doc.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner) => {
    const items = [];
    const liRe = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let m;
    while ((m = liRe.exec(inner)) !== null) {
      const t = stripTags(m[1]);
      if (t) items.push(`- ${t}`);
    }
    return items.length ? `\n\n${items.join('\n')}\n\n` : '';
  });

  // Inline formatting
  doc = doc
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
      const t = stripTags(inner);
      return t ? `**${t}**` : '';
    })
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
      const t = stripTags(inner);
      return t ? `*${t}*` : '';
    })
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => {
      const t = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '')).trim();
      return t ? `\`${t}\`` : '';
    })
    .replace(/<hr\s*\/?>/gi, '\n\n---\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|header|main|aside|tr|li)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  doc = decodeHtmlEntities(doc);

  // Restore code blocks
  doc = doc.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] || '');

  // Clean whitespace
  const markdown = doc
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const h1Match = /^#\s+(.+)$/m.exec(markdown);
  const title = titleMatch
    ? stripTags(titleMatch[1])
    : ogTitleMatch
      ? decodeHtmlEntities(ogTitleMatch[1]).trim()
      : h1Match
        ? h1Match[1].trim()
        : '';

  const wordCount = markdown ? markdown.split(/\s+/).filter(Boolean).length : 0;

  const result = {
    markdown,
    metadata: {
      title,
      description: descMatch ? decodeHtmlEntities(descMatch[1]).trim() : '',
      canonical: canonicalMatch ? resolveUrl(canonicalMatch[1], baseUrl) : null,
      language: langMatch ? langMatch[1].trim() : null,
      sourceUrl: baseUrl,
      wordCount,
      charCount: markdown.length,
    },
  };

  if (includeLinks) {
    result.links = links;
  }

  return result;
}

// ---------------------------------------------------------------------------
// Endpoint 2: Malformed JSON Repair & JSON Schema Validator
// ---------------------------------------------------------------------------

function repairJsonString(raw) {
  let s = raw.trim();
  const repairsApplied = [];

  // 1. Strip UTF-8 BOM
  if (s.charCodeAt(0) === 0xfeff) {
    s = s.slice(1);
    repairsApplied.push('strip_bom');
  }

  // 2. Strip markdown code fences (```json ... ``` or unclosed truncated ```json ...)
  if (/^```(?:json|jsonc|javascript|js)?\s*/i.test(s)) {
    s = s
      .replace(/^```(?:json|jsonc|javascript|js)?\s*\n?/i, '')
      .replace(/\n?```\s*$/, '')
      .trim();
    repairsApplied.push('strip_markdown_fences');
  }

  // 3. Replace smart quotes outside/inside
  if (/[\u201C\u201D\u2018\u2019]/.test(s)) {
    s = s.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
    repairsApplied.push('smart_quotes');
  }

  // 4. Token-aware pass: strip comments, convert single-quoted strings, escape raw newlines inside strings
  let out = '';
  let i = 0;
  let removedComments = false;
  let convertedSingleQuotes = false;
  let escapedControlChars = false;

  while (i < s.length) {
    const ch = s[i];

    // Double-quoted string
    if (ch === '"') {
      out += '"';
      i++;
      while (i < s.length) {
        const c = s[i];
        if (c === '\\' && i + 1 < s.length) {
          out += c + s[i + 1];
          i += 2;
        } else if (c === '"') {
          out += '"';
          i++;
          break;
        } else if (c === '\n') {
          out += '\\n';
          escapedControlChars = true;
          i++;
        } else if (c === '\r') {
          out += '\\r';
          escapedControlChars = true;
          i++;
        } else if (c === '\t') {
          out += '\\t';
          escapedControlChars = true;
          i++;
        } else {
          out += c;
          i++;
        }
      }
      continue;
    }

    // Single-quoted string -> double-quoted string
    if (ch === "'") {
      convertedSingleQuotes = true;
      out += '"';
      i++;
      while (i < s.length) {
        const c = s[i];
        if (c === '\\' && i + 1 < s.length) {
          const next = s[i + 1];
          if (next === "'") {
            out += "'";
          } else {
            out += '\\' + next;
          }
          i += 2;
        } else if (c === "'") {
          out += '"';
          i++;
          break;
        } else if (c === '"') {
          out += '\\"';
          i++;
        } else if (c === '\n') {
          out += '\\n';
          escapedControlChars = true;
          i++;
        } else {
          out += c;
          i++;
        }
      }
      continue;
    }

    // Single-line comment //
    if (ch === '/' && s[i + 1] === '/') {
      removedComments = true;
      i += 2;
      while (i < s.length && s[i] !== '\n') i++;
      continue;
    }

    // Multi-line comment /* ... */
    if (ch === '/' && s[i + 1] === '*') {
      removedComments = true;
      i += 2;
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }

  if (removedComments) repairsApplied.push('strip_comments');
  if (convertedSingleQuotes) repairsApplied.push('single_quotes');
  if (escapedControlChars) repairsApplied.push('escape_control_chars');

  // 5. Quote unquoted object keys: { key: ... } or , key: ...
  const beforeUnquoted = out;
  out = out.replace(
    /([{,]\s*)([A-Za-z_$][A-Za-z0-9_$-]*)(\s*:)/g,
    '$1"$2"$3'
  );
  if (out !== beforeUnquoted) repairsApplied.push('unquoted_keys');

  // 6. Python / JS literals outside strings: True/False/None/undefined
  let litOut = '';
  let inStr = false;
  let escaped = false;
  let replacedLiterals = false;
  for (let j = 0; j < out.length; ) {
    const c = out[j];
    if (inStr) {
      litOut += c;
      if (escaped) {
        escaped = false;
      } else if (c === '\\') {
        escaped = true;
      } else if (c === '"') {
        inStr = false;
      }
      j++;
      continue;
    }
    if (c === '"') {
      inStr = true;
      litOut += c;
      j++;
      continue;
    }
    const rest = out.slice(j);
    const m = /^(True|False|None|undefined|NaN|Infinity)\b/.exec(rest);
    if (m && (j === 0 || !/[A-Za-z0-9_$]/.test(out[j - 1]))) {
      const map = {
        True: 'true',
        False: 'false',
        None: 'null',
        undefined: 'null',
        NaN: 'null',
        Infinity: 'null',
      };
      litOut += map[m[1]];
      replacedLiterals = true;
      j += m[1].length;
      continue;
    }
    litOut += c;
    j++;
  }
  out = litOut;
  if (replacedLiterals) repairsApplied.push('python_js_literals');

  // 7. Remove trailing commas before } or ]
  const beforeCommas = out;
  out = out.replace(/,\s*([}\]])/g, '$1');
  if (out !== beforeCommas) repairsApplied.push('trailing_commas');

  // 8. Auto-close truncated strings / brackets / braces (common in LLM outputs)
  const stack = [];
  let strOpen = false;
  let esc = false;
  for (let k = 0; k < out.length; k++) {
    const c = out[k];
    if (strOpen) {
      if (esc) {
        esc = false;
      } else if (c === '\\') {
        esc = true;
      } else if (c === '"') {
        strOpen = false;
      }
    } else {
      if (c === '"') strOpen = true;
      else if (c === '{') stack.push('}');
      else if (c === '[') stack.push(']');
      else if (c === '}' || c === ']') {
        if (stack.length > 0 && stack[stack.length - 1] === c) {
          stack.pop();
        }
      }
    }
  }
  if (strOpen) {
    out += '"';
    repairsApplied.push('close_truncated_string');
  }
  if (stack.length > 0) {
    out = out.replace(/,\s*$/, '');
    out += stack.reverse().join('');
    repairsApplied.push('close_truncated_containers');
  }

  return { repairedString: out, repairsApplied };
}

function getJsonType(val) {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function validateAgainstSchema(data, schema, path = '', errors = []) {
  if (!schema || typeof schema !== 'object') return errors;

  const actualType = getJsonType(data);

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const typeOk = allowed.some((t) => {
      if (t === 'integer') return typeof data === 'number' && Number.isInteger(data);
      return actualType === t;
    });
    if (!typeOk) {
      errors.push({
        path: path || '/',
        keyword: 'type',
        message: `Expected ${allowed.join(' | ')}, got ${actualType}`,
      });
      return errors;
    }
  }

  if (schema.const !== undefined) {
    if (JSON.stringify(data) !== JSON.stringify(schema.const)) {
      errors.push({
        path: path || '/',
        keyword: 'const',
        message: `Value must equal ${JSON.stringify(schema.const)}`,
      });
    }
  }

  if (Array.isArray(schema.enum)) {
    const serialized = JSON.stringify(data);
    if (!schema.enum.some((e) => JSON.stringify(e) === serialized)) {
      errors.push({
        path: path || '/',
        keyword: 'enum',
        message: `Value must be one of: ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`,
      });
    }
  }

  if (typeof data === 'string') {
    if (typeof schema.minLength === 'number' && data.length < schema.minLength) {
      errors.push({
        path: path || '/',
        keyword: 'minLength',
        message: `String length ${data.length} is less than minLength ${schema.minLength}`,
      });
    }
    if (typeof schema.maxLength === 'number' && data.length > schema.maxLength) {
      errors.push({
        path: path || '/',
        keyword: 'maxLength',
        message: `String length ${data.length} exceeds maxLength ${schema.maxLength}`,
      });
    }
    if (typeof schema.pattern === 'string') {
      const re = new RegExp(schema.pattern);
      if (!re.test(data)) {
        errors.push({
          path: path || '/',
          keyword: 'pattern',
          message: `String does not match pattern /${schema.pattern}/`,
        });
      }
    }
    if (schema.format === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data)) {
      errors.push({
        path: path || '/',
        keyword: 'format',
        message: 'String is not a valid email address',
      });
    }
    if (schema.format === 'uri') {
      try {
        new URL(data);
      } catch {
        errors.push({
          path: path || '/',
          keyword: 'format',
          message: 'String is not a valid URI',
        });
      }
    }
    if (
      schema.format === 'uuid' &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        data
      )
    ) {
      errors.push({
        path: path || '/',
        keyword: 'format',
        message: 'String is not a valid UUID',
      });
    }
  }

  if (typeof data === 'number') {
    if (typeof schema.minimum === 'number' && data < schema.minimum) {
      errors.push({
        path: path || '/',
        keyword: 'minimum',
        message: `Number ${data} is less than minimum ${schema.minimum}`,
      });
    }
    if (typeof schema.maximum === 'number' && data > schema.maximum) {
      errors.push({
        path: path || '/',
        keyword: 'maximum',
        message: `Number ${data} exceeds maximum ${schema.maximum}`,
      });
    }
  }

  if (Array.isArray(data)) {
    if (typeof schema.minItems === 'number' && data.length < schema.minItems) {
      errors.push({
        path: path || '/',
        keyword: 'minItems',
        message: `Array length ${data.length} is less than minItems ${schema.minItems}`,
      });
    }
    if (typeof schema.maxItems === 'number' && data.length > schema.maxItems) {
      errors.push({
        path: path || '/',
        keyword: 'maxItems',
        message: `Array length ${data.length} exceeds maxItems ${schema.maxItems}`,
      });
    }
    if (schema.items && typeof schema.items === 'object') {
      for (let idx = 0; idx < data.length; idx++) {
        validateAgainstSchema(data[idx], schema.items, `${path}/${idx}`, errors);
      }
    }
  }

  if (actualType === 'object') {
    if (Array.isArray(schema.required)) {
      for (const reqKey of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(data, reqKey)) {
          errors.push({
            path: `${path}/${reqKey}`,
            keyword: 'required',
            message: `Missing required property "${reqKey}"`,
          });
        }
      }
    }
    if (schema.properties && typeof schema.properties === 'object') {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          validateAgainstSchema(data[key], propSchema, `${path}/${key}`, errors);
        }
      }
    }
    if (schema.additionalProperties === false && schema.properties) {
      const allowedKeys = new Set(Object.keys(schema.properties));
      for (const key of Object.keys(data)) {
        if (!allowedKeys.has(key)) {
          errors.push({
            path: `${path}/${key}`,
            keyword: 'additionalProperties',
            message: `Unexpected property "${key}"`,
          });
        }
      }
    }
  }

  return errors;
}

export function repairAndValidateJson(rawInput, schema = null) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    throw new Error('input must be a non-empty string');
  }

  let data;
  let repaired = false;
  let repairsApplied = [];
  let canonicalJson;

  try {
    data = JSON.parse(rawInput);
    canonicalJson = JSON.stringify(data);
  } catch {
    const attempt = repairJsonString(rawInput);
    data = JSON.parse(attempt.repairedString);
    repaired = true;
    repairsApplied = attempt.repairsApplied;
    canonicalJson = JSON.stringify(data);
  }

  const errors = schema ? validateAgainstSchema(data, schema) : [];

  return {
    repaired,
    repairsApplied,
    data,
    canonicalJson,
    schemaValidated: Boolean(schema),
    valid: errors.length === 0,
    errors,
  };
}

// ---------------------------------------------------------------------------
// Endpoint 3: EVM Calldata, 4-Byte Selector & Wei/Gwei/ETH/USDC Decoder
// ---------------------------------------------------------------------------

export const KNOWN_SELECTORS = Object.freeze({
  // ERC-20
  '0xa9059cbb': {
    signature: 'transfer(address,uint256)',
    argNames: ['to', 'amount'],
    category: 'ERC-20',
  },
  '0x095ea7b3': {
    signature: 'approve(address,uint256)',
    argNames: ['spender', 'amount'],
    category: 'ERC-20',
  },
  '0x23b872dd': {
    signature: 'transferFrom(address,address,uint256)',
    argNames: ['from', 'to', 'amount'],
    category: 'ERC-20',
  },
  '0x70a08231': {
    signature: 'balanceOf(address)',
    argNames: ['account'],
    category: 'ERC-20',
  },
  '0xdd62ed3e': {
    signature: 'allowance(address,address)',
    argNames: ['owner', 'spender'],
    category: 'ERC-20',
  },
  '0x18160ddd': {
    signature: 'totalSupply()',
    argNames: [],
    category: 'ERC-20',
  },
  '0x313ce567': {
    signature: 'decimals()',
    argNames: [],
    category: 'ERC-20',
  },
  '0x06fdde03': {
    signature: 'name()',
    argNames: [],
    category: 'ERC-20',
  },
  '0x95d89b41': {
    signature: 'symbol()',
    argNames: [],
    category: 'ERC-20',
  },
  '0x40c10f19': {
    signature: 'mint(address,uint256)',
    argNames: ['to', 'amount'],
    category: 'ERC-20',
  },
  '0x42966c68': {
    signature: 'burn(uint256)',
    argNames: ['amount'],
    category: 'ERC-20',
  },
  // EIP-2612 / EIP-3009 (USDC & x402 exact scheme!)
  '0xd505accf': {
    signature: 'permit(address,address,uint256,uint256,uint8,bytes32,bytes32)',
    argNames: ['owner', 'spender', 'value', 'deadline', 'v', 'r', 's'],
    category: 'EIP-2612',
  },
  '0xe3ee160e': {
    signature:
      'transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,uint8,bytes32,bytes32)',
    argNames: [
      'from',
      'to',
      'value',
      'validAfter',
      'validBefore',
      'nonce',
      'v',
      'r',
      's',
    ],
    category: 'EIP-3009 (USDC/x402)',
  },
  '0xcf092995': {
    signature:
      'transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,bytes)',
    argNames: [
      'from',
      'to',
      'value',
      'validAfter',
      'validBefore',
      'nonce',
      'signature',
    ],
    category: 'EIP-3009 (USDC/x402)',
  },
  '0xef55bec6': {
    signature:
      'receiveWithAuthorization(address,address,uint256,uint256,uint256,bytes32,uint8,bytes32,bytes32)',
    argNames: [
      'from',
      'to',
      'value',
      'validAfter',
      'validBefore',
      'nonce',
      'v',
      'r',
      's',
    ],
    category: 'EIP-3009 (USDC/x402)',
  },
  // WETH
  '0xd0e30db0': {
    signature: 'deposit()',
    argNames: [],
    category: 'WETH',
  },
  '0x2e1a7d4d': {
    signature: 'withdraw(uint256)',
    argNames: ['wad'],
    category: 'WETH',
  },
  // ERC-721 / ERC-1155
  '0x42842e0e': {
    signature: 'safeTransferFrom(address,address,uint256)',
    argNames: ['from', 'to', 'tokenId'],
    category: 'ERC-721',
  },
  '0xa22cb465': {
    signature: 'setApprovalForAll(address,bool)',
    argNames: ['operator', 'approved'],
    category: 'ERC-721/1155',
  },
  '0x6352211e': {
    signature: 'ownerOf(uint256)',
    argNames: ['tokenId'],
    category: 'ERC-721',
  },
  '0xf242432a': {
    signature: 'safeTransferFrom(address,address,uint256,uint256,bytes)',
    argNames: ['from', 'to', 'id', 'amount', 'data'],
    category: 'ERC-1155',
  },
  // Uniswap / DEX / Permit2 / Multicall
  '0x38ed1739': {
    signature:
      'swapExactTokensForTokens(uint256,uint256,address[],address,uint256)',
    argNames: ['amountIn', 'amountOutMin', 'path', 'to', 'deadline'],
    category: 'Uniswap V2',
  },
  '0x7ff36ab5': {
    signature: 'swapExactETHForTokens(uint256,address[],address,uint256)',
    argNames: ['amountOutMin', 'path', 'to', 'deadline'],
    category: 'Uniswap V2',
  },
  '0x18cbafe5': {
    signature: 'swapExactTokensForETH(uint256,uint256,address[],address,uint256)',
    argNames: ['amountIn', 'amountOutMin', 'path', 'to', 'deadline'],
    category: 'Uniswap V2',
  },
  '0x3593564c': {
    signature: 'execute(bytes,bytes[],uint256)',
    argNames: ['commands', 'inputs', 'deadline'],
    category: 'Uniswap Universal Router',
  },
  '0x5ae401dc': {
    signature: 'multicall(uint256,bytes[])',
    argNames: ['deadline', 'data'],
    category: 'Uniswap V3',
  },
  '0xac9650d8': {
    signature: 'multicall(bytes[])',
    argNames: ['data'],
    category: 'Multicall',
  },
  '0x87517c45': {
    signature: 'approve(address,address,uint160,uint48)',
    argNames: ['token', 'spender', 'amount', 'expiration'],
    category: 'Permit2',
  },
  // Aave / Lending / Base Bridge / Ownership
  '0x617ba037': {
    signature: 'supply(address,uint256,address,uint16)',
    argNames: ['asset', 'amount', 'onBehalfOf', 'referralCode'],
    category: 'Aave V3',
  },
  '0x69328dec': {
    signature: 'withdraw(address,uint256,address)',
    argNames: ['asset', 'amount', 'to'],
    category: 'Aave V3',
  },
  '0xf2fde38b': {
    signature: 'transferOwnership(address)',
    argNames: ['newOwner'],
    category: 'Ownable',
  },
  '0x715018a6': {
    signature: 'renounceOwnership()',
    argNames: [],
    category: 'Ownable',
  },
  '0x8da5cb5b': {
    signature: 'owner()',
    argNames: [],
    category: 'Ownable',
  },
});

function parseSignatureTypes(signature) {
  const m = /^([A-Za-z_][A-Za-z0-9_]*)\((.*)\)$/.exec(signature.trim());
  if (!m) {
    throw new Error(
      `Invalid ABI function signature "${signature}". Expected format like transfer(address,uint256)`
    );
  }
  const name = m[1];
  const inner = m[2].trim();
  if (!inner) return { name, types: [] };

  const types = [];
  let depth = 0;
  let current = '';
  for (const ch of inner) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      types.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) types.push(current.trim());
  return { name, types };
}

function readWord(hexBody, byteOffset) {
  const start = byteOffset * 2;
  const word = hexBody.slice(start, start + 64);
  if (word.length < 64) {
    throw new Error(`Calldata truncated at byte offset ${byteOffset}`);
  }
  return word;
}

function decodeSignedInt(wordHex, bits) {
  const raw = BigInt('0x' + wordHex);
  const maxSigned = (1n << BigInt(bits - 1)) - 1n;
  const mod = 1n << BigInt(bits);
  const masked = raw & (mod - 1n);
  return masked > maxSigned ? (masked - mod).toString() : masked.toString();
}

function hexToUtf8(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function decodeAbiParam(type, hexBody, headByteOffset) {
  const word = readWord(hexBody, headByteOffset);

  if (type === 'address') {
    return '0x' + word.slice(24).toLowerCase();
  }
  if (type === 'bool') {
    return BigInt('0x' + word) !== 0n;
  }
  if (/^uint(\d+)?$/.test(type)) {
    return BigInt('0x' + word).toString();
  }
  if (/^int(\d+)?$/.test(type)) {
    const bits = Number.parseInt(type.slice(3), 10) || 256;
    return decodeSignedInt(word, bits);
  }
  if (/^bytes(\d+)$/.test(type)) {
    const len = Number.parseInt(type.slice(5), 10);
    return '0x' + word.slice(0, len * 2);
  }
  if (type === 'bytes' || type === 'string') {
    const dataOffset = Number(BigInt('0x' + word));
    const lenWord = readWord(hexBody, dataOffset);
    const byteLen = Number(BigInt('0x' + lenWord));
    const start = (dataOffset + 32) * 2;
    const rawHex = hexBody.slice(start, start + byteLen * 2);
    return type === 'string' ? hexToUtf8(rawHex) : '0x' + rawHex;
  }
  if (type.endsWith('[]')) {
    const elemType = type.slice(0, -2);
    const dataOffset = Number(BigInt('0x' + word));
    const lenWord = readWord(hexBody, dataOffset);
    const count = Number(BigInt('0x' + lenWord));
    const items = [];
    const baseOffset = dataOffset + 32;
    if (elemType === 'bytes' || elemType === 'string') {
      const subBody = hexBody.slice(baseOffset * 2);
      for (let i = 0; i < count; i++) {
        items.push(decodeAbiParam(elemType, subBody, i * 32));
      }
    } else {
      for (let i = 0; i < count; i++) {
        items.push(decodeAbiParam(elemType, hexBody, baseOffset + i * 32));
      }
    }
    return items;
  }

  return '0x' + word;
}

function parseDecimalToUnits(decimalStr, decimals) {
  const cleaned = String(decimalStr).trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error(`Invalid numeric value "${decimalStr}"`);
  }
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [whole, frac = ''] = unsigned.split('.');
  const paddedFrac = (frac + '0'.repeat(decimals)).slice(0, decimals);
  const combined = BigInt(whole + paddedFrac);
  return negative ? -combined : combined;
}

function formatUnitsFromBigInt(value, decimals) {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const str = abs.toString().padStart(decimals + 1, '0');
  const whole = str.slice(0, str.length - decimals);
  const frac = str.slice(str.length - decimals).replace(/0+$/, '');
  const formatted = frac ? `${whole}.${frac}` : whole;
  return negative ? `-${formatted}` : formatted;
}

export function decodeEvmQuery(params) {
  const { calldata, selector, signature, wei, gwei, eth, usdc } = params;
  const hasCalldata = Boolean(calldata || selector);
  const hasUnits =
    wei !== undefined ||
    gwei !== undefined ||
    eth !== undefined ||
    usdc !== undefined;

  if (!hasCalldata && !hasUnits) {
    throw new Error(
      'Provide at least one query parameter: calldata, selector, wei, gwei, eth, or usdc'
    );
  }

  const out = {};

  if (hasCalldata) {
    const rawHex = String(calldata || selector).trim().toLowerCase();
    if (!/^0x[0-9a-f]*$/.test(rawHex) || rawHex.length < 10 || rawHex.length % 2 !== 0) {
      throw new Error(
        'calldata/selector must be valid even-length 0x-prefixed hex with at least 4 bytes (10 chars)'
      );
    }
    const sel = rawHex.slice(0, 10);
    const bodyHex = rawHex.slice(10);
    const known = KNOWN_SELECTORS[sel] || null;
    const activeSig = signature || (known ? known.signature : null);

    const decoded = {
      selector: sel,
      byteLength: (rawHex.length - 2) / 2,
      recognized: Boolean(known),
      category: known ? known.category : signature ? 'Custom ABI' : 'Unknown',
      signature: activeSig,
      name: null,
      args: [],
    };

    if (activeSig) {
      const parsed = parseSignatureTypes(activeSig);
      decoded.name = parsed.name;
      if (bodyHex.length > 0 && parsed.types.length > 0) {
        decoded.args = parsed.types.map((type, idx) => ({
          index: idx,
          name:
            !signature && known && known.argNames[idx]
              ? known.argNames[idx]
              : `arg${idx}`,
          type,
          value: decodeAbiParam(type, bodyHex, idx * 32),
        }));
      }
    } else if (bodyHex.length > 0) {
      const words = [];
      for (let i = 0; i < bodyHex.length; i += 64) {
        words.push('0x' + bodyHex.slice(i, i + 64));
      }
      decoded.rawWords = words;
    }

    out.calldata = decoded;
  }

  if (hasUnits) {
    const units = {};
    if (wei !== undefined) {
      const w = BigInt(String(wei).trim());
      units.wei = w.toString();
      units.gwei = formatUnitsFromBigInt(w, 9);
      units.eth = formatUnitsFromBigInt(w, 18);
    } else if (gwei !== undefined) {
      const w = parseDecimalToUnits(gwei, 9);
      units.wei = w.toString();
      units.gwei = formatUnitsFromBigInt(w, 9);
      units.eth = formatUnitsFromBigInt(w, 18);
    } else if (eth !== undefined) {
      const w = parseDecimalToUnits(eth, 18);
      units.wei = w.toString();
      units.gwei = formatUnitsFromBigInt(w, 9);
      units.eth = formatUnitsFromBigInt(w, 18);
    }

    if (usdc !== undefined) {
      const rawUsdc = String(usdc).trim();
      if (rawUsdc.includes('.')) {
        const atomic = parseDecimalToUnits(rawUsdc, 6);
        units.usdcDecimal = formatUnitsFromBigInt(atomic, 6);
        units.usdcAtomic = atomic.toString();
      } else {
        const atomic = BigInt(rawUsdc);
        units.usdcAtomic = atomic.toString();
        units.usdcDecimal = formatUnitsFromBigInt(atomic, 6);
      }
    }
    out.units = units;
  }

  return out;
}

// ---------------------------------------------------------------------------
// Discovery Manifest & Free Sample Builders
// ---------------------------------------------------------------------------

function buildManifest(origin, config) {
  const endpoints = Object.entries(ROUTES).map(([path, r]) => ({
    path,
    url: `${origin}${path}`,
    method: r.method,
    priceUsd: r.priceUsd,
    description: r.description,
    accepts: [buildPaymentRequirements(r, config)],
    extensions: {
      bazaar: r.bazaar,
    },
  }));

  return {
    x402Version: 2,
    name: DEFAULTS.SERVICE_NAME,
    version: DEFAULTS.SERVICE_VERSION,
    contact: {
      email: DEFAULTS.CONTACT_EMAIL,
      url: origin,
    },
    mcp: `${origin}/mcp`,
    mcpDiscovery: `${origin}/.well-known/mcp.json`,
    openapi: `${origin}/openapi.json`,
    favicon: `${origin}/favicon.ico`,
    network: config.network,
    asset: config.usdcAsset,
    payTo: config.payTo,
    facilitator: config.facilitatorUrl,
    freeRoutes: [
      { method: 'GET', path: '/', description: 'Service overview & endpoint catalog' },
      {
        method: 'POST',
        path: '/mcp',
        description: 'MCP Streamable HTTP JSON-RPC 2.0 server (2025-03-26 & 2024-11-05; 6 tools)',
      },
      {
        method: 'GET',
        path: '/.well-known/mcp.json',
        description: 'MCP server discovery card',
      },
      {
        method: 'GET',
        path: '/.well-known/x402',
        description: 'Canonical x402 v2 Bazaar discovery manifest',
      },
      {
        method: 'GET',
        path: '/.well-known/x402.json',
        description: 'JSON alias for x402 v2 Bazaar discovery manifest',
      },
      {
        method: 'GET',
        path: '/openapi.json',
        description: 'OpenAPI 3.1.0 discovery spec with x-payment-info & info.x-guidance',
      },
      { method: 'GET', path: '/favicon.ico', description: '16x16 32-bit RGBA service icon' },
      { method: 'GET', path: '/health', description: 'Health check' },
      {
        method: 'GET',
        path: '/v1/sample',
        description: 'Free live sample outputs matching all 6 paid endpoint schemas',
      },
    ],
    endpoints,
  };
}

// ---------------------------------------------------------------------------
// Paid Route Execution Dispatcher
// ---------------------------------------------------------------------------

async function executePaidRoute(pathname, request, fetchFn = fetch) {
  if (pathname === '/v1/html-to-markdown') {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, data: { error: 'Invalid JSON request body' } };
    }
    const { html, url, includeLinks = true } = body || {};
    if (!html && !url) {
      return {
        status: 400,
        data: { error: 'Provide either "html" (string) or "url" (public HTTP/HTTPS URL)' },
      };
    }

    let sourceHtml = html;
    let baseUrl = url || null;

    if (!sourceHtml && url) {
      let parsedUrl;
      try {
        parsedUrl = new URL(url);
      } catch {
        return { status: 400, data: { error: 'Invalid URL format' } };
      }
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return { status: 400, data: { error: 'Only http:// and https:// URLs are allowed' } };
      }
      if (isPrivateOrBlockedHost(parsedUrl.hostname)) {
        return { status: 400, data: { error: 'Private or local network hosts are blocked' } };
      }

      const upstream = await fetchFn(parsedUrl.toString(), {
        headers: {
          'User-Agent': 'AgentUtilityX402/1.0 (+https://x402.org)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        },
        redirect: 'follow',
      });
      if (!upstream.ok) {
        return {
          status: 502,
          data: {
            error: `Upstream URL returned HTTP ${upstream.status}`,
            upstreamStatus: upstream.status,
          },
        };
      }
      sourceHtml = await upstream.text();
      baseUrl = upstream.url || parsedUrl.toString();
    }

    const result = htmlToMarkdown(sourceHtml, { baseUrl, includeLinks });
    return { status: 200, data: result };
  }

  if (pathname === '/v1/json-validate-repair') {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, data: { error: 'Invalid JSON request body' } };
    }
    const { input, schema = null } = body || {};
    if (typeof input !== 'string' || !input.trim()) {
      return {
        status: 400,
        data: { error: 'Field "input" must be a non-empty string' },
      };
    }
    try {
      const result = repairAndValidateJson(input, schema);
      return { status: 200, data: result };
    } catch (err) {
      return {
        status: 422,
        data: {
          error: 'JSON could not be repaired into valid JSON',
          detail: err.message,
        },
      };
    }
  }

  if (pathname === '/v1/evm-decode') {
    const sp = new URL(request.url).searchParams;
    const params = {
      calldata: sp.get('calldata') ?? undefined,
      selector: sp.get('selector') ?? undefined,
      signature: sp.get('signature') ?? undefined,
      wei: sp.get('wei') ?? undefined,
      gwei: sp.get('gwei') ?? undefined,
      eth: sp.get('eth') ?? undefined,
      usdc: sp.get('usdc') ?? undefined,
    };
    try {
      const result = decodeEvmQuery(params);
      return { status: 200, data: result };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }


  if (pathname === '/v1/abi-encode-calldata') {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, data: { error: 'Invalid JSON request body' } };
    }
    try {
      const result = encodeAbiCalldata(body);
      return { status: 200, data: result };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (pathname === '/v1/csv-to-json-schema') {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, data: { error: 'Invalid JSON request body' } };
    }
    try {
      const result = parseCsvToJsonSchema(body);
      return { status: 200, data: result };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  if (pathname === '/v1/structured-extract') {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, data: { error: 'Invalid JSON request body' } };
    }
    const { html, text, url } = body || {};
    if (!html && !text && !url) {
      return {
        status: 400,
        data: { error: 'Provide at least one of "html", "text", or "url" (public HTTP/HTTPS URL)' },
      };
    }

    let sourceHtml = html || '';
    let baseUrl = url || null;

    if (!sourceHtml && !text && url) {
      let parsedUrl;
      try {
        parsedUrl = new URL(url);
      } catch {
        return { status: 400, data: { error: 'Invalid URL format' } };
      }
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return { status: 400, data: { error: 'Only http:// and https:// URLs are allowed' } };
      }
      if (isPrivateOrBlockedHost(parsedUrl.hostname)) {
        return { status: 400, data: { error: 'Private or local network hosts are blocked' } };
      }

      const upstream = await fetchFn(parsedUrl.toString(), {
        headers: {
          'User-Agent': 'AgentUtilityX402/2.0 (+https://x402.org)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
        },
        redirect: 'follow',
      });
      if (!upstream.ok) {
        return {
          status: 502,
          data: {
            error: `Upstream URL returned HTTP ${upstream.status}`,
            upstreamStatus: upstream.status,
          },
        };
      }
      sourceHtml = await upstream.text();
      baseUrl = upstream.url || parsedUrl.toString();
    }

    try {
      const result = extractStructuredData({ html: sourceHtml, text: text || '', baseUrl });
      return { status: 200, data: result };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }

  return { status: 404, data: { error: 'Route not found' } };
}

// ---------------------------------------------------------------------------
// Cloudflare Worker Entry Point
// ---------------------------------------------------------------------------

export default {
  async fetch(request, env = {}, _ctx = null) {
    const fetchFn = env.__FETCH__ || fetch;
    const config = getConfig(env);
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Free discovery, favicon, OpenAPI & sample endpoints
    if (request.method === 'GET' && pathname === '/favicon.ico') {
      return new Response(getFaviconIcoBytes(), {
        status: 200,
        headers: {
          'Content-Type': 'image/x-icon',
          'Cache-Control': 'public, max-age=86400',
          ...CORS_HEADERS,
        },
      });
    }

    if (request.method === 'GET' && pathname === '/favicon.svg') {
      return new Response(FAVICON_SVG, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
          ...CORS_HEADERS,
        },
      });
    }

    if (
      request.method === 'GET' &&
      (pathname === '/.well-known/mcp.json' ||
        pathname === '/.well-known/mcp/server-card.json')
    ) {
      return jsonResponse(buildMcpDiscoveryCard(url.origin, config, DEFAULTS), 200, {
        'Cache-Control': 'public, max-age=300',
      });
    }

    if (pathname === '/mcp') {
      return handleMcpRequest(request, {
        origin: url.origin,
        config,
        routes: ROUTES,
        defaults: DEFAULTS,
        corsHeaders: CORS_HEADERS,
        knownSelectors: KNOWN_SELECTORS,
        buildPaymentRequirements,
        buildPaymentRequired,
        encodeBase64Json,
        decodeBase64Json,
        callFacilitator,
        executePaidRoute,
        repairPreviewFn: (raw) => {
          const attempt = repairJsonString(raw);
          JSON.parse(attempt.repairedString);
          return { autoRepairable: true, repairsApplied: attempt.repairsApplied };
        },
        fetchFn,
      });
    }

    if (request.method === 'GET' && pathname === '/openapi.json') {
      return jsonResponse(buildOpenApiSpec(url.origin, ROUTES, config, DEFAULTS), 200, {
        'Cache-Control': 'public, max-age=300',
      });
    }

    if (
      request.method === 'GET' &&
      (pathname === '/' ||
        pathname === '/.well-known/x402' ||
        pathname === '/.well-known/x402.json')
    ) {
      return jsonResponse(buildManifest(url.origin, config), 200);
    }

    if (request.method === 'GET' && pathname === '/health') {
      return jsonResponse(
        {
          status: 'ok',
          service: DEFAULTS.SERVICE_NAME,
          version: DEFAULTS.SERVICE_VERSION,
          x402Version: 2,
          endpointsCount: Object.keys(ROUTES).length,
          network: config.network,
          payTo: config.payTo,
          mcp: {
            name: MCP_SERVER_INFO.name,
            endpoint: `${url.origin}/mcp`,
            discovery: `${url.origin}/.well-known/mcp.json`,
            transport: 'streamable-http',
            protocolVersions: MCP_PROTOCOL_VERSIONS,
            toolsCount: MCP_TOOLS.length,
          },
        },
        200
      );
    }

    if (request.method === 'GET' && pathname === '/v1/sample') {
      return jsonResponse(
        {
          note: 'Free sample outputs demonstrating exact response shapes of all 6 paid endpoints.',
          samples: {
            '/v1/html-to-markdown': htmlToMarkdown(
              '<h1>x402 Agent Toolkit</h1><p>Pay per call in <a href="https://base.org">Base USDC</a>.</p>',
              { baseUrl: 'https://base.org', includeLinks: true }
            ),
            '/v1/json-validate-repair': repairAndValidateJson(
              "{ agent: 'ready', paid: True, items: ['a', 'b',], }",
              {
                type: 'object',
                required: ['agent', 'paid'],
                properties: {
                  agent: { type: 'string' },
                  paid: { type: 'boolean' },
                  items: { type: 'array', items: { type: 'string' } },
                },
              }
            ),
            '/v1/evm-decode': decodeEvmQuery({
              calldata:
                '0xa9059cbb0000000000000000000000005137c33a731194ed2447ab46869ee8077fef624600000000000000000000000000000000000000000000000000000000000007d0',
              usdc: '2000',
            }),
            '/v1/abi-encode-calldata': encodeAbiCalldata({
              preset: 'erc20_transfer',
              params: {
                to: '0x5137c33a731194ed2447ab46869ee8077fef6246',
                amount: '1000000',
              },
            }),
            '/v1/csv-to-json-schema': parseCsvToJsonSchema({
              csv: 'id,agent,score,active\n1,Alpha,98.5,true\n2,Beta,87.0,false',
              normalizeHeaders: true,
            }),
            '/v1/structured-extract': extractStructuredData({
              html: '<html><head><title>Invoice</title></head><body><p>Pay $250.00 (250 USDC) to 0x5137c33a731194ed2447ab46869ee8077fef6246 by 2026-12-31. Contact ops@example.com.</p></body></html>',
            }),
          },
        },
        200
      );
    }

    // Paid x402 v2 routes
    const routeConfig = ROUTES[pathname];
    if (!routeConfig) {
      return jsonResponse(
        {
          error: 'Not Found',
          hint: 'GET /, GET /openapi.json, or GET /.well-known/x402 for available x402 endpoints',
        },
        404
      );
    }

    if (request.method !== routeConfig.method) {
      return jsonResponse(
        {
          error: `Method Not Allowed. Use ${routeConfig.method} ${pathname}`,
        },
        405,
        { Allow: `${routeConfig.method}, OPTIONS` }
      );
    }

    const resourceUrl = `${url.origin}${pathname}`;
    const paymentHeader =
      request.headers.get('PAYMENT-SIGNATURE') ||
      request.headers.get('payment-signature');

    if (!paymentHeader) {
      return create402Response(
        resourceUrl,
        routeConfig,
        config,
        'PAYMENT-SIGNATURE header is required'
      );
    }

    let paymentPayload;
    try {
      paymentPayload = decodeBase64Json(paymentHeader);
    } catch {
      return create402Response(
        resourceUrl,
        routeConfig,
        config,
        'Invalid base64 JSON in PAYMENT-SIGNATURE header'
      );
    }

    const paymentRequirements = buildPaymentRequirements(routeConfig, config);

    // Step 1: Verify payment authorization via Facilitator BEFORE executing work
    let verifyRes;
    try {
      verifyRes = await callFacilitator(
        'verify',
        paymentPayload,
        paymentRequirements,
        config,
        fetchFn
      );
    } catch (err) {
      return jsonResponse(
        { error: 'Facilitator verify request failed', detail: err.message },
        502
      );
    }

    if (!verifyRes.ok || !verifyRes.data || verifyRes.data.isValid !== true) {
      const reason =
        (verifyRes.data &&
          (verifyRes.data.invalidReason ||
            verifyRes.data.invalidMessage ||
            verifyRes.data.error)) ||
        'Payment verification failed';
      return create402Response(resourceUrl, routeConfig, config, reason);
    }

    // Step 2: Execute the actual API workload (never settle if execution fails!)
    const execResult = await executePaidRoute(pathname, request, fetchFn);
    if (execResult.status < 200 || execResult.status >= 300) {
      return jsonResponse(execResult.data, execResult.status);
    }

    // Step 3: Settle payment via Facilitator ONLY after 2xx real payload is ready
    const settlePayload = {
      ...paymentPayload,
      resource: paymentPayload.resource || {
        url: resourceUrl,
        description: routeConfig.description,
        mimeType: routeConfig.mimeType,
      },
      extensions: paymentPayload.extensions || {
        bazaar: routeConfig.bazaar,
      },
    };

    let settleRes;
    try {
      settleRes = await callFacilitator(
        'settle',
        settlePayload,
        paymentRequirements,
        config,
        fetchFn
      );
    } catch (err) {
      return jsonResponse(
        { error: 'Facilitator settle request failed', detail: err.message },
        502
      );
    }

    if (!settleRes.ok || !settleRes.data || settleRes.data.success !== true) {
      const reason =
        (settleRes.data &&
          (settleRes.data.errorReason ||
            settleRes.data.errorMessage ||
            settleRes.data.error)) ||
        'Payment settlement failed';
      return create402Response(resourceUrl, routeConfig, config, reason);
    }

    const settlementResponseHeader = encodeBase64Json({
      success: true,
      transaction: settleRes.data.transaction || null,
      network: settleRes.data.network || config.network,
      payer: settleRes.data.payer || verifyRes.data.payer || null,
    });

    return jsonResponse(execResult.data, 200, {
      'PAYMENT-RESPONSE': settlementResponseHeader,
    });
  },
};
