// Draws every README image for Redline from the tables below, so the art stays consistent and accurate.
//   node assets/readme/generate.mjs
// Writes hero.svg, problem.svg, lifecycle.svg, pipelines.svg, architecture.svg and cards/<feature>.svg.
// Icons are Material Icons (filled), Apache-2.0 / MIT via @mui/icons-material, stored in icons.json: the same
// icons the app's own sidebar uses. Every fact drawn here comes from the code; change the code, then this table.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ICONS = JSON.parse(readFileSync(join(HERE, 'icons.json'), 'utf8'));

// Redline's identity: a plum-navy ground, one red signal colour, and the red threshold line a release must not cross.
const RED = '#ff4d5e', INK = '#ffffff', BODY = '#d4cfe6', MUTED = '#9a93b5', FAINT = '#6f6890';
const FONT = `font-family="'Segoe UI', -apple-system, 'Helvetica Neue', Arial, sans-serif"`;
const MONO = `font-family="Consolas, 'Cascadia Mono', Menlo, monospace"`;

// The app's workspaces, with the icon each one has in the app's sidebar (client/src/layout/Layout.tsx).
const WORKSPACES = [
  { name: 'Author Tests', icon: 'Rule', color: '#ff4d5e' },
  { name: 'Find Bugs', icon: 'BugReport', color: '#ff8a5c' },
  { name: 'QA Loop', icon: 'AutoAwesome', color: '#f472b6' },
  { name: 'Scripts Board', icon: 'Terminal', color: '#a78bfa' },
  { name: 'QA Runs', icon: 'PlayCircle', color: '#60a5fa' },
  { name: 'QA Pipelines', icon: 'AccountTree', color: '#2dd4bf' },
  { name: 'Reports', icon: 'Assessment', color: '#fbbf24' },
  { name: 'Knowledgebase', icon: 'MenuBook', color: '#a3e635' },
  { name: 'Schema Explorer', icon: 'Hub', color: '#38bdf8' },
];

// Feature cards: what each workspace does, as implemented.
const FEATURES = [
  {
    slug: 'author-tests', title: 'Author Tests', icon: 'Rule', color: '#ff4d5e', tagline: 'Story to reviewed test cases',
    detail: 'An Analyst reads the story, your knowledge base and the linked code; a Tester drafts cases in your house style and drops duplicates of existing ones.',
    stats: ['3 agents', 'Human review', 'Pushes to Test Plans'],
  },
  {
    slug: 'find-bugs', title: 'Find Bugs', icon: 'BugReport', color: '#ff8a5c', tagline: 'Behaviour to verified bug reports',
    detail: 'You describe what happened; a Code Verifier checks each test case against the linked changes and a Bug Writer drafts the reports.',
    stats: ['3 agents', 'Verdict per case', 'Bug + story link'],
  },
  {
    slug: 'qa-loop', title: 'QA Loop', icon: 'AutoAwesome', color: '#f472b6', tagline: 'Source code to API automation',
    detail: 'Scans a module, then contract, endpoint and workflow generators write Playwright TypeScript specs and matching Test Cases.',
    stats: ['4 generators', 'Playwright specs', 'UI phase in progress'],
  },
  {
    slug: 'runs', title: 'Runs and pipelines', icon: 'PlayCircle', color: '#60a5fa', tagline: 'Run, record and triage',
    detail: 'Scripts Board launches Playwright with a live terminal; results land in Azure DevOps Test Runs and Allure, and a watcher runs impacted tests after builds.',
    stats: ['ADO Test Runs', 'Allure reports', 'Impact selection'],
  },
  {
    slug: 'reports', title: 'Weekly reports', icon: 'Assessment', color: '#fbbf24', tagline: 'Board activity, ready to present',
    detail: 'One self-contained HTML deck per week: a present mode with slides and speaker notes, and an explore mode with filters and every ticket.',
    stats: ['Present + explore', 'AI themes', 'Scheduled'],
  },
  {
    slug: 'grounding', title: 'Knowledge and schema', icon: 'MenuBook', color: '#a3e635', tagline: 'Grounding for every agent',
    detail: 'Markdown knowledge in PostgreSQL full-text search feeds the agents; Schema Explorer maps services, tables and relations, read-only.',
    stats: ['Full-text search', 'Read-only schema'],
  },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (name, x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="${fill}">${ICONS[name].map((d) => `<path d="${d}"/>`).join('')}</g>`;
const width = (text, size, weight = 400) => text.length * size * (weight >= 600 ? 0.58 : 0.53);
const wrap = (text, size, max) => {
  const lines = [''];
  for (const w of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${w}` : w;
    if (width(next, size) > max && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next;
  }
  return lines;
};
const frame = (id, w, h, r = 26) => `<defs>
  <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c0f1c"/><stop offset="1" stop-color="#1b1530"/></linearGradient>
  <radialGradient id="${id}-glow" cx="1" cy="0" r="0.9"><stop offset="0" stop-color="${RED}" stop-opacity=".22"/><stop offset="1" stop-color="${RED}" stop-opacity="0"/></radialGradient>
  <pattern id="${id}-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#ffffff" fill-opacity=".06"/></pattern>
</defs>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-bg)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-dots)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-glow)"/>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="#ffffff" stroke-opacity=".08"/>`;
const pill = (x, y, text, color, { size = 13, fill = true } = {}) => {
  const w = width(text, size, 600) + 24;
  return { w, svg: `<rect x="${x}" y="${y}" width="${w}" height="${size + 14}" rx="${(size + 14) / 2}" fill="${color}" fill-opacity="${fill ? 0.16 : 0}" stroke="${color}" stroke-opacity=".55"/>
<text x="${x + w / 2}" y="${y + size + 3}" text-anchor="middle" font-size="${size}" font-weight="600" fill="${color}">${esc(text)}</text>` };
};
const pills = (x, y, items, color, opts) => items.reduce((acc, t) => { const b = pill(acc.x, y, t, color, opts); acc.out += b.svg; acc.x += b.w + 10; return acc; }, { x, out: '' }).out;
const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" ${FONT}>
<title>${esc(title)}</title>
${body}
</svg>
`;
const heading = (x, y, eyebrow, title) => `<text x="${x}" y="${y}" font-size="14" font-weight="700" letter-spacing="2.5" fill="${RED}">${esc(eyebrow)}</text>
<text x="${x}" y="${y + 36}" font-size="28" font-weight="700" fill="${INK}">${esc(title)}</text>`;
const arrow = (x1, y, x2, color = RED) => `<path d="M${x1} ${y}H${x2}m-8 -8 8 8-8 8" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const tile = (x, y, w, h, ic, title, lines, color, { r = 18, size = 15 } = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#ffffff" fill-opacity=".05" stroke="#ffffff" stroke-opacity=".12"/>
<rect x="${x + 16}" y="${y + 16}" width="44" height="44" rx="12" fill="${color}" fill-opacity=".15" stroke="${color}" stroke-opacity=".5"/>
${icon(ic, x + 26, y + 26, 24, color)}
<text x="${x + 74}" y="${y + 44}" font-size="${size + 1}" font-weight="700" fill="${INK}">${esc(title)}</text>
${lines.map((l, i) => `<text x="${x + 18}" y="${y + 86 + i * 20}" font-size="13.5" fill="${BODY}">${esc(l)}</text>`).join('\n')}`;

// ---- Hero ----
function hero() {
  const W = 1280, H = 460;
  const tiles = WORKSPACES.map((w, i) => {
    const col = i % 3, row = Math.floor(i / 3), x = 812 + col * 140, y = 52 + row * 124;
    return `<rect x="${x}" y="${y}" width="120" height="106" rx="24" fill="${w.color}" fill-opacity=".12" stroke="${w.color}" stroke-opacity=".45"/>
${icon(w.icon, x + 38, y + 18, 44, w.color)}<text x="${x + 60}" y="${y + 90}" text-anchor="middle" font-size="12" font-weight="600" fill="${BODY}">${esc(w.name)}</text>`;
  }).join('\n');
  // The red threshold line: a quality signal that stays under the line, with the limit marked.
  const pts = [[72, 392], [130, 384], [188, 388], [246, 372], [304, 378], [362, 366], [420, 370], [478, 360], [536, 364], [594, 354], [652, 358], [710, 350]];
  return svg(W, H, 'Redline: AI-assisted quality engineering for Azure DevOps teams, from user story to reviewed test cases, bug reports, automation runs and reports', `${frame('hero', W, H, 30)}
<text x="72" y="96" font-size="15" font-weight="700" letter-spacing="3" fill="${MUTED}">AI-ASSISTED QUALITY ENGINEERING</text>
<text x="70" y="168" font-size="76" font-weight="800" letter-spacing="-1" fill="${INK}">Redline</text>
<rect x="74" y="186" width="292" height="5" rx="2.5" fill="${RED}"/>
<text x="72" y="236" font-size="25" font-weight="500" fill="${BODY}">From user story to reviewed test cases,</text>
<text x="72" y="268" font-size="25" font-weight="500" fill="${BODY}">bug reports, automation runs and reports.</text>
<text x="72" y="304" font-size="16" fill="${MUTED}">Self-hosted for Azure DevOps teams · a person approves every write</text>
${pills(72, 324, ['.NET 8', 'React 19', 'PostgreSQL 16', '7 LLM providers', 'Playwright'], '#c9c3e6', { size: 13 })}
<path d="M72 372H730" stroke="${RED}" stroke-width="1.6" stroke-dasharray="6 6" stroke-opacity=".75"/>
<text x="730" y="392" text-anchor="end" font-size="11" font-weight="700" letter-spacing="2" fill="${RED}">QUALITY BAR</text>
<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#c9c3e6" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="710" cy="350" r="4" fill="#c9c3e6" fill-opacity=".8"/>
${tiles}`);
}

// ---- Problem and approach ----
function problem() {
  const W = 1280, H = 470;
  const without = ['Stories read by hand, one at a time', 'Test cases typed into Test Plans', 'Bugs written from memory, in many styles', 'Run results spread across tools and chats'];
  const withR = ['Agents read the story, your knowledge base and the linked code', 'Draft cases in your house style, checked against existing ones', 'Bug drafts verified against the change, then reviewed', 'Runs recorded in Azure DevOps, with Allure and Teams summaries'];
  const list = (x, items, color, ic) => items.map((t, i) => `<circle cx="${x + 14}" cy="${194 + i * 60}" r="13" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-opacity=".5"/>
${icon(ic, x + 5, 185 + i * 60, 18, color)}
${wrap(t, 16, 440).slice(0, 2).map((l, j) => `<text x="${x + 40}" y="${200 + i * 60 + j * 20}" font-size="16" fill="${BODY}">${esc(l)}</text>`).join('\n')}`).join('\n');
  return svg(W, H, 'The problem and the approach: manual QA work on the left, the same work with Redline on the right', `${frame('prob', W, H)}
${heading(64, 64, 'WHY REDLINE', 'The same QA work, without the busywork')}
<rect x="64" y="122" width="540" height="304" rx="20" fill="#ffffff" fill-opacity=".03" stroke="#ffffff" stroke-opacity=".1"/>
<text x="92" y="150" font-size="13" font-weight="700" letter-spacing="2" fill="${MUTED}">TODAY</text>
${list(92, without, '#9a93b5', 'Description')}
<rect x="676" y="122" width="540" height="304" rx="20" fill="${RED}" fill-opacity=".06" stroke="${RED}" stroke-opacity=".45"/>
<text x="704" y="150" font-size="13" font-weight="700" letter-spacing="2" fill="${RED}">WITH REDLINE</text>
${list(704, withR, RED, 'CheckCircle')}
${arrow(614, 274, 666)}`);
}

// ---- Feature card ----
function card(f) {
  const W = 640, H = 330;
  const lines = wrap(f.detail, 15.5, W - 88);
  return svg(W, H, `${f.title}: ${f.tagline}`, `${frame(`c-${f.slug}`, W, H, 24)}
<rect x="44" y="40" width="96" height="96" rx="24" fill="${f.color}" fill-opacity=".14" stroke="${f.color}" stroke-opacity=".5"/>
${icon(f.icon, 64, 60, 56, f.color)}
<text x="164" y="88" font-size="31" font-weight="700" fill="${INK}">${esc(f.title)}</text>
<text x="164" y="118" font-size="17" font-weight="500" fill="${f.color}">${esc(f.tagline)}</text>
${lines.slice(0, 3).map((l, i) => `<text x="44" y="${182 + i * 23}" font-size="15.5" fill="${BODY}">${esc(l)}</text>`).join('\n')}
${pills(44, 268, f.stats, '#e6e2f5', { size: 13, fill: false })}`);
}

// ---- Lifecycle: requirements to reporting, with the human gate in red ----
function lifecycle() {
  const W = 1280, H = 470;
  const steps = [
    { icon: 'Description', title: 'Story', text: 'A user story in Azure DevOps' },
    { icon: 'ManageSearch', title: 'Analyse', text: 'Knowledge base, linked code, acceptance criteria' },
    { icon: 'Rule', title: 'Design', text: 'Draft test cases, deduplicated' },
    { icon: 'VerifiedUser', title: 'Review', text: 'A person edits and approves', gate: true },
    { icon: 'Send', title: 'Publish', text: 'Test Case, suite and Tested-By link' },
    { icon: 'Code', title: 'Automate', text: 'Playwright specs from the code' },
    { icon: 'PlayCircle', title: 'Run', text: 'Scripts Board or after a build' },
    { icon: 'Assessment', title: 'Report', text: 'Test Runs, bugs and a weekly deck' },
  ];
  const cw = 254, gap = 32, x0 = 64;
  const cell = (s, i) => {
    const row = Math.floor(i / 4), col = row === 0 ? i % 4 : 3 - (i % 4);
    const x = x0 + col * (cw + gap), y = 122 + row * 170;
    const c = s.gate ? RED : '#c9c3e6';
    const box = `<rect x="${x}" y="${y}" width="${cw}" height="124" rx="18" fill="${s.gate ? RED : '#ffffff'}" fill-opacity="${s.gate ? '.09' : '.05'}" stroke="${s.gate ? RED : '#ffffff'}" stroke-opacity="${s.gate ? '.7' : '.12'}"/>
<circle cx="${x + 34}" cy="${y + 36}" r="20" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-opacity=".5"/>
${icon(s.icon, x + 23, y + 25, 22, s.gate ? RED : '#e6e2f5')}
<text x="${x + 64}" y="${y + 31}" font-size="12" font-weight="700" letter-spacing="1.5" fill="${s.gate ? RED : MUTED}">${s.gate ? 'HUMAN GATE' : `STEP ${i + 1}`}</text>
<text x="${x + 64}" y="${y + 51}" font-size="17" font-weight="700" fill="${INK}">${esc(s.title)}</text>
${wrap(s.text, 14, cw - 36).slice(0, 2).map((l, j) => `<text x="${x + 18}" y="${y + 86 + j * 19}" font-size="14" fill="${BODY}">${esc(l)}</text>`).join('\n')}`;
    let link = '';
    if (i < 3) link = arrow(x + cw + 6, y + 62, x + cw + gap - 6);
    if (i === 3) link = `<path d="M${x + cw / 2} ${y + 130}v${170 - 136}m-8 -8 8 8 8-8" fill="none" stroke="${RED}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (i > 3 && i < 7) link = `<path d="M${x - 6} ${y + 62}H${x - gap + 6}m8 -8 -8 8 8 8" fill="none" stroke="${RED}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    return box + link;
  };
  return svg(W, H, 'The quality engineering lifecycle in Redline: story, analyse, design, human review, publish, automate, run, report', `${frame('life', W, H)}
${heading(64, 64, 'END TO END', 'From requirement to result, one approval at a time')}
${steps.map(cell).join('\n')}`);
}

// ---- The two agent pipelines ----
function pipelines() {
  const W = 1280, H = 420;
  const lane = (y, label, color, chips) => {
    let x = 250;
    const out = chips.map((c, i) => {
      const w = c.w || 176;
      const s = `<rect x="${x}" y="${y}" width="${w}" height="78" rx="16" fill="${c.gate ? RED : '#ffffff'}" fill-opacity="${c.gate ? '.1' : '.05'}" stroke="${c.gate ? RED : '#ffffff'}" stroke-opacity="${c.gate ? '.7' : '.12'}"/>
${icon(c.icon, x + 16, y + 16, 22, c.gate ? RED : color)}
<text x="${x + 46}" y="${y + 33}" font-size="15.5" font-weight="700" fill="${INK}">${esc(c.title)}</text>
<text x="${x + 16}" y="${y + 60}" font-size="13" fill="${BODY}">${esc(c.text)}</text>
${i < chips.length - 1 ? arrow(x + w + 6, y + 39, x + w + 30, color) : ''}`;
      x += w + 36;
      return s;
    }).join('\n');
    return `<text x="64" y="${y + 34}" font-size="18" font-weight="700" fill="${INK}">${esc(label[0])}</text>
<text x="64" y="${y + 57}" font-size="13.5" fill="${MUTED}">${esc(label[1])}</text>${out}`;
  };
  return svg(W, H, 'Two agent pipelines: Author Tests (Analyst, Tester, human review, publish) and Find Bugs (Analyst, Code Verifier, Bug Writer, human review, publish)', `${frame('pipe', W, H)}
${heading(64, 64, 'INSIDE THE AI', 'Specialised agents, and a person before every write')}
${lane(132, ['Author Tests', 'story → test cases'], '#ff8fa0', [
    { icon: 'ManageSearch', title: 'Analyst', text: 'Rules, edge cases, gaps' },
    { icon: 'Rule', title: 'Tester', text: 'House-style test cases' },
    { icon: 'VerifiedUser', title: 'Review', text: 'Edit, refine, approve', gate: true },
    { icon: 'Send', title: 'Publish', text: 'Test Case, suite, link', w: 214 },
  ])}
${lane(262, ['Find Bugs', 'behaviour → bug reports'], '#ffb08f', [
    { icon: 'ManageSearch', title: 'Analyst', text: 'Expected behaviour', w: 158 },
    { icon: 'Code', title: 'Code Verifier', text: 'Pass, fail, inconclusive', w: 184 },
    { icon: 'BugReport', title: 'Bug Writer', text: 'Repro, severity, fix hint', w: 184 },
    { icon: 'VerifiedUser', title: 'Review', text: 'Edit and approve', gate: true, w: 158 },
    { icon: 'Send', title: 'Publish', text: 'Bug, story link', w: 150 },
  ])}
<text x="64" y="398" font-size="13.5" fill="${MUTED}">Every agent runs on the provider you pick in the app bar: Claude Code CLI, GitHub Copilot CLI, Cursor CLI, Anthropic API, Azure OpenAI, any OpenAI-compatible endpoint, or Ollama.</text>`);
}

// ---- Architecture ----
function architecture() {
  const W = 1280, H = 640;
  const box = (x, y, w, h, ic, title, sub, lines, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#ffffff" fill-opacity=".05" stroke="${color}" stroke-opacity=".45"/>
<rect x="${x + 16}" y="${y + 16}" width="44" height="44" rx="12" fill="${color}" fill-opacity=".15" stroke="${color}" stroke-opacity=".5"/>
${icon(ic, x + 26, y + 26, 24, color)}
<text x="${x + 74}" y="${y + 36}" font-size="16.5" font-weight="700" fill="${INK}">${esc(title)}</text>
<text x="${x + 74}" y="${y + 56}" font-size="12.5" fill="${MUTED}" ${MONO}>${esc(sub)}</text>
${lines.map((l, i) => `<text x="${x + 18}" y="${y + 90 + i * 21}" font-size="13.5" fill="${BODY}">${esc(l)}</text>`).join('\n')}`;
  const link = (x1, y1, x2, y2, label) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${RED}" stroke-opacity=".75" stroke-width="2" fill="none"/>${label ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 8}" text-anchor="middle" font-size="11.5" fill="${RED}" ${MONO}>${esc(label)}</text>` : ''}`;
  return svg(W, H, 'Redline architecture: a React app talks to an ASP.NET Core API; singleton orchestrators run agents in the background through a switchable LLM layer; PostgreSQL stores sessions, drafts, settings and the knowledge index; integrations reach Azure DevOps, Playwright and Microsoft Teams', `${frame('arch', W, H)}
${heading(64, 64, 'ARCHITECTURE', 'One self-hosted app, clean layers, one database')}
${box(64, 122, 330, 200, 'Web', 'Web app', 'client/ · React 19 + Vite', ['11 workspaces with MUI', 'React Query, Redux Toolkit', 'Live progress over SSE', 'xterm console for runs'], '#60a5fa')}
${link(394, 222, 452, 222, '/api')}
${box(452, 122, 376, 200, 'Api', 'Redline API', 'backend/ · ASP.NET Core 8', ['18 controllers, 162 endpoints', 'JWT login gate outside Development', 'Server-sent events with replay', 'Exception middleware, CORS allow-list'], RED)}
${link(640, 322, 640, 362)}
${box(452, 362, 376, 230, 'AutoAwesome', 'Engine', 'Infrastructure/', ['Orchestrators: Author Tests, Find Bugs, QA Loop', '19 agent classes with embedded prompts', 'Background work in its own DI scope', 'Cancellation and a concurrency cap of 4', 'LLM factory: a fresh client per call'], '#f472b6')}
${link(452, 477, 394, 477)}
${box(64, 382, 330, 210, 'Storage', 'PostgreSQL 16', 'EF Core 8 · Npgsql', ['Sessions, drafts and event logs', 'Settings that override .env', 'Knowledge base: tsvector + GIN', 'Migrations applied on start'], '#a3e635')}
${link(828, 420, 886, 300)}
${link(828, 520, 886, 520)}
${box(886, 122, 330, 248, 'Hub', 'Azure DevOps REST', 'PAT · api-version 7.1', ['Work items, comments, updates', 'Test Plans, suites, Test Cases', 'Test Runs and results', 'Git: PRs, commits, code search', 'Builds for the pipeline watcher'], '#2dd4bf')}
${box(886, 402, 330, 190, 'Bolt', 'Runners and outputs', 'child processes · webhooks', ['Playwright with Allure reports', '7 LLM providers: 3 CLIs, 4 APIs', 'Microsoft Teams summary cards', 'HTML report decks on disk'], '#fbbf24')}
<text x="64" y="620" font-size="13" fill="${FAINT}">Single instance by design: the event bus and orchestrators live in memory. Core holds contracts only; Infrastructure implements them; the API stays thin.</text>`);
}

const write = (rel, text) => { const p = join(HERE, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
write('hero.svg', hero());
write('problem.svg', problem());
write('lifecycle.svg', lifecycle());
write('pipelines.svg', pipelines());
write('architecture.svg', architecture());
for (const f of FEATURES) write(`cards/${f.slug}.svg`, card(f));
console.log(`Wrote hero, problem, lifecycle, pipelines, architecture and ${FEATURES.length} cards.`);
