import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  DEFAULTS,
  ROUTES,
  decodeBase64Json,
  encodeBase64Json,
  htmlToMarkdown,
  repairAndValidateJson,
  decodeEvmQuery,
  encodeAbiCalldata,
  computeSelector,
  keccak256Utf8,
  parseCsvToJsonSchema,
  extractStructuredData,
} from '../src/index.js';

const ORIGIN = 'https://agent-utility-x402.hoaicoder0503.workers.dev';
const PAYER = '0x742d35cc6634c0532925a3b844bc454e4438f44e';

function makeValidPaymentHeader(amount, resourceUrl) {
  return encodeBase64Json({
    x402Version: 2,
    resource: {
      url: resourceUrl,
      description: 'Test resource',
      mimeType: 'application/json',
    },
    accepted: {
      scheme: 'exact',
      network: DEFAULTS.NETWORK,
      amount,
      asset: DEFAULTS.USDC_ASSET,
      payTo: DEFAULTS.PAY_TO,
      maxTimeoutSeconds: 300,
      extra: { name: 'USD Coin', version: '2' },
    },
    payload: {
      signature: '0x' + 'ab'.repeat(65),
      authorization: {
        from: PAYER,
        to: DEFAULTS.PAY_TO,
        value: amount,
        validAfter: '0',
        validBefore: '1999999999',
        nonce: '0x' + '11'.repeat(32),
      },
    },
  });
}

function createMockFacilitator({
  verifyValid = true,
  settleSuccess = true,
  rejectVerboseFirst = false,
  upstreamHtml = null,
} = {}) {
  const calls = [];
  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url: u, method: init.method || 'GET', body });

    if (u.endsWith('/verify')) {
      if (rejectVerboseFirst && body?.paymentPayload?.resource) {
        return new Response(
          JSON.stringify({ error: 'x402V2PaymentPayload strict schema' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify(
          verifyValid
            ? { isValid: true, payer: PAYER }
            : { isValid: false, invalidReason: 'Insufficient USDC balance' }
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (u.endsWith('/settle')) {
      return new Response(
        JSON.stringify(
          settleSuccess
            ? {
                success: true,
                transaction: '0x' + 'cd'.repeat(32),
                network: DEFAULTS.NETWORK,
                payer: PAYER,
              }
            : { success: false, errorReason: 'Settlement reverted' }
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (upstreamHtml !== null) {
      return new Response(upstreamHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    return new Response('Not Found', { status: 404 });
  };

  return { mockFetch, calls };
}

// ---------------------------------------------------------------------------
// 1. Free Discovery, Favicon, OpenAPI 3.1.0 & Utility Routes
// ---------------------------------------------------------------------------

test('GET /, GET /.well-known/x402, and GET /.well-known/x402.json return 6-endpoint Bazaar manifest', async () => {
  for (const path of ['/', '/.well-known/x402', '/.well-known/x402.json']) {
    const res = await worker.fetch(new Request(`${ORIGIN}${path}`));
    assert.equal(res.status, 200, `${path} should return 200`);
    const json = await res.json();
    assert.equal(json.x402Version, 2);
    assert.equal(json.version, '2.1.0');
    assert.equal(json.mcp, `${ORIGIN}/mcp`);
    assert.equal(json.mcpDiscovery, `${ORIGIN}/.well-known/mcp.json`);
    assert.equal(json.network, 'eip155:8453');
    assert.equal(json.payTo, '0x5137c33a731194ed2447ab46869ee8077fef6246');
    assert.equal(json.asset, '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913');
    assert.equal(json.facilitator, 'https://api.cdp.coinbase.com/platform/v2/x402');
    assert.equal(json.openapi, `${ORIGIN}/openapi.json`);
    assert.equal(json.favicon, `${ORIGIN}/favicon.ico`);
    assert.equal(json.contact.email, 'hoaicoder0503@gmail.com');
    assert.equal(json.endpoints.length, 6);
    for (const ep of json.endpoints) {
      assert.ok(ep.extensions?.bazaar?.info);
      assert.ok(ep.extensions?.bazaar?.schema);
      assert.equal(ep.accepts[0].scheme, 'exact');
    }
  }
});

test('GET /favicon.ico returns valid 16x16 32-bit RGBA binary ICO and GET /favicon.svg returns SVG', async () => {
  const icoRes = await worker.fetch(new Request(`${ORIGIN}/favicon.ico`));
  assert.equal(icoRes.status, 200);
  assert.equal(icoRes.headers.get('Content-Type'), 'image/x-icon');
  const bytes = new Uint8Array(await icoRes.arrayBuffer());
  assert.ok(bytes.length > 1000, 'ICO should contain full 16x16 RGBA bitmap');
  // ICONDIR header: 00 00 01 00 01 00
  assert.deepEqual(Array.from(bytes.slice(0, 6)), [0, 0, 1, 0, 1, 0]);
  assert.equal(bytes[6], 16, 'width should be 16');
  assert.equal(bytes[7], 16, 'height should be 16');

  const svgRes = await worker.fetch(new Request(`${ORIGIN}/favicon.svg`));
  assert.equal(svgRes.status, 200);
  assert.ok(svgRes.headers.get('Content-Type').includes('image/svg+xml'));
  const svgText = await svgRes.text();
  assert.ok(svgText.includes('<svg') && svgText.includes('</svg>'));
});

test('GET /openapi.json returns OpenAPI 3.1.0 matching x402scan spec.md', async () => {
  const res = await worker.fetch(new Request(`${ORIGIN}/openapi.json`));
  assert.equal(res.status, 200);
  const spec = await res.json();

  assert.equal(spec.openapi, '3.1.0');
  assert.equal(spec.info.version, '2.1.0');
  assert.equal(spec.info.contact.email, 'hoaicoder0503@gmail.com');
  assert.ok(
    typeof spec.info['x-guidance'] === 'string' && spec.info['x-guidance'].length > 100,
    'info.x-guidance must be populated'
  );
  assert.equal(spec.servers[0].url, ORIGIN);

  // Free routes must declare security: [] so x402scan marks them public and skips probing
  for (const freePath of [
    '/',
    '/.well-known/x402',
    '/.well-known/x402.json',
    '/openapi.json',
    '/health',
    '/v1/sample',
    '/favicon.ico',
    '/.well-known/mcp.json',
    '/mcp',
  ]) {
    assert.deepEqual(
      spec.paths[freePath]?.get?.security,
      [],
      `Free route ${freePath} must declare security: []`
    );
  }

  assert.deepEqual(
    spec.paths['/mcp']?.post?.security,
    [],
    'POST /mcp must declare security: [] so x402scan treats it as public'
  );

  // All 6 paid routes must declare structured x-payment-info + responses.402
  const expectedPrices = {
    '/v1/html-to-markdown': { method: 'post', amount: '0.002' },
    '/v1/json-validate-repair': { method: 'post', amount: '0.002' },
    '/v1/evm-decode': { method: 'get', amount: '0.005' },
    '/v1/abi-encode-calldata': { method: 'post', amount: '0.005' },
    '/v1/csv-to-json-schema': { method: 'post', amount: '0.002' },
    '/v1/structured-extract': { method: 'post', amount: '0.003' },
  };

  for (const [path, exp] of Object.entries(expectedPrices)) {
    const op = spec.paths[path]?.[exp.method];
    assert.ok(op, `OpenAPI spec must include ${exp.method.toUpperCase()} ${path}`);
    assert.deepEqual(op['x-payment-info'], {
      price: { mode: 'fixed', currency: 'USD', amount: exp.amount },
      protocols: [{ x402: {} }],
    });
    assert.ok(op.responses['402'], `${path} must document responses.402`);
    assert.ok(op.responses['402'].headers['PAYMENT-REQUIRED']);
    assert.ok(op.responses['200'], `${path} must document responses.200`);
  }
});

test('GET /health, GET /v1/sample (all 6 endpoints), and OPTIONS CORS work without payment', async () => {
  const healthRes = await worker.fetch(new Request(`${ORIGIN}/health`));
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.version, '2.1.0');
  assert.equal(health.mcp.endpoint, `${ORIGIN}/mcp`);
  assert.equal(health.mcp.toolsCount, 6);
  assert.equal(health.endpointsCount, 6);

  const sampleRes = await worker.fetch(new Request(`${ORIGIN}/v1/sample`));
  assert.equal(sampleRes.status, 200);
  const sample = await sampleRes.json();
  assert.equal(Object.keys(sample.samples).length, 6);
  assert.ok(sample.samples['/v1/html-to-markdown'].markdown.includes('# x402 Agent Toolkit'));
  assert.equal(sample.samples['/v1/json-validate-repair'].valid, true);
  assert.equal(sample.samples['/v1/evm-decode'].calldata.name, 'transfer');
  assert.equal(sample.samples['/v1/abi-encode-calldata'].selector, '0xa9059cbb');
  assert.equal(sample.samples['/v1/csv-to-json-schema'].rowCount, 2);
  assert.equal(sample.samples['/v1/structured-extract'].counts.emails, 1);

  const optRes = await worker.fetch(
    new Request(`${ORIGIN}/v1/abi-encode-calldata`, { method: 'OPTIONS' })
  );
  assert.equal(optRes.status, 204);
  assert.ok(
    optRes.headers.get('Access-Control-Expose-Headers').includes('PAYMENT-REQUIRED')
  );
});

// ---------------------------------------------------------------------------
// 2. HTTP 402 Payment Required & x402 v2 Header Verification (All 6 Routes)
// ---------------------------------------------------------------------------

test('All 6 paid endpoints return spec-compliant 402 + base64 PAYMENT-REQUIRED header before input validation', async () => {
  const cases = [
    { path: '/v1/html-to-markdown', method: 'POST', amount: '2000' },
    { path: '/v1/json-validate-repair', method: 'POST', amount: '2000' },
    { path: '/v1/evm-decode', method: 'GET', amount: '5000' },
    { path: '/v1/abi-encode-calldata', method: 'POST', amount: '5000' },
    { path: '/v1/csv-to-json-schema', method: 'POST', amount: '2000' },
    { path: '/v1/structured-extract', method: 'POST', amount: '3000' },
  ];

  assert.equal(Object.keys(ROUTES).length, 6);

  for (const c of cases) {
    // Bare unpaid probe (no body / no query params) MUST still return 402, never 400
    const req = new Request(`${ORIGIN}${c.path}`, { method: c.method });
    const res = await worker.fetch(req);
    assert.equal(res.status, 402, `${c.path} should return 402`);

    const header = res.headers.get('PAYMENT-REQUIRED');
    assert.ok(header, `${c.path} must include PAYMENT-REQUIRED header`);

    const decoded = decodeBase64Json(header);
    const body = await res.json();
    assert.deepEqual(decoded, body);

    assert.equal(decoded.x402Version, 2);
    assert.equal(decoded.resource.url, `${ORIGIN}${c.path}`);
    assert.equal(decoded.resource.mimeType, 'application/json');
    assert.equal(decoded.accepts.length, 1);

    const reqObj = decoded.accepts[0];
    assert.equal(reqObj.scheme, 'exact');
    assert.equal(reqObj.network, 'eip155:8453');
    assert.equal(reqObj.amount, c.amount);
    assert.equal(reqObj.asset, '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913');
    assert.equal(reqObj.payTo, '0x5137c33a731194ed2447ab46869ee8077fef6246');
    assert.deepEqual(reqObj.extra, { name: 'USD Coin', version: '2' });

    assert.equal(decoded.extensions.bazaar.info.input.type, 'http');
    assert.equal(decoded.extensions.bazaar.info.input.method, c.method);
    assert.equal(decoded.extensions.bazaar.info.output.type, 'json');
    assert.equal(
      decoded.extensions.bazaar.schema.$schema,
      'https://json-schema.org/draft/2020-12/schema'
    );
  }
});

// ---------------------------------------------------------------------------
// 3. Paid Endpoint 1: POST /v1/html-to-markdown
// ---------------------------------------------------------------------------

test('POST /v1/html-to-markdown converts HTML to clean Markdown, links & metadata after verify+settle', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/html-to-markdown`;
  const html = `<!doctype html>
    <html lang="en">
      <head>
        <title>Base x402 Guide</title>
        <meta name="description" content="Micropayments for AI agents." />
        <link rel="canonical" href="https://example.com/x402" />
        <script>alert('strip me')</script>
      </head>
      <body>
        <h1>Agent Payments</h1>
        <p>Pay with <strong>Base USDC</strong> via <a href="/docs">Docs</a>.</p>
        <pre><code class="language-js">const x = 402;</code></pre>
      </body>
    </html>`;

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('2000', resourceUrl),
      },
      body: JSON.stringify({ html, url: 'https://example.com/page' }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 200);
  const payResp = decodeBase64Json(res.headers.get('PAYMENT-RESPONSE'));
  assert.equal(payResp.success, true);
  assert.equal(calls.length, 2);
  const data = await res.json();
  assert.ok(data.markdown.includes('# Agent Payments'));
  assert.ok(data.markdown.includes('[Docs](https://example.com/docs)'));
  assert.ok(!data.markdown.includes('strip me'));
  assert.equal(data.metadata.title, 'Base x402 Guide');
});

test('POST /v1/html-to-markdown blocks private SSRF hosts and does NOT settle payment', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/html-to-markdown`;

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('2000', resourceUrl),
      },
      body: JSON.stringify({ url: 'http://127.0.0.1:8080/secret' }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 400);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/verify'));
});

// ---------------------------------------------------------------------------
// 4. Paid Endpoint 2: POST /v1/json-validate-repair
// ---------------------------------------------------------------------------

test('POST /v1/json-validate-repair repairs LLM-mangled JSON and handles CDP 400 lean retry', async () => {
  const { mockFetch, calls } = createMockFacilitator({ rejectVerboseFirst: true });
  const resourceUrl = `${ORIGIN}/v1/json-validate-repair`;

  const broken = `\`\`\`json
  {
    // comment from LLM
    name: 'Agent-01',
    enabled: True,
    score: 95,
    tags: ['x402', 'base',],
  `;

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('2000', resourceUrl),
      },
      body: JSON.stringify({
        input: broken,
        schema: {
          type: 'object',
          required: ['name', 'enabled', 'score'],
          properties: {
            name: { type: 'string' },
            enabled: { type: 'boolean' },
            score: { type: 'integer', minimum: 0, maximum: 100 },
          },
        },
      }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 3); // 2 verify (verbose -> lean) + 1 settle
  const data = await res.json();
  assert.equal(data.repaired, true);
  assert.equal(data.valid, true);
  assert.equal(data.data.name, 'Agent-01');
  assert.equal(data.data.enabled, true);
});

// ---------------------------------------------------------------------------
// 5. Paid Endpoint 3: GET /v1/evm-decode
// ---------------------------------------------------------------------------

test('GET /v1/evm-decode decodes ERC-20 transfer calldata and exact BigInt units', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const calldata =
    '0xa9059cbb' +
    '0000000000000000000000005137c33a731194ed2447ab46869ee8077fef6246' +
    '00000000000000000000000000000000000000000000000000000000000f4240';
  const reqUrl = `${ORIGIN}/v1/evm-decode?calldata=${calldata}&wei=1500000000000000000&usdc=5000`;

  const res = await worker.fetch(
    new Request(reqUrl, {
      method: 'GET',
      headers: {
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('5000', `${ORIGIN}/v1/evm-decode`),
      },
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  const data = await res.json();
  assert.equal(data.calldata.selector, '0xa9059cbb');
  assert.equal(data.calldata.args[1].value, '1000000');
  assert.equal(data.units.eth, '1.5');
  assert.equal(data.units.usdcDecimal, '0.005');
});

// ---------------------------------------------------------------------------
// 6. Paid Endpoint 4: POST /v1/abi-encode-calldata (Keccak-256 + ABI + EIP-712)
// ---------------------------------------------------------------------------

test('Keccak-256 & computeSelector match official Ethereum test vectors', () => {
  // Official Ethereum Keccak-256("")
  assert.equal(
    keccak256Utf8(''),
    '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'
  );
  assert.equal(computeSelector('transfer(address,uint256)'), '0xa9059cbb');
  assert.equal(computeSelector('approve(address,uint256)'), '0x095ea7b3');
  assert.equal(computeSelector('balanceOf(address)'), '0x70a08231');
  assert.equal(
    computeSelector(
      'transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,uint8,bytes32,bytes32)'
    ),
    '0xe3ee160e'
  );
});

test('POST /v1/abi-encode-calldata encodes ERC-20, dynamic types, and EIP-712 digests after verify+settle', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/abi-encode-calldata`;

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('5000', resourceUrl),
      },
      body: JSON.stringify({
        preset: 'erc20_transfer',
        params: {
          to: '0x5137c33a731194ed2447ab46869ee8077fef6246',
          amount: '1000000',
        },
        eip712: {
          domain: {
            name: 'USD Coin',
            version: '2',
            chainId: 8453,
            verifyingContract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
          },
          primaryType: 'TransferWithAuthorization',
          types: {
            TransferWithAuthorization: [
              { name: 'from', type: 'address' },
              { name: 'to', type: 'address' },
              { name: 'value', type: 'uint256' },
              { name: 'validAfter', type: 'uint256' },
              { name: 'validBefore', type: 'uint256' },
              { name: 'nonce', type: 'bytes32' },
            ],
          },
          message: {
            from: PAYER,
            to: '0x5137c33a731194ed2447ab46869ee8077fef6246',
            value: '5000',
            validAfter: '0',
            validBefore: '1999999999',
            nonce: '0x' + '11'.repeat(32),
          },
        },
      }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  const data = await res.json();

  assert.equal(data.selector, '0xa9059cbb');
  assert.equal(data.byteLength, 68);
  assert.equal(
    data.calldata,
    '0xa9059cbb' +
      '0000000000000000000000005137c33a731194ed2447ab46869ee8077fef6246' +
      '00000000000000000000000000000000000000000000000000000000000f4240'
  );

  // Round-trip verification with evm-decode
  const decoded = decodeEvmQuery({ calldata: data.calldata });
  assert.equal(decoded.calldata.name, 'transfer');
  assert.equal(decoded.calldata.args[0].value, '0x5137c33a731194ed2447ab46869ee8077fef6246');
  assert.equal(decoded.calldata.args[1].value, '1000000');

  // EIP-712 hashes are 32-byte 0x hex strings
  assert.match(data.eip712.domainSeparator, /^0x[0-9a-f]{64}$/);
  assert.match(data.eip712.structHash, /^0x[0-9a-f]{64}$/);
  assert.match(data.eip712.digest, /^0x[0-9a-f]{64}$/);
});

test('encodeAbiCalldata round-trips dynamic string & bool and rejects bad address without settling', async () => {
  const encoded = encodeAbiCalldata({
    signature: 'setNote(string,bool)',
    args: ['hello x402', true],
  });
  const decoded = decodeEvmQuery({
    calldata: encoded.calldata,
    signature: 'setNote(string,bool)',
  });
  assert.equal(decoded.calldata.args[0].value, 'hello x402');
  assert.equal(decoded.calldata.args[1].value, true);

  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/abi-encode-calldata`;
  const badRes = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('5000', resourceUrl),
      },
      body: JSON.stringify({
        signature: 'transfer(address,uint256)',
        args: ['not-an-address', '100'],
      }),
    }),
    { __FETCH__: mockFetch }
  );
  assert.equal(badRes.status, 400);
  assert.equal(calls.length, 1, 'Must never settle on 400 invalid input');
});

// ---------------------------------------------------------------------------
// 7. Paid Endpoint 5: POST /v1/csv-to-json-schema
// ---------------------------------------------------------------------------

test('POST /v1/csv-to-json-schema parses dirty CSV with BOM, nulls, types, JSON Schema & stats', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/csv-to-json-schema`;
  const dirtyCsv =
    '\uFEFFUser ID,Full Name,Email Address,Score,Active,Signup Date\n' +
    '1,"Alice, Jr.",alice@example.com,98.5,true,2026-12-01\n' +
    '2,Bob,bob@example.com,87,false,2026-12-10\n' +
    '3,Charlie,N/A,92.5,true,2026-12-17\n';

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('2000', resourceUrl),
      },
      body: JSON.stringify({ csv: dirtyCsv, normalizeHeaders: true }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  const data = await res.json();

  assert.equal(data.delimiter, ',');
  assert.equal(data.rowCount, 3);
  assert.deepEqual(data.headers, [
    'user_id',
    'full_name',
    'email_address',
    'score',
    'active',
    'signup_date',
  ]);
  assert.equal(data.rows[0].full_name, 'Alice, Jr.');
  assert.equal(data.rows[0].score, 98.5);
  assert.equal(data.rows[2].email_address, null);

  // Schema checks
  assert.equal(data.jsonSchema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(data.jsonSchema.items.properties.user_id.type, 'integer');
  assert.equal(data.jsonSchema.items.properties.score.type, 'number');
  assert.equal(data.jsonSchema.items.properties.active.type, 'boolean');
  assert.deepEqual(data.jsonSchema.items.properties.email_address.type, ['string', 'null']);
  assert.equal(data.jsonSchema.items.properties.email_address.format, 'email');
  assert.equal(data.jsonSchema.items.properties.signup_date.format, 'date-time');

  // Stats checks
  assert.equal(data.stats.score.min, 87);
  assert.equal(data.stats.score.max, 98.5);
  assert.equal(data.stats.email_address.nullCount, 1);
});

test('parseCsvToJsonSchema auto-detects TSV and semicolon delimiters', () => {
  const tsv = parseCsvToJsonSchema({ csv: 'a\tb\tc\n1\t2.5\ttrue\n3\t4.5\tfalse' });
  assert.equal(tsv.delimiter, '\t');
  assert.equal(tsv.rows[1].b, 4.5);

  const semi = parseCsvToJsonSchema({ csv: 'x;y\n10;https://example.com\n20;https://base.org' });
  assert.equal(semi.delimiter, ';');
  assert.equal(semi.jsonSchema.items.properties.y.format, 'uri');
});

// ---------------------------------------------------------------------------
// 8. Paid Endpoint 6: POST /v1/structured-extract
// ---------------------------------------------------------------------------

test('POST /v1/structured-extract deterministically extracts JSON-LD, meta, tables, entities & crypto addresses', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/structured-extract`;

  const html = `<!doctype html>
  <html>
    <head>
      <title>Acme Invoice #402</title>
      <meta name="description" content="Quarterly x402 settlement invoice" />
      <meta property="og:title" content="Acme x402 Invoice" />
      <meta name="twitter:card" content="summary" />
      <link rel="canonical" href="https://acme.example.com/inv/402" />
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Invoice","totalPaymentDue":"250.00 USD"}
      </script>
    </head>
    <body>
      <p>Email billing@acme.example.com or call +1 (415) 555-0199 before Dec 31, 2026 (2026-12-31).</p>
      <p>Amount: $250.00 (250 USDC) to 0x5137c33a731194ed2447ab46869ee8077fef6246 or Solana: 9m4izwZ6ma5xPmhMG2Xbfqt7xaSBSB3jYD5b28c5JRax.</p>
      <a href="/pay">Pay Portal</a>
      <table>
        <tr><th>Item</th><th>Price</th></tr>
        <tr><td>x402 API Calls</td><td>$250.00</td></tr>
      </table>
    </body>
  </html>`;

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('3000', resourceUrl),
      },
      body: JSON.stringify({ html, url: 'https://acme.example.com/inv/402' }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  const data = await res.json();

  assert.equal(data.meta.title, 'Acme Invoice #402');
  assert.equal(data.meta.openGraph.title, 'Acme x402 Invoice');
  assert.equal(data.meta.twitter.card, 'summary');
  assert.equal(data.jsonLd.length, 1);
  assert.equal(data.jsonLd[0]['@type'], 'Invoice');
  assert.equal(data.tables.length, 1);
  assert.equal(data.tables[0].rows[0].Item, 'x402 API Calls');
  assert.deepEqual(data.emails, ['billing@acme.example.com']);
  assert.ok(data.urls.includes('https://acme.example.com/pay'));
  assert.ok(data.dates.includes('2026-12-31'));
  assert.ok(data.amounts.some((a) => a.currency === 'USD' && a.value === 250));
  assert.ok(data.amounts.some((a) => a.currency === 'USDC' && a.value === 250));
  assert.deepEqual(data.cryptoAddresses.evm, [
    '0x5137c33a731194ed2447ab46869ee8077fef6246',
  ]);
  assert.deepEqual(data.cryptoAddresses.solana, [
    '9m4izwZ6ma5xPmhMG2Xbfqt7xaSBSB3jYD5b28c5JRax',
  ]);
  assert.ok(data.phones.length === 1);
});

test('POST /v1/structured-extract blocks private SSRF URLs without settling payment', async () => {
  const { mockFetch, calls } = createMockFacilitator();
  const resourceUrl = `${ORIGIN}/v1/structured-extract`;

  const res = await worker.fetch(
    new Request(resourceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('3000', resourceUrl),
      },
      body: JSON.stringify({ url: 'http://169.254.169.254/latest/meta-data/' }),
    }),
    { __FETCH__: mockFetch }
  );

  assert.equal(res.status, 400);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/verify'));
});

// ---------------------------------------------------------------------------
// 9. Security, Error Handling & Method Enforcement
// ---------------------------------------------------------------------------

test('Invalid payment returns 402 and never settles; failed settle returns 402', async () => {
  const { mockFetch: badVerifyFetch, calls: badCalls } = createMockFacilitator({
    verifyValid: false,
  });
  const resourceUrl = `${ORIGIN}/v1/evm-decode`;

  const res1 = await worker.fetch(
    new Request(`${resourceUrl}?wei=1000`, {
      method: 'GET',
      headers: {
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('5000', resourceUrl),
      },
    }),
    { __FETCH__: badVerifyFetch }
  );

  assert.equal(res1.status, 402);
  assert.equal(badCalls.length, 1);
  const body1 = await res1.json();
  assert.equal(body1.error, 'Insufficient USDC balance');

  // Failed settle
  const { mockFetch: badSettleFetch, calls: settleCalls } = createMockFacilitator({
    verifyValid: true,
    settleSuccess: false,
  });
  const res2 = await worker.fetch(
    new Request(`${resourceUrl}?wei=1000`, {
      method: 'GET',
      headers: {
        'PAYMENT-SIGNATURE': makeValidPaymentHeader('5000', resourceUrl),
      },
    }),
    { __FETCH__: badSettleFetch }
  );
  assert.equal(res2.status, 402);
  assert.equal(settleCalls.length, 2);
  const body2 = await res2.json();
  assert.equal(body2.error, 'Settlement reverted');
});

test('Wrong HTTP method returns 405 and pure helpers throw cleanly on empty input', async () => {
  const res = await worker.fetch(new Request(`${ORIGIN}/v1/csv-to-json-schema`, { method: 'GET' }));
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('Allow'), 'POST, OPTIONS');

  assert.throws(() => htmlToMarkdown('   '), /non-empty string/);
  assert.throws(() => repairAndValidateJson(''), /non-empty string/);
  assert.throws(() => extractStructuredData({}), /Provide non-empty/);
});

// ---------------------------------------------------------------------------
// 10. MCP Streamable HTTP Server (/mcp & /.well-known/mcp.json) — v2.1.0
// ---------------------------------------------------------------------------

async function callMcpJsonRpc(payload, env = {}, extraHeaders = {}) {
  const res = await worker.fetch(
    new Request(`${ORIGIN}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...extraHeaders,
      },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    }),
    env
  );
  return res;
}

test('GET /.well-known/mcp.json and /.well-known/mcp/server-card.json return MCP server discovery card', async () => {
  for (const path of ['/.well-known/mcp.json', '/.well-known/mcp/server-card.json']) {
    const res = await worker.fetch(new Request(`${ORIGIN}${path}`));
    assert.equal(res.status, 200);
    const card = await res.json();
    assert.equal(card.name, 'agent-utility-x402-mcp');
    assert.equal(card.version, '2.1.0');
    assert.equal(card.transport.type, 'streamable-http');
    assert.equal(card.transport.url, `${ORIGIN}/mcp`);
    assert.deepEqual(card.protocolVersions, ['2025-03-26', '2024-11-05']);
    assert.equal(card.authentication.type, 'none');
    assert.equal(card.authentication.x402.payTo, DEFAULTS.PAY_TO);
    assert.equal(card.tools.length, 6);
  }
});

test('GET /mcp supports both JSON discovery metadata and SSE probe stream, plus OPTIONS/DELETE CORS', async () => {
  // Default GET /mcp -> 200 JSON card
  const jsonRes = await worker.fetch(new Request(`${ORIGIN}/mcp`));
  assert.equal(jsonRes.status, 200);
  assert.ok(jsonRes.headers.get('Content-Type').includes('application/json'));
  assert.equal(jsonRes.headers.get('MCP-Protocol-Version'), '2025-03-26');
  const card = await jsonRes.json();
  assert.equal(card.name, 'agent-utility-x402-mcp');
  assert.equal(card.tools.length, 6);

  // Explicit SSE probe (Accept: text/event-stream) -> 200 text/event-stream
  const sseRes = await worker.fetch(
    new Request(`${ORIGIN}/mcp`, {
      method: 'GET',
      headers: { Accept: 'text/event-stream' },
    })
  );
  assert.equal(sseRes.status, 200);
  assert.ok(sseRes.headers.get('Content-Type').includes('text/event-stream'));
  const sseText = await sseRes.text();
  assert.ok(sseText.includes(': mcp streamable http ready'));

  // OPTIONS & DELETE /mcp -> 204 with MCP CORS headers
  const optRes = await worker.fetch(new Request(`${ORIGIN}/mcp`, { method: 'OPTIONS' }));
  assert.equal(optRes.status, 204);
  assert.ok(optRes.headers.get('Access-Control-Allow-Headers').includes('Mcp-Session-Id'));
  assert.ok(optRes.headers.get('Access-Control-Expose-Headers').includes('MCP-Protocol-Version'));

  const delRes = await worker.fetch(new Request(`${ORIGIN}/mcp`, { method: 'DELETE' }));
  assert.equal(delRes.status, 204);
});

test('POST /mcp initialize negotiates protocolVersion 2025-03-26 and 2024-11-05', async () => {
  for (const version of ['2025-03-26', '2024-11-05']) {
    const res = await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: version,
        capabilities: {},
        clientInfo: { name: 'claude-desktop', version: '1.0.0' },
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('MCP-Protocol-Version'), version);
    const body = await res.json();
    assert.equal(body.jsonrpc, '2.0');
    assert.equal(body.id, 1);
    assert.equal(body.result.protocolVersion, version);
    assert.deepEqual(body.result.capabilities, { tools: { listChanged: false } });
    assert.deepEqual(body.result.serverInfo, {
      name: 'agent-utility-x402-mcp',
      version: '2.1.0',
    });
    assert.ok(body.result.instructions.includes('x402_service_catalog'));
  }

  // Unknown future protocol version falls back to 2025-03-26
  const fallbackRes = await callMcpJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'initialize',
    params: { protocolVersion: '2099-01-01' },
  });
  const fallbackBody = await fallbackRes.json();
  assert.equal(fallbackBody.result.protocolVersion, '2025-03-26');
});

test('POST /mcp notifications/initialized returns HTTP 202 Accepted with empty body', async () => {
  const res = await callMcpJsonRpc({
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  });
  assert.equal(res.status, 202);
  const text = await res.text();
  assert.equal(text, '');

  const cancelRes = await callMcpJsonRpc({
    jsonrpc: '2.0',
    method: 'notifications/cancelled',
    params: { requestId: 99 },
  });
  assert.equal(cancelRes.status, 202);
  assert.equal(await cancelRes.text(), '');
});

test('POST /mcp ping, resources/list, and prompts/list succeed cleanly', async () => {
  const pingRes = await callMcpJsonRpc({ jsonrpc: '2.0', id: 'ping-1', method: 'ping' });
  assert.equal(pingRes.status, 200);
  const pingBody = await pingRes.json();
  assert.equal(pingBody.id, 'ping-1');
  assert.deepEqual(pingBody.result, {});

  const resList = await (
    await callMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'resources/list' })
  ).json();
  assert.deepEqual(resList.result, { resources: [] });

  const promptList = await (
    await callMcpJsonRpc({ jsonrpc: '2.0', id: 3, method: 'prompts/list' })
  ).json();
  assert.deepEqual(promptList.result, { prompts: [] });
});

test('POST /mcp tools/list exposes 6 well-typed tools (3 free instant + 3 x402 bridge)', async () => {
  const res = await callMcpJsonRpc({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/list',
    params: {},
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  const tools = body.result.tools;
  assert.equal(tools.length, 6);

  const names = tools.map((t) => t.name);
  assert.deepEqual(names, [
    'x402_service_catalog',
    'evm_selector_inspect_free',
    'json_syntax_check_free',
    'html_to_markdown_x402',
    'csv_to_json_schema_x402',
    'abi_encode_calldata_x402',
  ]);

  for (const t of tools) {
    assert.ok(t.description.length > 40);
    assert.equal(t.inputSchema.type, 'object');
    assert.equal(t.inputSchema.additionalProperties, false);
    assert.equal(t.annotations.readOnlyHint, true);
  }
});

test('Free MCP Tool 1: x402_service_catalog returns live 6-endpoint Base USDC catalog & category filter', async () => {
  const res = await callMcpJsonRpc({
    jsonrpc: '2.0',
    id: 11,
    method: 'tools/call',
    params: {
      name: 'x402_service_catalog',
      arguments: { category: 'all', include_examples: true },
    },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.result.isError, false);
  const catalog = JSON.parse(body.result.content[0].text);
  assert.equal(catalog.version, '2.1.0');
  assert.equal(catalog.network, 'eip155:8453');
  assert.equal(catalog.payTo, '0x5137c33a731194ed2447ab46869ee8077fef6246');
  assert.equal(catalog.asset, '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913');
  assert.equal(catalog.totalPaidEndpoints, 6);
  assert.equal(catalog.matchedEndpointsCount, 6);
  assert.ok(catalog.paymentSignatureUsage.curlExample.includes('PAYMENT-SIGNATURE'));

  // Filter by EVM category -> 2 endpoints (/v1/evm-decode & /v1/abi-encode-calldata)
  const evmRes = await (
    await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: { name: 'x402_service_catalog', arguments: { category: 'evm' } },
    })
  ).json();
  const evmCatalog = evmRes.result.structuredContent;
  assert.equal(evmCatalog.matchedEndpointsCount, 2);
});

test('Free MCP Tool 2: evm_selector_inspect_free decodes 4-byte selectors, calldata word counts & custom signatures', async () => {
  const calldata =
    '0xa9059cbb' +
    '0000000000000000000000005137c33a731194ed2447ab46869ee8077fef6246' +
    '00000000000000000000000000000000000000000000000000000000000f4240';

  const res = await callMcpJsonRpc({
    jsonrpc: '2.0',
    id: 21,
    method: 'tools/call',
    params: {
      name: 'evm_selector_inspect_free',
      arguments: { hex: calldata },
    },
  });
  const body = await res.json();
  assert.equal(body.result.isError, false);
  const info = body.result.structuredContent;
  assert.equal(info.selector, '0xa9059cbb');
  assert.equal(info.recognized, true);
  assert.equal(info.signature, 'transfer(address,uint256)');
  assert.equal(info.category, 'ERC-20');
  assert.equal(info.calldataInspection.totalByteLength, 68);
  assert.equal(info.calldataInspection.argumentByteLength, 64);
  assert.equal(info.calldataInspection.wordCount32Byte, 2);
  assert.equal(info.calldataInspection.exact32ByteWordAligned, true);
  assert.equal(info.fullDecodeUpgrade.priceUsd, '$0.005');

  // Compute from signature alone
  const sigRes = await (
    await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 22,
      method: 'tools/call',
      params: {
        name: 'evm_selector_inspect_free',
        arguments: { signature: 'approve(address,uint256)' },
      },
    })
  ).json();
  assert.equal(sigRes.result.structuredContent.selector, '0x095ea7b3');

  // Invalid hex returns tool-level isError: true
  const badRes = await (
    await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 23,
      method: 'tools/call',
      params: { name: 'evm_selector_inspect_free', arguments: { hex: '0x123' } },
    })
  ).json();
  assert.equal(badRes.result.isError, true);
});

test('Free MCP Tool 3: json_syntax_check_free validates clean JSON and pinpoints offsets & auto-repair steps on broken JSON', async () => {
  const okRes = await (
    await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: {
        name: 'json_syntax_check_free',
        arguments: { input: '{"agent":"x402","ready":true}' },
      },
    })
  ).json();
  assert.equal(okRes.result.isError, false);
  assert.equal(okRes.result.structuredContent.valid, true);
  assert.equal(okRes.result.structuredContent.rootType, 'object');
  assert.equal(okRes.result.structuredContent.x402RepairPreview.repairNeeded, false);

  const brokenInput = "{ agent: 'x402', active: True, tags: ['a',], }";
  const brokenRes = await (
    await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 32,
      method: 'tools/call',
      params: {
        name: 'json_syntax_check_free',
        arguments: { input: brokenInput },
      },
    })
  ).json();
  assert.equal(brokenRes.result.isError, false);
  const report = brokenRes.result.structuredContent;
  assert.equal(report.valid, false);
  assert.equal(typeof report.error.characterOffset, 'number');
  assert.ok(report.error.line >= 1 && report.error.column >= 1);
  assert.equal(report.x402RepairPreview.repairNeeded, true);
  assert.equal(report.x402RepairPreview.autoRepairable, true);
  assert.ok(report.x402RepairPreview.detectedRepairs.includes('single_quotes'));
  assert.ok(report.x402RepairPreview.detectedRepairs.includes('unquoted_keys'));
  assert.ok(report.x402RepairPreview.detectedRepairs.includes('trailing_commas'));
});

test('Paid-Gateway Bridge MCP Tools return structured x402 v2 payment requirements when payment_signature is omitted', async () => {
  const expectedBridgeTools = [
    {
      name: 'html_to_markdown_x402',
      args: { html: '<h1>Hello</h1>' },
      path: '/v1/html-to-markdown',
      amount: '2000',
      priceUsd: '$0.002',
    },
    {
      name: 'csv_to_json_schema_x402',
      args: { csv: 'id,name\n1,Alice' },
      path: '/v1/csv-to-json-schema',
      amount: '2000',
      priceUsd: '$0.002',
    },
    {
      name: 'abi_encode_calldata_x402',
      args: {
        signature: 'transfer(address,uint256)',
        args: ['0x5137c33a731194ed2447ab46869ee8077fef6246', '1000'],
      },
      path: '/v1/abi-encode-calldata',
      amount: '5000',
      priceUsd: '$0.005',
    },
  ];

  for (const item of expectedBridgeTools) {
    const res = await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: `unpaid-${item.name}`,
      method: 'tools/call',
      params: { name: item.name, arguments: item.args },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.result.isError, false);
    const data = body.result.structuredContent;
    assert.equal(data.status, 'payment_required');
    assert.equal(data.x402Version, 2);
    assert.equal(data.endpoint.url, `${ORIGIN}${item.path}`);
    assert.equal(data.endpoint.priceUsd, item.priceUsd);
    assert.equal(data.paymentRequirements.amount, item.amount);
    assert.equal(
      data.paymentRequirements.asset,
      '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
    );
    assert.equal(
      data.paymentRequirements.payTo,
      '0x5137c33a731194ed2447ab46869ee8077fef6246'
    );
    assert.equal(data.paymentRequirements.network, 'eip155:8453');
    const decodedChallenge = decodeBase64Json(data.paymentRequiredBase64);
    assert.equal(decodedChallenge.accepts[0].amount, item.amount);
  }
});

test('Paid-Gateway Bridge MCP Tools verify, execute, and settle when valid payment_signature is provided (and never settle on bad input)', async () => {
  // 1. html_to_markdown_x402 paid execution
  {
    const { mockFetch, calls } = createMockFacilitator();
    const sig = makeValidPaymentHeader('2000', `${ORIGIN}/v1/html-to-markdown`);
    const res = await callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 'paid-html',
        method: 'tools/call',
        params: {
          name: 'html_to_markdown_x402',
          arguments: {
            html: '<h1>MCP Paid</h1><p>Visit <a href="https://base.org">Base</a></p>',
            payment_signature: sig,
          },
        },
      },
      { __FETCH__: mockFetch }
    );
    const body = await res.json();
    assert.equal(body.result.isError, false);
    assert.equal(calls.length, 2);
    assert.equal(body.result.structuredContent.status, 'ok');
    assert.ok(body.result.structuredContent.result.markdown.includes('# MCP Paid'));
    assert.equal(body.result.structuredContent.settlement.success, true);
  }

  // 2. csv_to_json_schema_x402 paid execution
  {
    const { mockFetch, calls } = createMockFacilitator();
    const sig = makeValidPaymentHeader('2000', `${ORIGIN}/v1/csv-to-json-schema`);
    const res = await callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 'paid-csv',
        method: 'tools/call',
        params: {
          name: 'csv_to_json_schema_x402',
          arguments: {
            csv: 'id,score\n1,99.5\n2,88.0',
            normalizeHeaders: true,
            payment_signature: sig,
          },
        },
      },
      { __FETCH__: mockFetch }
    );
    const body = await res.json();
    assert.equal(body.result.isError, false);
    assert.equal(calls.length, 2);
    assert.equal(body.result.structuredContent.result.rowCount, 2);
    assert.equal(body.result.structuredContent.settlement.payer, PAYER);
  }

  // 3. abi_encode_calldata_x402 paid execution
  {
    const { mockFetch, calls } = createMockFacilitator();
    const sig = makeValidPaymentHeader('5000', `${ORIGIN}/v1/abi-encode-calldata`);
    const res = await callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 'paid-abi',
        method: 'tools/call',
        params: {
          name: 'abi_encode_calldata_x402',
          arguments: {
            preset: 'erc20_transfer',
            params: {
              to: '0x5137c33a731194ed2447ab46869ee8077fef6246',
              amount: '2000',
            },
            payment_signature: sig,
          },
        },
      },
      { __FETCH__: mockFetch }
    );
    const body = await res.json();
    assert.equal(body.result.isError, false);
    assert.equal(calls.length, 2);
    assert.equal(body.result.structuredContent.result.selector, '0xa9059cbb');
  }

  // 4. SSRF / bad input after valid verify MUST NOT settle payment
  {
    const { mockFetch, calls } = createMockFacilitator();
    const sig = makeValidPaymentHeader('2000', `${ORIGIN}/v1/html-to-markdown`);
    const res = await callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 'ssrf-blocked',
        method: 'tools/call',
        params: {
          name: 'html_to_markdown_x402',
          arguments: {
            url: 'http://127.0.0.1:9000/private',
            payment_signature: sig,
          },
        },
      },
      { __FETCH__: mockFetch }
    );
    const body = await res.json();
    assert.equal(body.result.isError, true);
    assert.equal(body.result.structuredContent.paymentSettled, false);
    assert.equal(calls.length, 1, 'Facilitator /settle must never be called on 400 error');
  }
});

test('POST /mcp handles JSON-RPC 2.0 batches, notifications-only batches, and standard JSON-RPC errors', async () => {
  // Mixed batch (notification + 2 requests) -> returns array of 2 responses
  const batchRes = await callMcpJsonRpc([
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 101, method: 'ping' },
    { jsonrpc: '2.0', id: 102, method: 'tools/list' },
  ]);
  assert.equal(batchRes.status, 200);
  const batchBody = await batchRes.json();
  assert.equal(Array.isArray(batchBody), true);
  assert.equal(batchBody.length, 2);
  assert.equal(batchBody[0].id, 101);
  assert.equal(batchBody[1].id, 102);
  assert.equal(batchBody[1].result.tools.length, 6);

  // Notifications-only batch -> 202 Accepted empty body
  const notifBatchRes = await callMcpJsonRpc([
    { jsonrpc: '2.0', method: 'notifications/initialized' },
  ]);
  assert.equal(notifBatchRes.status, 202);
  assert.equal(await notifBatchRes.text(), '');

  // Empty batch -> -32600 Invalid Request
  const emptyBatchRes = await callMcpJsonRpc([]);
  assert.equal(emptyBatchRes.status, 400);
  const emptyBatchBody = await emptyBatchRes.json();
  assert.equal(emptyBatchBody.error.code, -32600);

  // Malformed JSON -> -32700 Parse error
  const badJsonRes = await callMcpJsonRpc('{bad json');
  assert.equal(badJsonRes.status, 400);
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonBody.error.code, -32700);

  // Unknown method -> -32601 Method not found
  const unknownMethodBody = await (
    await callMcpJsonRpc({ jsonrpc: '2.0', id: 201, method: 'nonexistent/method' })
  ).json();
  assert.equal(unknownMethodBody.error.code, -32601);

  // Unknown tool -> -32602 Invalid params
  const unknownToolBody = await (
    await callMcpJsonRpc({
      jsonrpc: '2.0',
      id: 202,
      method: 'tools/call',
      params: { name: 'nonexistent_tool', arguments: {} },
    })
  ).json();
  assert.equal(unknownToolBody.error.code, -32602);

  // PUT /mcp -> 405 Method Not Allowed
  const putRes = await worker.fetch(new Request(`${ORIGIN}/mcp`, { method: 'PUT' }));
  assert.equal(putRes.status, 405);
});
