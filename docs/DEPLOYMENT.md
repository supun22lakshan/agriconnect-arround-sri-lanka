# Deployment Guide

The production frontend is published at [AgriConnect on Vercel](https://agriconnect-arround-sri-lanka.vercel.app/). The API and Crop Doctor run as separate Render services, with MongoDB Atlas and Cloudinary configured independently. This guide records the hosting layout and the checks required to keep those services correctly connected; always confirm the current service URLs and environment values in the provider dashboards.

## 1. Services and build settings

The repository includes a Render Blueprint at [`render.yaml`](../render.yaml) for the API and Crop Doctor services. In Render, create a new Blueprint Instance and select this repository. The Blueprint intentionally leaves database, authentication, Cloudinary and frontend-origin values for private configuration. Review the selected plans and expected resource limits before creating services.

For Vercel, import the repository, set the project root to `client`, use `npm install` as the install command, `npm run build` as the build command and `dist` as the output directory. The `client/vercel.json` file supplies the SPA fallback needed by React Router direct links and page refreshes.

| Service | Root directory | Build / install | Start |
|---|---|---|---|
| Frontend (Vercel) | `client` | `npm install && npm run build` | Vercel static output: `dist` |
| API (Render Web Service) | `server` | `npm install` | `npm start` |
| Crop Doctor (Render Web Service) | `ml-service` | `pip install -r requirements.txt` | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |

The Render Blueprint pins the API to Node.js 24.22.1. The package engine range allows Node.js 20.19.0 through 24.x (required by Mongoose 9) and deliberately sets an upper bound to avoid unexpected major-version changes. The repository's Render Blueprint defines the API and Crop Doctor service configuration; confirm that each Render service is linked to the intended production branch and that its latest deployment completed successfully. A GitHub merge alone does not prove that a Render deployment or environment-variable update succeeded.

## 2. Frontend environment variables

Set these in the Vercel project settings before building:

| Variable | Value |
|---|---|
| `VITE_API_URL` | The public API origin followed by `/api`, e.g. `https://YOUR-API-HOST/api` |
| `VITE_SOCKET_URL` | The public API origin, e.g. `https://YOUR-API-HOST` |
| `VITE_ML_API_URL` | The public ML service origin, e.g. `https://YOUR-ML-HOST` |
| `VITE_MAP_TILE_URL` | Optional; defaults to the OpenStreetMap tile URL in the example file |

Vite variables are embedded in the browser bundle. Never put database passwords, JWT secrets, Cloudinary secrets or administrator credentials in any `VITE_*` variable.

## 3. Backend environment variables

Configure these privately in the Render API service:

- `NODE_ENV=production`
- `MONGODB_URI`: MongoDB Atlas connection string. Use a deployment that supports transactions (Atlas replica set) because order and auction checkout use MongoDB transactions.
- `JWT_ACCESS_SECRET`: a unique, randomly generated secret with at least 32 characters.
- `CLIENT_URL`: exact frontend origin(s), comma-separated if more than one is intentionally allowed. Do not include paths.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: required for image uploads.
- `ML_SERVICE_URL`: the public ML service origin if the backend integration needs it.

Render supplies `PORT`; the API reads it automatically. Set `ML_SERVICE_URL` to the deployed Crop Doctor service origin. Set `CLIENT_URL` to the exact Vercel production origin. Do not commit real values to the repository.

Check the API health endpoint using the public API origin shown in Render: append `/api/health`. The API root itself is not a health route and may return a 404 JSON response. Do not publish private environment values or paste credentials into documentation.

## 4. Crop Doctor environment variables

Configure these privately in the Render ML service:

- `CLIENT_URL`: exact frontend origin(s), comma-separated if needed.
- `MAX_UPLOAD_MB=8` (the API clamps the configured value to a maximum of 12 MB).
- `MODEL_REPO_ID=amritrajbhagat31/plant-disease-vit`
- `MODEL_REVISION=78f9620`
- `MODEL_FILENAME=model_int8.onnx`
- `MODEL_LABELS_PATH=./app/labels.json`
- `MODEL_LABELS_CONFIRMED=false`
- Optional `MODEL_PATH`: set only when a model file is already present in the service container; if set, it overrides downloading the model from the model repository. Leave it unset when using the configured model repository.

**Keep `MODEL_LABELS_CONFIRMED=false`.** The current label file is a candidate list, not independently verified against the exact output order of the selected checkpoint. The ML health endpoint should report `model_ready: false`, and diagnosis requests should safely return service unavailable until that mapping is verified. Do not enable it just to make the health check green.

In Vercel, confirm `VITE_API_URL` points to the public API origin plus `/api`, `VITE_SOCKET_URL` points to the API origin, and `VITE_ML_API_URL` points to the public Crop Doctor origin. Redeploy the frontend after changing these values. Check the Crop Doctor `/health` endpoint using its Render public origin. A healthy service process with `model_ready: false` is expected while the label-order gate remains closed.

## 5. One-time administrator setup

Only after the API and database are configured, run the one-time seed command in a trusted environment:

```bash
cd server
npm run admin:create
```

Supply `MONGODB_URI`, `ADMIN_NAME`, `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 14 characters through the private environment for that one-time execution. Never put these values in source control, issue comments or chat. Remove the bootstrap credentials from the execution environment afterward. The script will not promote an existing non-admin account.

## 6. Release smoke-test checklist

Run these checks against staging whenever possible, and repeat the critical availability and account checks after production configuration changes:

- [ ] Frontend loads over HTTPS and can reach the API.
- [ ] `/api/health` returns success.
- [ ] Registration, login, logout and session restoration work with the signed access-token cookie.
- [ ] Farmer registration remains pending until an administrator verifies the account.
- [ ] Verified farmer can upload an image and publish a listing.
- [ ] Customer can filter listings, save produce and create a test order.
- [ ] Farmer can update order status and inventory; customer sees the updates.
- [ ] Order cancellation restores stock correctly; test only with disposable staging data.
- [ ] Transaction-dependent order and auction flows work on the chosen MongoDB deployment.
- [ ] Admin can publish a test notice and manage a test service-centre record.
- [ ] Notification inbox loads and marks notifications read.
- [ ] Crop Doctor health reports the expected gated state; do not treat model inference as available until label order and field suitability are independently validated.
- [ ] Review server logs for unexpected errors and confirm secrets are absent from client bundles.

## 7. Known release limitations

- PayHere/card payments are not enabled; current supported options are farm pickup payment and cash on delivery.
- Courier provider integration, driver assignment and GPS tracking are not included.
- In-app notifications poll while the app is open; browser push, email and SMS are not implemented.
- Service-centre records and government notices must be populated from verified, current official sources.
- NIC checks validate format only; they are not identity verification.
- Crop Doctor predictions are preliminary model outputs, not confirmed diagnoses, and the model is not independently validated for Sri Lankan field conditions.
- Passing CI does not replace security review, staging tests, monitoring, backups or an operational support plan.
