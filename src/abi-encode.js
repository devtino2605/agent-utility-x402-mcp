/**
 * Pure-JS Ethereum Keccak-256, Solidity ABI Calldata Encoder, ERC-20 Presets,
 * and EIP-712 Typed Data Hasher (domainSeparator, structHash, signing digest).
 * Zero external dependencies. Runs identically in Cloudflare Workers & Node 18+.
 */

const MASK64 = 0xffffffffffffffffn;

const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

const ROTC = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14,
  27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44,
];

const PILN = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4,
  15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1,
];

function rotl64(x, n) {
  const shift = BigInt(n);
  return ((x << shift) | (x >> (64n - shift))) & MASK64;
}

function keccakF1600(state) {
  const bc = new Array(5);
  for (let round = 0; round < 24; round++) {
    // Theta
    for (let i = 0; i < 5; i++) {
      bc[i] = state[i] ^ state[i + 5] ^ state[i + 10] ^ state[i + 15] ^ state[i + 20];
    }
    for (let i = 0; i < 5; i++) {
      const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
      for (let j = 0; j < 25; j += 5) {
        state[j + i] ^= t;
      }
    }

    // Rho & Pi
    let t = state[1];
    for (let i = 0; i < 24; i++) {
      const j = PILN[i];
      bc[0] = state[j];
      state[j] = rotl64(t, ROTC[i]);
      t = bc[0];
    }

    // Chi
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i++) bc[i] = state[j + i];
      for (let i = 0; i < 5; i++) {
        state[j + i] ^= (~bc[(i + 1) % 5] & MASK64) & bc[(i + 2) % 5];
      }
    }

    // Iota
    state[0] ^= RC[round];
  }
}

/**
 * Pure Ethereum Keccak-256 (0x01 padding, NOT NIST SHA3-256 0x06 padding).
 * @param {Uint8Array} inputBytes
 * @returns {Uint8Array} 32-byte digest
 */
export function keccak256Bytes(inputBytes) {
  const rate = 136; // 1088 bits = 136 bytes for Keccak-256
  const state = new Array(25).fill(0n);

  let offset = 0;
  while (inputBytes.length - offset >= rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 0; b < 8; b++) {
        lane |= BigInt(inputBytes[offset + i * 8 + b]) << BigInt(b * 8);
      }
      state[i] ^= lane;
    }
    keccakF1600(state);
    offset += rate;
  }

  // Final padded block
  const block = new Uint8Array(rate);
  const rem = inputBytes.length - offset;
  block.set(inputBytes.subarray(offset), 0);
  block[rem] ^= 0x01; // Original Keccak domain separator
  block[rate - 1] ^= 0x80;

  for (let i = 0; i < rate / 8; i++) {
    let lane = 0n;
    for (let b = 0; b < 8; b++) {
      lane |= BigInt(block[i * 8 + b]) << BigInt(b * 8);
    }
    state[i] ^= lane;
  }
  keccakF1600(state);

  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) {
    let lane = state[i];
    for (let b = 0; b < 8; b++) {
      out[i * 8 + b] = Number((lane >> BigInt(b * 8)) & 0xffn);
    }
  }
  return out;
}

export function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return '0x' + hex;
}

export function hexToBytes(hex) {
  const clean = String(hex).trim().replace(/^0x/i, '');
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error(`Invalid hex string: "${hex}"`);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function keccak256Hex(hexOrBytes) {
  const bytes =
    hexOrBytes instanceof Uint8Array ? hexOrBytes : hexToBytes(hexOrBytes);
  return bytesToHex(keccak256Bytes(bytes));
}

export function keccak256Utf8(str) {
  return bytesToHex(keccak256Bytes(new TextEncoder().encode(str)));
}

// ---------------------------------------------------------------------------
// ABI Signature Parsing & Type Encoding
// ---------------------------------------------------------------------------

function normalizeType(t) {
  const clean = t.trim().replace(/\s+/g, ' ').split(' ')[0]; // drop param names if provided
  if (clean === 'uint') return 'uint256';
  if (clean === 'int') return 'int256';
  if (clean.startsWith('uint[')) return 'uint256' + clean.slice(4);
  if (clean.startsWith('int[')) return 'int256' + clean.slice(3);
  return clean;
}

export function parseFunctionSignature(signature) {
  const trimmed = String(signature || '').trim();
  const m = /^([A-Za-z_][A-Za-z0-9_]*)\((.*)\)$/.exec(trimmed);
  if (!m) {
    throw new Error(
      `Invalid Solidity function signature "${signature}". Expected format like transfer(address,uint256)`
    );
  }
  const name = m[1];
  const inner = m[2].trim();
  if (!inner) {
    return { name, types: [], canonical: `${name}()` };
  }

  const rawTypes = [];
  let depth = 0;
  let cur = '';
  for (const ch of inner) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      rawTypes.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) rawTypes.push(cur.trim());

  const types = rawTypes.map(normalizeType);
  return { name, types, canonical: `${name}(${types.join(',')})` };
}

export function computeSelector(signature) {
  const { canonical } = parseFunctionSignature(signature);
  return keccak256Utf8(canonical).slice(0, 10);
}

function isDynamicType(type) {
  if (type === 'bytes' || type === 'string') return true;
  if (type.endsWith('[]')) return true;
  const fixedArr = /^(.+)\[(\d+)\]$/.exec(type);
  if (fixedArr) return isDynamicType(fixedArr[1]);
  return false;
}

function padLeft64(hexNoPrefix) {
  if (hexNoPrefix.length > 64) {
    throw new Error(`Value exceeds 32 bytes: 0x${hexNoPrefix}`);
  }
  return hexNoPrefix.padStart(64, '0');
}

function padRight64(hexNoPrefix) {
  const rem = hexNoPrefix.length % 64;
  return rem === 0 ? hexNoPrefix : hexNoPrefix + '0'.repeat(64 - rem);
}

function encodeUint(val, bits = 256) {
  let n;
  try {
    n = BigInt(typeof val === 'string' ? val.trim() : val);
  } catch {
    throw new Error(`Invalid uint${bits} value: "${val}"`);
  }
  const max = (1n << BigInt(bits)) - 1n;
  if (n < 0n || n > max) {
    throw new Error(`Value ${val} out of range for uint${bits}`);
  }
  return padLeft64(n.toString(16));
}

function encodeInt(val, bits = 256) {
  let n;
  try {
    n = BigInt(typeof val === 'string' ? val.trim() : val);
  } catch {
    throw new Error(`Invalid int${bits} value: "${val}"`);
  }
  const min = -(1n << BigInt(bits - 1));
  const max = (1n << BigInt(bits - 1)) - 1n;
  if (n < min || n > max) {
    throw new Error(`Value ${val} out of range for int${bits}`);
  }
  const twoComp = n < 0n ? (1n << 256n) + n : n;
  return padLeft64(twoComp.toString(16));
}

function encodeAddress(val) {
  const s = String(val || '').trim().toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(s)) {
    throw new Error(`Invalid EVM address: "${val}" (expected 0x + 40 hex chars)`);
  }
  return padLeft64(s.slice(2));
}

function encodeBool(val) {
  let truthy;
  if (typeof val === 'boolean') truthy = val;
  else if (val === 1 || val === '1' || val === 'true') truthy = true;
  else if (val === 0 || val === '0' || val === 'false') truthy = false;
  else throw new Error(`Invalid bool value: "${val}"`);
  return padLeft64(truthy ? '1' : '0');
}

function encodeFixedBytes(val, size) {
  if (size < 1 || size > 32) {
    throw new Error(`Invalid bytesN size: bytes${size}`);
  }
  let hex;
  if (typeof val === 'string' && val.startsWith('0x')) {
    hex = val.slice(2).toLowerCase();
  } else if (typeof val === 'string') {
    hex = bytesToHex(new TextEncoder().encode(val)).slice(2);
  } else {
    throw new Error(`Invalid bytes${size} value`);
  }
  if (!/^[0-9a-f]*$/.test(hex) || hex.length % 2 !== 0 || hex.length / 2 > size) {
    throw new Error(`Invalid bytes${size} hex payload: "${val}"`);
  }
  return hex.padEnd(64, '0');
}

function encodeDynamicBytes(val, isString = false) {
  let bytes;
  if (isString) {
    bytes = new TextEncoder().encode(String(val));
  } else if (typeof val === 'string' && val.startsWith('0x')) {
    bytes = hexToBytes(val);
  } else if (typeof val === 'string') {
    bytes = new TextEncoder().encode(val);
  } else {
    throw new Error(`Invalid ${isString ? 'string' : 'bytes'} value`);
  }
  const lenWord = encodeUint(bytes.length, 256);
  const dataHex = bytesToHex(bytes).slice(2);
  return lenWord + (dataHex.length ? padRight64(dataHex) : '');
}

function encodeSingleStatic(type, value) {
  if (type === 'address') return encodeAddress(value);
  if (type === 'bool') return encodeBool(value);
  const uMatch = /^uint(\d+)?$/.exec(type);
  if (uMatch) return encodeUint(value, Number(uMatch[1] || 256));
  const iMatch = /^int(\d+)?$/.exec(type);
  if (iMatch) return encodeInt(value, Number(iMatch[1] || 256));
  const bMatch = /^bytes(\d+)$/.exec(type);
  if (bMatch) return encodeFixedBytes(value, Number(bMatch[1]));

  const fixedArr = /^(.+)\[(\d+)\]$/.exec(type);
  if (fixedArr) {
    const elemType = fixedArr[1];
    const expectedLen = Number(fixedArr[2]);
    if (!Array.isArray(value) || value.length !== expectedLen) {
      throw new Error(`Expected array of length ${expectedLen} for ${type}`);
    }
    return value.map((item) => encodeSingleStatic(elemType, item)).join('');
  }

  throw new Error(`Unsupported ABI static type: "${type}"`);
}

function encodeSingleDynamic(type, value) {
  if (type === 'string') return encodeDynamicBytes(value, true);
  if (type === 'bytes') return encodeDynamicBytes(value, false);

  if (type.endsWith('[]')) {
    const elemType = type.slice(0, -2);
    if (!Array.isArray(value)) {
      throw new Error(`Expected array for ${type}`);
    }
    const lenWord = encodeUint(value.length, 256);
    if (value.length === 0) return lenWord;
    const elemTypes = new Array(value.length).fill(elemType);
    return lenWord + encodeAbiParameters(elemTypes, value);
  }

  const fixedArr = /^(.+)\[(\d+)\]$/.exec(type);
  if (fixedArr) {
    const elemType = fixedArr[1];
    const expectedLen = Number(fixedArr[2]);
    if (!Array.isArray(value) || value.length !== expectedLen) {
      throw new Error(`Expected array of length ${expectedLen} for ${type}`);
    }
    const elemTypes = new Array(expectedLen).fill(elemType);
    return encodeAbiParameters(elemTypes, value);
  }

  throw new Error(`Unsupported ABI dynamic type: "${type}"`);
}

export function encodeAbiParameters(types, values) {
  if (!Array.isArray(values) || values.length !== types.length) {
    throw new Error(
      `Argument count mismatch: expected ${types.length} argument(s), got ${Array.isArray(values) ? values.length : 0}`
    );
  }

  const headParts = new Array(types.length);
  const tailParts = [];
  let headByteSize = 0;

  for (let i = 0; i < types.length; i++) {
    if (isDynamicType(types[i])) {
      headByteSize += 32;
    } else {
      headParts[i] = encodeSingleStatic(types[i], values[i]);
      headByteSize += headParts[i].length / 2;
    }
  }

  let currentTailOffset = headByteSize;
  for (let i = 0; i < types.length; i++) {
    if (isDynamicType(types[i])) {
      headParts[i] = encodeUint(currentTailOffset, 256);
      const encodedTail = encodeSingleDynamic(types[i], values[i]);
      tailParts.push(encodedTail);
      currentTailOffset += encodedTail.length / 2;
    }
  }

  return headParts.join('') + tailParts.join('');
}

// ---------------------------------------------------------------------------
// ERC-20 / ERC-721 / WETH Convenience Presets
// ---------------------------------------------------------------------------

const PRESETS = Object.freeze({
  erc20_transfer: {
    signature: 'transfer(address,uint256)',
    fields: ['to', 'amount'],
  },
  erc20_approve: {
    signature: 'approve(address,uint256)',
    fields: ['spender', 'amount'],
  },
  erc20_transferFrom: {
    signature: 'transferFrom(address,address,uint256)',
    fields: ['from', 'to', 'amount'],
  },
  erc20_balanceOf: {
    signature: 'balanceOf(address)',
    fields: ['account'],
  },
  erc20_allowance: {
    signature: 'allowance(address,address)',
    fields: ['owner', 'spender'],
  },
  erc721_safeTransferFrom: {
    signature: 'safeTransferFrom(address,address,uint256)',
    fields: ['from', 'to', 'tokenId'],
  },
  weth_withdraw: {
    signature: 'withdraw(uint256)',
    fields: ['wad'],
  },
});

// ---------------------------------------------------------------------------
// EIP-712 Typed Data Hashing (domainSeparator, structHash, signing digest)
// ---------------------------------------------------------------------------

function encodeEip712TypeString(primaryType, types) {
  const visited = new Set();
  const collectDeps = (typeName) => {
    if (visited.has(typeName) || !types[typeName]) return;
    visited.add(typeName);
    for (const field of types[typeName]) {
      const base = field.type.replace(/\[.*\]$/, '');
      if (types[base]) collectDeps(base);
    }
  };
  collectDeps(primaryType);
  visited.delete(primaryType);
  const ordered = [primaryType, ...Array.from(visited).sort()];
  return ordered
    .map((t) => {
      const fields = (types[t] || []).map((f) => `${f.type} ${f.name}`).join(',');
      return `${t}(${fields})`;
    })
    .join('');
}

function hashEip712Struct(primaryType, data, types) {
  const typeString = encodeEip712TypeString(primaryType, types);
  const typeHash = keccak256Utf8(typeString).slice(2);
  const fields = types[primaryType];
  if (!fields) {
    throw new Error(`Unknown EIP-712 type "${primaryType}"`);
  }

  let encoded = typeHash;
  for (const field of fields) {
    const val = data[field.name];
    const t = field.type;
    if (t === 'string') {
      encoded += keccak256Utf8(String(val ?? '')).slice(2);
    } else if (t === 'bytes') {
      const bytes =
        typeof val === 'string' && val.startsWith('0x')
          ? hexToBytes(val)
          : new TextEncoder().encode(String(val ?? ''));
      encoded += keccak256Hex(bytes).slice(2);
    } else if (types[t]) {
      encoded += hashEip712Struct(t, val || {}, types).hash.slice(2);
    } else if (t.endsWith('[]')) {
      const elemType = t.slice(0, -2);
      if (!Array.isArray(val)) throw new Error(`Expected array for EIP-712 field "${field.name}"`);
      let arrEnc = '';
      for (const item of val) {
        if (elemType === 'string') arrEnc += keccak256Utf8(String(item)).slice(2);
        else if (elemType === 'bytes') arrEnc += keccak256Hex(item).slice(2);
        else if (types[elemType]) arrEnc += hashEip712Struct(elemType, item, types).hash.slice(2);
        else arrEnc += encodeSingleStatic(normalizeType(elemType), item);
      }
      encoded += keccak256Hex('0x' + arrEnc).slice(2);
    } else {
      encoded += encodeSingleStatic(normalizeType(t), val);
    }
  }

  return {
    typeString,
    typeHash: '0x' + typeHash,
    hash: keccak256Hex('0x' + encoded),
  };
}

export function computeEip712Hashes(eip712) {
  if (!eip712 || typeof eip712 !== 'object') {
    throw new Error('eip712 must be an object with domain, primaryType, types, and message');
  }
  const { domain = {}, primaryType, types = {}, message = {} } = eip712;
  if (!primaryType || !types[primaryType]) {
    throw new Error('eip712 requires primaryType present in types');
  }

  const domainFields = [];
  if (domain.name !== undefined) domainFields.push({ name: 'name', type: 'string' });
  if (domain.version !== undefined) domainFields.push({ name: 'version', type: 'string' });
  if (domain.chainId !== undefined) domainFields.push({ name: 'chainId', type: 'uint256' });
  if (domain.verifyingContract !== undefined)
    domainFields.push({ name: 'verifyingContract', type: 'address' });
  if (domain.salt !== undefined) domainFields.push({ name: 'salt', type: 'bytes32' });

  const allTypes = {
    EIP712Domain: types.EIP712Domain || domainFields,
    ...types,
  };

  const domainRes = hashEip712Struct('EIP712Domain', domain, allTypes);
  const structRes = hashEip712Struct(primaryType, message, allTypes);
  const digest = keccak256Hex(
    '0x1901' + domainRes.hash.slice(2) + structRes.hash.slice(2)
  );

  return {
    domainTypeString: domainRes.typeString,
    domainSeparator: domainRes.hash,
    primaryType,
    structTypeString: structRes.typeString,
    structTypeHash: structRes.typeHash,
    structHash: structRes.hash,
    digest,
  };
}

// ---------------------------------------------------------------------------
// Main Endpoint Handler Logic: POST /v1/abi-encode-calldata
// ---------------------------------------------------------------------------

export function encodeAbiCalldata(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Request body must be a JSON object');
  }

  const { signature, args, preset, params, eip712 } = input;
  const hasCalldata = Boolean(signature || preset);
  const hasEip712 = Boolean(eip712);

  if (!hasCalldata && !hasEip712) {
    throw new Error(
      'Provide either "signature" + "args", a "preset" + "params", or "eip712" typed data'
    );
  }

  const result = {};

  if (hasCalldata) {
    let activeSig = signature;
    let activeArgs = args;

    if (preset) {
      const def = PRESETS[preset];
      if (!def) {
        throw new Error(
          `Unknown preset "${preset}". Supported presets: ${Object.keys(PRESETS).join(', ')}`
        );
      }
      activeSig = def.signature;
      if (!params || typeof params !== 'object') {
        throw new Error(`Preset "${preset}" requires "params" object with: ${def.fields.join(', ')}`);
      }
      activeArgs = def.fields.map((f) => {
        if (params[f] === undefined) {
          throw new Error(`Preset "${preset}" missing required param "${f}"`);
        }
        return params[f];
      });
    }

    const parsed = parseFunctionSignature(activeSig);
    const selector = keccak256Utf8(parsed.canonical).slice(0, 10);
    const encodedArgsHex = encodeAbiParameters(parsed.types, activeArgs || []);
    const calldata = selector + encodedArgsHex;

    result.selector = selector;
    result.signature = parsed.canonical;
    result.name = parsed.name;
    result.types = parsed.types;
    result.encodedArgs = '0x' + encodedArgsHex;
    result.calldata = calldata;
    result.byteLength = (calldata.length - 2) / 2;
  }

  if (hasEip712) {
    result.eip712 = computeEip712Hashes(eip712);
  }

  return result;
}
