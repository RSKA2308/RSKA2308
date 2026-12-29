// Optional read-only adapters. Use from a trusted server, never from the demo HTML.
const query =
  'query Preflight($after: String, $location: ID!) {' +
  ' productVariants(first: 50, after: $after) {' +
  '  nodes { sku inventoryItem { tracked inventoryLevel(locationId: $location) {' +
  '    quantities(names: ["available"]) { name quantity }' +
  '  } } } pageInfo { hasNextPage endCursor }' +
  ' } }';

async function checkedFetch(request, url, init) {
  const response = await request(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Snapshot failed with HTTP ' + response.status);
  return response;
}

export async function shopifySnapshot({ shop, token, location }, request = fetch) {
  if (
    !/^[a-z0-9-]+\.myshopify\.com$/.test(shop) ||
    !token ||
    !/^gid:\/\/shopify\/Location\/[0-9]+$/.test(location)
  ) {
    throw new Error('Expected a myshopify.com hostname, token and location GID');
  }
  const endpoint = 'https://' + shop + '/admin/api/2026-10/graphql.json';
  const rows = [];
  const cursors = new Set();
  let after = null;
  while (true) {
    const response = await checkedFetch(request, endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
      body: JSON.stringify({ query, variables: { location, after } }),
    });
    const payload = await response.json();
    const page = payload.data?.productVariants;
    if (
      payload.errors?.length ||
      !Array.isArray(page?.nodes) ||
      typeof page.pageInfo?.hasNextPage !== 'boolean'
    )
      throw new Error('Incomplete Shopify response');
    for (const { sku, inventoryItem } of page.nodes) {
      if (!sku?.trim()) throw new Error('A variant needs a SKU before it can be reconciled');
      const quantities = inventoryItem?.inventoryLevel?.quantities;
      const available = inventoryItem?.tracked
        ? quantities?.find((q) => q.name === 'available')?.quantity
        : null;
      rows.push({ sku, available: available ?? null });
    }
    if (rows.length > 10000) throw new Error('Split this store into smaller snapshots');
    if (!page.pageInfo.hasNextPage) return rows;
    after = page.pageInfo.endCursor;
    if (!after || cursors.has(after) || !page.nodes.length) throw new Error('Invalid Shopify cursor');
    cursors.add(after);
  }
}

export async function wordpressSnapshot(base, request = fetch) {
  const origin = new URL(base);
  if (
    origin.protocol !== 'https:' ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    !origin.pathname.endsWith('/')
  )
    throw new Error('Expected an HTTPS base URL ending in /');
  const paths = [];
  let pages;
  for (let page = 1; page <= (pages ?? 1); page++) {
    const url = new URL('wp-json/wp/v2/pages', origin);
    url.search = new URLSearchParams({
      status: 'publish',
      per_page: '100',
      page: String(page),
      orderby: 'id',
      order: 'asc',
      _fields: 'link',
    });
    const response = await checkedFetch(request, url, {});
    const header = response.headers.get('X-WP-TotalPages');
    if (
      !header ||
      !/^\d+$/.test(header) ||
      Number(header) > 100 ||
      (pages !== undefined && pages !== Number(header))
    )
      throw new Error('Invalid or changing WordPress page count');
    pages = Number(header);
    const batch = await response.json();
    if (!Array.isArray(batch) || (!batch.length && pages > 0) || (batch.length && pages === 0)) {
      throw new Error('Incomplete WordPress response');
    }
    for (const row of batch) {
      const link = new URL(row.link);
      if (link.origin !== origin.origin || link.search || link.hash || link.username || link.password) {
        throw new Error('Expected published, same-site pretty permalinks');
      }
      paths.push(link.pathname);
    }
  }
  return paths;
}
