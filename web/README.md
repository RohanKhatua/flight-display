# Flight Display on the web

**Live:** https://flights.rohankhatua.dev

The browser version of the `flight-display` CLI: a live airport departure
board of the aircraft around you, with a radar view and route details.

## How it works

```mermaid
flowchart LR
  B[Browser] -- "/api/aircraft every 10 s" --> W[Cloudflare Worker]
  W -- "edge cache, 8 s, keyed on a 0.1° grid" --> C[(Cache API)]
  W -- 1st --> F[adsb.fi]
  W -- fallback --> L[adsb.lol]
  W -- fallback --> O[OpenSky]
  B -- "/api/routes, batches of 12" --> W
  W -- "cached 12 h" --> D[adsbdb]
```

- **One upstream call per area.** The Worker snaps each viewer's position to
  a 0.1° grid and pads the search radius by 8 km to cover the snap, so
  everyone near the same spot shares one cached response. Simultaneous cache
  misses in an isolate share one upstream request too. The browser trims the
  result back to its own circle.
- **Feeds fail over.** adsb.fi first, then adsb.lol, then OpenSky. If all
  three fail, the Worker serves its last copy (kept 10 minutes) marked stale.
- **Routes** come from adsbdb, cached 12 hours per callsign (6 hours when
  unknown). The browser asks for the nearest flights first, at most 24 per
  poll.
- **Location** starts from Cloudflare's IP geolocation (`request.cf`), so no
  third party sees the visitor. "Use my location" asks the browser for a
  precise one. Shared links round positions to two decimals (about 1 km).
- **Limits.** 60 API requests a minute per IP (a Workers rate-limit binding),
  strict input validation, a CSP and no third-party scripts.

## Develop

```bash
bun install
bun run cf-typegen # Worker types, generated from wrangler.jsonc
bun dev          # Vite with the Worker running in workerd
bun run typecheck
bun run test
bun run build
```

`worker/` is the API, `src/` the React app, `shared/` the types and geometry
both use. After changing `wrangler.jsonc`, run `bun run cf-typegen`.

## Deploy

`.github/workflows/web.yml` checks every pull request and deploys `main`. It
needs a `CLOUDFLARE_API_TOKEN` secret and a `CLOUDFLARE_ACCOUNT_ID` variable
on the repository.

Data: [adsb.fi](https://adsb.fi), [adsb.lol](https://adsb.lol),
[OpenSky Network](https://opensky-network.org), [adsbdb](https://www.adsbdb.com).
