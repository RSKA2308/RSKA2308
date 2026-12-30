# Ryan Balchand

**Senior full-stack and AI engineer · Shopify Plus, WordPress, AWS and applied AI**

I build storefronts and the software behind them. I connect supplier feeds to Shopify, build AI tools for catalog teams, and keep product links working through platform migrations.

Based in New York. Open to remote engineering roles and contract work across the US.

[View my portfolio](https://www.3anglecorp.com/work) · [Contact me](https://www.3anglecorp.com/contact)

## Engineering samples

| Project | Stack | What to look for |
| --- | --- | --- |
| [Product comparison](https://github.com/RSKA2308/RSKA2308/tree/main/shopify-comparison) | Shopify Liquid, Online Store 2.0 | Compare up to four products with live pricing, sold-out states and notes that merchants can edit. |
| [Editor FAQ Cards](https://github.com/RSKA2308/RSKA2308/tree/main/wordpress-faq) | WordPress, PHP, WP-CLI | Reuse answers by topic in Gutenberg or Divi while keeping drafts and password-protected posts off the page. |
| [Inventory worker](https://github.com/RSKA2308/RSKA2308/blob/main/aws-inventory/worker/app.py) | AWS Lambda, Python, SQS, DynamoDB | Prevent late updates from overwriting newer stock counts and retry only failed messages. |
| [Stock lookup API](https://github.com/RSKA2308/RSKA2308/blob/main/aws-inventory/api/index.mjs) | AWS Lambda, Node.js, API Gateway | Distinguish sold-out products from missing SKUs and database outages. [Architecture and tests](https://github.com/RSKA2308/RSKA2308/tree/main/aws-inventory) |
| [Order routing](https://github.com/RSKA2308/RSKA2308/tree/main/order-routing) | ColdFusion / CFML, Lucee | Combine duplicate lines, account for reserved stock and select one warehouse for the whole order. |
| [Search evaluation](https://github.com/RSKA2308/RSKA2308/tree/main/retrieval-eval) | Python, RAG evaluation | Compare recall, ranking and false matches as a support assistant’s retrieval threshold changes. |
| [Payment event ledger](https://github.com/RSKA2308/RSKA2308/tree/main/event-ledger) | TypeScript, JavaScript, SQLite | Handle duplicate events and out-of-order refunds with atomic transactions and SQL views. |

Each project uses fictional data and includes runnable checks. [View the automated runs](https://github.com/RSKA2308/RSKA2308/actions).

## Featured project · Storefront Preflight

[Explore the code](https://github.com/RSKA2308/RSKA2308/tree/main/storefront-preflight) · [Download the offline demo](https://github.com/RSKA2308/RSKA2308/raw/refs/heads/main/storefront-preflight/demo.html) · [Read the tests](https://github.com/RSKA2308/RSKA2308/tree/main/storefront-preflight/tests)

A store lists 12 units. The supplier has five and holds two in reserve. How many can the store safely offer?

**Three**, provided the count is recent and the SKU matches exactly. If the feed is stale or two products share a SKU, the tool flags the problem for a person to investigate. It also traces old WordPress URLs to catch broken links and redirect loops before launch.

The demo runs locally with fictional data. Try **Simulate correction** on the first SKU, then select **WordPress** to trace a redirect loop. The command line uses the same checks. An optional Amazon Bedrock step ranks follow-up tasks without deciding whether to block a release.

## Selected work

- **[Foundry Lighting](https://www.foundrylighting.com/)** — Built a Shopify Plus storefront, custom app and back-office integrations for a catalog of over 24,000 products. Added retry logic so interrupted imports could resume without duplicating records.
- **[Nassau Hobby Center](https://nassauhobby.com/)** — Built and supported the store on BigCommerce, then migrated it to Shopify.
- **[Nutrafol](https://nutrafol.com/)** — Developed WordPress and Magento sites and helped migrate the storefront to Shopify.
- **[Frank & Eileen](https://www.frankandeileen.com/)** — Built the Magento storefront and led its migration to Shopify.
- **[InventaCloud.ai](https://inventacloud.ai/)** — Built an AWS application that maps supplier spreadsheets to catalog fields, matches images by SKU and lets teams review AI-generated product copy before publishing.

## What I work with

| Area | Tools |
| --- | --- |
| Storefronts | Shopify Plus, Liquid, Hydrogen, React, GraphQL, Shopify Functions, Checkout UI extensions |
| Publishing and search | WordPress, WooCommerce, PHP, Gutenberg, ACF, Divi, Search Console, Screaming Frog |
| Backend and automation | Python, JavaScript, Node.js, ColdFusion / Lucee, MySQL, AWS Lambda, S3 |
| Applied AI | Amazon Bedrock, OpenAI API, Claude, FastAPI, MCP |

The code here is an independent demonstration. Client source code and customer data stay private.
