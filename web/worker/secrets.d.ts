// Optional Worker secrets, set with `wrangler secret put <NAME>` (or in
// .dev.vars locally). Without them the feeds are called anonymously, which
// works but shares per-IP limits with every other Worker on the same egress.
interface Env {
  /** adsb.lol API key, sent as x-api-key. https://www.adsb.lol/mmb */
  ADSB_LOL_API_KEY?: string;
  /** OpenSky API client, from https://opensky-network.org/my-opensky/account */
  OPENSKY_CLIENT_ID?: string;
  OPENSKY_CLIENT_SECRET?: string;
}
