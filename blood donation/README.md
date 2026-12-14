# LifeBonder Blood Donation App

A full-stack blood donation application for donor registration, location-aware search, and private requests to opted-in donors. It uses a React/Vite frontend, an Express API, and MongoDB through Mongoose.

## What is implemented

- Responsive React pages for home, donor registration, donor search, sign-in, dashboard, and about.
- Donor registration with name, email, phone (optional unless phone sharing is selected), age, blood group, state, city, and optional browser geolocation.
- Separate consent to appear in the donor directory and opt-in consent for showing a phone number.
- Account registration and sign-in; a donor profile is linked to the signed-in account.
- Donor controls for editing contact/city details, availability, phone sharing, private-request consent, and removing the donor listing.
- Search by state, city, and blood group. Search can submit the requester's current coordinates to sort results by distance.
- Contact dialog for opted-in donor phone numbers, with Call and Copy Number actions.
- Private blood requests to an individually selected donor who has opted in to receive them; recipient details do not appear in public search.
- Requester history and donor inbox with accept/decline/cancel status actions. The inbox refreshes every 30 seconds while the dashboard is open.
- MongoDB TTL index configured to expire request records after 90 days.
- JWT-backed account registration and sign-in API.
- MongoDB 2dsphere index for donor proximity search.
- Home-page Leaflet coverage map using illustrative sample data.
- CORS configuration, basic security response headers, JSON body size limit, request rate limits, and privacy-focused donor serialization.
- Backend unit tests for donor serialization/model privacy and rate limiting.

## Current limitations

The core donor and request workflows are implemented. This is not a hospital coordination or clinical decision system, and the following integrations remain future work.

- There is no SMS/email delivery, chat, or Socket.IO connection. Private inbox updates use periodic polling rather than instant push notifications.
- Email ownership is not verified by an email provider. Account sign-in controls access to the app, but do not treat it as proof of a verified email address.
- Full account deletion, email verification, and donor consent/audit history are not implemented.
- The home coverage map uses sample locations; it is not a live map of registered donors. Current search results do not expose individual donor coordinates.
- The GoogleDonorMap component exists in the source tree but is not part of the current search flow.
- The project does not verify donor eligibility, blood compatibility, hospital stock, or clinical urgency. Users should confirm details with a licensed hospital or blood bank.

## Privacy and security behavior

- Donor registration is rejected unless the donor consents to public directory listing.
- Public donor results use an allowlist: name, blood group, state, city, and availability. Phone is added only to POST search responses when the donor opted in to sharing. GET search does not include phone.
- Donor email, age, and exact coordinates are not included in public search results. Exact donor coordinates may be stored for distance sorting and are never returned to searchers.
- Requester coordinates are sent only in a POST search body and are not stored by the application.
- Blood-request records are visible only to the signed-in requester and the specifically selected donor account. Request records expire through a MongoDB TTL index after 90 days.
- Donors must separately opt in to receive private requests. Turning that option off cancels pending requests.
- If phone sharing is not selected, the registration handler removes the phone before saving.
- The API does not echo donor registration fields in its success response. Error logging avoids request bodies and donor details.
- Rate limiting is in-memory and per process; it resets on restart and is not a distributed production rate limiter.
- These safeguards are not a security audit or certification. Before production use, add HTTPS, secure secret management and rotation, a reviewed data-retention/deletion process, donor profile controls, durable rate limiting, monitoring, backups, and security testing. Avoid collecting recipient medical/contact information until its access, retention, and sharing rules are defined.

## Tech stack

- Frontend: React 18, React Router, Vite, Leaflet, OpenStreetMap tiles
- Backend: Node.js, Express, Mongoose, MongoDB, JWT, bcryptjs, CORS, dotenv
- Development tools: concurrently, nodemon, Node.js built-in test runner

## Project layout

~~~text
blood donation/
|-- backend/
|   |-- .env.example
|   +-- server/
|       |-- config/
|       |-- controllers/
|       |-- middleware/
|       |-- models/
|       |-- routes/
|       +-- utils/
|-- frontend/
|   |-- .env.example
|   |-- legacy/                 # Earlier static pages, retained
|   |-- src/
|   |   |-- components/
|   |   |-- lib/
|   |   +-- pages/
|   +-- vite.config.js
|-- package.json
+-- README.md
~~~

## Pages

- / — Home page, quick-search entry point, and illustrative coverage map
- /donate — Donor registration
- /search — Donor search and contact actions for donors who share their phone
- /signin — Account registration/sign-in interface
- /dashboard — Live donor availability summary, donor profile controls, private request inbox, and sent-request history. The example emergency queue is sample data.
- /about — Project information

## API

The API base path is /api.

### Health

- GET /api/health — returns {"status":"ok"}

### Accounts

- POST /api/auth/register — body: {"name":"...","email":"...","password":"..."}; returns a JWT and public user fields.
- POST /api/auth/login — body: {"email":"...","password":"..."}; returns a JWT and public user fields.
- Passwords must be 8–128 characters and are hashed with bcryptjs. JWTs expire after seven days. The frontend stores the token in sessionStorage; the remembered email may be stored in localStorage.

### Donors

- POST /api/donors — authenticated donor profile creation. The donor email must match the signed-in account. Requires publicListingConsent: true. sharePhone and acceptRequests are separate opt-ins.
- GET /api/donors/me — gets the current account's private donor profile.
- PATCH /api/donors/me — updates the current account's donor details, availability, and consent settings.
- DELETE /api/donors/me — removes the current account's donor listing and cancels pending incoming requests.
- GET /api/donors/search — filters by query parameters state, city, blood_group, and distance. Exact coordinates cannot be sent via GET.
- POST /api/donors/search — accepts the same filters and optional latitude/longitude in the JSON body. If valid coordinates are supplied, the server performs a geospatial search within the requested distance. Phone is returned only on this POST endpoint and only for donors who opted in.
- POST /api/requests — authenticated requester creates a private request for one opted-in donor. Required data includes recipient name, requested blood group and units, hospital, state/city, needed-by date, urgency, and requester phone.
- GET /api/requests/mine — lists requests created by the signed-in requester.
- GET /api/requests/inbox — lists requests sent to the signed-in donor account.
- PATCH /api/requests/:id/status — requester may cancel a pending request; the selected donor may accept or decline it. Other accounts receive a not-found response.
- Search distance defaults to 10 km and is validated from 1 to 500 km. Without requester coordinates, matching uses the supplied filters; distance does not calculate proximity on its own.

Example POST search:

~~~json
{
  "state": "Uttarakhand",
  "city": "Pithoragarh",
  "blood_group": "B-",
  "distance": 20
}
~~~

When using proximity, add numeric latitude and longitude to the body. Do not put coordinates in a URL.

Current in-memory rate limits: account endpoints share a limit of 10 requests per minute per IP; each donor search route allows 60 requests per minute per IP; donor registration allows 5 requests per hour per IP; request creation allows 10 requests per hour per IP. These are basic development safeguards.

## Setup

### Prerequisites

- Node.js 18 or later and npm
- MongoDB locally, or a reachable MongoDB Atlas cluster

### Install

From the repository's blood donation directory:

~~~bash
npm install
~~~

### Configure environment

Copy the examples to local environment files:

- backend/.env.example → backend/.env
- frontend/.env.example → frontend/.env

Set backend values:

~~~env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/blood-donation-app
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
~~~

For Atlas, use the cluster connection string as MONGODB_URI, with a database user limited to the app database and the required network access configured. URL-encode reserved characters in the username or password. Never commit or paste real credentials into source files, screenshots, or chat.

Set frontend values as needed:

~~~env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
~~~

The current app uses the API base URL for backend calls. The optional Maps key is for the Google map component, which is not currently wired into the search page. The home coverage map uses Leaflet/OpenStreetMap sample data.

Keep .env files private. If Vite selects another port because 5173 is busy, update backend CLIENT_ORIGIN to the exact frontend origin and restart the backend.

### Run locally

From the blood donation directory:

~~~bash
npm run dev
~~~

This starts the backend and frontend together. The API normally listens at http://localhost:3000; Vite normally starts at http://localhost:5173 and may choose another available port. Open the exact Local URL printed by Vite.

To run services separately:

~~~bash
npm run server:dev
npm run client:dev
~~~

### Build and preview

~~~bash
npm run build
npm run preview
~~~

The production frontend build is written to frontend/dist.

## Scripts

- npm run dev — run backend with nodemon and the Vite frontend
- npm run server:dev — run backend with nodemon
- npm run client:dev — run Vite only
- npm run server — run backend with Node
- npm run build — build the frontend
- npm run preview — preview the production frontend build
- npm test — run backend tests with Node's built-in test runner

## License

No license is currently specified. Add a license before redistributing the project.
