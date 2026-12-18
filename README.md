# Agent Utility x402 MCP Server (`agent-utility-x402-mcp`)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-devtino2605-agent-utility-x402-mcp-10e722a8/badge.svg)](https://www.tensorblock.co/mcp/servers/github-devtino2605-agent-utility-x402-mcp-10e722a8)

[![Version](https://img.shields.io/badge/version-2.1.0-0052FF)](https://agent-utility-x402.hoaicoder0503.workers.dev/health)
[![MCP Protocol](https://img.shields.io/badge/MCP-2025--03--26%20%7C%20Streamable%20HTTP-7C3AED)](https://agent-utility-x402.hoaicoder0503.workers.dev/.well-known/mcp.json)
[![x402 Protocol](https://img.shields.io/badge/x402-v2%20Base%20USDC-0052FF)](https://agent-utility-x402.hoaicoder0503.workers.dev/.well-known/x402)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20Edge-F38020)](https://agent-utility-x402.hoaicoder0503.workers.dev)
[![Zero Dependencies](https://img.shields.io/badge/runtime%20deps-0-10B981)](#architecture--guarantees)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E)](./LICENSE)

**Zero-dependency, pure-compute Streamable HTTP Model Context Protocol (MCP) Server & `x402` v2 Base USDC Micro-API** running on Cloudflare Workers.

Built for **Claude Desktop, Claude Code, Cursor, Windsurf, VS Code, Glama, Smithery**, and **autonomous `x402`-enabled AI agents** that need deterministic web extraction, malformed JSON repair, dirty CSV-to-JSON-Schema inference, and Ethereum/Base Keccak-256 ABI calldata & EIP-712 encoding with **zero API keys and zero signup**.

- **Live Streamable HTTP MCP Endpoint:** `https://agent-utility-x402.hoaicoder0503.workers.dev/mcp`
- **MCP Server Discovery Card:** `https://agent-utility-x402.hoaicoder0503.workers.dev/.well-known/mcp.json`
- **OpenAPI 3.1.0 Contract:** `https://agent-utility-x402.hoaicoder0503.workers.dev/openapi.json`
- **x402 v2 Bazaar Manifest:** `https://agent-utility-x402.hoaicoder0503.workers.dev/.well-known/x402`
- **Free Live Output Samples:** `https://agent-utility-x402.hoaicoder0503.workers.dev/v1/sample`

---

## Quick Connect (MCP Clients — Zero Auth, Zero API Keys)

### Cursor / Windsurf / VS Code (Native Streamable HTTP)

Add to `.cursor/mcp.json` or `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "agent-utility-x402": {
      "url": "https://agent-utility-x402.hoaicoder0503.workers.dev/mcp"
    }
  }
}
```

### Claude Code CLI

```bash
claude mcp add --transport http agent-utility-x402 https://agent-utility-x402.hoaicoder0503.workers.dev/mcp
```

### Claude Desktop (`claude_desktop_config.json` via `mcp-remote`)

```json
{
  "mcpServers": {
    "agent-utility-x402": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://agent-utility-x402.hoaicoder0503.workers.dev/mcp"
      ]
    }
  }
}
```

---

## MCP Tools (6 Total: 3 Free Instant + 3 `x402` Base USDC Bridge Tools)

Connecting to `/mcp`, calling `tools/list`, and executing the **3 free instant tools** require **no authentication, no API key, and no wallet**.

| Tool Name | Tier | Cost | Description |
| :--- | :--- | :--- | :--- |
| `x402_service_catalog` | **Free Instant** | `$0.00` | Live catalog of all 6 Base USDC `x402` v2 endpoints (`$0.002–$0.005`), Base network (`eip155:8453`), receiver wallet, and `PAYMENT-SIGNATURE` guide. |
| `evm_selector_inspect_free` | **Free Instant** | `$0.00` | Synchronously decodes 4-byte EVM selectors (`0xa9059cbb`, `0x095ea7b3`, `0x23b872dd`, EIP-3009 `0xe3ee160e`, Uniswap, Aave, WETH, ERC-721/1155) or computes Keccak-256 selectors from signatures, plus inspects calldata byte/word counts. |
| `json_syntax_check_free` | **Free Instant** | `$0.00` | Checks RFC 8259 JSON validity or pinpoints exact character offset, line/column, and detected auto-repairable LLM syntax errors (trailing commas, single quotes, unquoted keys, Python literals). |
| `html_to_markdown_x402` | **x402 Bridge** | `$0.002` USDC | Converts raw HTML or a public URL into clean LLM-ready Markdown + extracted links + page metadata (`POST /v1/html-to-markdown`). |
| `csv_to_json_schema_x402` | **x402 Bridge** | `$0.002` USDC | Parses messy CSV/TSV/semicolon/pipe text (BOM, quoted multiline cells) into typed JSON rows, Draft 2020-12 JSON Schema, and column stats (`POST /v1/csv-to-json-schema`). |
| `abi_encode_calldata_x402` | **x402 Bridge** | `$0.005` USDC | Pure-JS Ethereum Keccak-256 + Solidity ABI calldata encoder, ERC-20/ERC-721/WETH presets, and EIP-712 `domainSeparator`/`structHash`/`digest` hasher (`POST /v1/abi-encode-calldata`). |

> **How the 3 `*_x402` Bridge Tools work:**
> - **Omit `payment_signature`:** Returns a clean, structured MCP response (`status: "payment_required"`) containing exact `x402` v2 payment parameters (`amount`, Base USDC `asset`, `payTo`, HTTP URL, and base64 `PAYMENT-REQUIRED` challenge) at zero cost.
> - **Include `payment_signature`:** Verifies the base64 EIP-3009 Base USDC authorization via the Coinbase CDP `x402` facilitator, executes the deterministic workload, settles **only on 2xx success**, and returns both the result and onchain settlement receipt.

---

## Direct `x402` v2 Base USDC REST API (6 Paid Endpoints)

Autonomous agents using [`@x402/fetch`](https://x402.org), `@x402/axios`, AgentCash, or Coinbase AgentKit can call all 6 HTTP endpoints directly on **Base Mainnet (`eip155:8453`)**:

- **USDC Asset (Base):** `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`
- **Receiver (`payTo`):** `0x5137c33a731194ed2447ab46869ee8077fef6246`
- **Facilitator:** `https://api.cdp.coinbase.com/platform/v2/x402`

| Method | Endpoint | Price (USDC) | Atomic Units | Capability |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/v1/html-to-markdown` | `$0.002` | `2000` | HTML or public URL to clean LLM Markdown, links & metadata |
| `POST` | `/v1/json-validate-repair` | `$0.002` | `2000` | Token-aware repair of broken/truncated LLM JSON + JSON Schema validator |
| `GET` | `/v1/evm-decode` | `$0.005` | `5000` | Decode EVM transaction calldata, 4-byte selectors & exact BigInt wei/gwei/ETH/USDC |
| `POST` | `/v1/abi-encode-calldata` | `$0.005` | `5000` | Encode Solidity ABI calldata, dynamic arrays/strings, ERC-20 presets & EIP-712 digests |
| `POST` | `/v1/csv-to-json-schema` | `$0.002` | `2000` | Dirty CSV/TSV parser with type inference, Draft 2020-12 JSON Schema & column stats |
| `POST` | `/v1/structured-extract` | `$0.003` | `3000` | Deterministic JSON-LD, OpenGraph, HTML tables, emails, URLs, dates, amounts & EVM/Solana address extraction |

### Test MCP JSON-RPC via `curl`

```bash
# 1. Initialize Streamable HTTP MCP session
curl -s -X POST https://agent-utility-x402.hoaicoder0503.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl","version":"1.0"}}}'

# 2. Call a free instant tool (evm_selector_inspect_free)
curl -s -X POST https://agent-utility-x402.hoaicoder0503.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"evm_selector_inspect_free","arguments":{"hex":"0xa9059cbb0000000000000000000000005137c33a731194ed2447ab46869ee8077fef624600000000000000000000000000000000000000000000000000000000000f4240"}}}'
```

---

## Architecture & Guarantees

- **Zero Runtime Dependencies:** Pure Web Standards ESM (`src/index.js`, `src/mcp.js`, `src/abi-encode.js`, `src/csv-schema.js`, `src/structured-extract.js`, `src/openapi.js`, `src/favicon.js`). Cold starts in `<5ms` on Cloudflare's global edge.
- **Fair Settlement Guarantee:** `x402` payments are verified before computation and **settled only on `2xx` responses**. Invalid inputs (`400`/`422`), SSRF-blocked private hosts, or upstream failures (`502`) are **never** charged.
- **Standards-Compliant MCP Streamable HTTP:** Supports `protocolVersion` `"2025-03-26"` and `"2024-11-05"`, JSON-RPC 2.0 single & batch requests, `202 Accepted` notification handling, SSE probe compatibility on `GET /mcp`, full browser CORS headers, and `/.well-known/mcp.json`.

---

## Local Development & Self-Hosting

```bash
git clone https://github.com/devtino2605/agent-utility-x402-mcp.git
cd agent-utility-x402-mcp

# Syntax verification & 30-test unit suite (Node 18+ built-in test runner, zero install needed!)
npm run check
npm test

# Run locally or deploy to Cloudflare Workers
npx wrangler dev
npx wrangler deploy
```

## License

MIT © [devtino2605](https://github.com/devtino2605)
