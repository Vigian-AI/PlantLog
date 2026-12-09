# PlantLog

PlantLog is a React Native (Expo) plant catalog backed by a Go API and Supabase.

## Backend

1. Run [`backend/migrations/001_catalog.sql`](backend/migrations/001_catalog.sql) in the Supabase SQL Editor.
2. Keep the existing Supabase secrets in the repository-root `.env`. The backend reads that file when started from the `backend` folder; do not copy secret keys to the frontend.
3. Start the API:

   ```powershell
   Push-Location backend
   go run ./cmd/api
   Pop-Location
   ```

   The API listens on port `8080` by default. `GET /health` checks the local server.
4. To enable plant management, set the seller's `profiles.peran` to `penjual` in Supabase.

## Frontend

1. Copy `frontend/.env.example` to `frontend/.env`.
2. Set `EXPO_PUBLIC_API_URL` to the backend URL ending in `/api/v1`. For a physical phone, use the development computer's LAN IP instead of `localhost`.
3. Start Expo:

   ```powershell
   Push-Location frontend
   npm install
   npm start
   Pop-Location
   ```

   Without `EXPO_PUBLIC_API_URL`, the catalog displays clearly labeled local preview data.

Run `npm run lint` and `npm run typecheck` from `frontend` to validate the app.
