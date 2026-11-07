<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Public shop (`/`, `/order/$reference`) never reads tables from the browser; it only calls server functions in `src/lib/shop.functions.ts` that return safe fields — tables stay admin-only under RLS.
- Order fulfilment goes through the `public.fulfil_order` SQL function (service role only) so voucher claiming and subscription creation happen atomically and only once per order.
- Payment webhooks never trust their payload: they extract our reference and `settleOrder` re-verifies with the gateway before fulfilling.
- JuniPay Direct Access requests sign fresh RS256 tokens server-side from the configured private key for both checkout and verification; stored bearer tokens are a fallback only when no private key is configured, matching the provider's API authentication contract.
- Payment settings validate new private keys as unencrypted RSA PEM server-side before writing; browser checks provide field feedback, and validation errors never contain key material.
