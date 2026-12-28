const test = require('node:test');
const assert = require('node:assert/strict');
const { measure } = require('../actions/speed-to-lead');
const clicks = require('../actions/scanner-click-filter');
const { classifyTitle } = require('../actions/job-title-classifier');

const zone = 'America/New_York';
const startOf = (created) => new Date(
  measure({ created_at: created, time_zone: zone }).clock_started_at,
).toISOString();

test('clock start', () => {
  const cases = [
    ['2027-01-05T10:00:00-05:00', '2027-01-05T15:00:00.000Z'], // open: unchanged
    ['2027-01-05T06:00:00-05:00', '2027-01-05T13:00:00.000Z'], // before opening: same day
    ['2027-01-05T17:00:00-05:00', '2027-01-06T13:00:00.000Z'], // closing time counts as closed
    ['2027-01-08T21:00:00-05:00', '2027-01-11T13:00:00.000Z'], // Friday night: Monday
    ['2027-01-09T06:00:00-05:00', '2027-01-11T13:00:00.000Z'], // Saturday morning: Monday
    ['2027-01-29T20:00:00-05:00', '2027-02-01T13:00:00.000Z'], // over a month end
    ['2027-03-12T20:00:00-05:00', '2027-03-15T12:00:00.000Z'], // clocks go forward that weekend
    ['2027-11-05T20:00:00-04:00', '2027-11-08T13:00:00.000Z'], // clocks go back that weekend
  ];
  for (const [created, expected] of cases) assert.equal(startOf(created), expected, created);
});

test('target edges', () => {
  const created_at = '2027-01-05T10:00:00-05:00';
  const run = (first_touch_at) => measure({ created_at, first_touch_at, time_zone: zone });
  assert.equal(run('2027-01-05T10:30:00-05:00').met_target, true);
  assert.equal(run('2027-01-05T10:30:01-05:00').met_target, false);
  assert.equal(run('').met_target, null);
  assert.equal(run('2027-01-04T10:00:00-05:00').minutes_to_first_touch, null);
});

test('answering before opening is zero minutes', () => {
  const r = measure({
    created_at: '2027-01-04T22:00:00-05:00',
    first_touch_at: '2027-01-05T07:00:00-05:00',
    time_zone: zone,
  });
  assert.deepEqual([r.minutes_to_first_touch, r.met_target], [0, true]);
});

test('bad date is an error, not a wrong number', () => {
  assert.throws(() => measure({ created_at: 'soon' }), /Not a date/);
});

const click = (created, url, emailCampaignId = 1) => ({ created, url, emailCampaignId });

test('scanner clicks', () => {
  const delivered = [{ created: 0, emailCampaignId: 1 }];
  const r = clicks.classify(delivered, [
    click(9_999, '/a'), click(60_000, '/a'), click(61_000, '/b'), click(62_000, '/c'),
    click(500_000, '/a'), click(501_000, '/a'), click(501_500, '/a'),
  ]);
  assert.deepEqual(r, { human_clicks: 3, scanner_clicks: 4, last_human_click_at: 501_500 });
});

test('emails are judged separately', () => {
  const r = clicks.classify([], [click(1000, '/a', 1), click(1000, '/b', 2), click(1000, '/c', 3)]);
  assert.equal(r.human_clicks, 3);
});

test('reads every page and reports a failure', async () => {
  const event = { inputFields: { email: 'a+b@example.com' } };
  const asked = [];
  const fake = async (url) => {
    const q = new URL(url).searchParams;
    asked.push([q.get('eventType'), q.get('offset')]);
    assert.equal(q.get('recipient'), 'a+b@example.com');
    const more = q.get('eventType') === 'CLICK' && !q.get('offset');
    const events = q.get('eventType') === 'CLICK' ? [click(1e9, '/a')] : [];
    return { ok: true, json: async () => ({ events, hasMore: more, offset: 'next' }) };
  };
  assert.equal((await clicks.run(event, fake, 2e9)).human_clicks, 2);
  assert.equal(asked.length, 3);
  await assert.rejects(clicks.run(event, async () => ({ ok: false, status: 429 }), 2e9), /429/);
});

test('job titles', () => {
  const cases = [
    ['VP, Sales & Marketing', 'VP', 'Marketing'],
    ['Assistant to the CEO', 'Individual contributor', null],
    ['CEO', 'C-level', 'Leadership'],
    ['Co-Founder', 'Owner or founder', 'Leadership'],
    ['Vice President of Finance', 'VP', 'Finance'],
    ['Director of Revenue Operations', 'Director', 'Revenue operations'],
    ['Account Manager', 'Individual contributor', 'Sales'],
    ['Marketing Manager', 'Manager', 'Marketing'],
    ['Senior Software Engineer', 'Individual contributor', 'Engineering and IT'],
  ];
  for (const [title, seniority, department] of cases) {
    const r = classifyTitle(title);
    assert.deepEqual([r.seniority, r.department], [seniority, department], title);
  }
  assert.equal(classifyTitle('Growth Wizard').needs_review, true);
  assert.equal(classifyTitle(null).needs_review, false);
});
