// Draws every README image for Redline from the tables below, so the art stays consistent and accurate.
//   node assets/readme/generate.mjs
// Writes hero.svg, problem.svg, lifecycle.svg, architecture.svg and cards/<feature>.svg.
//
// Pictures first: icons and shapes carry the meaning, and words are labels of one to three words. Explanations
// belong in the README text, never inside an image.
//
// The Redline logo: lines of code, one flagged red, on a dark rounded square. It is the artwork of the Redline
// trailer and the app's new favicon; its colours are the brand's ground, navy, light and red. The other icons are
// Material Icons (filled) from @mui/icons-material, the same ones the app's sidebar uses, stored in icons.json.
// Every fact drawn here comes from the code; change the code, then these tables.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ICONS = JSON.parse(readFileSync(join(HERE, 'icons.json'), 'utf8'));

// Brand colours (from the Redline trailer): ground #0B0E16, navy #3A4670, light #E7E9F0 and one red, the line a
// release must not cross.
const GROUND = '#0b0e16', NAVY = '#3a4670', LIGHT = '#e7e9f0';
const RED = '#ff3b4e', INK = '#ffffff', BODY = '#cfd3e2', MUTED = '#8f96b3';
const FONT = `font-family="'Segoe UI', -apple-system, 'Helvetica Neue', Arial, sans-serif"`;
const MONO = `font-family="Consolas, 'Cascadia Mono', Menlo, monospace"`;

// The logo, drawn at d x d with its top-left corner at (x, y) (64-unit artwork).
const logo = (x, y, d) => `<g transform="translate(${x} ${y}) scale(${d / 64})">
<rect x="1" y="1" width="62" height="62" rx="13" fill="${GROUND}" stroke="${NAVY}" stroke-width="2"/>
<rect x="12" y="14" width="30" height="6" rx="3" fill="${LIGHT}"/><rect x="12" y="29" width="34" height="6" rx="3" fill="${RED}"/>
<circle cx="53" cy="32" r="4" fill="${RED}"/><rect x="12" y="44" width="22" height="6" rx="3" fill="${LIGHT}"/></g>`;
const mark = (cx, cy, d) => logo(cx - d / 2, cy - d / 2, d);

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

// Feature cards. Each flow is [icon, one-word label, human gate?], in the order the app runs it.
const FEATURES = [
  {
    slug: 'author-tests', title: 'Author Tests', icon: 'Rule', color: '#ff4d5e', tagline: 'Story to reviewed test cases',
    flow: [['Description', 'Story'], ['ManageSearch', 'Analyst'], ['Rule', 'Tester'], ['VerifiedUser', 'You', true], ['Send', 'Test Plan']],
  },
  {
    slug: 'find-bugs', title: 'Find Bugs', icon: 'BugReport', color: '#ff8a5c', tagline: 'Behaviour to verified bug reports',
    flow: [['ManageSearch', 'Analyst'], ['Code', 'Verifier'], ['BugReport', 'Writer'], ['VerifiedUser', 'You', true], ['Send', 'Bug']],
  },
  {
    slug: 'qa-loop', title: 'QA Loop', icon: 'AutoAwesome', color: '#f472b6', tagline: 'Source code to API automation',
    flow: [['Code', 'Source'], ['ManageSearch', 'Scan'], ['AutoAwesome', 'Generate'], ['Terminal', 'Specs'], ['Rule', 'Test Cases']],
  },
  {
    slug: 'runs', title: 'Runs and pipelines', icon: 'PlayCircle', color: '#60a5fa', tagline: 'Run, record and triage',
    flow: [['Terminal', 'Scripts'], ['PlayCircle', 'Playwright'], ['FactCheck', 'Results'], ['Send', 'Test Runs']],
  },
  {
    slug: 'reports', title: 'Weekly reports', icon: 'Assessment', color: '#fbbf24', tagline: 'Board activity, ready to present',
    flow: [['Dashboard', 'Board'], ['AutoAwesome', 'Themes'], ['Web', 'HTML deck'], ['Groups', 'Present']],
  },
  {
    slug: 'grounding', title: 'Knowledge base', icon: 'MenuBook', color: '#a3e635', tagline: 'Grounding for every agent',
    flow: [['Description', 'Markdown'], ['Storage', 'Full-text'], ['Psychology', 'Agents']],
  },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (name, x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="${fill}">${ICONS[name].map((d) => `<path d="${d}"/>`).join('')}</g>`;
const frame = (id, w, h, r = 26) => `<defs>
  <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GROUND}"/><stop offset="1" stop-color="#161b31"/></linearGradient>
  <radialGradient id="${id}-glow" cx="1" cy="0" r="0.9"><stop offset="0" stop-color="${RED}" stop-opacity=".22"/><stop offset="1" stop-color="${RED}" stop-opacity="0"/></radialGradient>
  <pattern id="${id}-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#ffffff" fill-opacity=".06"/></pattern>
</defs>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-bg)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-dots)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-glow)"/>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="#ffffff" stroke-opacity=".08"/>`;
const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" ${FONT}>
<title>${esc(title)}</title>
${body}
</svg>
`;
const arrow = (x1, y, x2, color = RED, opacity = 1) => `<path d="M${x1} ${y}H${x2}m-7 -7 7 7-7 7" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const badge = (x, y, size, ic, color, r = 14) => `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}" fill="${color}" fill-opacity=".15" stroke="${color}" stroke-opacity=".5"/>
${icon(ic, x + size * 0.22, y + size * 0.22, size * 0.56, color)}`;

// ---- Hero: the app's mark and name, one line, the quality bar, and the nine workspaces ----
function hero() {
  const W = 1280, H = 460;
  const tiles = WORKSPACES.map((w, i) => {
    const col = i % 3, row = Math.floor(i / 3), x = 812 + col * 140, y = 52 + row * 124;
    return `<rect x="${x}" y="${y}" width="120" height="106" rx="24" fill="${w.color}" fill-opacity=".12" stroke="${w.color}" stroke-opacity=".45"/>
${icon(w.icon, x + 38, y + 18, 44, w.color)}<text x="${x + 60}" y="${y + 90}" text-anchor="middle" font-size="12" font-weight="600" fill="${BODY}">${esc(w.name)}</text>`;
  }).join('\n');
  // A quality signal that climbs to the bar and stops there.
  const pts = [[72, 378], [130, 370], [188, 374], [246, 358], [304, 364], [362, 352], [420, 356], [478, 346], [536, 350], [594, 340], [652, 344], [710, 336]];
  return svg(W, H, 'Redline: the logo (lines of code, one flagged red) and the tagline "From user story to reviewed tests and bugs", above a quality line that climbs to a red bar, beside the nine workspaces', `${frame('hero', W, H, 30)}
${mark(116, 130, 96)}
<text x="186" y="160" font-size="80" font-weight="800" letter-spacing="-1" fill="${INK}">Redline</text>
<rect x="190" y="180" width="300" height="6" rx="3" fill="${RED}"/>
<text x="72" y="262" font-size="29" font-weight="500" fill="${BODY}">From user story to reviewed tests and bugs.</text>
<path d="M72 336H730" stroke="${RED}" stroke-width="2" stroke-dasharray="7 6"/>
<text x="730" y="362" text-anchor="end" font-size="12" font-weight="700" letter-spacing="2.5" fill="${RED}">QUALITY BAR</text>
<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#c4cadc" stroke-opacity=".55" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="710" cy="336" r="6" fill="${RED}"/>
${tiles}`);
}

// ---- Why: four chores, and what Redline turns each into ----
function problem() {
  const W = 1280, H = 392;
  const rows = [
    ['Visibility', 'Read by hand', 'ManageSearch', 'Agents analyse'],
    ['Description', 'Typed one by one', 'Rule', 'House-style drafts'],
    ['BugReport', 'Bugs from memory', 'FactCheck', 'Verified bugs'],
    ['Timeline', 'Results scattered', 'Assessment', 'Runs in Azure DevOps'],
  ];
  const pillRow = (x, y, ic, label, color, bright) => `<rect x="${x}" y="${y}" width="470" height="56" rx="28" fill="${bright ? color : '#ffffff'}" fill-opacity="${bright ? '.08' : '.03'}" stroke="${bright ? color : '#ffffff'}" stroke-opacity="${bright ? '.5' : '.1'}"/>
<circle cx="${x + 28}" cy="${y + 28}" r="18" fill="${color}" fill-opacity=".16"/>
${icon(ic, x + 17, y + 17, 22, color)}
<text x="${x + 60}" y="${y + 35}" font-size="20" font-weight="${bright ? 700 : 500}" fill="${bright ? INK : MUTED}">${esc(label)}</text>`;
  const body = rows.map(([i1, l1, i2, l2], i) => {
    const y = 96 + i * 70;
    return `${pillRow(64, y, i1, l1, MUTED, false)}
${arrow(566, y + 28, 700, RED, 0.9)}
${pillRow(746, y, i2, l2, RED, true)}`;
  }).join('\n');
  return svg(W, H, 'Today: stories read by hand, test cases typed one by one, bugs written from memory, results scattered. With Redline: agents analyse, house-style drafts, verified bugs, runs in Azure DevOps', `${frame('prob', W, H)}
<text x="64" y="66" font-size="14" font-weight="700" letter-spacing="3" fill="${MUTED}">TODAY</text>
${mark(758, 61, 26)}
<text x="780" y="66" font-size="14" font-weight="700" letter-spacing="3" fill="${RED}">WITH REDLINE</text>
${body}`);
}

// ---- Feature card: what it is, and the flow it runs, as icons ----
function card(f) {
  const W = 640, H = 300;
  const n = f.flow.length, step = 552 / n, cy = 206, s = 58;
  const nodes = f.flow.map(([ic, label, gate], i) => {
    const cx = 44 + step * (i + 0.5), c = gate ? RED : f.color;
    const next = i < n - 1 ? arrow(cx + s / 2 + 8, cy, cx + step - s / 2 - 8, MUTED, 0.7) : '';
    return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${gate ? s / 2 : 16}" fill="${c}" fill-opacity="${gate ? '.2' : '.12'}" stroke="${c}" stroke-opacity="${gate ? '.9' : '.45'}" stroke-width="${gate ? 2 : 1}"/>
${icon(ic, cx - 15, cy - 15, 30, c)}
<text x="${cx}" y="${cy + s / 2 + 26}" text-anchor="middle" font-size="15" font-weight="${gate ? 700 : 600}" fill="${gate ? RED : BODY}">${esc(label)}</text>
${next}`;
  }).join('\n');
  return svg(W, H, `${f.title}: ${f.tagline}. Flow: ${f.flow.map(([, l, g]) => (g ? `${l} (approval)` : l)).join(', ')}`, `${frame(`c-${f.slug}`, W, H, 24)}
${badge(44, 40, 84, f.icon, f.color, 22)}
<text x="150" y="82" font-size="31" font-weight="700" fill="${INK}">${esc(f.title)}</text>
<text x="150" y="112" font-size="18" font-weight="500" fill="${f.color}">${esc(f.tagline)}</text>
${nodes}`);
}

// ---- Lifecycle: eight steps on one track; the human gate is the red line ----
function lifecycle() {
  const W = 1280, H = 300;
  const steps = [
    ['Description', 'Story'], ['ManageSearch', 'Analyse'], ['Rule', 'Design'], ['VerifiedUser', 'Review', true],
    ['Send', 'Publish'], ['Code', 'Automate'], ['PlayCircle', 'Run'], ['Assessment', 'Report'],
  ];
  const x0 = 110, dx = (W - 2 * x0) / (steps.length - 1), cy = 150, r = 38;
  const gx = x0 + dx * 3;
  const nodes = steps.map(([ic, label, gate], i) => {
    const x = x0 + dx * i, c = gate ? RED : LIGHT;
    return `<circle cx="${x}" cy="${cy}" r="${r}" fill="${gate ? RED : '#141a2c'}" fill-opacity="${gate ? '.22' : '1'}" stroke="${gate ? RED : '#ffffff'}" stroke-opacity="${gate ? '1' : '.18'}" stroke-width="${gate ? 2.5 : 1.5}"/>
${icon(ic, x - 16, cy - 16, 32, c)}
<text x="${x}" y="${cy + r + 34}" text-anchor="middle" font-size="18" font-weight="700" fill="${gate ? RED : INK}">${esc(label)}</text>`;
  }).join('\n');
  const chevrons = steps.slice(0, -1).map((_, i) => {
    const x = x0 + dx * i + dx / 2;
    return `<path d="M${x - 5} ${cy - 7}l7 7-7 7" fill="none" stroke="${i < 3 ? '#c4cadc' : RED}" stroke-opacity="${i < 3 ? '.5' : '.9'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('\n');
  return svg(W, H, 'The lifecycle on one track: story, analyse, design, then a human review gate drawn as a red line, then publish, automate, run and report', `${frame('life', W, H)}
<path d="M${x0} ${cy}H${gx}" stroke="#ffffff" stroke-opacity=".16" stroke-width="3"/>
<path d="M${gx} ${cy}H${W - x0}" stroke="${RED}" stroke-opacity=".55" stroke-width="3"/>
<path d="M${gx} 52V${cy - r - 6}M${gx} ${cy + r + 52}V264" stroke="${RED}" stroke-width="2" stroke-dasharray="6 6"/>
<rect x="${gx - 64}" y="30" width="128" height="28" rx="14" fill="${RED}"/>
<text x="${gx}" y="49" text-anchor="middle" font-size="12.5" font-weight="800" letter-spacing="2" fill="#1a0b10">HUMAN GATE</text>
${chevrons}
${nodes}`);
}

// ---- Architecture: one self-hosted app in the middle, what it talks to around it ----
function architecture() {
  const W = 1280, H = 520;
  const node = (x, y, ic, title, sub, color) => `<rect x="${x}" y="${y}" width="268" height="86" rx="18" fill="#ffffff" fill-opacity=".05" stroke="${color}" stroke-opacity=".5"/>
${badge(x + 18, y + 19, 48, ic, color, 13)}
<text x="${x + 82}" y="${y + 40}" font-size="18" font-weight="700" fill="${INK}">${esc(title)}</text>
<text x="${x + 82}" y="${y + 63}" font-size="13.5" fill="${MUTED}" ${MONO}>${esc(sub)}</text>`;
  const line = (d, label, lx, ly) => `<path d="${d}" fill="none" stroke="${RED}" stroke-opacity=".7" stroke-width="2"/>${label ? `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="13" fill="${RED}" ${MONO}>${esc(label)}</text>` : ''}`;
  const right = [
    ['Hub', 'Azure DevOps', 'REST API', '#2dd4bf'],
    ['Psychology', 'LLM providers', '7 to choose from', '#f472b6'],
    ['PlayCircle', 'Playwright', 'with Allure', '#60a5fa'],
    ['Groups', 'Microsoft Teams', 'run summaries', '#fbbf24'],
  ];
  const rx = 948, ry = (i) => 40 + i * 106;
  return svg(W, H, 'Architecture: the browser app talks to Redline over /api; Redline stores everything in PostgreSQL 16 and reaches Azure DevOps, the LLM providers, Playwright and Microsoft Teams', `${frame('arch', W, H)}
${line('M332 250H452', '/api · SSE', 392, 238)}
${line('M640 362V404')}
${right.map((_, i) => line(`M828 260C888 260 888 ${ry(i) + 43} ${rx} ${ry(i) + 43}`)).join('\n')}
${node(64, 207, 'Web', 'Web app', 'React 19 · Vite', '#60a5fa')}
<rect x="452" y="138" width="376" height="224" rx="28" fill="${NAVY}" fill-opacity=".22" stroke="${NAVY}" stroke-width="2"/>
${mark(640, 204, 80)}
<text x="640" y="290" text-anchor="middle" font-size="32" font-weight="800" fill="${INK}">Redline</text>
<text x="640" y="322" text-anchor="middle" font-size="14" fill="${MUTED}" ${MONO}>ASP.NET Core 8 · agents</text>
${node(506, 404, 'Storage', 'PostgreSQL 16', 'EF Core 8', '#a3e635')}
${right.map(([ic, t, s, c], i) => node(rx, ry(i), ic, t, s, c)).join('\n')}`);
}

const write = (rel, text) => { const p = join(HERE, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
write('hero.svg', hero());
write('problem.svg', problem());
write('lifecycle.svg', lifecycle());
write('architecture.svg', architecture());
for (const f of FEATURES) write(`cards/${f.slug}.svg`, card(f));
console.log(`Wrote hero, problem, lifecycle, architecture and ${FEATURES.length} cards.`);
