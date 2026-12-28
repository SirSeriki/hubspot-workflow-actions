/**
 * Separates real email clicks from the ones security software makes, so lead scores only
 * count people.
 *
 * Input:   email
 * Secret:  HUBSPOT_TOKEN
 * Outputs: human_clicks, scanner_clicks, last_human_click_at
 */
const FAST_MS = 10_000; // nobody reads and clicks within 10 seconds of delivery
const BURST_MS = 3_000; // or opens three different links in 3 seconds
const BURST_LINKS = 3;
const DAY_MS = 86_400_000;
const LOOKBACK_DAYS = 30;
const MAX_PAGES = 5; // keeps the action inside HubSpot's 20 second limit

function classify(delivered, clicks) {
  const deliveredAt = new Map();
  for (const d of delivered) {
    const first = deliveredAt.get(d.emailCampaignId);
    if (first === undefined || d.created < first) deliveredAt.set(d.emailCampaignId, d.created);
  }
  const isScanner = (click) => {
    const arrived = deliveredAt.get(click.emailCampaignId);
    if (arrived !== undefined && click.created - arrived < FAST_MS) return true;
    const near = clicks.filter((c) => c.emailCampaignId === click.emailCampaignId
      && Math.abs(c.created - click.created) <= BURST_MS);
    return new Set(near.map((c) => c.url)).size >= BURST_LINKS;
  };
  const human = clicks.filter((c) => !isScanner(c));
  return {
    human_clicks: human.length,
    scanner_clicks: clicks.length - human.length,
    last_human_click_at: human.length ? Math.max(...human.map((c) => c.created)) : null,
  };
}

async function getEvents(type, email, token, now, fetchFn) {
  const events = [];
  let offset;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query = new URLSearchParams({
      recipient: email, eventType: type, startTimestamp: now - LOOKBACK_DAYS * DAY_MS, limit: 1000,
    });
    if (offset) query.set('offset', offset);
    const response = await fetchFn(`https://api.hubapi.com/email/public/v1/events?${query}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error(`HubSpot answered ${response.status} for ${type} events`);
    const body = await response.json();
    events.push(...body.events);
    if (!body.hasMore) return events;
    offset = body.offset;
  }
  throw new Error(`More than ${MAX_PAGES} pages of ${type} events, so the count would be wrong`);
}

async function run(event, fetchFn = fetch, now = Date.now()) {
  const { email } = event.inputFields;
  if (!email) throw new Error('email is required');
  const token = process.env.HUBSPOT_TOKEN;
  const [delivered, clicks] = await Promise.all(
    ['DELIVERED', 'CLICK'].map((type) => getEvents(type, email, token, now, fetchFn)),
  );
  return classify(delivered, clicks);
}

exports.main = async (event, callback) => {
  callback({ outputFields: await run(event) });
};
exports.classify = classify;
exports.run = run;
