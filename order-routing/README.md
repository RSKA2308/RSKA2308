# Which warehouse can ship the whole order?

Run this read-only CFML example on Lucee. Two lines request the same SKU with different casing. The fastest location has five units but three are reserved. The planner combines both lines before evaluating stock, then picks **lake** over **hill** on price.

From this directory run the following command and open http://localhost:8888/index.cfm after startup.

```sh
docker run --rm -p 127.0.0.1:8888:8888 -v "$PWD/index.cfm:/var/www/index.cfm:ro" lucee/lucee:latest
```

Seven assertions run before the JSON response. Try changing the second quantity to 7. The result should require review, with shortages broken down by location. Change the expected assertions when experimenting.

## Boundaries

The sample assumes unique location IDs, trusted delivery estimates and case-insensitive SKUs. It never reserves inventory. A checkout service would need an atomic reservation with a stock version check and an idempotency key to prevent two shoppers claiming the same unit.
