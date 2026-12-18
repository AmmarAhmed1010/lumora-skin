# Store support

Run `node preview-server.cjs` to serve the storefront and support APIs.

Reviews are published after a paid order containing the selected product is
verified and the store operator approves the submission.

```sh
node manage-trust.cjs reviews
node manage-trust.cjs approve <review-id>
node manage-trust.cjs reject <review-id>
node manage-trust.cjs fulfill <stripe-checkout-reference> Shipped https://carrier.example/tracking
```

Stripe verification requires the payment configuration. Fulfillment updates
require an existing webhook payment record.

For email orders, register or update an order with
`node manage-trust.cjs order <order.json>`. Example input

```json
{
  "reference": "LUM-1001",
  "email": "customer@example.com",
  "paid": true,
  "items": ["glow-serum"],
  "status": "Processing",
  "trackingUrl": ""
}
```

Valid statuses are Processing, Shipped, Delivered and Cancelled. Use the same
reference and email for tracking and review verification. Set
`LUMORA_RETURN_POLICY` in the environment or .env to publish the store's return
terms. Shipping details use the payment server's shipping configuration.
Confirm these settings and contact details before launch.

Records are stored in `.lumora-data` by default. Set `LUMORA_DATA_DIR` to a
private persistent directory in production and restrict access to operators.
