# velvetbackend

Standalone **NestJS + npm + Drizzle + PostgreSQL** monolithic backend for VelvetBook (no pnpm, no Turborepo, no workspaces).

Contains all modules ported from `digitaloffice/apps/api` plus upgraded schemas and APIs matching the full `velvetbusinessfrontend` onboarding flow (including multi-store/franchise, normalized products & categories, visibility settings, banner styling, staff documents/skills/age, onboarding progress & submit, and 700MB `.mp4`/`.webm`/`.mov` video uploads).

## Setup

1. Copy `.env.example` to `.env` and fill in your fresh PostgreSQL `DATABASE_URL`, JWT secrets, and SMTP credentials.
2. Push or migrate the database schema (39 tables):
   ```bash
   npm run db:push
   # or
   npm run db:migrate
   ```
3. Run the server:
   ```bash
   npm run start:dev
   ```
   Defaults to `http://localhost:3000`. Run `velvetbusinessfrontend` on `http://localhost:3001` (already allowed by CORS with `x-store-id` header support).

## New Onboarding & Multi-Store Endpoints

All routes are guarded by JWT (`Authorization: Bearer <access_token>`) and accept an optional `x-store-id` header to target a specific store/branch (defaults to the account's main store).

### Onboarding State & Submit
- `GET /organizations/onboarding/state` — single-call hydration (stores, org profile, services, categories, products, staff, visibility, banners)
- `PATCH /organizations/onboarding/progress` — saves `currentStep`, `completedSteps`, `skippedSteps`
- `POST /organizations/onboarding/submit` — validates required fields and moves store to `PENDING`

### Multi-Store / Franchise
- `GET /organizations/stores`
- `POST /organizations/stores`
- `DELETE /organizations/stores/:storeId`
- `POST /organizations/stores/copy` — copies `services`, `products`, `staff`, or `visibility` between stores

### Products & Product Categories
- `GET /organizations/products`, `POST /organizations/products`, `PUT /organizations/products/:productId`, `DELETE /organizations/products/:productId`, `PATCH /organizations/products/reorder`
- `POST /organizations/products/upload-image`
- `GET /organizations/products/categories`, `POST /organizations/products/categories`, `PATCH /organizations/products/categories/:id`, `DELETE /organizations/products/categories/:id`, `POST /organizations/products/categories/upload-image`

### Services & Staff Additions
- `PATCH /organizations/services/reorder`
- `PATCH /organizations/experts/reorder`
- `POST /organizations/experts/upload-document` — PDF/image upload for certifications & licenses
- `DELETE /organizations/experts/:expertId` — now performs real DB unlink

### Visibility
- `GET /organizations/visibility`
- `PUT /organizations/visibility` — validates exclusive/at-least-one pairs and syncs `loyaltyPointsEnabled`
