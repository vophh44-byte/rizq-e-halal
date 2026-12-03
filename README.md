# Rizq e Halal

A React + Vite starter storefront for the Rizq e Halal project.

## Run locally

1. Install Node.js (LTS).
2. In this folder, run `npm install`.
3. Run `npm run dev` and open the local URL shown in the terminal.
4. Run `npm run build` to create the production build in `dist/`.

## Current stage

This is a front-end starter with sample products, category filters and a demo basket. It does not yet have real customer accounts, database storage, order processing, WhatsApp support or online payments. Sample products, prices and contact details must be reviewed before launch.

## Planned next steps

- Create a dedicated Supabase project for Rizq e Halal.
- Add authentication and database tables with Row Level Security.
- Add product and order management for the admin.
- Connect a verified WhatsApp contact.
- Add a payment provider after business and merchant eligibility checks.
- Deploy the site using Cloudflare.

Never put a Supabase service-role or secret key in browser code or commit secrets to GitHub.