
# Cloudflare Pages Setup

Env vars (Preview & Production):
- `SQUARE_ENV` = `sandbox` (test) or `production` (live)
- `SQUARE_ACCESS_TOKEN` = your token (SECRET)
- `SQUARE_APPLICATION_ID` = your app id (publishable)
- *(optional)* `SQUARE_LOCATION_ID` = your location id (omit to auto-detect)

Checks:
- `/api/health` → `{ ok: true }`
- `/api/locations` → see your locations
- `/shop.html` → live inventory with location-aware pricing
