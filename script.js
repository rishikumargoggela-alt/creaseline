// Set MAINTENANCE_MODE = true to block live API calls while developing (0 API hits).
// Set MAINTENANCE_MODE = false when your daily API quota is ready and you want live data.
let MAINTENANCE_MODE = true;

const CRICKET_API_KEY = "5ebd5062-faaa-4357-a040-a991550ff58b";
const API_BASE = "https://api.cricapi.com/v1";

const MAJOR_CRICKET_KEYWORDS = [
  "india", "australia", "england", "south africa", "new zealand",
  "pakistan", "sri lanka", "west indies", "bangladesh", "afghanistan",
  "ireland", "zimbabwe", "netherlands", "scotland", "namibia", "nepal", "usa", "oman",
  "uae", "united arab emirates", "canada", "kuwait", "jersey", "italy", "uganda",
  "icc", "world cup", "champions trophy", "ashes", "border-gavaskar", "qualifier",
  "ipl", "indian premier league", "wpl", "bbl", "big bash", "psl", "cpl",
  "sa20", "ilt20", "the hundred", "mlc", "major league cricket",
  "syed mushtaq", "ranji", "vijay hazare",
  "t10", "abu dhabi t10", "zim afro t10", "us masters t10", "lanka t10"
];

const SAMPLE_MATCHES = [
  {
    id: "sample-ind-afg",
    series: "India Tour of Afghanistan, 2nd T20I",
    venue: "Narendra Modi Stadium, Ahmedabad",
    date: "17 July, 2021",
    status: "LIVE",
    format: "T20",
    teamA: { code: "IND", name: "India", score: "108/2", overs: "13.1" },
    teamB: { code: "AFG", name: "Afghanistan", score: "160/7", overs: "20" },
    targetLine: "IND need 53 runs from 41 balls",
    crr: "8.2",
    rrr: "7.7",
    batters: [
      { name: "R. Pant", r: 6, b: 14, f4: 0, s6: 0, sr: "42.8" },
      { name: "V. Kohli", r: 46, b: 29, f4: 6, s6: 1, sr: "158.6" }
    ],
    bowlers: [
      { name: "R. Khan", o: "2.1", m: 0, r: 17, w: 1, eco: "7.84" },
      { name: "N. ul-Haq", o: "3.0", m: 0, r: 30, w: 0, eco: "10.0" }
    ],
    oversAxis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    teamAWorm: [8, 17, 26, 35, 44, 54, 61, 68, 75, 84, 92, 99, 108, null, null, null, null, null, null, null],
    teamBWorm: [7, 16, 25, 36, 44, 53, 60, 68, 77, 86, 95, 105, 114, 122, 130, 138, 145, 151, 156, 160],
    recentBalls: ["1", "1", "4", "4", "4", "1", "2", "6"],
    commentary: [
      { over: "13.1", text: "Khan to Pant, Dot — Pant moves well outside leg stump, Rashid follows him and he can't get it away." },
      { over: "END OF 13", text: "IND 108/2 • CRR: 8.3 • Need 52 runs off 42 balls at 7.5 rpo.", isOverWrap: true },
      { over: "12.6", text: "ul-Haq to Pant, 1 run — Drives down the ground to long-off using feet." },
      { over: "12.5", text: "ul-Haq to Kohli, Dot — A length ball angled in at the pads, can't get it away. Superb stuff from Haq." },
      { over: "12.4", text: "ul-Haq to Kohli, Four — Goes on side this time, drags a full delivery over mid-on, although not quite out of the middle." }
    ],
    highlights: [
      { tag: "TOP KNOCK", caption: "Kohli led from the front to steady the chase." },
      { tag: "MILESTONE", caption: "Half-century milestone under pressure in Ahmedabad." },
      { tag: "KEY WICKET", caption: "Mujeeb bowled with control and removed Rohit Sharma." },
      { tag: "DEATH OVER", caption: "Jasprit took 2 wickets in the last over for just 6 runs." }
    ],
    innings: [
      {
        title: "Afghanistan Innings — 160/7 (20 Ov)",
        batting: [
          { name: "R. Gurbaz", dismissal: "c Kohli b Bumrah", r: 42, b: 28, f4: 4, s6: 2, sr: "150.0" },
          { name: "I. Zadran", dismissal: "b Rashid-style spin", r: 38, b: 31, f4: 3, s6: 1, sr: "122.5" },
          { name: "M. Nabi", dismissal: "not out", r: 34, b: 22, f4: 2, s6: 2, sr: "154.5" }
        ],
        bowling: [
          { name: "J. Bumrah", o: "4.0", m: 0, r: 24, w: 3, eco: "6.00" },
          { name: "H. Pandya", o: "4.0", m: 0, r: 36, w: 2, eco: "9.00" }
        ]
      }
    ]
  },
  {
    id: "sample-aus-eng",
    series: "T20 International Series, 3rd T20I",
    venue: "Melbourne Cricket Ground, Melbourne",
    date: "05 Dec, 2026",
    status: "RESULT",
    format: "T20",
    teamA: { code: "AUS", name: "Australia", score: "188/5", overs: "20" },
    teamB: { code: "ENG", name: "England", score: "174/8", overs: "20" },
    targetLine: "Australia won by 14 runs",
    crr: "9.4",
    rrr: "8.7",
    batters: [
      { name: "T. Head", r: 58, b: 31, f4: 7, s6: 3, sr: "187.1" },
      { name: "G. Maxwell", r: 41, b: 20, f4: 3, s6: 3, sr: "205.0" }
    ],
    bowlers: [
      { name: "A. Rashid", o: "4.0", m: 0, r: 29, w: 2, eco: "7.25" },
      { name: "J. Archer", o: "4.0", m: 0, r: 35, w: 1, eco: "8.75" }
    ],
    oversAxis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    teamAWorm: [11, 24, 38, 51, 63, 74, 82, 91, 102, 111, 120, 129, 138, 146, 155, 163, 170, 177, 183, 188],
    teamBWorm: [9, 18, 29, 41, 52, 62, 70, 79, 88, 98, 107, 116, 125, 134, 142, 150, 158, 164, 169, 174],
    recentBalls: ["1", "6", "W", "1", "4", "2", "1", "4"],
    commentary: [
      { over: "19.6", text: "Final ball — England finish on 174/8 as Australia seal a 14-run win at the MCG." },
      { over: "END OF 19", text: "ENG 169/8 • Need 20 runs off 6 balls.", isOverWrap: true },
      { over: "18.3", text: "Wicket! Clean bowled off the inside edge—crucial breakthrough in the death overs." }
    ],
    highlights: [
      { tag: "POWERPLAY", caption: "Travis Head launched 7 fours in the powerplay." },
      { tag: "FINISHER", caption: "Maxwell cleared the ropes three times at 205 SR." }
    ],
    innings: [
      {
        title: "Australia Innings — 188/5 (20 Ov)",
        batting: [
          { name: "T. Head", dismissal: "c Buttler b Archer", r: 58, b: 31, f4: 7, s6: 3, sr: "187.1" },
          { name: "G. Maxwell", dismissal: "not out", r: 41, b: 20, f4: 3, s6: 3, sr: "205.0" }
        ],
        bowling: [
          { name: "A. Rashid", o: "4.0", m: 0, r: 29, w: 2, eco: "7.25" }
        ]
      }
    ]
  }
];

const SAMPLE_PLAYERS = [
  {
    name: "Virat Kohli",
    country: "India",
    role: "Top-Order Batter",
    odi: { mat: 295, runs: "13,906", hs: "183", avg: "58.18", sr: "93.54" },
    t20i: { mat: 125, runs: "4,188", hs: "122*", avg: "48.69", sr: "137.04" },
    ipl: { mat: 252, runs: "8,004", hs: "113*", avg: "38.66", sr: "131.97" }
  },
  {
    name: "Rohit Sharma",
    country: "India",
    role: "Opening Batter",
    odi: { mat: 265, runs: "10,866", hs: "264", avg: "49.16", sr: "91.97" },
    t20i: { mat: 159, runs: "4,231", hs: "121*", avg: "31.34", sr: "140.89" },
    ipl: { mat: 257, runs: "6,628", hs: "109*", avg: "29.58", sr: "131.14" }
  },
  {
    name: "Jasprit Bumrah",
    country: "India",
    role: "Right-Arm Fast Bowler",
    odi: { mat: 89, runs: "149 Wkts", hs: "6/19", avg: "23.55", sr: "4.59 Econ" },
    t20i: { mat: 70, runs: "89 Wkts", hs: "3/7", avg: "17.74", sr: "6.27 Econ" },
    ipl: { mat: 133, runs: "165 Wkts", hs: "5/10", avg: "22.51", sr: "7.30 Econ" }
  },
  {
    name: "Rashid Khan",
    country: "Afghanistan",
    role: "Leg-Spin All-Rounder",
    odi: { mat: 109, runs: "194 Wkts", hs: "7/18", avg: "19.86", sr: "4.24 Econ" },
    t20i: { mat: 93, runs: "152 Wkts", hs: "5/3", avg: "13.80", sr: "6.07 Econ" },
    ipl: { mat: 121, runs: "139 Wkts", hs: "4/24", avg: "21.37", sr: "6.72 Econ" }
  }
];

let liveMatchesFeed = [];
let historyMatchesFeed = [];
let historyOffset = 0;
let selectedMatchId = SAMPLE_MATCHES[0].id;
let selectedPlayerName = SAMPLE_PLAYERS[0].name;
let livePlayerSearchList = [];
let activeLivePlayerId = "";
let chartMode = "worm";
let fullScorecardExpanded = true;
let activeMatchFilter = "ALL";
let activeHistoryFilter = "ALL";
let searchTerm = "";

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCached(key, maxAgeMs) {
  try {
    const raw = localStorage.getItem(`creaseline_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function setCached(key, data) {
  try {
    localStorage.setItem(`creaseline_${key}`, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchCricApi(endpoint, params = {}, cacheTtlMs = 0) {
  if (MAINTENANCE_MODE) {
    return { status: "fail", reason: "Maintenance mode active (0 API hits)" };
  }

  const query = new URLSearchParams({ apikey: CRICKET_API_KEY, ...params }).toString();
  const cacheKey = `${endpoint}_${query}`;

  if (cacheTtlMs > 0) {
    const cached = getCached(cacheKey, cacheTtlMs);
    if (cached) return cached;
  }

  const res = await fetch(`${API_BASE}/${endpoint}?${query}`);
  const json = await res.json();

  if (json.status === "success" && cacheTtlMs > 0) {
    setCached(cacheKey, json);
  }
  return json;
}

function isMajorCricketItem(item) {
  const haystack = `${item.name || ""} ${item.series || ""} ${item.t1 || ""} ${item.t2 || ""} ${(item.teams || []).join(" ")}`.toLowerCase();
  if (haystack.includes("softball") || haystack.includes("tape ball")) return false;
  return MAJOR_CRICKET_KEYWORDS.some((kw) => haystack.includes(kw));
}

function makeTeamCode(name) {
  const clean = String(name || "TM").replace(/\s*\[.*?\]\s*/g, "").trim();
  const words = clean.split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.map((w) => w[0]).join("").slice(0, 3).toUpperCase();
}

function extractScoreAndOvers(scoreStr) {
  const raw = String(scoreStr || "").trim();
  if (!raw) return { score: "Yet to bat", overs: "0" };
  const match = raw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) return { score: match[1].trim(), overs: match[2].trim() };
  return { score: raw, overs: "—" };
}

function buildFallbackWorm(runsText, oversText, isTeamA) {
  const runsMatch = String(runsText || "").match(/(\d+)/);
  const oversMatch = String(oversText || "").match(/(\d+(?:\.\d+)?)/);
  const totalRuns = runsMatch ? Number(runsMatch[1]) : 0;
  const maxOv = oversMatch ? Math.min(20, Math.max(1, Math.ceil(Number(oversMatch[1])))) : 0;
  const axis = Array.from({ length: 20 }, (_, i) => i + 1);

  if (totalRuns <= 0 || maxOv <= 0) {
    return { oversAxis: axis, worm: Array(20).fill(null) };
  }

  const worm = axis.map((ov) => {
    if (ov > maxOv) return null;
    const ratio = ov / maxOv;
    const wave = isTeamA ? 0.96 : 1.03;
    return Math.min(totalRuns, Math.max(1, Math.round(totalRuns * ratio * wave)));
  });
  worm[maxOv - 1] = totalRuns;
  return { oversAxis: axis, worm };
}

function normalizeLiveMatch(m, idx) {
  const ms = String(m.ms || "").toLowerCase();
  const status = ms === "live" ? "LIVE" : ms === "result" ? "RESULT" : "UPCOMING";
  const nameA = String(m.t1 || "Team A").replace(/\s*\[.*?\]\s*/g, "").trim();
  const nameB = String(m.t2 || "Team B").replace(/\s*\[.*?\]\s*/g, "").trim();
  const partA = extractScoreAndOvers(m.t1s);
  const partB = extractScoreAndOvers(m.t2s);

  const wormA = buildFallbackWorm(partA.score, partA.overs, true);
  const wormB = buildFallbackWorm(partB.score, partB.overs, false);
  const oversNum = parseFloat(partA.overs) || parseFloat(partB.overs) || 0;
  const runsNum = parseInt((partA.score.match(/\d+/) || partB.score.match(/\d+/) || ["0"])[0], 10);
  const crr = oversNum > 0 ? (runsNum / oversNum).toFixed(2) : "—";

  return {
    id: m.id || `live-${idx}`,
    seriesId: m.series_id || null,
    series: m.series || `${(m.matchType || "T20").toUpperCase()} Match`,
    venue: m.venue || "International Venue",
    date: m.dateTimeGMT ? m.dateTimeGMT.split("T")[0] : "Live Feed",
    status,
    format: String(m.matchType || "T20").toUpperCase(),
    teamA: { code: makeTeamCode(nameA), name: nameA, score: partA.score, overs: partA.overs },
    teamB: { code: makeTeamCode(nameB), name: nameB, score: partB.score, overs: partB.overs },
    targetLine: m.status || "Scheduled",
    crr,
    rrr: "—",
    batters: [],
    bowlers: [],
    oversAxis: wormA.oversAxis,
    teamAWorm: wormA.worm,
    teamBWorm: wormB.worm,
    recentBalls: [],
    commentary: [
      { over: "MATCH STATUS", text: m.status || "Click to load full scorecard & analysis from CricketData.org." }
    ],
    highlights: [
      { tag: status, caption: `${nameA} vs ${nameB} — ${m.status || m.venue || "CricketData Feed"}` }
    ],
    innings: []
  };
}

function getMatchesPool() {
  if (MAINTENANCE_MODE || liveMatchesFeed.length === 0) {
    return SAMPLE_MATCHES;
  }
  return liveMatchesFeed;
}

function updateClock() {
  const clockEl = document.getElementById("clock-display");
  if (!clockEl) return;
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function updateStatusBadge(customLabel = "") {
  const pill = document.getElementById("feed-status");
  const btn = document.getElementById("toggle-maint-btn");
  if (!pill) return;

  if (MAINTENANCE_MODE) {
    pill.textContent = customLabel || "● Maintenance (0 API Hits)";
    pill.className = "status-pill status-sim";
    if (btn) btn.textContent = "Switch to Live API Mode";
  } else {
    pill.textContent = customLabel || "● Live API Enabled";
    pill.className = "status-pill status-live";
    if (btn) btn.textContent = "Enable Maintenance Mode";
  }
}

function getActiveMatch() {
  const pool = [...getMatchesPool(), ...historyMatchesFeed];
  return pool.find((m) => m.id === selectedMatchId) || getMatchesPool()[0] || SAMPLE_MATCHES[0];
}

function matchesSearchQuery(match, query) {
  if (!query) return true;
  const batterNames = (match.batters || []).map((b) => b.name).join(" ");
  const bowlerNames = (match.bowlers || []).map((bw) => bw.name).join(" ");
  const haystack = [
    match.series,
    match.venue,
    match.status,
    match.format,
    match.teamA?.code,
    match.teamA?.name,
    match.teamB?.code,
    match.teamB?.name,
    match.targetLine,
    batterNames,
    bowlerNames
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function renderMatchSelector() {
  const bar = document.getElementById("match-selector-bar");
  if (!bar) return;

  const pool = getMatchesPool();
  const filtered = pool.filter((m) => matchesSearchQuery(m, searchTerm));
  const list = filtered.length > 0 ? filtered : pool;

  if (!filtered.some((m) => m.id === selectedMatchId) && list[0]) {
    selectedMatchId = list[0].id;
  }

  bar.innerHTML = list
    .map(
      (m) => `
      <button
        type="button"
        class="match-pill ${m.id === selectedMatchId ? "active" : ""}"
        onclick="selectMatch('${escapeHtml(m.id)}')"
      >
        ${escapeHtml(m.teamA.code)} vs ${escapeHtml(m.teamB.code)} • ${escapeHtml(m.status)}
      </button>
    `
    )
    .join("");
}

async function selectMatch(id) {
  selectedMatchId = id;
  renderBroadcastMatch();

  const current = getActiveMatch();
  if (!MAINTENANCE_MODE && current && (!current.innings || current.innings.length === 0)) {
    await hydrateMatchScorecard(current);
    renderBroadcastMatch();
  }
}

async function hydrateMatchScorecard(matchObj) {
  if (MAINTENANCE_MODE || !matchObj?.id) return;
  const payload = await fetchCricApi("match_scorecard", { id: matchObj.id }, 600000);
  if (payload.status !== "success" || !payload.data) return;

  const data = payload.data;
  const scorecards = Array.isArray(data.scorecard) ? data.scorecard : [];
  if (scorecards.length === 0) return;

  const batters = [];
  const bowlers = [];

  scorecards.forEach((inn) => {
    (inn.batting || []).slice(0, 4).forEach((b) => {
      batters.push({
        name: b.batsman?.name || "Batter",
        r: b.r ?? 0,
        b: b.b ?? 0,
        f4: b["4s"] ?? 0,
        s6: b["6s"] ?? 0,
        sr: b.sr ?? "0.0"
      });
    });
    (inn.bowling || []).slice(0, 3).forEach((bw) => {
      bowlers.push({
        name: bw.bowler?.name || "Bowler",
        o: bw.o ?? 0,
        m: bw.m ?? 0,
        r: bw.r ?? 0,
        w: bw.w ?? 0,
        eco: bw.eco ?? "0.0"
      });
    });
  });

  matchObj.batters = batters.slice(0, 2);
  matchObj.bowlers = bowlers.slice(0, 2);
  matchObj.targetLine = data.status || matchObj.targetLine;
  matchObj.innings = scorecards.map((inn) => ({
    title: inn.inning || "Innings Scorecard",
    batting: (inn.batting || []).map((b) => ({
      name: b.batsman?.name || "Batter",
      dismissal: b["dismissal-text"] || "not out",
      r: b.r ?? 0,
      b: b.b ?? 0,
      f4: b["4s"] ?? 0,
      s6: b["6s"] ?? 0,
      sr: b.sr ?? "0.0"
    })),
    bowling: (inn.bowling || []).map((bw) => ({
      name: bw.bowler?.name || "Bowler",
      o: bw.o ?? 0,
      m: bw.m ?? 0,
      r: bw.r ?? 0,
      w: bw.w ?? 0,
      eco: bw.eco ?? "0.0"
    }))
  }));
}

function renderBroadcastMatch() {
  renderMatchSelector();
  const m = getActiveMatch();

  document.getElementById("match-date-label").textContent = `${m.date} • ${m.venue}`;
  document.getElementById("match-banner").innerHTML = `
    <div>
      <span class="live-tag">${escapeHtml(m.status)}</span>
      <h1>${escapeHtml(m.series)}</h1>
      <div class="muted-text">${escapeHtml(m.venue)}</div>
    </div>
    <div class="muted-text">${escapeHtml(m.date)}</div>
  `;

  document.getElementById("score-summary-card").innerHTML = `
    <div class="score-line">
      <div>
        <div class="score-big">${escapeHtml(m.teamA.score)}</div>
        <div class="muted-text">${escapeHtml(m.teamA.overs)} overs • <strong>${escapeHtml(m.teamA.code)}</strong></div>
      </div>
      <div style="text-align:right;">
        <div class="score-big">${escapeHtml(m.teamB.score)}</div>
        <div class="muted-text">${escapeHtml(m.teamB.overs)} overs • <strong>${escapeHtml(m.teamB.code)}</strong></div>
      </div>
    </div>
    <div style="margin-top:10px;font-size:13px;font-weight:600;color:var(--accent);">
      ${escapeHtml(m.targetLine)}
    </div>
    <div class="rate-strip">
      <span>CRR: <strong>${escapeHtml(m.crr)}</strong></span>
      <span>RRR: <strong>${escapeHtml(m.rrr)}</strong></span>
    </div>
  `;

  const batterRows = (m.batters || []).length
    ? m.batters
        .map(
          (b) => `
          <tr>
            <td><strong>${escapeHtml(b.name)}</strong></td>
            <td><strong>${b.r}</strong> (${b.b})</td>
            <td>${b.f4}</td>
            <td>${b.s6}</td>
            <td>${escapeHtml(b.sr)}</td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="5" class="muted-text">Open scorecard or switch match for full batter table</td></tr>`;

  const bowlerRows = (m.bowlers || []).length
    ? m.bowlers
        .map(
          (bw) => `
          <tr>
            <td><strong>${escapeHtml(bw.name)}</strong></td>
            <td>${escapeHtml(bw.o)}-${bw.m}-${bw.r}-${bw.w}</td>
            <td>${escapeHtml(bw.eco)}</td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="3" class="muted-text">Bowling figures appear once innings scorecard loads</td></tr>`;

  document.getElementById("live-mini-tables").innerHTML = `
    <table class="mini-table">
      <thead><tr><th>Batter</th><th>R (B)</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
      <tbody>${batterRows}</tbody>
    </table>
    <table class="mini-table">
      <thead><tr><th>Bowler</th><th>O-M-R-W</th><th>Econ</th></tr></thead>
      <tbody>${bowlerRows}</tbody>
    </table>
  `;

  renderGameProgressChart(m);
  renderCommentary(m);
  renderHighlights(m);
  renderFullScorecard(m);
}

function renderGameProgressChart(m) {
  const wrap = document.getElementById("game-progress-chart");
  if (!wrap) return;

  const w = 520;
  const h = 190;
  const padL = 34;
  const padR = 14;
  const padT = 12;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const oversCount = m.oversAxis.length;
  const stepX = plotW / Math.max(1, oversCount - 1);
  const xAt = (idx) => padL + idx * stepX;

  const seriesA = m.teamAWorm.map((val, i) =>
    val === null ? null : chartMode === "worm" ? val : Number((val / (i + 1)).toFixed(2))
  );
  const seriesB = m.teamBWorm.map((val, i) =>
    val === null ? null : chartMode === "worm" ? val : Number((val / (i + 1)).toFixed(2))
  );

  const numericVals = [...seriesA, ...seriesB].filter((v) => v !== null);
  const maxY = Math.max(20, ...numericVals) * 1.1;
  const yAt = (val) => padT + plotH - (val / maxY) * plotH;

  const buildPath = (arr) => {
    let d = "";
    arr.forEach((val, i) => {
      if (val === null) return;
      d += `${d === "" ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(val).toFixed(1)} `;
    });
    return d.trim();
  };

  const xLabels = m.oversAxis
    .filter((ov) => ov % 4 === 0 || ov === 1)
    .map((ov) => {
      const idx = m.oversAxis.indexOf(ov);
      return `<text x="${xAt(idx)}" y="${h - 6}" fill="#93a3b5" font-size="10" text-anchor="middle">${ov}</text>`;
    })
    .join("");

  const hoverTargets = m.oversAxis
    .map((ov, idx) => {
      const colW = Math.max(10, stepX);
      const rectX = Math.max(padL, xAt(idx) - colW / 2);
      const dotA =
        m.teamAWorm[idx] !== null
          ? `<circle cx="${xAt(idx)}" cy="${yAt(seriesA[idx])}" r="3.5" fill="#38bdf8" opacity="0.85" />`
          : "";
      const dotB =
        m.teamBWorm[idx] !== null
          ? `<circle cx="${xAt(idx)}" cy="${yAt(seriesB[idx])}" r="3.5" fill="#f59e0b" opacity="0.85" />`
          : "";

      return `
        <g class="chart-hover-col" data-over-idx="${idx}">
          <rect x="${rectX}" y="${padT}" width="${colW}" height="${plotH}" fill="transparent" />
          ${dotA}
          ${dotB}
        </g>
      `;
    })
    .join("");

  wrap.innerHTML = `
    <div id="game-chart-tooltip" class="chart-tooltip"></div>
    <svg id="game-progress-svg" viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="Game progress chart">
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#2b3848" />
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#2b3848" />
      ${xLabels}
      <path d="${buildPath(seriesB)}" fill="none" stroke="#f59e0b" stroke-width="2.5" />
      <path d="${buildPath(seriesA)}" fill="none" stroke="#38bdf8" stroke-width="2.5" />
      ${hoverTargets}
    </svg>
    <div class="chart-legend">
      <span><i class="legend-dot" style="background:#38bdf8;"></i>${escapeHtml(m.teamA.code)}</span>
      <span><i class="legend-dot" style="background:#f59e0b;"></i>${escapeHtml(m.teamB.code)}</span>
    </div>
  `;

  const tooltip = document.getElementById("game-chart-tooltip");
  const svgEl = document.getElementById("game-progress-svg");
  if (!tooltip || !svgEl) return;

  svgEl.addEventListener("mouseleave", () => {
    tooltip.style.display = "none";
  });

  wrap.querySelectorAll(".chart-hover-col").forEach((col) => {
    col.addEventListener("mousemove", (e) => {
      const idx = Number(col.getAttribute("data-over-idx"));
      const ov = m.oversAxis[idx];
      const runsA = m.teamAWorm[idx];
      const runsB = m.teamBWorm[idx];
      const rrA = runsA !== null ? (runsA / (idx + 1)).toFixed(2) : "—";
      const rrB = runsB !== null ? (runsB / (idx + 1)).toFixed(2) : "—";

      tooltip.innerHTML = `
        <div style="font-weight:700;margin-bottom:4px;color:var(--accent);">Over ${escapeHtml(ov)}</div>
        <div style="color:#38bdf8;">${escapeHtml(m.teamA.code)}: <strong>${runsA !== null ? `${runsA} runs` : "Yet to bat"}</strong> (RR: ${rrA})</div>
        <div style="color:#f59e0b;">${escapeHtml(m.teamB.code)}: <strong>${runsB !== null ? `${runsB} runs` : "Yet to bat"}</strong> (RR: ${rrB})</div>
      `;

      const rect = wrap.getBoundingClientRect();
      const left = Math.min(rect.width - 165, Math.max(6, e.clientX - rect.left + 12));
      const top = Math.max(6, e.clientY - rect.top - 48);

      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
      tooltip.style.display = "block";
    });
  });
}

function renderCommentary(m) {
  const feed = document.getElementById("commentary-feed");
  if (!feed) return;

  const pills = (m.recentBalls || [])
    .map((b) => {
      const cls = b === "4" ? "ball-4" : b === "6" ? "ball-6" : b === "W" ? "ball-w" : "";
      return `<span class="ball-pill ${cls}">${escapeHtml(b)}</span>`;
    })
    .join("");

  const items = (m.commentary || [])
    .map((c) =>
      c.isOverWrap
        ? `<div class="over-wrap-box"><strong>${escapeHtml(c.over)}</strong> — ${escapeHtml(c.text)}</div>`
        : `<div class="comm-item"><strong>${escapeHtml(c.over)}</strong> ${escapeHtml(c.text)}</div>`
    )
    .join("");

  feed.innerHTML = `${pills ? `<div class="ball-pills-row">${pills}</div>` : ""}${items}`;
}

function renderHighlights(m) {
  const box = document.getElementById("highlights-strip");
  if (!box) return;
  box.innerHTML = (m.highlights || [])
    .map(
      (h) => `
        <div class="highlight-card">
          <div class="highlight-thumb">${escapeHtml(h.tag)}</div>
          <p>${escapeHtml(h.caption)}</p>
        </div>
      `
    )
    .join("");
}

function renderFullScorecard(m) {
  const box = document.getElementById("full-scorecard-box");
  if (!box) return;
  if (!fullScorecardExpanded) {
    box.innerHTML = `<p class="muted-text">Scorecard collapsed. Click Expand / Collapse to view innings tables.</p>`;
    return;
  }

  if (!m.innings || m.innings.length === 0) {
    box.innerHTML = `<p class="muted-text">${
      MAINTENANCE_MODE
        ? "Maintenance mode active (0 API hits). Switch to Live API Mode to fetch innings scorecards."
        : "No innings scorecard rows returned yet for this fixture."
    }</p>`;
    return;
  }

  box.innerHTML = m.innings
    .map((inn) => {
      const batRows = (inn.batting || [])
        .map(
          (b) => `
            <tr>
              <td><strong>${escapeHtml(b.name)}</strong><br><span class="muted-text">${escapeHtml(b.dismissal)}</span></td>
              <td><strong>${b.r}</strong></td>
              <td>${b.b}</td>
              <td>${b.f4}</td>
              <td>${b.s6}</td>
              <td>${escapeHtml(b.sr)}</td>
            </tr>
          `
        )
        .join("");

      const bowlRows = (inn.bowling || [])
        .map(
          (bw) => `
            <tr>
              <td><strong>${escapeHtml(bw.name)}</strong></td>
              <td>${escapeHtml(bw.o)}</td>
              <td>${bw.m}</td>
              <td>${bw.r}</td>
              <td><strong>${bw.w}</strong></td>
              <td>${escapeHtml(bw.eco)}</td>
            </tr>
          `
        )
        .join("");

      return `
        <div style="margin-bottom:14px;">
          <div style="font-weight:700;font-size:13px;margin-bottom:6px;color:var(--accent);">${escapeHtml(inn.title)}</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
              <tbody>${batRows}</tbody>
            </table>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
              <tbody>${bowlRows}</tbody>
            </table>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderMatchesGrid() {
  const matchesGrid = document.getElementById("matches-grid");
  if (!matchesGrid) return;

  const filtered = getMatchesPool().filter((m) => {
    const statusOk = activeMatchFilter === "ALL" || m.status === activeMatchFilter;
    return statusOk && matchesSearchQuery(m, searchTerm);
  });

  if (filtered.length === 0) {
    matchesGrid.innerHTML = `<div class="muted-text">No matches found for "${escapeHtml(searchTerm)}".</div>`;
    return;
  }

  matchesGrid.innerHTML = filtered
    .map(
      (m) => `
      <div class="match-card" onclick="switchSection('analysis-view'); selectMatch('${escapeHtml(m.id)}');">
        <div class="muted-text">${escapeHtml(m.series)} • ${escapeHtml(m.status)}</div>
        <div style="font-weight:700;margin-top:6px;">${escapeHtml(m.teamA.code)} ${escapeHtml(m.teamA.score)} vs ${escapeHtml(m.teamB.code)} ${escapeHtml(m.teamB.score)}</div>
        <div style="font-size:12px;color:var(--accent);margin-top:6px;">${escapeHtml(m.targetLine)}</div>
      </div>
    `
    )
    .join("");
}

function renderHistoryGrid() {
  const historyGrid = document.getElementById("history-grid");
  if (!historyGrid) return;

  const source = !MAINTENANCE_MODE && historyMatchesFeed.length > 0 ? historyMatchesFeed : SAMPLE_MATCHES;
  const filtered = source.filter((m) => {
    const fmtOk = activeHistoryFilter === "ALL" || (m.format || "T20") === activeHistoryFilter;
    return fmtOk && matchesSearchQuery(m, searchTerm);
  });

  if (filtered.length === 0) {
    historyGrid.innerHTML = `<div class="muted-text">No archived matches found for "${escapeHtml(searchTerm)}".</div>`;
    return;
  }

  historyGrid.innerHTML = filtered
    .map(
      (m) => `
      <div class="match-card" onclick="switchSection('analysis-view'); selectMatch('${escapeHtml(m.id)}');">
        <div class="muted-text">${escapeHtml(m.series)} • ${escapeHtml(m.date)}</div>
        <div style="font-weight:700;margin-top:6px;">${escapeHtml(m.teamA.code)} ${escapeHtml(m.teamA.score)} vs ${escapeHtml(m.teamB.code)} ${escapeHtml(m.teamB.score)}</div>
        <div style="font-size:12px;color:var(--accent);margin-top:6px;">${escapeHtml(m.targetLine)}</div>
      </div>
    `
    )
    .join("");
}

async function loadLiveApiData() {
  if (MAINTENANCE_MODE) {
    updateStatusBadge("● Maintenance (0 API Hits)");
    return;
  }

  const scoreJson = await fetchCricApi("cricScore", {}, 180000);
  if (scoreJson.status === "success" && Array.isArray(scoreJson.data)) {
    const priority = { LIVE: 0, UPCOMING: 1, RESULT: 2 };
    liveMatchesFeed = scoreJson.data
      .filter(isMajorCricketItem)
      .map(normalizeLiveMatch)
      .sort((a, b) => priority[a.status] - priority[b.status])
      .slice(0, 24);

    if (liveMatchesFeed.length > 0) {
      selectedMatchId = liveMatchesFeed[0].id;
      updateStatusBadge(`● Live API (${liveMatchesFeed.length} Matches)`);
      renderBroadcastMatch();
      renderMatchesGrid();
      await hydrateMatchScorecard(liveMatchesFeed[0]);
      renderBroadcastMatch();

      const seriesMatch = liveMatchesFeed.find((m) => m.seriesId);
      if (seriesMatch) {
        await loadSeriesPoints(seriesMatch.seriesId, seriesMatch.series);
      }
    }
  } else {
    updateStatusBadge(`● API Notice: ${scoreJson.reason || "Check quota"}`);
  }
}

async function loadHistoryArchive(append = false) {
  if (MAINTENANCE_MODE) return;
  if (!append) {
    historyOffset = 0;
    historyMatchesFeed = [];
  }

  const json = await fetchCricApi("matches", { offset: String(historyOffset) }, 1800000);
  if (json.status === "success" && Array.isArray(json.data)) {
    const items = json.data.filter(isMajorCricketItem).map((m, i) => ({
      id: m.id || `hist-${historyOffset + i}`,
      seriesId: m.series_id || null,
      series: m.name || "Archived Match",
      venue: m.venue || "International Venue",
      date: m.date || "",
      status: m.matchEnded ? "RESULT" : m.matchStarted ? "LIVE" : "UPCOMING",
      format: String(m.matchType || "T20").toUpperCase(),
      teamA: {
        code: makeTeamCode(m.teams?.[0]),
        name: m.teams?.[0] || "Team A",
        score: m.score?.[0] ? `${m.score[0].r}/${m.score[0].w}` : "—",
        overs: m.score?.[0]?.o ? String(m.score[0].o) : "—"
      },
      teamB: {
        code: makeTeamCode(m.teams?.[1]),
        name: m.teams?.[1] || "Team B",
        score: m.score?.[1] ? `${m.score[1].r}/${m.score[1].w}` : "—",
        overs: m.score?.[1]?.o ? String(m.score[1].o) : "—"
      },
      targetLine: m.status || "Completed",
      crr: "—",
      rrr: "—",
      batters: [],
      bowlers: [],
      oversAxis: Array.from({ length: 20 }, (_, k) => k + 1),
      teamAWorm: Array(20).fill(null),
      teamBWorm: Array(20).fill(null),
      recentBalls: [],
      commentary: [{ over: "ARCHIVE", text: m.status || m.name || "Match archive entry" }],
      highlights: [{ tag: "ARCHIVE", caption: m.name || "Archived fixture" }],
      innings: []
    }));

    historyMatchesFeed = [...historyMatchesFeed, ...items];
    historyOffset += 25;
    const moreBtn = document.getElementById("more-history-btn");
    if (moreBtn) moreBtn.style.display = "inline-flex";
    renderHistoryGrid();
  }
}

async function loadSeriesPoints(seriesId, seriesName) {
  if (MAINTENANCE_MODE || !seriesId) return;
  const json = await fetchCricApi("series_points", { id: seriesId }, 1800000);
  const tbody = document.getElementById("standings-body");
  const titleEl = document.getElementById("standings-title");
  if (!tbody || json.status !== "success" || !Array.isArray(json.data) || json.data.length === 0) return;

  if (titleEl && seriesName) titleEl.textContent = `${seriesName} — Points Table`;
  tbody.innerHTML = json.data
    .map(
      (team, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(team.teamname || team.shortname || "Team")}</strong></td>
        <td>${escapeHtml(team.matches ?? 0)}</td>
        <td>${escapeHtml(team.wins ?? 0)}</td>
        <td>${escapeHtml(team.loss ?? 0)}</td>
        <td>${escapeHtml(team.nrr ?? "0.000")}</td>
        <td><strong>${escapeHtml(team.points ?? 0)}</strong></td>
      </tr>
    `
    )
    .join("");
}

function extractLivePlayerPhoto(playerObj) {
  const candidate =
    playerObj?.playerImg ||
    playerObj?.image ||
    playerObj?.img ||
    playerObj?.photo ||
    playerObj?.avatar ||
    "";
  const trimmed = String(candidate || "").trim();
  if (!trimmed || trimmed.toLowerCase().includes("no-image") || trimmed.toLowerCase().includes("placeholder")) {
    return "";
  }
  return trimmed;
}

function renderPlayerAvatar(name, photoUrl) {
  const initials = String(name || "PL")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (!photoUrl) {
    return `<div class="avatar-circle">${escapeHtml(initials)}</div>`;
  }

  return `
    <div class="avatar-circle">
      <img
        src="${escapeHtml(photoUrl)}"
        alt="${escapeHtml(name)}"
        loading="lazy"
        onerror="this.remove(); this.parentElement.textContent='${escapeHtml(initials)}';"
      />
    </div>
  `;
}

async function fetchAndRenderPlayers(query, autoLoadFirst = true) {
  const cleanQuery = String(query || "").trim();
  const listEl = document.getElementById("player-results-list");
  const box = document.getElementById("player-profile-box");

  if (MAINTENANCE_MODE || !cleanQuery) {
    if (listEl) listEl.innerHTML = "";
    renderPlayerStatsSection();
    return;
  }

  if (listEl) {
    listEl.innerHTML = `<span class="muted-text">Searching CricketData players for "${escapeHtml(cleanQuery)}"...</span>`;
  }

  const payload = await fetchCricApi("players", { search: cleanQuery, offset: "0" }, 3600000);
  if (payload.status !== "success" || !Array.isArray(payload.data) || payload.data.length === 0) {
    livePlayerSearchList = [];
    if (listEl) listEl.innerHTML = "";
    if (box) {
      box.innerHTML = `<div class="muted-text">No live players found for "${escapeHtml(cleanQuery)}".</div>`;
    }
    return;
  }

  livePlayerSearchList = payload.data.slice(0, 8);
  activeLivePlayerId = livePlayerSearchList[0].id;

  if (listEl) {
    listEl.innerHTML = livePlayerSearchList
      .map(
        (p, idx) => `
        <button
          type="button"
          class="player-chip ${idx === 0 ? "active" : ""}"
          onclick="loadLivePlayerInfo('${escapeHtml(p.id)}', this)"
        >
          ${escapeHtml(p.name)} (${escapeHtml(p.country || "Intl")})
        </button>
      `
      )
      .join("");
  }

  if (autoLoadFirst && activeLivePlayerId) {
    await loadLivePlayerInfo(activeLivePlayerId);
  }
}

async function loadLivePlayerInfo(playerId, chipBtn = null) {
  if (!playerId) return;
  activeLivePlayerId = playerId;

  if (chipBtn) {
    document.querySelectorAll("#player-results-list .player-chip").forEach((c) => c.classList.remove("active"));
    chipBtn.classList.add("active");
  }

  const box = document.getElementById("player-profile-box");
  if (!box) return;

  if (MAINTENANCE_MODE) {
    renderSamplePlayer(selectedPlayerName);
    return;
  }

  box.innerHTML = `<div class="muted-text">Loading player profile &amp; career stats...</div>`;

  const payload = await fetchCricApi("players_info", { id: playerId }, 3600000);
  if (payload.status !== "success" || !payload.data) {
    box.innerHTML = `<div class="muted-text">Unable to load live career stats for this player.</div>`;
    return;
  }

  const p = payload.data;
  const photoUrl = extractLivePlayerPhoto(p);
  const stats = Array.isArray(p.stats) ? p.stats : [];
  const formats = ["test", "odi", "t20i", "ipl"];

  const getStat = (fn, matchtype, statName) => {
    const found = stats.find(
      (s) =>
        String(s.fn || "").toLowerCase() === fn &&
        String(s.matchtype || "").toLowerCase() === matchtype &&
        String(s.stat || "").toLowerCase() === statName.toLowerCase()
    );
    return found ? found.value : "—";
  };

  const battingRows = formats
    .map(
      (fmt) => `
      <tr>
        <td><strong>${fmt.toUpperCase()}</strong></td>
        <td>${escapeHtml(getStat("batting", fmt, "m"))}</td>
        <td>${escapeHtml(getStat("batting", fmt, "inn"))}</td>
        <td><strong>${escapeHtml(getStat("batting", fmt, "runs"))}</strong></td>
        <td>${escapeHtml(getStat("batting", fmt, "hs"))}</td>
        <td>${escapeHtml(getStat("batting", fmt, "avg"))}</td>
        <td>${escapeHtml(getStat("batting", fmt, "sr"))}</td>
        <td>${escapeHtml(getStat("batting", fmt, "100"))}</td>
        <td>${escapeHtml(getStat("batting", fmt, "50"))}</td>
      </tr>
    `
    )
    .join("");

  const bowlingRows = formats
    .map(
      (fmt) => `
      <tr>
        <td><strong>${fmt.toUpperCase()}</strong></td>
        <td>${escapeHtml(getStat("bowling", fmt, "m"))}</td>
        <td>${escapeHtml(getStat("bowling", fmt, "inn"))}</td>
        <td>${escapeHtml(getStat("bowling", fmt, "b"))}</td>
        <td>${escapeHtml(getStat("bowling", fmt, "runs"))}</td>
        <td><strong>${escapeHtml(getStat("bowling", fmt, "wkts"))}</strong></td>
        <td>${escapeHtml(getStat("bowling", fmt, "bbi"))}</td>
        <td>${escapeHtml(getStat("bowling", fmt, "avg"))}</td>
        <td>${escapeHtml(getStat("bowling", fmt, "econ"))}</td>
      </tr>
    `
    )
    .join("");

  box.innerHTML = `
    <div class="player-header">
      ${renderPlayerAvatar(p.name || "Player", photoUrl)}
      <div>
        <h3 style="margin:0;">${escapeHtml(p.name || "Player")}</h3>
        <div class="muted-text">
          ${escapeHtml(p.country || "International")} • ${escapeHtml(p.role || "Cricketer")} • Live API
        </div>
      </div>
    </div>

    <div class="table-wrap" style="margin-bottom:12px;">
      <table class="data-table">
        <thead>
          <tr><th>Batting Style</th><th>Bowling Style</th><th>Born</th><th>Birthplace</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>${escapeHtml(p.battingStyle || "—")}</td>
            <td>${escapeHtml(p.bowlingStyle || "—")}</td>
            <td>${escapeHtml(p.dateOfBirth ? String(p.dateOfBirth).split("T")[0] : "—")}</td>
            <td>${escapeHtml(p.placeOfBirth || "—")}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h4 style="margin:8px 0 6px;font-size:13px;color:var(--accent);">Career Batting</h4>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Fmt</th><th>Mat</th><th>Inn</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>100s</th><th>50s</th></tr>
        </thead>
        <tbody>${battingRows}</tbody>
      </table>
    </div>

    <h4 style="margin:10px 0 6px;font-size:13px;color:var(--accent);">Career Bowling</h4>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Fmt</th><th>Mat</th><th>Inn</th><th>Balls</th><th>Runs</th><th>Wkts</th><th>BBI</th><th>Avg</th><th>Econ</th></tr>
        </thead>
        <tbody>${bowlingRows}</tbody>
      </table>
    </div>
  `;
}

function renderPlayerStatsSection() {
  const quickBox = document.getElementById("quick-players");
  const filteredPlayers = SAMPLE_PLAYERS.filter((p) => {
    if (!searchTerm) return true;
    return `${p.name} ${p.country} ${p.role}`.toLowerCase().includes(searchTerm);
  });

  const pillsSource = filteredPlayers.length > 0 ? filteredPlayers : SAMPLE_PLAYERS;
  if (!pillsSource.some((p) => p.name === selectedPlayerName)) {
    selectedPlayerName = pillsSource[0].name;
  }

  if (quickBox) {
    quickBox.innerHTML = pillsSource
      .map(
        (p) => `
        <button
          type="button"
          class="quick-pill ${p.name === selectedPlayerName ? "active" : ""}"
          onclick="handleQuickPlayerClick('${escapeHtml(p.name)}')"
        >
          ${escapeHtml(p.name)}
        </button>
      `
      )
      .join("");
  }

  if (MAINTENANCE_MODE || !searchTerm) {
    renderSamplePlayer(selectedPlayerName);
  }
}

async function handleQuickPlayerClick(name) {
  selectedPlayerName = name;
  const input = document.getElementById("player-search-input");
  if (input) input.value = name;

  if (MAINTENANCE_MODE) {
    renderSamplePlayer(name);
    return;
  }

  await fetchAndRenderPlayers(name, true);
}

function renderSamplePlayer(name) {
  selectedPlayerName = name;
  const player = SAMPLE_PLAYERS.find((p) => p.name === name) || SAMPLE_PLAYERS[0];
  const box = document.getElementById("player-profile-box");
  if (!box) return;

  document.querySelectorAll("#quick-players .quick-pill").forEach((pill) => {
    pill.classList.toggle("active", pill.textContent.trim() === player.name);
  });

  box.innerHTML = `
    <div class="player-header">
      ${renderPlayerAvatar(player.name, "")}
      <div>
        <h3 style="margin:0;">${escapeHtml(player.name)}</h3>
        <div class="muted-text">${escapeHtml(player.country)} • ${escapeHtml(player.role)} (${MAINTENANCE_MODE ? "Maintenance Sample" : "Live"})</div>
      </div>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Format</th><th>Mat</th><th>Runs / Wkts</th><th>Best / HS</th><th>Avg</th><th>SR / Econ</th></tr></thead>
        <tbody>
          <tr><td><strong>ODI</strong></td><td>${player.odi.mat}</td><td><strong>${player.odi.runs}</strong></td><td>${player.odi.hs}</td><td>${player.odi.avg}</td><td>${player.odi.sr}</td></tr>
          <tr><td><strong>T20I</strong></td><td>${player.t20i.mat}</td><td><strong>${player.t20i.runs}</strong></td><td>${player.t20i.hs}</td><td>${player.t20i.avg}</td><td>${player.t20i.sr}</td></tr>
          <tr><td><strong>IPL</strong></td><td>${player.ipl.mat}</td><td><strong>${player.ipl.runs}</strong></td><td>${player.ipl.hs}</td><td>${player.ipl.avg}</td><td>${player.ipl.sr}</td></tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderSecondarySections() {
  renderMatchesGrid();
  renderHistoryGrid();
  renderPlayerStatsSection();

  const standingsBody = document.getElementById("standings-body");
  if (standingsBody && (MAINTENANCE_MODE || standingsBody.children.length === 0)) {
    standingsBody.innerHTML = `
      <tr><td>1</td><td><strong>India</strong></td><td>5</td><td>4</td><td>1</td><td>+1.240</td><td><strong>8</strong></td></tr>
      <tr><td>2</td><td><strong>Australia</strong></td><td>5</td><td>3</td><td>2</td><td>+0.810</td><td><strong>6</strong></td></tr>
      <tr><td>3</td><td><strong>England</strong></td><td>5</td><td>2</td><td>3</td><td>-0.320</td><td><strong>4</strong></td></tr>
    `;
  }
}

function applyLiveSearch(rawValue) {
  searchTerm = String(rawValue || "").trim().toLowerCase();
  renderMatchSelector();
  renderMatchesGrid();
  renderHistoryGrid();
  renderPlayerStatsSection();
}

function switchSection(sectionId) {
  document.querySelectorAll(".view-section").forEach((sec) => sec.classList.remove("active"));
  document.getElementById(sectionId)?.classList.add("active");

  document.querySelectorAll(".side-link").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-section") === sectionId);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  updateClock();
  setInterval(updateClock, 30000);
  updateStatusBadge();
  renderBroadcastMatch();
  renderSecondarySections();

  if (!MAINTENANCE_MODE) {
    loadLiveApiData();
  }

  document.querySelectorAll(".side-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchSection(btn.getAttribute("data-section"));
    });
  });

  document.getElementById("global-search")?.addEventListener("input", (e) => {
    const val = e.target.value;
    const playerInput = document.getElementById("player-search-input");
    if (playerInput && playerInput.value !== val) playerInput.value = val;
    applyLiveSearch(val);
  });

  document.getElementById("player-search-input")?.addEventListener("input", (e) => {
    const val = e.target.value;
    const globalInput = document.getElementById("global-search");
    if (globalInput && globalInput.value !== val) globalInput.value = val;
    applyLiveSearch(val);
  });

  document.getElementById("player-search-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = (document.getElementById("player-search-input")?.value || "").trim();
    if (!val) return;
    applyLiveSearch(val);
    if (!MAINTENANCE_MODE) {
      fetchAndRenderPlayers(val, true);
    } else {
      const match = SAMPLE_PLAYERS.find((p) => p.name.toLowerCase().includes(val.toLowerCase()));
      renderSamplePlayer(match ? match.name : val);
    }
  });

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeMatchFilter = btn.getAttribute("data-filter") || "ALL";
      renderMatchesGrid();
    });
  });

  document.querySelectorAll("[data-hfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-hfilter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeHistoryFilter = btn.getAttribute("data-hfilter") || "ALL";
      renderHistoryGrid();
    });
  });

  document.getElementById("load-history-btn")?.addEventListener("click", () => {
    loadHistoryArchive(false);
  });

  document.getElementById("more-history-btn")?.addEventListener("click", () => {
    loadHistoryArchive(true);
  });

  document.getElementById("chart-mode-select")?.addEventListener("change", (e) => {
    chartMode = e.target.value;
    renderGameProgressChart(getActiveMatch());
  });

  document.getElementById("toggle-full-sc-btn")?.addEventListener("click", () => {
    fullScorecardExpanded = !fullScorecardExpanded;
    renderFullScorecard(getActiveMatch());
  });

  document.getElementById("toggle-maint-btn")?.addEventListener("click", () => {
    MAINTENANCE_MODE = !MAINTENANCE_MODE;
    updateStatusBadge();
    renderBroadcastMatch();
    renderSecondarySections();
    if (!MAINTENANCE_MODE) {
      loadLiveApiData();
    }
  });
});
