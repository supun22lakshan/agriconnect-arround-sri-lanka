# AgriConnect Around Sri Lanka

A full-stack agricultural marketplace and farmer-support platform connecting Sri Lankan farmers with retail and wholesale buyers.

## Project status

The first development milestone is implemented on **`feature/agriconnect-full-stack`**. The `main` branch is intentionally kept unchanged while development and verification take place.

### Implemented so far

- Email/password registration and login for farmer and buyer roles, using HttpOnly access cookies.
- Farmer registration with farm name, district and province; new farmer accounts start in pending verification.
- Customer registration with buyer type and Sri Lankan NIC format validation (format only, not identity verification).
- Public marketplace browsing with district/category/buyer-type filters and retail/wholesale prices.
- Verified-farmer-only product publishing with required image uploads, freshness and stock validation.
- Farmer inventory dashboard with listing counts and the ability to hide active listings.\n- Public agriculture news and subsidy feed with category filters, publication/expiry controls and source links.\n- Administrator notice publisher with draft/publish workflow and optional English, Sinhala and Tamil translations.
- Frontend production build verified by GitHub Actions; backend syntax workflow is being introduced.

## Architecture

| Directory | Responsibility | Deployment target |
|---|---|---|
| `client/` | React, Vite, Tailwind CSS, routing and English/Sinhala/Tamil UI | Vercel |
| `server/` | Node.js, Express, MongoDB/Mongoose, authentication and Socket.io | Render |
| `ml-service/` | Python FastAPI crop-image analysis API | Render |
| `docs/` | Architecture and development notes | GitHub |

MongoDB Atlas will provide the hosted database. Cloudinary will store uploaded produce and crop images.

## Planned platform modules

- Farmer, retail customer, wholesale customer and administrator roles.
- Farmer profiles and produce listings with mandatory photos, stock and freshness dates.
- Retail and wholesale purchasing workflows.
- Farm pickup locations and agricultural distribution-centre maps.
- Moderated government agriculture notices and subsidy information (initial publishing and public feed implemented).
- Crop and paddy image analysis with model confidence and advisory guidance.
- Seasonal crop analytics with transparent data sources.
- Verified-order farmer reviews.
- Separate real-time bidding and auction experience.
- English, Sinhala and Tamil navigation assistance.
- Weather, messaging, notifications and QR order handover receipts.

## Local development

### Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

### Server

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

### ML service

```bash
cd ml-service
python -m venv .venv
# Activate the virtual environment, then:
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set your own local MongoDB URI and random JWT secrets in `server/.env`. Never commit real credentials.

## Safety and data integrity

- NIC format validation is not proof of identity. Actual identity verification requires an authorised verification process.
- Product expiry and stock rules must be enforced by the API, not only by the browser.
- Auction bids must be validated and persisted atomically on the server.
- Crop-disease predictions are decision-support outputs, not guaranteed diagnoses.
- Government subsidy and distribution information must be sourced from official, current records.

## Development plan

See [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) for the staged implementation sequence.
