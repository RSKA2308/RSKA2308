// API Gateway HTTP API v2 supplies the path parameter after IAM authorization.
let client;

async function lookup(sku) {
  const { DynamoDBClient, GetItemCommand } = await import('@aws-sdk/client-dynamodb');
  client ??= new DynamoDBClient({});
  const { Item } = await client.send(new GetItemCommand({
    TableName: process.env.TABLE_NAME,
    Key: { sku: { S: sku } },
    ConsistentRead: true,
    ProjectionExpression: '#a, #v',
    ExpressionAttributeNames: { '#a': 'available', '#v': 'version' },
  }));
  return Item;
}

function reply(statusCode, data) {
  return {
    statusCode,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    body: JSON.stringify(data),
  };
}

export async function query(event, read = lookup) {
  const sku = event?.pathParameters?.sku;
  if (typeof sku !== 'string' || !/^[A-Z0-9-]{1,40}$/.test(sku)) {
    return reply(400, { error: 'Invalid SKU' });
  }
  try {
    const row = await read(sku);
    if (!row) return reply(404, { error: 'Unknown SKU' });
    const available = Number(row.available.N);
    const version = Number(row.version.N);
    if (!Number.isSafeInteger(available) || available < 0 || available > 10_000_000 ||
        !Number.isSafeInteger(version) || version < 1) {
      throw new RangeError('Invalid inventory record');
    }
    return reply(200, { sku, available, version });
  } catch {
    // Database failures must never be presented as sold-out products.
    return reply(503, { error: 'Inventory unavailable' });
  }
}

export const handler = async event => query(event);
