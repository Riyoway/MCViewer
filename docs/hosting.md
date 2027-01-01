# Hosting MCViewer on Cloudflare

[MCViewer](https://mcv.riyo.me/) serves the Vite build through Cloudflare Workers Static Assets. The browser loads sample worlds, textures, audio and weather data from `assets.mcviewer.riyo.me` on R2. Keep the app on the same HTTPS hostname so existing browser saves, skins and settings remain accessible.

## Default release

`deployment/asset-release.json` records the immutable public asset URL. `deployment/asset-checks.json` pins SHA-256 hashes for 33 files, including startup data and all 14 sample worlds' nearest spawn mesh/voxel columns. A fresh source clone can verify this release without a local asset workspace or Git history.

`npm run dev` and `npm run build` use the recorded URL by default. `VITE_ASSET_BASE_URL` can override it with a public HTTPS URL ending in a 40-character hexadecimal release ID. URLs containing credentials, query strings or fragments are rejected.

## Deploy the app

The production Worker is `mcviewer`. Workers Builds uses the `main` branch. Use the following commands for a manual deployment from a clean checkout with Wrangler authenticated to the account that owns the domain.

```sh
npm ci
npm test
npm run build:cloudflare
npx wrangler@4.177.0 deploy
```

The production build checks the pinned CDN files, CORS and compression headers before compiling. It rejects output over 100 MiB and any `generated/` directory in `dist/`. Wrangler uploads only `dist/`. The default release needs no environment file.

The Worker serves HTML files at their original paths. The build adds a rewrite from `/` to `/index.html` after generating the service worker's cache list. Check both paths, `/sw.js`, `/menu/credits.html` and a sample world after deployment.

## Cloudflare build challenges

If the custom CDN returns HTTP 403 with `cf-mitigated: challenge`, build verification can use the release's recorded R2 development URL. This happens only for that specific challenge, not ordinary 403/404 failures. Custom releases can set `ASSET_CHECK_BASE_URL`; it must use an R2 development hostname and the exact same immutable path.

The browser continues using the custom CDN. The fallback verifies the same pinned bytes, CORS, and compression headers and is not the production serving URL. It does not require changing Cloudflare security settings for other sites.

## CDN requirements

- Public HTTPS access with GET/HEAD CORS; see `deployment/r2-cors.json`.
- Immutable versioned URLs, with `Cache-Control: public,max-age=31536000,immutable`.
- No `Content-Encoding: gzip` on stored `.gz` chunks: the viewer decompresses them itself.
- A custom production domain; the R2 development endpoint is only a build verification fallback.
- No credentials in Git or browser-exposed `VITE_*` variables.

See [asset maintenance](assets.md) for optional generation and publishing. Reusing the existing release avoids additional storage per application deployment.
