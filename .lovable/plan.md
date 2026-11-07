# Public voucher shop with Mobile Money (Paystack + JuniPay)

## What you get
1. **Packages** (Settings > Packages): create time packages with name, duration and price. Starting set: 3 hours GH₵2, 1 day GH₵5, 1 week GH₵15, 28 days GH₵50. You can edit, reorder, hide or add more.
2. **Stock by package**: the voucher stock panel gets a package picker. Upload, import and export happen per package, and each package shows how many vouchers are left. Vouchers you already have go into "28 days".
3. **Admin Add Subscriber**: choosing a package fills in the duration and takes the next voucher from that package's stock. Manual entry still works.
4. **Public landing page** at `/` (open to everyone, no login):
   - Branded hero with package cards (price, duration). Packages with no stock show "Sold out".
   - Buyer enters name, phone and MoMo network, then pays.
   - After payment: a success screen with the voucher (copy button), plus an SMS with the voucher.
   - "Check my purchase" lookup by payment reference, in case the buyer closes the page.
5. **Admin dashboard** moves to `/admin`. Login stays the same.
6. **Gateway switch** (Settings > Payments): turn Paystack and JuniPay on or off. Buyers use whichever one is on. If both are on, Paystack goes first. Keys are saved here like the SMS keys.
7. **Sales**: each paid order creates (or reuses, matched by phone) a customer plus a subscription with the voucher and expiry. It appears in the subscriber list and gets the usual expiry reminders. There's also a new Sales tab listing orders, status, gateway and amount, with today's and this month's revenue.

## Flow
```text
Buyer picks package -> enters phone -> gateway checkout (MoMo prompt)
  -> gateway calls our webhook -> we check the payment with the gateway
  -> reserve a voucher from that package -> create subscription -> send SMS
  -> success page reads the order and shows the voucher
```

## Technical details
- New tables: `packages` (name, duration_minutes, price_pesewas, active, sort) and `orders` (package_id, name, phone, amount, gateway, reference unique, status pending/paid/failed/fulfilled, voucher_code, subscription_id). New column `voucher_stock.package_id`. Existing vouchers go to the 28-day package. Admin-only RLS. The public side never reads tables directly; it only goes through server functions that return safe fields.
- Short packages: `subscriptions` gets `duration_minutes`/`expires_at`. Expiry is calculated to the minute for hour-based packages. Reminders skip packages shorter than 1 day, since a 3-day reminder makes no sense for them.
- `payment_settings` row (keys, enabled flags, same restrictive no-client-access policy as `sms_settings`).
- Server functions: `listPublicPackages`, `createOrder` (checks stock, sets up the transaction with Paystack `/transaction/initialize` or JuniPay, and returns the checkout URL), and `getOrderByReference` (gives the voucher only for paid orders).
- Webhooks: `/api/public/payments/paystack` (HMAC-SHA512 signature check, then `/transaction/verify`) and `/api/public/payments/junipay` (signature or token check, then a status lookup). Fulfilment runs once per order, and a voucher is claimed with an atomic `UPDATE ... WHERE used=false RETURNING`, so two buyers can never get the same voucher.
- Fulfilment reuses the existing SMS sender and SMS log.
- Tests: expiry calculation for 3h, 1 week and 28d; price formatting; a webhook replay does not create a second subscription.

## What I need from you after building
- Paystack secret key, and your JuniPay API credentials and docs/merchant details. I'll confirm JuniPay's API format once you share them.
- Paste the webhook URLs I show you into each gateway's dashboard.
- Payments only work on the published site.
