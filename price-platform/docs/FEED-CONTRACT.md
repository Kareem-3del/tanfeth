# Tanfeeth → Price platform feed (v1)

The price platform is **central**: many Tanfeeth deployments (one per government entity, R-11)
push to it. Each deployment is registered on the platform as a *source* and gets its own API key.
The platform never reaches into a deployment; the deployment pushes outbound only.

## When a contract is sent

Only **approved** contracts: status `ongoing`, `suspended`, `completed`, `closed`, `expired`.
Never `draft` or `cancelled`. Offers and the entity's estimate travel **with** their contract, so
no bidder price leaves Tanfeeth before a contract on that competition is approved (stricter than
the in-app catalog rule, which records offer prices at financial opening).

A contract is re-sent when anything in its payload changes (the sender compares a payload hash).
The platform upserts by `(source, contract.externalId)` and replaces that contract's observations.

## Request

```
POST {PRICE_PLATFORM_URL}/api/ingest/contracts
Authorization: Bearer {PRICE_PLATFORM_KEY}
Content-Type: application/json
X-Feed-Version: 1
```

```jsonc
{
  "feedVersion": 1,
  "sentAt": "2026-11-30T10:00:00.000Z",
  "source": {
    "entityName": "string",          // entity profile name
    "city": "string | null"          // entity profile city
  },
  "contract": {
    "externalId": "uuid",
    "number": "string | null",
    "title": "string",
    "status": "ongoing | suspended | completed | closed | expired",
    "contractDate": "YYYY-MM-DD | null",   // signing date if known, else start date
    "startDate": "YYYY-MM-DD | null",
    "endDate": "YYYY-MM-DD | null",
    "value": 0,                      // total contract value (SAR) or null
    "department": "string | null",
    "city": "string | null",         // execution city if known, else null (platform falls back to source.city)
    "activity": "string | null",     // Etimad activity / project classification text
    "competitionExternalId": "uuid | null",
    "contractor": { "name": "string | null", "unifiedNumber": "string | null", "crNumber": "string | null" },
    "updatedAt": "ISO datetime"
  },
  "lines": [                         // contract BoQ lines = the price actually agreed
    {
      "externalId": "uuid",
      "itemNumber": "string | null",
      "description": "string",
      "unit": "string | null",
      "quantity": 0,
      "unitPrice": 0,
      "catalogItem": null            // or CatalogRef (below)
    }
  ],
  "offers": [                        // every bidder on the contract's competition (empty if none)
    {
      "externalId": "uuid",
      "bidder": { "name": "string | null", "unifiedNumber": "string | null", "crNumber": "string | null" },
      "awarded": true,
      "totalValue": 0,               // offer total or null
      "submittedAt": "ISO datetime | null",
      "lines": [ { "description": "string", "unit": "string | null", "quantity": 0, "unitPrice": 0, "catalogItem": null } ]
    }
  ],
  "estimate": {                      // the entity's own estimate («الإدارة»): sealed value + BoQ prices
    "totalValue": 0,                 // competition estimated value (revealed by now) or null
    "date": "YYYY-MM-DD | null",
    "lines": [ { "description": "string", "unit": "string | null", "quantity": 0, "unitPrice": 0, "catalogItem": null } ]
  }
}
```

`CatalogRef`:

```jsonc
{ "externalId": "uuid", "name": "string", "unit": "string | null",
  "classificationCode": "8-digit UNSPSC | null", "category": "string | null" }
```

Numbers are plain JSON numbers in SAR. Any field may be `null` when Tanfeeth does not know it;
the platform cleans and fills what it can (and marks what it inferred).

## Response

`200 { "accepted": true, "contractId": "<platform id>", "observations": <n> }`
`401` bad key · `422` payload rejected (body says why; the sender logs it and does not retry until the payload changes).
