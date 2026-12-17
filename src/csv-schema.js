/**
 * Dirty CSV/TSV -> Typed JSON + Auto-Generated JSON Schema (Draft 2020-12) + Column Stats
 * Zero external dependencies. Handles BOM, auto-delimiter detection, quoted multiline cells,
 * ragged rows, and deterministic type inference.
 */

const CANDIDATE_DELIMITERS = [',', '\t', ';', '|'];

function detectDelimiter(text) {
  const sampleLines = [];
  let inQuotes = false;
  let cur = '';
  for (let i = 0; i < text.length && sampleLines.length < 10; i++) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      cur += ch;
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (cur.trim()) sampleLines.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim() && sampleLines.length < 10) sampleLines.push(cur);
  if (sampleLines.length === 0) return ',';

  let bestDelim = ',';
  let bestScore = -1;

  for (const delim of CANDIDATE_DELIMITERS) {
    const counts = sampleLines.map((line) => {
      let count = 0;
      let q = false;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') q = !q;
        else if (line[i] === delim && !q) count++;
      }
      return count;
    });
    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length === 0) continue;
    const min = Math.min(...counts);
    const max = Math.max(...counts);
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    const consistency = min === max ? 2.0 : 1.0 / (1 + (max - min));
    const score = avg * consistency;
    if (score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }

  return bestDelim;
}

function parseDelimitedText(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"' && field.trim() === '') {
        field = '';
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  // Drop completely empty trailing rows
  return rows.filter((r) => r.some((cell) => cell !== ''));
}

function normalizeHeaderName(raw, index, used) {
  let clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) clean = `column_${index + 1}`;
  if (/^\d/.test(clean)) clean = `col_${clean}`;
  let candidate = clean;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${clean}_${suffix++}`;
  }
  used.add(candidate);
  return candidate;
}

const NULL_TOKENS = new Set(['', 'null', 'none', 'nil', 'n/a', 'na', 'nan', '-']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URI_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const INT_RE = /^[+-]?\d+$/;
const FLOAT_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function classifyCell(raw) {
  if (raw === null || raw === undefined) return { kind: 'null', value: null };
  const s = String(raw).trim();
  const lower = s.toLowerCase();

  if (NULL_TOKENS.has(lower)) {
    return { kind: 'null', value: null };
  }
  if (lower === 'true' || lower === 'false') {
    return { kind: 'boolean', value: lower === 'true' };
  }
  if (INT_RE.test(s) && !/^0\d+/.test(s.replace(/^[+-]/, ''))) {
    const num = Number(s);
    if (Number.isSafeInteger(num)) {
      return { kind: 'integer', value: num };
    }
  }
  if (FLOAT_RE.test(s) && !/^0\d+/.test(s.replace(/^[+-]/, ''))) {
    const num = Number(s);
    if (Number.isFinite(num)) {
      return { kind: 'number', value: num };
    }
  }
  if (ISO_DATE_RE.test(s)) {
    return { kind: 'date', value: s };
  }
  if (EMAIL_RE.test(s)) {
    return { kind: 'email', value: s };
  }
  if (URI_RE.test(s)) {
    return { kind: 'uri', value: s };
  }
  return { kind: 'string', value: s };
}

function resolveColumnType(kinds) {
  const nonNull = new Set([...kinds].filter((k) => k !== 'null'));
  if (nonNull.size === 0) return { schemaType: 'null', format: null };
  if (nonNull.size === 1) {
    const only = [...nonNull][0];
    if (only === 'date') return { schemaType: 'string', format: 'date-time' };
    if (only === 'email') return { schemaType: 'string', format: 'email' };
    if (only === 'uri') return { schemaType: 'string', format: 'uri' };
    return { schemaType: only, format: null };
  }
  if (nonNull.size === 2 && nonNull.has('integer') && nonNull.has('number')) {
    return { schemaType: 'number', format: null };
  }
  return { schemaType: 'string', format: null };
}

export function parseCsvToJsonSchema(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Request body must be a JSON object');
  }
  const {
    csv,
    delimiter = null,
    hasHeader = true,
    normalizeHeaders = false,
    maxRows = 5000,
  } = input;

  if (typeof csv !== 'string' || !csv.trim()) {
    throw new Error('Field "csv" must be a non-empty string');
  }

  let cleaned = csv;
  if (cleaned.charCodeAt(0) === 0xfeff) {
    cleaned = cleaned.slice(1);
  }

  const activeDelimiter =
    typeof delimiter === 'string' && delimiter.length === 1
      ? delimiter
      : detectDelimiter(cleaned);

  const rawRows = parseDelimitedText(cleaned, activeDelimiter);
  if (rawRows.length === 0) {
    throw new Error('CSV input produced zero rows');
  }

  const colCount = Math.max(...rawRows.map((r) => r.length));
  const usedNames = new Set();

  let headers;
  let dataRows;
  if (hasHeader) {
    const first = rawRows[0];
    headers = Array.from({ length: colCount }, (_, i) => {
      const h = first[i] || `column_${i + 1}`;
      if (normalizeHeaders) {
        return normalizeHeaderName(h, i, usedNames);
      }
      let candidate = h.trim() || `column_${i + 1}`;
      let suffix = 2;
      while (usedNames.has(candidate)) {
        candidate = `${h.trim()}_${suffix++}`;
      }
      usedNames.add(candidate);
      return candidate;
    });
    dataRows = rawRows.slice(1, 1 + Math.min(Math.max(Number(maxRows) || 5000, 1), 10000));
  } else {
    headers = Array.from({ length: colCount }, (_, i) => `column_${i + 1}`);
    dataRows = rawRows.slice(0, Math.min(Math.max(Number(maxRows) || 5000, 1), 10000));
  }

  // Classify every cell per column
  const colClassified = headers.map(() => []);
  for (const r of dataRows) {
    for (let c = 0; c < headers.length; c++) {
      colClassified[c].push(classifyCell(r[c] ?? ''));
    }
  }

  // Determine column schemas & stats
  const properties = {};
  const required = [];
  const stats = {};
  const colTypes = [];

  for (let c = 0; c < headers.length; c++) {
    const name = headers[c];
    const cells = colClassified[c];
    const kinds = cells.map((x) => x.kind);
    const { schemaType, format } = resolveColumnType(kinds);
    const nullCount = kinds.filter((k) => k === 'null').length;
    const nullable = nullCount > 0;
    colTypes.push({ schemaType, nullable });

    const propSchema = {
      type: nullable && schemaType !== 'null' ? [schemaType, 'null'] : schemaType,
    };
    if (format) propSchema.format = format;
    properties[name] = propSchema;
    if (!nullable) required.push(name);

    const nonNullVals = [];
    for (let rIdx = 0; rIdx < cells.length; rIdx++) {
      const cell = cells[rIdx];
      if (cell.kind === 'null') continue;
      if (schemaType === 'string') {
        nonNullVals.push(String(dataRows[rIdx][c] ?? '').trim());
      } else {
        nonNullVals.push(cell.value);
      }
    }

    const distinct = new Set(nonNullVals.map((v) => JSON.stringify(v)));
    const colStat = {
      type: schemaType,
      nullable,
      nullCount,
      nonNullCount: nonNullVals.length,
      distinctCount: distinct.size,
      sampleValues: Array.from(new Set(nonNullVals)).slice(0, 5),
    };

    if ((schemaType === 'integer' || schemaType === 'number') && nonNullVals.length > 0) {
      const nums = nonNullVals.filter((v) => typeof v === 'number');
      const sum = nums.reduce((a, b) => a + b, 0);
      colStat.min = Math.min(...nums);
      colStat.max = Math.max(...nums);
      colStat.mean = Number((sum / nums.length).toFixed(6));
    }

    stats[name] = colStat;
  }

  // Build typed JSON rows
  const rows = dataRows.map((r, rIdx) => {
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const cell = colClassified[c][rIdx];
      const { schemaType } = colTypes[c];
      if (cell.kind === 'null') {
        obj[headers[c]] = null;
      } else if (schemaType === 'string') {
        obj[headers[c]] = String(r[c] ?? '').trim();
      } else {
        obj[headers[c]] = cell.value;
      }
    }
    return obj;
  });

  const jsonSchema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'array',
    items: {
      type: 'object',
      properties,
      required,
      additionalProperties: false,
    },
  };

  return {
    delimiter: activeDelimiter,
    rowCount: rows.length,
    columnCount: headers.length,
    headers,
    rows,
    jsonSchema,
    stats,
  };
}
