// Browser and CLI share the same deterministic checks. All quantities are for one location.
const LIMIT = 10_000;
const MAX_HOPS = 32;
const statuses = ['block', 'review', 'pass'];

function requireField(condition, message) {
  if (!condition) throw new TypeError(message);
}

function skuOf(row) {
  const key = row?.sku;
  requireField(typeof key === 'string' && key.trim() && key.length <= 128, 'Expected a nonempty SKU');
  return key.trim(); // Preserve case: two SKUs may differ by case alone.
}

function group(rows) {
  const result = new Map();
  for (const row of rows) {
    const key = skuOf(row);
    if (!result.has(key)) result.set(key, []);
    result.get(key).push(row);
  }
  return result;
}

function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value))
    return NaN;
  const ms = Date.parse(value);
  // Reject dates silently rolled forward by Date.parse, such as February 30.
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19)
    ? ms
    : NaN;
}

function checkInventory(input) {
  const { reserve, maxAgeHours } = input;
  const now = timestamp(input.asOf);
  requireField(Number.isFinite(now), 'asOf must be an ISO UTC timestamp ending in Z');
  requireField(Number.isSafeInteger(reserve) && reserve >= 0, 'Invalid reserve');
  requireField(
    Number.isFinite(maxAgeHours) && maxAgeHours > 0 && maxAgeHours <= 8760,
    'Invalid freshness limit',
  );
  const shop = group(input.shopify);
  const feed = group(input.supplier);
  const findings = [];
  for (const sku of new Set([...shop.keys(), ...feed.keys()])) {
    const variants = shop.get(sku) ?? [];
    const rows = feed.get(sku) ?? [];
    const add = (status, code, title, detail, evidence = {}) =>
      findings.push({ area: 'Shopify', key: sku, status, code, title, detail, evidence });
    if (variants.length > 1 || rows.length > 1) {
      add('block', 'duplicate', 'Ambiguous SKU', 'Resolve duplicate records before matching.', {
        variants: variants.length,
        supplierRows: rows.length,
      });
      continue;
    }
    if (!variants.length || !rows.length) {
      add(
        'review',
        'unmatched',
        'Missing counterpart',
        'Verify the SKU mapping. A missing row does not imply zero stock.',
        { variants: variants.length, supplierRows: rows.length },
      );
      continue;
    }
    const { available } = variants[0];
    const { stock, observed } = rows[0];
    if (![available, stock].every(Number.isSafeInteger) || stock < 0) {
      add(
        'block',
        'quantity',
        'Unverified quantity',
        'Check tracking, location and supplier quantity. No target was calculated.',
      );
      continue;
    }
    const age = (now - timestamp(observed)) / 3_600_000;
    if (!(age >= 0 && age <= maxAgeHours)) {
      add(
        'review',
        'stale',
        'Refresh the feed',
        'This observation falls outside the allowed time window. Get a new count first.',
        { ageHours: Number.isFinite(age) ? Number(age.toFixed(2)) : null, maxAgeHours },
      );
      continue;
    }
    const target = Math.max(0, stock - reserve);
    const evidence = { available, stock, reserve, target };
    if (available > target) {
      add(
        'block',
        'oversell',
        'Oversell risk',
        'The storefront offers more units than the supplier can cover after the reserve.',
        evidence,
      );
    } else if (available < target) {
      add(
        'review',
        'underlisted',
        'Stock held back',
        'Check for intentional sales limits before offering more units.',
        evidence,
      );
    } else {
      add(
        'pass',
        'aligned',
        'Stock aligned',
        'The available quantity matches the supplier count after the reserve.',
        evidence,
      );
    }
  }
  return findings;
}

// Compare literal same-site paths. Never turn arbitrary redirect targets into network requests.
function pathOnly(path) {
  requireField(
    typeof path === 'string' &&
      path.length <= 2048 &&
      /^\/(?!\/)/.test(path) &&
      !/[\\?#\s\u0000-\u001f]/.test(path) &&
      new URL(path, 'https://shop.example').pathname === path,
    'Expected an encoded, same-site path with no query, fragment or dot segments',
  );
  return path;
}

function checkRedirects(input) {
  const published = new Set(input.published.map(pathOnly));
  const redirects = new Map(Object.entries(input.redirects).map(([a, b]) => [pathOnly(a), pathOnly(b)]));
  return [...new Set(input.wordpress.map(pathOnly))].map((key) => {
    const path = [key];
    const seen = new Set(path);
    let cursor = key;
    const finding = (status, code, title, detail) => ({
      area: 'WordPress',
      key,
      status,
      code,
      title,
      detail,
      evidence: { path },
    });
    while (redirects.has(cursor)) {
      if (path.length > MAX_HOPS)
        return finding('block', 'limit', 'Too many redirects', 'Check the mapping for a runaway chain.');
      cursor = redirects.get(cursor);
      path.push(cursor);
      if (seen.has(cursor))
        return finding(
          'block',
          'loop',
          'Redirect loop',
          'A visitor returns to a previous URL. Point the original route directly at a published page.',
        );
      seen.add(cursor);
    }
    if (!published.has(cursor))
      return finding(
        'block',
        'missing',
        'Missing destination',
        'The final path is absent from the destination snapshot. Confirm the replacement page.',
      );
    if (path.length > 2)
      return finding(
        'review',
        'chain',
        'Redirect chain',
        'Replace the intermediate hops with one redirect to the final page.',
      );
    return finding(
      'pass',
      'reachable',
      'Route resolves',
      'The final path appears in the list of published pages.',
    );
  });
}

export function audit(input) {
  for (const field of ['shopify', 'supplier', 'wordpress', 'published']) {
    requireField(
      Array.isArray(input?.[field]) && input[field].length <= LIMIT,
      'Invalid or oversized ' + field + ' list',
    );
  }
  requireField(
    input.shopify.length && input.wordpress.length,
    'Include at least one Shopify SKU and one WordPress path',
  );
  requireField(
    input.redirects &&
      typeof input.redirects === 'object' &&
      !Array.isArray(input.redirects) &&
      Object.keys(input.redirects).length <= LIMIT,
    'Invalid redirect map',
  );
  const findings = [...checkInventory(input), ...checkRedirects(input)].sort(
    (a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status),
  );
  const counts = { block: 0, review: 0, pass: 0 };
  for (const item of findings) counts[item.status]++;
  return { version: 1, asOf: input.asOf, counts, findings };
}
