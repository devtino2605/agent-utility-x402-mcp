/**
 * Deterministic Structured Data Extractor (Zero-LLM, Zero-Dependency)
 * Extracts JSON-LD, OpenGraph/Twitter metadata, HTML tables, emails, URLs,
 * dates, monetary/crypto amounts, EVM/Solana addresses, and phone numbers
 * from raw HTML, plain text, or a public HTTP(S) URL.
 */

const ENTITY_MAP = Object.freeze({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: '--',
  hellip: '...',
});

function decodeEntities(str) {
  return String(str).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ent) => {
    const low = ent.toLowerCase();
    if (low.startsWith('#x')) {
      const c = Number.parseInt(low.slice(2), 16);
      return Number.isFinite(c) ? String.fromCodePoint(c) : m;
    }
    if (low.startsWith('#')) {
      const c = Number.parseInt(low.slice(1), 10);
      return Number.isFinite(c) ? String.fromCodePoint(c) : m;
    }
    return Object.prototype.hasOwnProperty.call(ENTITY_MAP, low) ? ENTITY_MAP[low] : m;
  });
}

function cleanText(html) {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveMaybeUrl(href, baseUrl) {
  if (!href) return '';
  const t = href.trim();
  if (/^https?:\/\//i.test(t)) return t;
  if (!baseUrl) return t;
  try {
    return new URL(t, baseUrl).toString();
  } catch {
    return t;
  }
}

function extractJsonLd(rawHtml) {
  const blocks = [];
  const re =
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(rawHtml)) !== null) {
    const content = m[1].trim();
    if (!content) continue;
    try {
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) blocks.push(...parsed);
      else blocks.push(parsed);
    } catch {
      // Retry stripping trailing commas common in CMS templates
      try {
        const cleaned = content.replace(/,\s*([}\]])/g, '$1');
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed)) blocks.push(...parsed);
        else blocks.push(parsed);
      } catch {
        // Skip invalid JSON-LD block
      }
    }
  }
  return blocks;
}

function extractMeta(rawHtml, baseUrl) {
  const titleM = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml);
  const canonicalM =
    /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["'][^>]*>/i.exec(rawHtml) ||
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["'][^>]*>/i.exec(rawHtml);

  const openGraph = {};
  const twitter = {};
  let description = '';

  const metaRe = /<meta\b[^>]*>/gi;
  let m;
  while ((m = metaRe.exec(rawHtml)) !== null) {
    const tag = m[0];
    const nameM = /\b(?:name|property)=["']([^"']+)["']/i.exec(tag);
    const contentM = /\bcontent=["']([^"']*)["']/i.exec(tag);
    if (!nameM || !contentM) continue;
    const key = nameM[1].trim().toLowerCase();
    const val = decodeEntities(contentM[1]).trim();
    if (key === 'description' && !description) description = val;
    else if (key.startsWith('og:')) openGraph[key.slice(3)] = val;
    else if (key.startsWith('twitter:')) twitter[key.slice(8)] = val;
  }

  return {
    title: titleM ? cleanText(titleM[1]) : openGraph.title || '',
    description,
    canonical: canonicalM ? resolveMaybeUrl(canonicalM[1], baseUrl) : null,
    openGraph,
    twitter,
  };
}

function extractTables(rawHtml) {
  const tables = [];
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tm;
  while ((tm = tableRe.exec(rawHtml)) !== null) {
    const rawRows = [];
    const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let trm;
    let firstRowHasTh = false;
    while ((trm = trRe.exec(tm[1])) !== null) {
      const cells = [];
      let rowHasTh = false;
      const cellRe = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let cm;
      while ((cm = cellRe.exec(trm[1])) !== null) {
        if (cm[1].toLowerCase() === 'th') rowHasTh = true;
        cells.push(cleanText(cm[2]));
      }
      if (cells.length > 0) {
        if (rawRows.length === 0 && rowHasTh) firstRowHasTh = true;
        rawRows.push(cells);
      }
    }
    if (rawRows.length === 0) continue;

    const headers = firstRowHasTh || rawRows.length > 1 ? rawRows[0] : [];
    const bodyRows = headers.length ? rawRows.slice(1) : rawRows;
    const records = headers.length
      ? bodyRows.map((r) => {
          const rec = {};
          for (let i = 0; i < headers.length; i++) {
            const key = headers[i] || `col_${i + 1}`;
            rec[key] = r[i] ?? '';
          }
          return rec;
        })
      : [];

    tables.push({
      index: tables.length,
      headers,
      rowCount: bodyRows.length,
      rows: records.length ? records : bodyRows,
    });
  }
  return tables;
}

const CURRENCY_SYMBOL_MAP = Object.freeze({
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
});

function extractAmounts(text) {
  const seen = new Set();
  const amounts = [];

  // Symbol-prefixed: $1,250.50, €99.99, £40
  const symRe = /([$€£¥])\s?(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s?(k|m|b|million|billion))?\b/gi;
  let m;
  while ((m = symRe.exec(text)) !== null) {
    const raw = m[0].trim();
    const num = Number(m[2].replace(/,/g, ''));
    if (!Number.isFinite(num)) continue;
    const multMap = { k: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9 };
    const mult = m[3] ? multMap[m[3].toLowerCase()] || 1 : 1;
    const currency = CURRENCY_SYMBOL_MAP[m[1]] || m[1];
    const key = `${currency}:${num * mult}`;
    if (!seen.has(key)) {
      seen.add(key);
      amounts.push({ raw, value: num * mult, currency });
    }
  }

  // Code-suffixed: 500 USDC, 1.5 ETH, 250.00 USD, 1000 USDT
  const codeRe = /\b(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*(USD|EUR|GBP|JPY|USDC|USDT|ETH|BTC|SOL|BASE|WETH)\b/gi;
  while ((m = codeRe.exec(text)) !== null) {
    const raw = m[0].trim();
    const num = Number(m[1].replace(/,/g, ''));
    if (!Number.isFinite(num)) continue;
    const currency = m[2].toUpperCase();
    const key = `${currency}:${num}`;
    if (!seen.has(key)) {
      seen.add(key);
      amounts.push({ raw, value: num, currency });
    }
  }

  return amounts;
}

function extractDates(text) {
  const seen = new Set();
  const dates = [];
  const patterns = [
    /\b\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?\b/g,
    /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b/gi,
    /\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b/gi,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text)) !== null) {
      const val = m[0].trim();
      if (!seen.has(val)) {
        seen.add(val);
        dates.push(val);
      }
    }
  }
  return dates;
}

export function extractStructuredData(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Request body must be a JSON object');
  }
  const { html = '', text = '', baseUrl = null } = input;
  if ((!html || !String(html).trim()) && (!text || !String(text).trim())) {
    throw new Error('Provide non-empty "html", "text", or "url"');
  }

  const rawHtml = String(html || '');
  const isHtml = Boolean(rawHtml.trim());

  const jsonLd = isHtml ? extractJsonLd(rawHtml) : [];
  const meta = isHtml
    ? extractMeta(rawHtml, baseUrl)
    : { title: '', description: '', canonical: null, openGraph: {}, twitter: {} };
  const tables = isHtml ? extractTables(rawHtml) : [];

  // Build clean plain text from HTML (stripping script/style) or use provided text
  const strippedHtml = isHtml
    ? cleanText(
        rawHtml
          .replace(/<!--[\s\S]*?-->/g, ' ')
          .replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      )
    : '';
  const combinedText = [text, strippedHtml].filter(Boolean).join('\n');

  // Emails
  const emailSet = new Set();
  const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  let m;
  while ((m = emailRe.exec(combinedText)) !== null) {
    emailSet.add(m[0].toLowerCase());
  }

  // URLs (from HTML href/src + plain text)
  const urlSet = new Set();
  if (isHtml) {
    const hrefRe = /\b(?:href|src)=["']([^"']+)["']/gi;
    while ((m = hrefRe.exec(rawHtml)) !== null) {
      const resolved = resolveMaybeUrl(decodeEntities(m[1]), baseUrl);
      if (/^https?:\/\//i.test(resolved)) urlSet.add(resolved);
    }
  }
  const urlRe = /\bhttps?:\/\/[^\s<>"')\]}]+/gi;
  while ((m = urlRe.exec(combinedText)) !== null) {
    urlSet.add(m[0].replace(/[.,;:!?]+$/, ''));
  }

  // Dates & Monetary/Crypto Amounts
  const dates = extractDates(combinedText);
  const amounts = extractAmounts(combinedText);

  // Crypto Addresses (EVM 0x...40hex & Solana base58)
  const evmSet = new Set();
  const evmRe = /\b0x[a-fA-F0-9]{40}\b/g;
  while ((m = evmRe.exec(combinedText)) !== null) {
    evmSet.add(m[0]);
  }
  const solSet = new Set();
  const solRe =
    /(?:solana|sol|wallet|address|payto)[:\s]+([1-9A-HJ-NP-Za-km-z]{32,44})\b/gi;
  while ((m = solRe.exec(combinedText)) !== null) {
    if (!m[1].startsWith('0x')) solSet.add(m[1]);
  }

  // Phone numbers (international or US/EU formatted)
  const phoneSet = new Set();
  const phoneRe = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g;
  while ((m = phoneRe.exec(combinedText)) !== null) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) {
      phoneSet.add(m[0].trim());
    }
  }

  const emails = Array.from(emailSet);
  const urls = Array.from(urlSet);
  const phones = Array.from(phoneSet);
  const cryptoAddresses = {
    evm: Array.from(evmSet),
    solana: Array.from(solSet),
  };

  return {
    meta,
    jsonLd,
    tables,
    emails,
    urls,
    dates,
    amounts,
    cryptoAddresses,
    phones,
    counts: {
      jsonLd: jsonLd.length,
      tables: tables.length,
      emails: emails.length,
      urls: urls.length,
      dates: dates.length,
      amounts: amounts.length,
      evmAddresses: cryptoAddresses.evm.length,
      solanaAddresses: cryptoAddresses.solana.length,
      phones: phones.length,
    },
  };
}
