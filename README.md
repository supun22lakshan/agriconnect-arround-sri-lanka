# AgriConnect Around Sri Lanka

A full-stack agricultural marketplace and farmer-support platform designed to connect Sri Lankan farmers with retail and wholesale buyers.

## Live demo

**Frontend:** [https://agriconnect-arround-sri-lanka.vercel.app/](https://agriconnect-arround-sri-lanka.vercel.app/)

**Source code:** [GitHub repository](https://github.com/supun22lakshan/agriconnect-arround-sri-lanka)

AgriConnect is a full-stack project with a deployed web interface and a separately hosted API, database and crop-support service. Availability of account, marketplace, upload and analysis workflows depends on the corresponding hosted services and private environment configuration. The API root is not a health endpoint; use `/api/health` when checking API availability.

## Key capabilities implemented

### Marketplace and accounts
- Farmer and customer registration/login with role-based access and HttpOnly authentication cookies.
- Farmer verification workflow with administrator review and audit history.
- Produce listings with images, freshness dates, stock and retail/wholesale pricing.
- Search, filtering, sorting and pagination.
- Saved produce, configurable price/availability alerts and comparison of up to three listings.

### Orders and farmer tools
- Single-product checkout with farm pickup or cash-on-delivery options.
- Farmer order management, order status history and customer order tracking.
- Delivery detail updates (manual; no courier integration).
- Inventory adjustments, low-stock thresholds and stock movement history.
- Verified-order farmer reviews and ratings.
- Live bidding with farmer winner confirmation and auction checkout.

### Agricultural support
- Agriculture news/subsidy publishing workflow with source links and validity dates.
- Agrarian service-centre directory and map management (requires verified centre records).
- Crop Doctor image-analysis API integration with an ONNX model readiness gate.
- English, Sinhala and Tamil interface foundations.

### Notifications
- Persistent in-app notification inbox for supported order, delivery, bidding, review, verification, price and availability events.
- The interface polls for updates while open. Browser push, email and SMS delivery are not implemented.

## Technology stack

| Layer | Technologies | Intended hosting |
|---|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, i18next, Leaflet, Recharts | Vercel |
| Backend | Node.js, Express, MongoDB, Mongoose, JWT, Socket.IO | Render |
| Image analysis | Python, FastAPI, ONNX Runtime, Pillow | Render |
| Media storage | Cloudinary | Cloudinary |
| Database | MongoDB Atlas | MongoDB Atlas |

## Repository structure

- `client/` — React frontend
- `server/` — Express API and MongoDB models
- `ml-service/` — crop image analysis service
- `docs/` — API, deployment and development documentation

## Local development

### Frontend
```bash
cd client
npm install
cp .env.example .env
npm run dev
```

### Backend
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

Set local environment variables using the example files. Never commit real credentials. For hosted environments, configure secrets directly in the hosting provider.

## Release and operational notes

- Configure MongoDB Atlas, Cloudinary, Vercel, Render and all environment variables before production deployment.
- Order and auction checkout use MongoDB transactions; use a MongoDB deployment that supports transactions, such as an Atlas replica set.
- Create the initial administrator securely using the documented `npm run admin:create` workflow and private environment variables. Never place administrator credentials in source control.
- Crop Doctor inference intentionally remains disabled until the exact class-label ordering for the selected checkpoint is independently verified. Its output is not a confirmed diagnosis and has not been independently validated for Sri Lankan field conditions.
- Populate agrarian service centres and public subsidy notices only with verified, current official information.
- NIC validation checks format only; it does not establish identity.
- PayHere/card payments, courier integrations, GPS driver tracking, browser push, email and SMS notifications are not implemented.
- The application has CI checks, but a passing build or syntax check does not replace staging smoke tests, security review or production configuration validation.

## Documentation

- [API documentation](docs/API.md)
- [Deployment and release smoke-test guide](docs/DEPLOYMENT.md)
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md)

## Current verification

Check the [GitHub Actions workflows](https://github.com/supun22lakshan/agriconnect-arround-sri-lanka/actions) and complete the staging release checklist in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The merge does not itself provision hosting, database or administrator accounts.
