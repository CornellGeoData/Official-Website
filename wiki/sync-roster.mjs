// Invites everyone on the site roster to the wiki and suspends people who leave it.
// Prints the plan; pass --apply to carry it out.
import { readFile } from 'node:fs/promises';

const { WIKI_URL, WIKI_API_KEY } = process.env;
const ROSTER = process.env.ROSTER ?? 'https://raw.githubusercontent.com/CornellGeoData/Official-Website/main/src/data/members.json';
const GROUP = 'Roster';
const MAX_REMOVALS = 10;
const apply = process.argv.includes('--apply');
const force = process.argv.includes('--force');

if (!WIKI_URL || !WIKI_API_KEY) throw new Error('WIKI_URL and WIKI_API_KEY are required');

async function api(method, body = {}) {
  const r = await fetch(`${WIKI_URL.replace(/\/$/, '')}/api/${method}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${WIKI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method}: ${r.status} ${json.message ?? ''}`);
  return json;
}

async function all(method, body, pick) {
  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const page = pick((await api(method, { ...body, limit: 100, offset })).data);
    rows.push(...page);
    if (page.length < 100) return rows;
  }
}

async function readRoster() {
  if (!/^https?:/.test(ROSTER)) return JSON.parse(await readFile(ROSTER, 'utf8'));
  const r = await fetch(ROSTER);
  if (!r.ok) throw new Error(`roster: ${r.status}`);
  return r.json();
}

const roster = new Map();
for (const { name, email } of await readRoster()) {
  const e = email?.trim().toLowerCase();
  if (!/^[^@\s]+@cornell\.edu$/.test(e ?? '')) console.warn(`skipped, not a Cornell email: ${name}`);
  else roster.set(e, name);
}
if (!roster.size) throw new Error('the roster is empty, nothing was changed');

const { data: { team } } = await api('auth.info');
if (!team.inviteRequired) throw new Error('"Require invites" is off, so anyone can join. Turn it on in Settings, Security first.');
if (team.preferences?.membersCanInvite !== false) throw new Error('"Allow users to send invites" is on, so any member can let people in. Turn it off in Settings, Security first.');

const users = await all('users.list', { filter: 'all' }, (d) => d);
const byEmail = new Map(users.map((u) => [u.email?.toLowerCase(), u]));
let group = (await all('groups.list', { name: GROUP }, (d) => d.groups)).find((g) => g.name === GROUP);
const inGroup = new Set(group ? (await all('groups.memberships', { id: group.id }, (d) => d.users)).map((u) => u.id) : []);

const invite = [...roster].filter(([e]) => !byEmail.has(e));
const adopt = [...roster.keys()].map((e) => byEmail.get(e)).filter((u) => u && !u.isSuspended && !inGroup.has(u.id));
const blocked = [...roster.keys()].map((e) => byEmail.get(e)).filter((u) => u?.isSuspended);
const remove = users.filter((u) => inGroup.has(u.id) && !u.isSuspended && u.role !== 'admin' && !roster.has(u.email?.toLowerCase()));

const list = (label, rows) => console.log(`${label}: ${rows.length}${rows.length ? `\n  ${rows.join('\n  ')}` : ''}`);
console.log(`${roster.size} on the roster, ${users.length} in the wiki`);
list('invite', invite.map(([e]) => e));
list('remove', remove.map((u) => u.email));
list('on the roster but suspended in the wiki, left alone', blocked.map((u) => u.email));

if (remove.length > MAX_REMOVALS && !force) throw new Error(`refusing to remove ${remove.length} people at once. Check the roster, then run again with --force.`);
if (!apply) {
  console.log('dry run, nothing was changed');
  process.exit(0);
}

group ??= (await api('groups.create', { name: GROUP })).data;
const joined = [...adopt];
for (let i = 0; i < invite.length; i += 20) {
  const invites = invite.slice(i, i + 20).map(([email, name]) => ({ email, name, role: 'member' }));
  joined.push(...(await api('users.invite', { invites, suppressEmail: true })).data.users);
}
for (const u of joined) await api('groups.add_user', { id: group.id, userId: u.id });
for (const u of remove) await api('users.suspend', { id: u.id });
console.log(`done: invited ${invite.length}, removed ${remove.length}`);
