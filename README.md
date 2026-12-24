# LUMORA SKIN CARE

Run the storefront with Node.js 20 or newer.

```sh
node preview-server.cjs
```

Open `http://localhost:4173`. The server provides checkout, pricing, reviews and newsletter APIs. Set `PORT` to change the port.

The wishlist and recently viewed products are saved in the visitor's browser. The bag accepts `LUXURIES10` for a 10% discount, which the checkout server also validates.

Newsletter subscriptions are saved with consent timestamps in `.lumora-data/subscribers.json`. For hosting, set `LUMORA_DATA_DIR` to a private, persistent writable directory and back it up securely. The signup endpoint stores subscriptions and does not send campaigns. Static hosting alone cannot handle signups.

Stripe checkout requires server-side configuration. Use a Stripe test key while verifying checkout. Keep `.env` private and never expose secret keys in browser code. See `payments-server.cjs` for supported environment settings.
