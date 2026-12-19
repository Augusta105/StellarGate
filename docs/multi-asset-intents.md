# Multi-asset intents (issue #1204)

## Problem

An intent is priced in exactly one asset. A merchant who accepts both XLM and
USDC has to make the customer choose before the intent exists, or create two
intents with two memos and work out which one was paid.

## Goal

One intent accepts several `(asset, amount)` pairs. All of them share one
memo and one destination. The first matching payment settles the intent.

## API

`POST /payments` accepts `accept`, a list of 1 to 4 `{asset, amount}` objects:

```json
{
  "accept": [
    { "asset": "XLM", "amount": "100.00" },
    { "asset": "USDC", "amount": "10.00" }
  ],
  "webhook_url": "https://merchant.example/hook"
}
```

- `accept` replaces `asset`, `amount` and `price`. Sending any of those with
  `accept` returns `400 invalid_request`.
- Each asset must be on the allow-list and may appear only once. An asset
  listed twice is rejected.
- `price` is not supported with `accept`. Fiat conversion for several assets
  would need one quote per pair, which is a separate design.
- The response carries `accepts`, listing the pairs in the order given. `asset`
  and `amount` describe the first pair until a payment settles the intent.
- Single-asset intents are unchanged. They store no extra rows and their
  responses have no `accepts` field.

## Storage

A new table, `payment_alternatives(payment_id, asset, asset_issuer, amount,
position)`, holds every pair of a multi-asset intent, in order. The intent's
`payments` row mirrors the first pair, so single-asset readers keep working.
Intents with one asset have no rows in this table.

## Matching and settlement

1. **Unpriced intent** (`paid_amount` is NULL). The reconciler tries each
   accepted pair in order against the incoming Horizon payment, using the same
   checks as today: successful, correct destination and memo, correct asset and
   issuer. The first pair that matches is the one the payment paid.
2. **Lock.** If that pair is not the intent's current pair, the intent is
   re-priced to it in one conditional `UPDATE` (`status = 'pending' AND
   paid_amount IS NULL`). Only one racing reconciler can win the lock. The loser
   re-reads the intent and continues against the winner's outcome. A payment in a
   different asset is then ignored, or reported as post-terminal if the intent has
   already settled.
3. **Priced intent.** From here on, the intent behaves exactly like a
   single-asset intent priced in the locked pair. Later payments must match the
   locked asset and issuer. Top-ups are only accepted in that asset.

## Overpay and underpay

These are unchanged, and apply to the locked pair:

| Scenario | Status | Webhook |
|---|---|---|
| Paid exactly the pair's amount | `completed` | `payment.completed` |
| Paid more than the pair's amount | `completed` | `payment.overpaid`, `delta` = excess |
| Paid less than the pair's amount | `underpaid` | `payment.underpaid`, `delta` = shortfall |
| Top-up reaches the amount, or exceeds it | `completed` | `payment.completed` or `payment.overpaid` |

Consequences:

- No conversion happens between pairs. A payment of 9 USDC against a `10.00`
  USDC pair is underpaid. It is not treated as an equivalent XLM amount.
- A customer who pays a short amount in one asset cannot finish in another.
  The intent is locked to the asset of the first payment. This keeps the
  received-amount ledger in a single unit.

## Payments after settlement

Once an intent is `completed` or `expired`, a payment in any of its accepted
pairs, to the same memo, fires `payment.unexpected` with the amount, so the
merchant can refund. This covers a second payment in a different accepted asset.
The status does not change.

## Webhooks

The `payment.*` payloads are unchanged. `asset`, `amount` and `paid_amount`
describe the pair that settled the intent, because the intent is re-priced
before its settlement is written. `accepts` is not included in webhook payloads.

## Limitations and follow-ups

- `GET /payments/{id}` does not yet return `accepts`. Only the create response
  does.
- Reconciliation that fails after the lock is written, and is retried, may
  re-lock the intent to a different pair. This needs a failed settlement write
  combined with a different-asset payment, which is rare, but it is not closed.
- Checkout pages that poll `GET /payments/{id}` will see only the primary pair
  until `accepts` is added there.
