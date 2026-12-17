/**
 * Standards-Compliant MCP Streamable HTTP Server (JSON-RPC 2.0)
 * Supports protocolVersion "2025-03-26" and "2024-11-05" over POST /mcp & GET /mcp.
 *
 * Exposes 6 Tools:
 *  - 3 Free Instant Tools (zero auth, zero payment — instant execution for Claude, Cursor,
 *    Windsurf, Glama, Smithery, mcp.so, and TensorBlock health-checkers):
 *      1. x402_service_catalog
 *      2. evm_selector_inspect_free
 *      3. json_syntax_check_free
 *  - 3 Paid-Gateway x402 Bridge Tools (Base USDC eip155:8453):
 *      4. html_to_markdown_x402     ($0.002 / 2000 atomic USDC)
 *      5. csv_to_json_schema_x402   ($0.002 / 2000 atomic USDC)
 *      6. abi_encode_calldata_x402  ($0.005 / 5000 atomic USDC)
 */

import { computeSelector } from './abi-encode.js';

export const MCP_SERVER_INFO = Object.freeze({
  name: 'agent-utility-x402-mcp',
  version: '2.1.0',
});

export const MCP_PROTOCOL_VERSIONS = Object.freeze(['2025-03-26', '2024-11-05']);
export const DEFAULT_MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_INSTRUCTIONS =
  'Agent Utility x402 MCP Server (v2.1.0) on Cloudflare Workers. ' +
  'Call the 3 free instant tools (x402_service_catalog, evm_selector_inspect_free, json_syntax_check_free) with zero authentication or payment. ' +
  'Call the 3 x402 Base USDC bridge tools (html_to_markdown_x402, csv_to_json_schema_x402, abi_encode_calldata_x402) without payment_signature to retrieve exact x402 v2 payment requirements (network eip155:8453, Base USDC 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913), or supply a base64-encoded EIP-3009 payment_signature to verify via Coinbase CDP facilitator, execute, and settle directly.';

export const MCP_TOOLS = Object.freeze([
  {
    name: 'x402_service_catalog',
    description:
      'Free instant tool: Returns the live catalog of all 6 Base USDC x402 v2 paid micro-API endpoints ($0.002-$0.005), Base mainnet network (eip155:8453), USDC contract address, receiver address (0x5137c33a731194ed2447ab46869ee8077fef6246), free discovery routes, and step-by-step PAYMENT-SIGNATURE usage examples.',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['all', 'web', 'data', 'evm'],
          description:
            'Optional category filter: "all" (default), "web" (HTML/extraction), "data" (JSON/CSV), or "evm" (ABI/calldata).',
        },
        include_examples: {
          type: 'boolean',
          description:
            'Include example payloads and PAYMENT-SIGNATURE header workflow (default: true).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'x402 Base USDC Service Catalog',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'evm_selector_inspect_free',
    description:
      'Free instant tool: Synchronously decodes standard 4-byte EVM function selectors (0xa9059cbb transfer, 0x095ea7b3 approve, 0x23b872dd transferFrom, EIP-3009 transferWithAuthorization, Uniswap, Aave, WETH, ERC-721/1155) or computes a Keccak-256 4-byte selector from a Solidity function signature, and inspects hex calldata byte length and 32-byte ABI word alignment. Points to paid GET /v1/evm-decode ($0.005 Base USDC) for full deep ABI parameter and BigInt unit decoding.',
    inputSchema: {
      type: 'object',
      properties: {
        hex: {
          type: 'string',
          description:
            '0x-prefixed 4-byte EVM function selector (e.g. "0xa9059cbb") or full transaction calldata hex string.',
        },
        signature: {
          type: 'string',
          description:
            'Optional Solidity function signature (e.g. "transfer(address,uint256)") to compute and verify its 4-byte Keccak-256 selector.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Free EVM 4-Byte Selector & Calldata Inspector',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'json_syntax_check_free',
    description:
      'Free instant tool: Synchronously checks whether a JSON string is valid RFC 8259 JSON or reports the exact character offset, line/column, and detected syntax issues (trailing commas, single quotes, unquoted keys, JS/Python literals, comments, markdown fences, or truncation), plus previews how paid POST /v1/json-validate-repair ($0.002 Base USDC via x402) auto-repairs and validates against JSON Schema.',
    inputSchema: {
      type: 'object',
      required: ['input'],
      properties: {
        input: {
          type: 'string',
          description: 'Raw JSON string (or malformed/truncated LLM JSON text) to inspect.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Free JSON Syntax & Repairability Checker',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'html_to_markdown_x402',
    description:
      'x402 Base USDC bridge tool ($0.002 / 2000 atomic USDC): Converts raw HTML or a public HTTP(S) URL into clean LLM-ready Markdown with extracted links and page metadata. If payment_signature is omitted, returns structured x402 v2 payment requirements for POST /v1/html-to-markdown; if a valid base64 payment_signature is supplied, verifies via facilitator, executes, and settles on Base.',
    inputSchema: {
      type: 'object',
      properties: {
        html: {
          type: 'string',
          description: 'Raw HTML document or fragment to convert to Markdown.',
        },
        url: {
          type: 'string',
          description: 'Public HTTP(S) webpage URL to fetch and convert to Markdown.',
        },
        includeLinks: {
          type: 'boolean',
          description: 'Include deduplicated extracted links array (default: true).',
        },
        payment_signature: {
          type: 'string',
          description:
            'Optional base64-encoded x402 v2 EIP-3009 Base USDC payment payload ($0.002 / 2000 atomic units). Omit to receive exact x402 payment requirements.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'HTML / URL to Markdown (x402 Base USDC $0.002)',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'csv_to_json_schema_x402',
    description:
      'x402 Base USDC bridge tool ($0.002 / 2000 atomic USDC): Parses messy CSV/TSV/semicolon/pipe data (BOM, quoted multiline cells, ragged rows) into typed JSON rows, Draft 2020-12 JSON Schema, and per-column summary statistics. If payment_signature is omitted, returns structured x402 v2 payment requirements for POST /v1/csv-to-json-schema; if a valid base64 payment_signature is supplied, verifies via facilitator, executes, and settles on Base.',
    inputSchema: {
      type: 'object',
      properties: {
        csv: {
          type: 'string',
          description: 'Raw CSV, TSV, semicolon, or pipe-delimited text.',
        },
        delimiter: {
          type: 'string',
          description: 'Optional single-character delimiter override (auto-detected if omitted).',
        },
        hasHeader: {
          type: 'boolean',
          description: 'Whether the first row contains column headers (default: true).',
        },
        normalizeHeaders: {
          type: 'boolean',
          description: 'Convert column headers to lowercase snake_case (default: false).',
        },
        maxRows: {
          type: 'integer',
          description: 'Maximum data rows to parse (default: 5000, max: 10000).',
        },
        payment_signature: {
          type: 'string',
          description:
            'Optional base64-encoded x402 v2 EIP-3009 Base USDC payment payload ($0.002 / 2000 atomic units). Omit to receive exact x402 payment requirements.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Dirty CSV/TSV to Typed JSON & JSON Schema (x402 Base USDC $0.002)',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'abi_encode_calldata_x402',
    description:
      'x402 Base USDC bridge tool ($0.005 / 5000 atomic USDC): Pure-compute Ethereum Keccak-256 function selector, Solidity ABI calldata encoder (arbitrary signatures, dynamic types, ERC-20/ERC-721/WETH presets), and EIP-712 domainSeparator/structHash/digest hasher. If payment_signature is omitted, returns structured x402 v2 payment requirements for POST /v1/abi-encode-calldata; if a valid base64 payment_signature is supplied, verifies via facilitator, executes, and settles on Base.',
    inputSchema: {
      type: 'object',
      properties: {
        signature: {
          type: 'string',
          description: 'Solidity function signature, e.g. "transfer(address,uint256)".',
        },
        args: {
          type: 'array',
          items: {},
          description: 'Ordered ABI argument values matching the signature types.',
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
          description: 'Optional built-in ERC-20 / ERC-721 / WETH preset name.',
        },
        params: {
          type: 'object',
          description: 'Named parameters object when using a preset (e.g. { to, amount }).',
        },
        eip712: {
          type: 'object',
          description:
            'Optional EIP-712 typed data object { domain, primaryType, types, message } to compute domainSeparator, structHash, and digest.',
        },
        payment_signature: {
          type: 'string',
          description:
            'Optional base64-encoded x402 v2 EIP-3009 Base USDC payment payload ($0.005 / 5000 atomic units). Omit to receive exact x402 payment requirements.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Solidity ABI Calldata & EIP-712 Encoder (x402 Base USDC $0.005)',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
]);

const BRIDGE_TOOL_ROUTES = Object.freeze({
  html_to_markdown_x402: '/v1/html-to-markdown',
  csv_to_json_schema_x402: '/v1/csv-to-json-schema',
  abi_encode_calldata_x402: '/v1/abi-encode-calldata',
});

// ---------------------------------------------------------------------------
// Free Tool Implementations
// ---------------------------------------------------------------------------

export function buildX402ServiceCatalog(args = {}, ctx) {
  const { origin, config, routes, defaults, buildPaymentRequirements } = ctx;
  const category = (args?.category || 'all').toLowerCase();
  const includeExamples = args?.include_examples !== false;

  const categoryMatch = (tag) => {
    if (category === 'all') return true;
    const t = String(tag || '').toLowerCase();
    if (category === 'web') return t.includes('web');
    if (category === 'data') return t.includes('data');
    if (category === 'evm') return t.includes('evm') || t.includes('onchain');
    return true;
  };

  const endpoints = Object.entries(routes)
    .filter(([, r]) => categoryMatch(r.tag))
    .map(([path, r]) => {
      const item = {
        path,
        url: `${origin}${path}`,
        method: r.method,
        operationId: r.operationId,
        category: r.tag,
        priceUsd: r.priceUsd,
        amountAtomicUsdc: r.amount,
        summary: r.summary,
        description: r.description,
        paymentRequirements: buildPaymentRequirements(r, config),
      };
      if (includeExamples) {
        item.exampleInput =
          r.bazaar?.info?.input?.body || r.bazaar?.info?.input?.queryParams || {};
      }
      return item;
    });

  const result = {
    service: defaults.SERVICE_NAME,
    mcpServer: MCP_SERVER_INFO.name,
    version: defaults.SERVICE_VERSION,
    x402Version: 2,
    pricingRangeUsd: '$0.002-$0.005',
    network: config.network,
    chainName: 'Base Mainnet',
    asset: config.usdcAsset,
    assetSymbol: 'USDC',
    assetDecimals: 6,
    payTo: config.payTo,
    facilitator: config.facilitatorUrl,
    discovery: {
      mcp: `${origin}/mcp`,
      mcpCard: `${origin}/.well-known/mcp.json`,
      openapi: `${origin}/openapi.json`,
      x402Manifest: `${origin}/.well-known/x402`,
      freeSamples: `${origin}/v1/sample`,
      health: `${origin}/health`,
    },
    totalPaidEndpoints: Object.keys(routes).length,
    matchedEndpointsCount: endpoints.length,
    endpoints,
  };

  if (includeExamples) {
    result.paymentSignatureUsage = {
      step1:
        'Send an unpaid HTTP request (or call an *_x402 MCP tool without payment_signature) to receive the HTTP 402 PaymentRequired JSON and base64 PAYMENT-REQUIRED header.',
      step2:
        'Sign an EIP-3009 TransferWithAuthorization for Base USDC (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913, chainId 8453) paying `amount` atomic units to `payTo` (0x5137c33a731194ed2447ab46869ee8077fef6246).',
      step3:
        'Base64-encode the x402 v2 PaymentPayload JSON and pass it either as the `PAYMENT-SIGNATURE` HTTP header or as `payment_signature` in the MCP tool call. Settlement only occurs after a 2xx response.',
      curlExample: `curl -i -X POST ${origin}/v1/html-to-markdown -H "Content-Type: application/json" -H "PAYMENT-SIGNATURE: <base64_x402_v2_payload>" -d '{"html":"<h1>Hello x402</h1>"}'`,
    };
  }

  return result;
}

export function inspectEvmSelectorFree(args = {}, knownSelectors = {}, origin = '') {
  const rawHexInput = typeof args?.hex === 'string' ? args.hex.trim() : '';
  const rawSigInput = typeof args?.signature === 'string' ? args.signature.trim() : '';

  if (!rawHexInput && !rawSigInput) {
    throw new Error(
      'Provide at least "hex" (0x-prefixed 4-byte selector or calldata) or "signature" (e.g. "transfer(address,uint256)").'
    );
  }

  let computedFromSignature = null;
  if (rawSigInput) {
    computedFromSignature = computeSelector(rawSigInput);
  }

  let selector = computedFromSignature;
  let calldataInfo = null;

  if (rawHexInput) {
    const normalized = (
      rawHexInput.startsWith('0x') || rawHexInput.startsWith('0X')
        ? '0x' + rawHexInput.slice(2)
        : '0x' + rawHexInput
    ).toLowerCase();

    if (!/^0x[0-9a-f]+$/.test(normalized) || normalized.length < 10 || normalized.length % 2 !== 0) {
      throw new Error(
        'Field "hex" must be valid even-length hex with at least 4 bytes (e.g. "0xa9059cbb").'
      );
    }

    selector = normalized.slice(0, 10);
    const totalBytes = (normalized.length - 2) / 2;
    const argBytes = totalBytes - 4;
    calldataInfo = {
      totalByteLength: totalBytes,
      selectorBytes: 4,
      argumentByteLength: argBytes,
      wordCount32Byte: argBytes === 0 ? 0 : Math.ceil(argBytes / 32),
      exact32ByteWordAligned: argBytes % 32 === 0,
      hasArgumentsPayload: argBytes > 0,
    };
  }

  const known = knownSelectors[selector] || null;

  return {
    selector,
    recognized: Boolean(known),
    name: known ? known.signature.split('(')[0] : rawSigInput ? rawSigInput.split('(')[0] : null,
    signature: known ? known.signature : rawSigInput || null,
    category: known ? known.category : rawSigInput ? 'Computed from signature' : 'Unknown',
    expectedArgNames: known ? known.argNames : [],
    ...(computedFromSignature
      ? {
          computedSelectorFromSignature: computedFromSignature,
          matchesProvidedHex: rawHexInput ? selector === computedFromSignature : true,
        }
      : {}),
    calldataInspection: calldataInfo,
    fullDecodeUpgrade: {
      endpoint: `${origin}/v1/evm-decode`,
      method: 'GET',
      priceUsd: '$0.005',
      amountAtomicUsdc: '5000',
      network: 'eip155:8453',
      note: 'Use paid GET /v1/evm-decode ($0.005 Base USDC via x402) to decode all ABI argument values, dynamic strings/arrays, and exact BigInt wei/gwei/ETH/USDC conversions.',
    },
  };
}

function offsetToLineColumn(str, offset) {
  const clamped = Math.max(0, Math.min(offset, str.length));
  let line = 1;
  let column = 1;
  for (let i = 0; i < clamped; i++) {
    if (str[i] === '\n') {
      line++;
      column = 1;
    } else {
      column++;
    }
  }
  return { line, column };
}

function findFirstJsonErrorOffset(str, nativeErrorMessage = '') {
  const posMatch = /position\s+(\d+)/i.exec(nativeErrorMessage);
  if (posMatch) {
    return Number.parseInt(posMatch[1], 10);
  }

  // Fallback deterministic lexical scanner for engines that omit "at position N"
  const stack = [];
  let inString = false;
  let escaped = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      } else if (ch.charCodeAt(0) < 0x20) {
        return i;
      }
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') continue;
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "'" || ch === '`' || (ch === '/' && (str[i + 1] === '/' || str[i + 1] === '*'))) {
      return i;
    }
    if (ch === '{') {
      stack.push({ close: '}', index: i });
      continue;
    }
    if (ch === '[') {
      stack.push({ close: ']', index: i });
      continue;
    }
    if (ch === '}' || ch === ']') {
      // Check trailing comma right before closing bracket
      let k = i - 1;
      while (k >= 0 && /\s/.test(str[k])) k--;
      if (k >= 0 && str[k] === ',') return k;
      if (stack.length === 0 || stack[stack.length - 1].close !== ch) return i;
      stack.pop();
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const rest = str.slice(i);
      if (!/^(true|false|null)(?![A-Za-z0-9_$])/.test(rest)) {
        return i;
      }
    }
  }
  return str.length;
}

function detectRepairableJsonIssues(raw) {
  const issues = [];
  if (raw.charCodeAt(0) === 0xfeff) issues.push('utf8_bom');
  if (/^\s*```/.test(raw)) issues.push('markdown_code_fences');
  if (/[\u201C\u201D\u2018\u2019]/.test(raw)) issues.push('smart_quotes');
  if (/\/\/|\/\*/.test(raw)) issues.push('comments');
  if (/'[^']*'/.test(raw)) issues.push('single_quotes');
  if (/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$-]*)(\s*:)/.test(raw)) issues.push('unquoted_keys');
  if (/\b(True|False|None|undefined|NaN|Infinity)\b/.test(raw)) issues.push('python_or_js_literals');
  if (/,\s*[}\]]/.test(raw)) issues.push('trailing_commas');
  return issues;
}

export function checkJsonSyntaxFree(args = {}, repairPreviewFn = null, origin = '') {
  const input = args?.input;
  if (typeof input !== 'string') {
    throw new Error('Field "input" must be a string.');
  }

  try {
    const parsed = JSON.parse(input);
    const rootType =
      parsed === null ? 'null' : Array.isArray(parsed) ? 'array' : typeof parsed;
    return {
      valid: true,
      characterLength: input.length,
      rootType,
      summary:
        rootType === 'object'
          ? { keyCount: Object.keys(parsed).length, keys: Object.keys(parsed).slice(0, 25) }
          : rootType === 'array'
            ? { itemCount: parsed.length }
            : {},
      error: null,
      x402RepairPreview: {
        repairNeeded: false,
        endpoint: `${origin}/v1/json-validate-repair`,
        method: 'POST',
        priceUsd: '$0.002',
        amountAtomicUsdc: '2000',
        note: 'Input is already valid JSON. Use POST /v1/json-validate-repair ($0.002 Base USDC) when you also need Draft 2020-12 JSON Schema validation or automatic LLM JSON repair.',
      },
    };
  } catch (err) {
    const nativeMessage = err instanceof Error ? err.message : String(err);
    const offset = findFirstJsonErrorOffset(input, nativeMessage);
    const { line, column } = offsetToLineColumn(input, offset);
    const detectedIssues = detectRepairableJsonIssues(input);

    let autoRepairable = false;
    let previewRepairs = detectedIssues;
    if (typeof repairPreviewFn === 'function' && input.trim().length > 0) {
      try {
        const preview = repairPreviewFn(input);
        autoRepairable = preview.autoRepairable;
        if (Array.isArray(preview.repairsApplied) && preview.repairsApplied.length > 0) {
          previewRepairs = preview.repairsApplied;
        }
      } catch {
        autoRepairable = false;
      }
    }

    const snippetStart = Math.max(0, offset - 20);
    const snippetEnd = Math.min(input.length, offset + 20);

    return {
      valid: false,
      characterLength: input.length,
      error: {
        message: nativeMessage,
        characterOffset: offset,
        line,
        column,
        nearSnippet: input.slice(snippetStart, snippetEnd),
      },
      x402RepairPreview: {
        repairNeeded: true,
        autoRepairable,
        detectedRepairs: previewRepairs,
        endpoint: `${origin}/v1/json-validate-repair`,
        method: 'POST',
        priceUsd: '$0.002',
        amountAtomicUsdc: '2000',
        network: 'eip155:8453',
        note: autoRepairable
          ? `POST ${origin}/v1/json-validate-repair ($0.002 Base USDC via x402) can deterministically auto-repair [${previewRepairs.join(', ')}] and optionally validate against a JSON Schema.`
          : `Send to POST ${origin}/v1/json-validate-repair ($0.002 Base USDC via x402) to attempt token-aware repair and JSON Schema validation.`,
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Paid-Gateway Bridge Tool Execution (x402 v2 Verify -> Execute -> Settle)
// ---------------------------------------------------------------------------

async function executeX402BridgeTool(toolName, args = {}, ctx) {
  const {
    origin,
    config,
    routes,
    buildPaymentRequirements,
    buildPaymentRequired,
    encodeBase64Json,
    decodeBase64Json,
    callFacilitator,
    executePaidRoute,
    fetchFn,
  } = ctx;

  const routePath = BRIDGE_TOOL_ROUTES[toolName];
  const routeConfig = routes[routePath];
  const resourceUrl = `${origin}${routePath}`;
  const paymentRequirements = buildPaymentRequirements(routeConfig, config);
  const rawSignature =
    typeof args?.payment_signature === 'string' ? args.payment_signature.trim() : '';

  // Forward payload without payment_signature to the underlying route
  const forwardBody = { ...(args || {}) };
  delete forwardBody.payment_signature;

  // 1. If payment_signature is omitted, return structured x402 v2 payment challenge (isError: false)
  if (!rawSignature) {
    const paymentRequired = buildPaymentRequired(
      resourceUrl,
      routeConfig,
      config,
      'Supply payment_signature (base64 x402 v2 EIP-3009 Base USDC payload) to execute directly, or call the HTTP endpoint with PAYMENT-SIGNATURE.'
    );
    const payload = {
      status: 'payment_required',
      x402Version: 2,
      tool: toolName,
      endpoint: {
        method: routeConfig.method,
        path: routePath,
        url: resourceUrl,
        priceUsd: routeConfig.priceUsd,
      },
      paymentRequirements,
      paymentRequired,
      paymentRequiredBase64: encodeBase64Json(paymentRequired),
      instructions: [
        `Sign an x402 v2 exact-scheme EIP-3009 Base USDC authorization for ${paymentRequirements.amount} atomic units (${routeConfig.priceUsd}) to ${paymentRequirements.payTo} on ${paymentRequirements.network} (USDC asset ${paymentRequirements.asset}).`,
        `Re-call MCP tool "${toolName}" with "payment_signature" set to the base64-encoded JSON PaymentPayload, OR call ${routeConfig.method} ${resourceUrl} with HTTP header "PAYMENT-SIGNATURE: <base64>".`,
      ],
    };
    return { isError: false, payload };
  }

  // 2. Decode base64 payment_signature
  let paymentPayload;
  try {
    paymentPayload = decodeBase64Json(rawSignature);
  } catch {
    return {
      isError: true,
      payload: {
        status: 'invalid_payment_signature',
        error: 'Invalid base64 JSON in payment_signature argument',
        endpoint: { method: routeConfig.method, url: resourceUrl, priceUsd: routeConfig.priceUsd },
        paymentRequirements,
      },
    };
  }

  // 3. Verify via x402 facilitator BEFORE executing workload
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
    return {
      isError: true,
      payload: {
        status: 'facilitator_error',
        error: 'Facilitator verify request failed',
        detail: err.message,
      },
    };
  }

  if (!verifyRes.ok || !verifyRes.data || verifyRes.data.isValid !== true) {
    const reason =
      (verifyRes.data &&
        (verifyRes.data.invalidReason ||
          verifyRes.data.invalidMessage ||
          verifyRes.data.error)) ||
      'Payment verification failed';
    return {
      isError: true,
      payload: {
        status: 'payment_verification_failed',
        error: reason,
        endpoint: { method: routeConfig.method, url: resourceUrl, priceUsd: routeConfig.priceUsd },
        paymentRequirements,
      },
    };
  }

  // 4. Execute underlying pure-compute workload (never settle on 4xx/5xx!)
  const syntheticReq = new Request(resourceUrl, {
    method: routeConfig.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(forwardBody),
  });
  const execResult = await executePaidRoute(routePath, syntheticReq, fetchFn);
  if (execResult.status < 200 || execResult.status >= 300) {
    return {
      isError: true,
      payload: {
        status: 'execution_error',
        httpStatus: execResult.status,
        paymentSettled: false,
        ...execResult.data,
      },
    };
  }

  // 5. Settle via facilitator ONLY after 2xx execution succeeds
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
    return {
      isError: true,
      payload: {
        status: 'facilitator_error',
        error: 'Facilitator settle request failed',
        detail: err.message,
      },
    };
  }

  if (!settleRes.ok || !settleRes.data || settleRes.data.success !== true) {
    const reason =
      (settleRes.data &&
        (settleRes.data.errorReason ||
          settleRes.data.errorMessage ||
          settleRes.data.error)) ||
      'Payment settlement failed';
    return {
      isError: true,
      payload: {
        status: 'payment_settlement_failed',
        error: reason,
        endpoint: { method: routeConfig.method, url: resourceUrl, priceUsd: routeConfig.priceUsd },
        paymentRequirements,
      },
    };
  }

  const receipt = {
    success: true,
    transaction: settleRes.data.transaction || null,
    network: settleRes.data.network || config.network,
    payer: settleRes.data.payer || verifyRes.data.payer || null,
  };

  return {
    isError: false,
    payload: {
      status: 'ok',
      tool: toolName,
      result: execResult.data,
      settlement: {
        ...receipt,
        paymentResponseBase64: encodeBase64Json(receipt),
      },
    },
  };
}

// ---------------------------------------------------------------------------
// MCP Discovery Card & JSON-RPC 2.0 Streamable HTTP Dispatcher
// ---------------------------------------------------------------------------

export function buildMcpDiscoveryCard(origin, config, defaults) {
  return {
    name: MCP_SERVER_INFO.name,
    title: 'Agent Utility x402 MCP Server (Web, JSON/CSV Schema & EVM ABI Toolkit)',
    version: MCP_SERVER_INFO.version,
    description:
      'Standards-compliant Streamable HTTP MCP server on Cloudflare Workers exposing 3 free instant developer/onchain tools and 3 Base USDC x402 v2 micropayment bridge tools ($0.002-$0.005 per call).',
    protocolVersions: MCP_PROTOCOL_VERSIONS,
    transport: {
      type: 'streamable-http',
      url: `${origin}/mcp`,
      methods: ['POST', 'GET', 'DELETE', 'OPTIONS'],
    },
    serverInfo: MCP_SERVER_INFO,
    capabilities: {
      tools: {
        listChanged: false,
      },
    },
    authentication: {
      type: 'none',
      x402: {
        x402Version: 2,
        scheme: 'exact',
        network: config.network,
        asset: config.usdcAsset,
        payTo: config.payTo,
        facilitator: config.facilitatorUrl,
        note: 'Connecting, tools/list, and 3 instant tools require zero auth and zero payment. The 3 *_x402 bridge tools return exact Base USDC payment requirements when payment_signature is omitted or execute & settle directly when payment_signature is supplied.',
      },
    },
    endpoints: {
      mcp: `${origin}/mcp`,
      mcpDiscovery: `${origin}/.well-known/mcp.json`,
      openapi: `${origin}/openapi.json`,
      x402Manifest: `${origin}/.well-known/x402`,
      samples: `${origin}/v1/sample`,
      health: `${origin}/health`,
    },
    repository: {
      type: 'git',
      url: 'https://github.com/devtino2605/agent-utility-x402-mcp',
    },
    license: 'MIT',
    contact: {
      email: defaults.CONTACT_EMAIL,
      url: origin,
    },
    tools: MCP_TOOLS,
  };
}

function makeToolResult(payload, isError = false) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent: payload,
    isError,
  };
}

function jsonRpcSuccess(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

function jsonRpcError(id, code, message, data = undefined) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: {
      code,
      message,
      ...(data !== undefined ? { data } : {}),
    },
  };
}

async function processSingleJsonRpcMessage(msg, ctx) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return jsonRpcError(null, -32600, 'Invalid Request: expected JSON-RPC 2.0 object');
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;

  if (msg.jsonrpc !== '2.0') {
    return hasId
      ? jsonRpcError(msg.id, -32600, 'Invalid Request: jsonrpc version must be "2.0"')
      : jsonRpcError(null, -32600, 'Invalid Request: jsonrpc version must be "2.0"');
  }

  // JSON-RPC Notification (has method, no id) or client response acknowledgement (no method)
  if (!hasId) {
    return null; // Signals 202 Accepted (no response body item)
  }

  if (typeof msg.method !== 'string' || !msg.method) {
    return jsonRpcError(msg.id, -32600, 'Invalid Request: missing method string');
  }

  const { method, params = {} } = msg;

  if (method === 'initialize') {
    const requestedVersion =
      typeof params?.protocolVersion === 'string' ? params.protocolVersion.trim() : '';
    const negotiatedVersion = MCP_PROTOCOL_VERSIONS.includes(requestedVersion)
      ? requestedVersion
      : DEFAULT_MCP_PROTOCOL_VERSION;

    return jsonRpcSuccess(msg.id, {
      protocolVersion: negotiatedVersion,
      capabilities: {
        tools: {
          listChanged: false,
        },
      },
      serverInfo: MCP_SERVER_INFO,
      instructions: MCP_INSTRUCTIONS,
    });
  }

  if (method === 'ping') {
    return jsonRpcSuccess(msg.id, {});
  }

  if (method === 'tools/list') {
    return jsonRpcSuccess(msg.id, {
      tools: MCP_TOOLS,
    });
  }

  if (method === 'resources/list') {
    return jsonRpcSuccess(msg.id, { resources: [] });
  }

  if (method === 'resources/templates/list') {
    return jsonRpcSuccess(msg.id, { resourceTemplates: [] });
  }

  if (method === 'prompts/list') {
    return jsonRpcSuccess(msg.id, { prompts: [] });
  }

  if (method === 'tools/call') {
    if (!params || typeof params !== 'object' || typeof params.name !== 'string') {
      return jsonRpcError(
        msg.id,
        -32602,
        'Invalid params: tools/call requires a string "name" parameter'
      );
    }

    const toolName = params.name;
    const toolArgs =
      params.arguments === undefined || params.arguments === null ? {} : params.arguments;

    if (typeof toolArgs !== 'object' || Array.isArray(toolArgs)) {
      return jsonRpcError(
        msg.id,
        -32602,
        'Invalid params: "arguments" must be a JSON object when provided'
      );
    }

    try {
      if (toolName === 'x402_service_catalog') {
        const out = buildX402ServiceCatalog(toolArgs, ctx);
        return jsonRpcSuccess(msg.id, makeToolResult(out, false));
      }

      if (toolName === 'evm_selector_inspect_free') {
        const out = inspectEvmSelectorFree(toolArgs, ctx.knownSelectors, ctx.origin);
        return jsonRpcSuccess(msg.id, makeToolResult(out, false));
      }

      if (toolName === 'json_syntax_check_free') {
        if (typeof toolArgs.input !== 'string') {
          return jsonRpcSuccess(
            msg.id,
            makeToolResult(
              { error: 'Missing required string parameter "input".' },
              true
            )
          );
        }
        const out = checkJsonSyntaxFree(toolArgs, ctx.repairPreviewFn, ctx.origin);
        return jsonRpcSuccess(msg.id, makeToolResult(out, false));
      }

      if (Object.prototype.hasOwnProperty.call(BRIDGE_TOOL_ROUTES, toolName)) {
        const { isError, payload } = await executeX402BridgeTool(toolName, toolArgs, ctx);
        return jsonRpcSuccess(msg.id, makeToolResult(payload, isError));
      }
    } catch (err) {
      return jsonRpcSuccess(
        msg.id,
        makeToolResult(
          { error: err instanceof Error ? err.message : String(err) },
          true
        )
      );
    }

    return jsonRpcError(msg.id, -32602, `Unknown tool: "${toolName}"`);
  }

  return jsonRpcError(msg.id, -32601, `Method not found: "${method}"`);
}

export async function handleMcpRequest(request, ctx) {
  const { origin, config, defaults, corsHeaders } = ctx;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method === 'DELETE') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method === 'GET') {
    const accept = (request.headers.get('Accept') || '').toLowerCase();
    if (accept.includes('text/event-stream') && !accept.includes('application/json')) {
      return new Response(': mcp streamable http ready\n\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          ...corsHeaders,
        },
      });
    }

    const card = buildMcpDiscoveryCard(origin, config, defaults);
    return new Response(JSON.stringify(card, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'MCP-Protocol-Version': DEFAULT_MCP_PROTOCOL_VERSION,
        ...corsHeaders,
      },
    });
  }

  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({
        error: 'Method Not Allowed. Use POST or GET /mcp',
      }),
      {
        status: 405,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Allow: 'GET, POST, DELETE, OPTIONS',
          ...corsHeaders,
        },
      }
    );
  }

  let parsedBody;
  try {
    const rawText = await request.text();
    if (!rawText || !rawText.trim()) {
      throw new Error('Empty request body');
    }
    parsedBody = JSON.parse(rawText);
  } catch (err) {
    return new Response(
      JSON.stringify(
        jsonRpcError(null, -32700, `Parse error: ${err instanceof Error ? err.message : 'Invalid JSON'}`),
        null,
        2
      ),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...corsHeaders,
        },
      }
    );
  }

  // Batch JSON-RPC 2.0 handling
  if (Array.isArray(parsedBody)) {
    if (parsedBody.length === 0) {
      return new Response(
        JSON.stringify(
          jsonRpcError(null, -32600, 'Invalid Request: JSON-RPC batch array must not be empty'),
          null,
          2
        ),
        {
          status: 400,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...corsHeaders,
          },
        }
      );
    }

    const batchResponses = [];
    for (const item of parsedBody) {
      const resItem = await processSingleJsonRpcMessage(item, ctx);
      if (resItem !== null) {
        batchResponses.push(resItem);
      }
    }

    // Per MCP Streamable HTTP spec: batch of notifications only -> 202 Accepted with empty body
    if (batchResponses.length === 0) {
      return new Response(null, {
        status: 202,
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify(batchResponses, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'MCP-Protocol-Version': DEFAULT_MCP_PROTOCOL_VERSION,
        ...corsHeaders,
      },
    });
  }

  // Single JSON-RPC 2.0 message handling
  const singleResponse = await processSingleJsonRpcMessage(parsedBody, ctx);
  if (singleResponse === null) {
    return new Response(null, {
      status: 202,
      headers: corsHeaders,
    });
  }

  const negotiatedHeader =
    singleResponse?.result?.protocolVersion || DEFAULT_MCP_PROTOCOL_VERSION;

  return new Response(JSON.stringify(singleResponse, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'MCP-Protocol-Version': negotiatedHeader,
      ...corsHeaders,
    },
  });
}
