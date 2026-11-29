// Draws assets/stats.svg from public GitHub data, in the same pixel style as assets/banner.svg.
// Usage: node scripts/generate-stats.mjs [username]
// GITHUB_TOKEN (optional) raises the API rate limit; the GitHub Action passes it automatically.
import { writeFile } from "node:fs/promises";

const USER = process.argv[2] || process.env.GH_USER || "weimodein";
const OUT = new URL("../assets/stats.svg", import.meta.url);
const TOP_N = 6;

const headers = { Accept: "application/vnd.github+json", "User-Agent": "profile-stats-script" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status} on ${path}: ${await res.text()}`);
  return res.json();
}

// ------------------------------------------------------------------ data
async function collect() {
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/users/${USER}/repos?per_page=100&type=owner&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const own = repos.filter((r) => !r.fork && !r.archived);
  const bytes = {};
  for (const r of own) {
    const langs = await gh(`/repos/${r.full_name}/languages`);
    for (const [k, v] of Object.entries(langs)) bytes[k] = (bytes[k] || 0) + v;
  }
  const total = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
  const languages = Object.entries(bytes)
    .map(([name, b]) => ({ name, share: b / total }))
    .sort((a, b) => b.share - a.share);

  const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const commits = (await gh(`/search/commits?q=author:${USER}+committer-date:>${since}&per_page=1`)).total_count;
  const prs = (await gh(`/search/issues?q=author:${USER}+type:pr&per_page=1`)).total_count;
  const stars = own.reduce((a, r) => a + r.stargazers_count, 0);

  return { languages, repos: own.length, commits, prs, stars };
}

// ------------------------------------------------------------------ pixel font (5x7)
const F = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  0: [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  3: ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
  4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  6: ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  7: ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  9: [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  ">": ["#....", ".#...", "..#..", "...#.", "..#..", ".#...", "#...."],
  " ": Array(7).fill("....."),
};

function pixelPath(text, x0, y0, s) {
  let d = "";
  [...text.toUpperCase()].forEach((ch, i) => {
    (F[ch] || F[" "]).forEach((row, r) => {
      for (let c = 0; c < 5; ) {
        if (row[c] !== "#") { c++; continue; }
        const st = c;
        while (c < 5 && row[c] === "#") c++;
        const w = (c - st) * s;
        d += `M${x0 + (i * 6 + st) * s} ${y0 + r * s}h${w}v${s}h-${w}z`;
      }
    });
  });
  return d;
}
const pixelWidth = (text, s) => text.length * 6 * s - s;
const pixel = (text, x, y, s, fill, sh = Math.max(2, s / 2)) =>
  `<path d="${pixelPath(text, x + sh, y + sh, s)}" fill="#020617" fill-opacity=".85"/>` +
  `<path d="${pixelPath(text, x, y, s)}" fill="${fill}"/>`;

// ------------------------------------------------------------------ drawing
const COLORS = {
  JavaScript: "#F1E05A", TypeScript: "#3178C6", HTML: "#E34C26", CSS: "#663399", Python: "#3572A5",
  Kotlin: "#A97BFF", Java: "#B07219", Dart: "#00B4AB", PHP: "#4F5D95", "C#": "#178600", "C++": "#F34B7D",
  C: "#555555", Go: "#00ADD8", Rust: "#DEA584", Shell: "#89E051", Vue: "#41B883", Svelte: "#FF3E00",
  "Jupyter Notebook": "#DA5B0B", SCSS: "#C6538C", PLpgSQL: "#336790", Swift: "#F05138",
};
const FALLBACK = ["#60A5FA", "#93C5FD", "#A5B4FC", "#38BDF8", "#818CF8", "#C7D2FE"];
const color = (name, i) => COLORS[name] || FALLBACK[i % FALLBACK.length];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pct = (x) => (x * 100 >= 10 ? (x * 100).toFixed(0) : (x * 100).toFixed(1)) + "%";
const MONO = "ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',Menlo,monospace";

function render({ languages, repos, commits, prs, stars }) {
  const W = 1000, H = 470;
  const top = languages.slice(0, TOP_N);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(
    `Languages and activity for ${USER}. ` + top.map((l) => `${l.name} ${pct(l.share)}`).join(", ") +
      `. ${repos} repositories, ${commits} commits in the last year, ${prs} pull requests, ${stars} stars.`
  )}">
<style>
.fi{animation:fi .9s steps(6) backwards}@keyframes fi{from{opacity:0}}
.gr{transform-box:fill-box;transform-origin:left;animation:gr 1s steps(8) backwards}@keyframes gr{from{transform:scaleX(0)}}
.rd{transform-box:fill-box;transform-origin:center;animation:rd 1s steps(6) backwards}@keyframes rd{from{transform:scale(0);opacity:0}}
.bl{animation:bl 1s steps(1) infinite}@keyframes bl{50%{opacity:0}}
text{font-family:${MONO}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs>
<clipPath id="c"><rect width="${W}" height="${H}" rx="10"/></clipPath>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B1437"/><stop offset=".6" stop-color="#101C4A"/><stop offset="1" stop-color="#172554"/></linearGradient>
<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="2" fill="#000" fill-opacity=".14"/></pattern>
</defs>
<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="url(#bg)"/>`;

  const panel = (x, y, w, h) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#0A1230" fill-opacity=".7" stroke="#3B82F6" stroke-opacity=".45"/>`;

  // panels
  s += panel(24, 24, 456, 300) + panel(500, 24, 476, 300) + panel(24, 344, 952, 102);

  // ---- radar
  s += `<g class="fi" shape-rendering="crispEdges">${pixel("LANGUAGE RADAR", 44, 44, 3, "#60A5FA")}</g>`;
  const cx = 252, cy = 190, R = 80;
  const axes = top.length >= 3 ? top : [...top, ...Array(3 - top.length).fill({ name: "", share: 0 })];
  const n = axes.length, max = Math.max(...axes.map((a) => a.share)) || 1;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  for (const f of [0.25, 0.5, 0.75, 1]) {
    s += `<polygon points="${axes.map((_, i) => pt(i, R * f).map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#3B82F6" stroke-opacity="${f === 1 ? 0.6 : 0.25}"/>`;
  }
  axes.forEach((a, i) => {
    const [x, y] = pt(i, R);
    s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#3B82F6" stroke-opacity=".25"/>`;
    const [lx, ly] = pt(i, R + 18);
    const anchor = Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end";
    s += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" font-size="12" fill="#CBD5E1">${esc(a.name)}</text>`;
  });
  const shape = axes.map((a, i) => pt(i, R * Math.sqrt(a.share / max)).map((v) => v.toFixed(1)).join(",")).join(" ");
  s += `<g class="rd" style="animation-delay:.3s"><polygon points="${shape}" fill="#3B82F6" fill-opacity=".35" stroke="#93C5FD" stroke-width="2"/>`;
  axes.forEach((a, i) => {
    const [x, y] = pt(i, R * Math.sqrt(a.share / max));
    s += `<rect x="${(x - 3).toFixed(1)}" y="${(y - 3).toFixed(1)}" width="6" height="6" fill="#FFFFFF"/>`;
  });
  s += `</g><text x="252" y="314" text-anchor="middle" font-size="11" fill="#64748B">share of code by language · square-root scale</text>`;

  // ---- top languages
  s += `<g class="fi" style="animation-delay:.15s" shape-rendering="crispEdges">${pixel("TOP LANGUAGES", 520, 44, 3, "#60A5FA")}</g>`;
  // stacked bar of everything
  let bx = 520;
  const bw = 436;
  s += `<g class="gr" style="animation-delay:.3s">`;
  languages.forEach((l, i) => {
    const w = Math.max(0, l.share * bw);
    if (w >= 0.5) s += `<rect x="${bx.toFixed(1)}" y="76" width="${w.toFixed(1)}" height="8" fill="${color(l.name, i)}"/>`;
    bx += w;
  });
  s += `</g>`;
  top.forEach((l, i) => {
    const y = 110 + i * 35;
    s += `<rect x="520" y="${y - 9}" width="9" height="9" fill="${color(l.name, i)}"/>`;
    s += `<text x="538" y="${y}" font-size="14" fill="#E2E8F0">${esc(l.name)}</text>`;
    s += `<text x="956" y="${y}" text-anchor="end" font-size="14" fill="#93C5FD">${pct(l.share)}</text>`;
    s += `<rect x="520" y="${y + 8}" width="436" height="4" fill="#1E293B"/>`;
    s += `<rect class="gr" style="animation-delay:${(0.4 + i * 0.1).toFixed(1)}s" x="520" y="${y + 8}" width="${Math.max(2, (l.share / max) * 436).toFixed(1)}" height="4" fill="${color(l.name, i)}"/>`;
  });
  if (!top.length) s += `<text x="520" y="130" font-size="14" fill="#94A3B8">No language data yet.</text>`;
  const stamp = new Date().toISOString().slice(0, 10);
  s += `<text x="956" y="312" text-anchor="end" font-size="11" fill="#64748B">updated ${stamp}</text>`;

  // ---- stat tiles
  const tiles = [
    ["REPOSITORIES", repos],
    ["COMMITS · LAST YEAR", commits],
    ["PULL REQUESTS", prs],
    ["STARS EARNED", stars],
  ];
  tiles.forEach(([label, val], i) => {
    const x = 48 + i * 238;
    if (i) s += `<line x1="${x - 24}" y1="364" x2="${x - 24}" y2="426" stroke="#3B82F6" stroke-opacity=".3"/>`;
    s += `<text x="${x}" y="376" font-size="11" letter-spacing="1.5" fill="#94A3B8">${label}</text>`;
    s += `<g class="fi" style="animation-delay:${(0.5 + i * 0.15).toFixed(2)}s" shape-rendering="crispEdges">${pixel(String(val), x, 392, 5, "#FFFFFF")}</g>`;
  });
  const lastX = 48 + 3 * 238 + pixelWidth(String(stars), 5) + 10;
  s += `<rect class="bl" x="${lastX}" y="404" width="8" height="23" fill="#60A5FA"/>`;

  s += `<rect width="${W}" height="${H}" fill="url(#scan)"/></g>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="none" stroke="#BFDBFE" stroke-opacity=".9" stroke-width="1.5"/>
</svg>
`;
  return s;
}

const data = await collect();
await writeFile(OUT, render(data));
console.log(`stats.svg written: ${data.repos} repos, ${data.languages.length} languages, ${data.commits} commits, ${data.prs} PRs, ${data.stars} stars`);
