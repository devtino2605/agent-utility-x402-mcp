# Deploy & Directory Registration Runbook (v2.1.0)

**Service:** Agent Utility & Structured Web/JSON/Crypto Toolkit API + MCP Server (`v2.1.0`)  
**Live Base URL:** `https://agent-utility-x402.hoaicoder0503.workers.dev`  
**Live MCP Streamable HTTP Endpoint:** `https://agent-utility-x402.hoaicoder0503.workers.dev/mcp`  
**MCP Discovery Card:** `https://agent-utility-x402.hoaicoder0503.workers.dev/.well-known/mcp.json`  
**GitHub Repository:** `https://github.com/devtino2605/agent-utility-x402-mcp`  
**Payout Wallet (Base USDC, `eip155:8453`):** `0x5137c33a731194ed2447ab46869ee8077fef6246`  
**Contact Email:** `hoaicoder0503@gmail.com`  
**USDC Contract (Base):** `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`  
**Facilitator:** `https://api.cdp.coinbase.com/platform/v2/x402`  
**Hosting Cost:** $0/month on Cloudflare Workers Free Tier (100,000 req/day)

---

## 1. MCP Streamable HTTP Endpoint (`/mcp`) — 6 Tools

- **Free Instant MCP Tools (0 auth, $0.00):**
  1. `x402_service_catalog` — live catalog of all 6 Base USDC `x402` endpoints, pricing, network, wallet, and `PAYMENT-SIGNATURE` guide
  2. `evm_selector_inspect_free` — decodes standard 4-byte EVM selectors (`0xa9059cbb`, `0x095ea7b3`, EIP-3009, Uniswap, Aave, etc.) & inspects hex calldata word count
  3. `json_syntax_check_free` — checks JSON syntax validity, character offset, line/column, and previews deterministic `x402` auto-repairs
- **Paid-Gateway Bridge MCP Tools (`x402` v2 Base USDC):**
  4. `html_to_markdown_x402` (`$0.002`) — bridges `POST /v1/html-to-markdown`
  5. `csv_to_json_schema_x402` (`$0.002`) — bridges `POST /v1/csv-to-json-schema`
  6. `abi_encode_calldata_x402` (`$0.005`) — bridges `POST /v1/abi-encode-calldata`

---

## 2. Paid REST Endpoints (6 Pure-Compute, Zero-API-Key Routes)

| Method | Path | Price (Base USDC) | Atomic Units | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/v1/html-to-markdown` | `$0.002` | `2000` | Convert HTML or public URL into LLM-ready Markdown + links + metadata |
| `POST` | `/v1/json-validate-repair` | `$0.002` | `2000` | Repair malformed/truncated LLM JSON + validate JSON Schema |
| `GET` | `/v1/evm-decode` | `$0.005` | `5000` | Decode EVM calldata, 4-byte selectors & exact BigInt wei/gwei/ETH/USDC |
| `POST` | `/v1/abi-encode-calldata` | `$0.005` | `5000` | Pure-JS Keccak-256 + Solidity ABI calldata encoder + ERC-20 presets + EIP-712 digests |
| `POST` | `/v1/csv-to-json-schema` | `$0.002` | `2000` | Parse dirty CSV/TSV with type inference, Draft 2020-12 JSON Schema & column stats |
| `POST` | `/v1/structured-extract` | `$0.003` | `3000` | Deterministically extract JSON-LD, OpenGraph, tables, emails, URLs, dates, amounts & crypto addresses |

### Free Discovery & Utility Routes (`security: []`)
- `POST /mcp` & `GET /mcp` (MCP Streamable HTTP server — JSON-RPC 2.0 `2025-03-26` & `2024-11-05`)
- `GET /.well-known/mcp.json` & `GET /.well-known/mcp/server-card.json` (MCP server discovery card)
- `GET /favicon.ico` (16×16 32-bit RGBA binary ICO) & `GET /favicon.svg`
- `GET /openapi.json` (OpenAPI 3.1.0 with `info.x-guidance`, `info.contact.email`, structured `x-payment-info`, `responses.402`)
- `GET /.well-known/x402` & `GET /.well-known/x402.json` & `GET /` (x402 v2 Bazaar manifest)
- `GET /v1/sample` (live sample outputs for all 6 paid routes) & `GET /health`

---

## 3. Local Verification & Deploy

```bash
npm run check
npm test
npx wrangler deploy
```

---

## 4. MCP & x402 Directories to Register

1. **TensorBlock `awesome-mcp-servers`** (`https://github.com/TensorBlock/awesome-mcp-servers`) — open PR adding bullet to `docs/finance--crypto.md` (or `docs/developer-productivity--utilities.md`).
2. **Glama MCP Directory** (`https://glama.ai/mcp/servers`) — auto-verifies `glama.json` + live `https://agent-utility-x402.hoaicoder0503.workers.dev/mcp`.
3. **Smithery** (`https://smithery.ai/new`) — connect GitHub repo `devtino2605/agent-utility-x402-mcp` + remote Streamable HTTP URL.
4. **mcp.so** (`https://mcp.so/submit`) — submit GitHub repo + remote Streamable HTTP URL.
5. **x402scan** (`https://x402scan.com/resources/register`) — 0% cut, auto-probes `/openapi.json`, `/.well-known/x402`, `/favicon.ico`, and live `402` responses.
6. **PayAPI Market** (`https://payapi.market/list`) — 0% cut, `x402 verified` badge.
7. **Coinbase CDP Bazaar** (`https://api.cdp.coinbase.com/platform/v2/x402`) — auto-indexes settled `extensions.bazaar` routes.
