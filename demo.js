const { measure } = require('./actions/speed-to-lead');
const { classify } = require('./actions/scanner-click-filter');
const { classifyTitle } = require('./actions/job-title-classifier');

const zone = 'America/New_York';
console.log('Speed to lead (New York, open 8am to 5pm, 30 minute target)');
console.table([
  ['Tuesday 10:00am', '2027-01-05T10:00-05:00', '2027-01-05T10:20-05:00'],
  ['Friday 9:00pm', '2027-01-08T21:00-05:00', '2027-01-11T08:12-05:00'],
  ['Sunday 2:00pm', '2027-01-10T14:00-05:00', '2027-01-11T09:00-05:00'],
].map(([arrived, created_at, first_touch_at]) => {
  const r = measure({ created_at, first_touch_at, time_zone: zone });
  const plain = Math.round((Date.parse(first_touch_at) - Date.parse(created_at)) / 60000);
  return {
    Arrived: arrived, 'Minutes, plain': plain,
    'Minutes, fair': r.minutes_to_first_touch, 'Met target': r.met_target,
  };
}));

const at = (seconds, url) => ({ emailCampaignId: 1, created: seconds * 1000, url });
console.log('\nScanner clicks (delivered at 0 seconds)');
console.log(classify([at(0)], [
  at(2, '/a'), at(60, '/a'), at(61, '/b'), at(61, '/c'), at(3600, '/pricing'),
]));

console.log('\nJob titles');
console.table(['VP, Sales & Marketing', 'Assistant to the CEO', 'RevOps Lead Engineer', 'Co-Founder',
  'Growth Wizard'].map((title) => ({ Title: title, ...classifyTitle(title) })));
