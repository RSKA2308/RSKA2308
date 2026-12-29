# Inventory updates and stock lookup on AWS Lambda

A fictional shop receives an update saying eight mugs are available. A newer update says zero. If the first message arrives again, the storefront must still show zero.

This example separates the write and read paths. Both use the same DynamoDB record and a per-SKU version supplied by the producer.

```mermaid
flowchart LR
  Q[SQS] --> W[Python Lambda]
  Q -->|Repeated failures| D[Dead-letter queue]
  W -->|Conditional write| T[(DynamoDB)]
  A[API Gateway] --> R[Node.js Lambda]
  R -->|Consistent read| T
```

## 1. Process inventory updates

[Python worker](worker/app.py) · [Batch tests](tests/test_worker.py)

Each SQS message body contains an absolute stock count. Try the following sequence for one SKU.

| Version | Available | Result |
| ---: | ---: | --- |
| 4 | 8 | Create the record |
| 5 | 0 | Replace the previous count |
| 4 | 8 | Ignore the late update |
| 5 | 0 | Acknowledge the duplicate |
| 5 | 3 | Retry the conflicting message for review |

A conditional write compares versions inside DynamoDB. The worker returns only failed message IDs to SQS so successful records in a mixed batch stay acknowledged. Repeated failures move to a dead-letter queue. Versions must increase per SKU across all writers. A conflicting older version is ignored once a newer snapshot supersedes it.

## 2. Read stock through an API

[Node.js handler](api/index.mjs) · [Response tests](tests/api.test.mjs)

A signed `GET /inventory/MUG-1` request after the first two updates returns HTTP 200 with this body.

```json
{"sku":"MUG-1","available":0,"version":5}
```

Invalid identifiers return 400, missing products return 404 and unavailable storage returns 503. A consistent read sees the latest committed count. It cannot see an update still waiting in the queue.

## Run without an AWS account

From this folder, use Python 3.13 and Node.js 24.

```sh
python -m unittest discover -s tests
node --test tests/api.test.mjs
```

The tests use an in-memory table and injected reads. GitHub Actions also checks the [AWS SAM template](template.yaml) with cfn-lint. The template scopes each function to its own database operation and requires IAM authorization on the API.

This is a standalone engineering sample. The tests do not provision resources or exercise live AWS endpoints. A production rollout would need producer and caller permissions, monitoring for queue age and dead letters, and integration tests in an isolated account.
