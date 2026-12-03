# Rizq e Halal

A React + Vite storefront for a halal essentials marketplace, currently in development.

## Stack

- React 19 + Vite
- Supabase Auth and Postgres
- Cloudflare for deployment (to be connected)

## Supabase setup

The dedicated Supabase project is in the India region.

Set these build environment variables in your local `.env` file and in the Cloudflare deployment settings:

```env
VITE_SUPABASE_URL=https://hqcipiszqdvisescbghj.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Use the project's **publishable** key only in the browser. Never place a Supabase secret or service-role key in this repository or any `VITE_*` variable.

## Database

The project currently has these tables in the `public` schema:

- `categories`
- `products`
- `profiles`
- `orders`
- `order_items`

Row Level Security is enabled on all five tables. Public visitors can read active categories and products. Signed-in customers can access only their own profile and order history. Order creation and product administration are intentionally not exposed to browser clients yet; those operations will be added through a secure server-side workflow.

Initial categories are seeded. Product listings will be added after product details, prices, stock and suppliers are confirmed.

## Run locally

```bash
npm install
npm run dev
```

## Current status

- [x] Storefront foundation and responsive styling
- [x] Interactive basket preview
- [x] Supabase project and initial database schema
- [x] Customer email/password sign-in and registration UI
- [x] Product catalogue reads from Supabase
- [ ] Add confirmed product inventory
- [ ] Secure order creation and order management
- [ ] Admin dashboard and admin authorization
- [ ] WhatsApp contact and verified business details
- [ ] Payment gateway integration and testing
- [ ] Cloudflare deployment and production environment variables

This is a development build, not yet ready to accept real orders or payments. Product catalogue, delivery, payment and business details must be confirmed before launch.
