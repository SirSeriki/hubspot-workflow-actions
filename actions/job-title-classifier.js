/**
 * Turns a free-text job title into a seniority and a department that lists can use.
 *
 * Input:   jobtitle
 * Outputs: seniority, department, needs_review
 */
// Checked in order, and the first match wins.
const SENIORITY = [
  // An assistant to the CEO is not a CEO, so this comes first.
  ['Individual contributor', /\b(assistant|secretary) to\b|\b(executive|personal) assistant\b/],
  ['VP', /\b([se]?vp|vice president)\b/],
  ['Owner or founder', /\b(owner|(co-?)?founder)\b/],
  ['C-level', /\b(c[efmotrpis]o|chief|president)\b/],
  ['Director', /\b(director|head)\b/],
  // These have "manager" in the name but usually manage work, not people.
  ['Individual contributor', /\b(account|project|product|program|community|social media) manager\b/],
  ['Manager', /\b(manager|supervisor|team lead)\b/],
  ['Individual contributor', /\b(analyst|specialist|engineer|developer|coordinator|associate|representative|consultant|administrator|designer|accountant|recruiter|executive|assistant|intern)\b/],
];
const DEPARTMENT = [
  ['Revenue operations', /\b(revops|(revenue|sales|marketing|gtm) (operations|ops))\b/],
  ['Marketing', /\b(marketing|cmo|brand|seo|content|demand generation|social media)\b/],
  ['Sales', /\b(sales|account (executive|manager)|business development|bdr|sdr|cro|revenue)\b/],
  ['Customer service', /\b(customer (success|service|support)|support)\b/],
  ['Finance', /\b(finance|financial|cfo|accountant|accounting|controller)\b/],
  ['People', /\b(hr|human resources|people|talent|recruiter|recruiting)\b/],
  ['Engineering and IT', /\b(engineering|engineer|developer|software|cto|cio|it|data|security)\b/],
  ['Operations', /\b(operations|coo|logistics|supply chain)\b/],
];

function classifyTitle(raw) {
  const title = String(raw ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9-]+/g, ' ')
    .trim();
  const pick = (rules) => rules.find(([, pattern]) => pattern.test(title))?.[0] ?? null;
  const seniority = pick(SENIORITY);
  const department = pick(DEPARTMENT);
  const runsTheCompany = seniority === 'C-level' || seniority === 'Owner or founder';
  return {
    seniority,
    department: department ?? (runsTheCompany ? 'Leadership' : null),
    // Better to ask a person than to file a guess.
    needs_review: title !== '' && (!seniority || (!department && !runsTheCompany)),
  };
}

exports.main = async (event, callback) => {
  callback({ outputFields: classifyTitle(event.inputFields.jobtitle) });
};
exports.classifyTitle = classifyTitle;
