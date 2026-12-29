# Storefront Preflight

A read-only launch check for a store moving from WordPress to Shopify. It answers two questions. Can a supplier cover the stock displayed on the site? Will a visitor with an old link reach a published page?

**[Download the single-file demo](https://github.com/RSKA2308/RSKA2308/raw/refs/heads/main/storefront-preflight/demo.html)** and open it locally. It runs offline with ten synthetic checks. No account, API key or build step is required.

## A one-minute walkthrough

1. Open **ARC-04**. Shopify offers 12 units. With 5 in stock and 2 reserved, the suggested availability is 3. Simulate the correction and watch the blocker count drop from 4 to 3.
2. Select **WordPress** and open **/shop/pendants/**. Follow the loop back to the original page. Simulate a direct redirect to a published collection.
3. Inspect **LOFT-11**. The supplier reading is 30 hours old. No target is suggested until there is a fresh reading.
4. Export the report. The export contains the complete audit, including results outside the active filter. **Reset demo** restores the original fixture.

Corrections change the sample in memory. Imported snapshots are read-only. Use [example.json](example.json) as the input template and never include credentials. Reports include SKU identifiers and URL paths, so review them before sharing.

## Run from source

Use Node.js 22+ and Python 3.10+ from this directory. The local audit, demo build, offline triage and test suites have no third-party dependencies.

```sh
node build.mjs
node audit.mjs example.json
node audit.mjs example.json | python triage.py
node --test tests/*.test.mjs
python -m unittest discover -s tests
```

For a deployment check, run `node audit.mjs example.json --gate`. The example intentionally returns **2** for blockers. A clean run returns **0**, and input or processing errors return **1**. The JSON report is still printed when the gate blocks. Review items require a human decision.

## Design decisions

| Component | Choice and trade-off |
| --- | --- |
| [Checks](src/audit.mjs) | Compare one location with one supplier snapshot. Match trimmed, case-sensitive SKUs and reject ambiguous matches. Missing data never becomes zero. Use the snapshot's UTC clock so archived runs stay reproducible. |
| [Redirect tracing](src/audit.mjs) | Follow explicit path mappings with a visited set and a 32-hop cap. Preserve trailing slashes. Only same-site paths are accepted. A published path indicates an expected destination, not a verified HTTP response or search ranking. |
| [Data adapters](src/snapshots.mjs) | Read Shopify's GraphQL Admin API and published WordPress pages. Fail on an incomplete response or a bad cursor. No writes, automatic retries or credentials in the UI. |
| [Interface](src/ui.js) | Compile the exact same checks into the offline demo. Imported values are rendered as text. The browser limits imports to 2 MB. |
| [Triage](triage.py) | Group issues by severity and count. The optional model may reorder issue types only within a severity. Unknown, repeated or missing codes trigger local ordering. |
| [Tests](tests/) | Use synthetic fixtures and mocked transport responses. No connections to production services. |

### Collecting snapshots

The optional adapters are for a trusted Node process. Use a read-only Shopify token with product and inventory read access. Keep it in your environment. Pass a store hostname, a Shopify location GID and a trusted WordPress base URL ending in a slash.

```js
import { shopifySnapshot, wordpressSnapshot } from './src/snapshots.mjs';
import { audit } from './src/audit.mjs';

export async function auditStore(snapshot) {
  const shopify = await shopifySnapshot({
    shop: process.env.SHOPIFY_HOST,
    token: process.env.SHOPIFY_TOKEN,
    location: process.env.SHOPIFY_LOCATION_GID,
  });
  const wordpress = await wordpressSnapshot(process.env.WORDPRESS_BASE_URL);
  return audit({ ...snapshot, shopify, wordpress });
}
```

Supply your own supplier observations, reserve, freshness window, UTC reference time, redirects and list of published destination paths. Shopify reads one location. WordPress reads published pages with pretty permalinks. Posts, products, external URLs, query-based redirects and live crawling are outside this sample. Each input list supports up to 10,000 entries. For large catalogs use bulk exports and partition by SKU while keeping every occurrence of each SKU together.

### Optional Bedrock ordering

The default checklist sorts by count and code. To opt into paid model inference, install `boto3` in your own virtual environment, configure AWS credentials and region, then pass a Converse-compatible model ID.

```sh
node audit.mjs example.json | python triage.py --model YOUR_MODEL_ID
```

Only fixed issue codes, counts and their predefined action descriptions are sent. No raw SKUs, page paths or supplier fields go into the prompt. The model cannot publish changes or clear a blocker. A failed AWS request surfaces an error. An invalid model response falls back to the local ranking.

## Next engineering steps

For a production rollout I would add snapshot version checks across paginated reads, compare the proposed inventory against active reservations and validate staging URLs against their actual HTTP responses.

[Shopify variants](https://shopify.dev/docs/api/admin-graphql/2026-10/queries/productVariants) · [WordPress pages](https://developer.wordpress.org/rest-api/reference/pages/) · [Bedrock Converse](https://docs.aws.amazon.com/boto3/latest/reference/services/bedrock-runtime/client/converse.html)
