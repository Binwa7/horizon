# Horizon price proxy

The app works out of the box with **demo prices**. To show **real fares**, deploy this
tiny [Cloudflare Worker](https://developers.cloudflare.com/workers/). It keeps your
Travelpayouts API key secret: the key is never in the browser or in this repo.

Prices come from the [Aviasales Data API](https://support.travelpayouts.com/hc/en-us/articles/203956163)
(Travelpayouts). These are fares that Aviasales users actually found in the last ~48 hours.
They're cached, so a few may be slightly out of date, and rarely searched routes can be missing.
The **Book** button opens Aviasales with the live price.

## 1. Get a free API token

1. Sign up at [travelpayouts.com](https://www.travelpayouts.com/) (free).
2. Join the **Aviasales** program, then copy your **API token** from the API section of your profile.
3. Optional: your **marker** (affiliate ID) is added to booking links.

## 2. Deploy (free Cloudflare plan)

```bash
cd worker
npx wrangler login
npx wrangler secret put TRAVELPAYOUTS_TOKEN      # paste the token
npx wrangler secret put TRAVELPAYOUTS_MARKER     # optional
npx wrangler deploy
```

Edit `ALLOWED_ORIGINS` in `wrangler.toml` first if your site isn't at `https://binwa7.github.io`.

`wrangler deploy` prints a URL like `https://horizon-prices.<you>.workers.dev`.

## 3. Connect the app

Open **Settings → Flight prices**, paste the worker URL, then press **Test connection** and **Save**.
To make live prices the default for everyone using your deployment instead, add a repository
**variable** `VITE_API_URL` with that URL: GitHub → Settings → Secrets and variables → Actions → Variables.

## Endpoints

| Path | Query |
|---|---|
| `/search` | `origin`, `tripType` (`return`/`oneway`), `stops` (`direct`/`max1`/`any`), `tripLength` (`any`/`weekend`/`short`/`week`/`long`), `currency`, optional `month` (YYYY-MM) or `depart`/`ret` (YYYY-MM-DD) |
| `/calendar` | same + `destination`, `month` |
| `/health` | none |

Responses are cached for an hour at Cloudflare's edge.
