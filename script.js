let MAINTENANCE_MODE = false;

const BACKEND_BASE =
  (window.CREASELINE_CONFIG && window.CREASELINE_CONFIG.API_BASE) || "http://127.0.0.1:8000";
const _backendPlayersCache = new Map();
let _sseSource = null;

const MAJOR_CRICKET_KEYWORDS = [
  "india", "australia", "england", "south africa", "new zealand",
  "pakistan", "sri lanka", "west indies", "bangladesh", "afghanistan",
  "ireland", "zimbabwe", "netherlands", "scotland", "namibia", "nepal", "usa", "oman",
  "uae", "united arab emirates", "canada", "kuwait", "jersey", "italy", "uganda",
  "bahrain", "bhutan", "thailand",
  "icc", "world cup", "champions trophy", "ashes", "border-gavaskar", "qualifier",
  "ipl", "indian premier league", "wpl", "bbl", "big bash", "psl", "cpl",
  "sa20", "ilt20", "the hundred", "mlc", "major league cricket",
  "syed mushtaq", "ranji", "vijay hazare",
  "t10", "abu dhabi t10", "zim afro t10", "us masters t10", "lanka t10"
];

const SAMPLE_MATCHES = [
  {
    id: "recent-kuw-can-2026-12-05",
    series: "ICC CWC Qualifiers Playoff, 2026",
    venue: "Mulpani Cricket Stadium, Gokarneshwor",
    date: "05 Dec, 2026",
    status: "RESULT",
    format: "ODI",
    teamA: { code: "KUW", name: "Kuwait", score: "177/7", overs: "40.1" },
    teamB: { code: "CAN", name: "Canada", score: "173", overs: "48" },
    targetLine: "Kuwait won by 3 wickets (59 balls left)",
    crr: "4.41",
    rrr: "3.60",
    batters: [],
    bowlers: [],
    oversAxis: Array.from({ length: 50 }, (_, i) => i + 1),
    teamAWorm: Array(50).fill(null),
    teamBWorm: Array(50).fill(null),
    recentBalls: [],
    commentary: [
      { over: "40.1", text: "Kuwait chased 174 in 40.1 overs to defeat Canada by 3 wickets in Kathmandu." }
    ],
    highlights: [
      { tag: "RESULT", caption: "Kuwait won by 3 wickets at Mulpani Cricket Stadium." }
    ],
    innings: []
  },
  {
    id: "recent-rsa-ban-2026-12-04",
    series: "International Cricket Council, Dec 2026",
    venue: "St George's Park, Gqeberha",
    date: "04 Dec, 2026",
    status: "RESULT",
    format: "ODI",
    teamA: { code: "RSA", name: "South Africa", score: "357/8", overs: "50" },
    teamB: { code: "BAN", name: "Bangladesh", score: "234", overs: "39.4" },
    targetLine: "South Africa won by 123 runs",
    crr: "7.14",
    rrr: "5.90",
    batters: [],
    bowlers: [],
    oversAxis: Array.from({ length: 50 }, (_, i) => i + 1),
    teamAWorm: Array(50).fill(null),
    teamBWorm: Array(50).fill(null),
    recentBalls: [],
    commentary: [
      { over: "39.4", text: "South Africa posted 357/8 and bowled Bangladesh out for 234 to win by 123 runs." }
    ],
    highlights: [
      { tag: "BIG WIN", caption: "South Africa won by 123 runs at St George's Park." }
    ],
    innings: []
  },
  {
    id: "recent-aus-eng-2026-12-02",
    series: "England in Australia T20I Series, 2026",
    venue: "Manuka Oval, Canberra",
    date: "02 Dec, 2026",
    status: "RESULT",
    format: "T20",
    teamA: { code: "AUS", name: "Australia", score: "164", overs: "19.4" },
    teamB: { code: "ENG", name: "England", score: "131", overs: "19.2" },
    targetLine: "Australia won by 33 runs",
    crr: "8.34",
    rrr: "6.78",
    batters: [
      { name: "S. Curran", r: 44, b: 29, f4: 2, s6: 2, sr: "151.72" },
      { name: "L. Dawson", r: 39, b: 30, f4: 3, s6: 1, sr: "130.00" }
    ],
    bowlers: [],
    oversAxis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    teamAWorm: [8, 17, 26, 36, 45, 55, 64, 72, 81, 90, 99, 108, 117, 126, 134, 142, 149, 156, 161, 164],
    teamBWorm: [7, 14, 21, 29, 36, 44, 52, 60, 68, 76, 84, 92, 99, 106, 112, 118, 123, 127, 130, 131],
    recentBalls: ["1", "W", "1", "1", "0", "1", "4", "1"],
    commentary: [
      { over: "19.2", text: "Australia defended 164 at Manuka Oval to win by 33 runs." }
    ],
    highlights: [
      { tag: "RESULT", caption: "Australia defeated England by 33 runs in Canberra." }
    ],
    innings: []
  }
];

function makePlayerPortraitDataUrl(initials, jerseyColor, accentColor) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#172230"/>
          <stop offset="100%" stop-color="#0b1118"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="20" fill="url(#bg)"/>
      <circle cx="60" cy="44" r="20" fill="#e2e8f0"/>
      <path d="M24 108 C26 78, 40 68, 60 68 C80 68, 94 78, 96 108 Z" fill="${jerseyColor}"/>
      <path d="M48 68 L60 80 L72 68" fill="none" stroke="${accentColor}" stroke-width="4" stroke-linecap="round"/>
      <rect x="74" y="12" width="34" height="22" rx="6" fill="#0f172a" stroke="${accentColor}" stroke-width="2"/>
      <text x="91" y="27" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#ffffff">${initials}</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const SAMPLE_PLAYERS = [
  {
    name: "Virat Kohli",
    country: "India",
    role: "Top-Order Batter",
    photo: makePlayerPortraitDataUrl("VK", "#1d4ed8", "#38bdf8"),
    odi: { mat: 295, runs: "13,906", hs: "183", avg: "58.18", sr: "93.54" },
    t20i: { mat: 125, runs: "4,188", hs: "122*", avg: "48.69", sr: "137.04" },
    ipl: { mat: 252, runs: "8,004", hs: "113*", avg: "38.66", sr: "131.97" }
  },
  {
    name: "Rohit Sharma",
    country: "India",
    role: "Opening Batter",
    photo: makePlayerPortraitDataUrl("RS", "#2563eb", "#f59e0b"),
    odi: { mat: 265, runs: "10,866", hs: "264", avg: "49.16", sr: "91.97" },
    t20i: { mat: 159, runs: "4,231", hs: "121*", avg: "31.34", sr: "140.89" },
    ipl: { mat: 257, runs: "6,628", hs: "109*", avg: "29.58", sr: "131.14" }
  },
  {
    name: "Jasprit Bumrah",
    country: "India",
    role: "Right-Arm Fast Bowler",
    photo: makePlayerPortraitDataUrl("JB", "#0284c7", "#34d399"),
    odi: { mat: 89, runs: "149 Wkts", hs: "6/19", avg: "23.55", sr: "4.59 Econ" },
    t20i: { mat: 70, runs: "89 Wkts", hs: "3/7", avg: "17.74", sr: "6.27 Econ" },
    ipl: { mat: 133, runs: "165 Wkts", hs: "5/10", avg: "22.51", sr: "7.30 Econ" }
  },
  {
    name: "Rashid Khan",
    country: "Afghanistan",
    role: "Leg-Spin All-Rounder",
    photo: makePlayerPortraitDataUrl("RK", "#0f766e", "#fbbf24"),
    odi: { mat: 109, runs: "194 Wkts", hs: "7/18", avg: "19.86", sr: "4.24 Econ" },
    t20i: { mat: 93, runs: "152 Wkts", hs: "5/3", avg: "13.80", sr: "6.07 Econ" },
    ipl: { mat: 121, runs: "139 Wkts", hs: "4/24", avg: "21.37", sr: "6.72 Econ" }
  },
  {
    name: "Abhishek Sharma",
    country: "India",
    role: "Top-Order Batter & Left-Arm Spin",
    photo: makePlayerPortraitDataUrl("AS", "#f97316", "#0f172a"),
    odi: { mat: 2, runs: "24", hs: "16", avg: "12.00", sr: "85.71" },
    t20i: { mat: 22, runs: "596", hs: "100", avg: "28.38", sr: "190.41" },
    ipl: { mat: 63, runs: "1,377", hs: "75*", avg: "25.50", sr: "155.26" }
  },
  {
    name: "Nitish Kumar Reddy",
    country: "India",
    role: "Batting All-Rounder",
    photo: makePlayerPortraitDataUrl("NK", "#f97316", "#0f172a"),
    odi: { mat: 3, runs: "52", hs: "23", avg: "26.00", sr: "101.96" },
    t20i: { mat: 10, runs: "149", hs: "74", avg: "37.25", sr: "177.38" },
    ipl: { mat: 15, runs: "303", hs: "64*", avg: "33.67", sr: "142.92" }
  },
  {
    name: "Bhuvneshwar Kumar",
    country: "India",
    role: "Right-Arm Medium-Fast Bowler",
    photo: makePlayerPortraitDataUrl("BK", "#f97316", "#0f172a"),
    odi: { mat: 121, runs: "141 Wkts", hs: "5/42", avg: "35.11", sr: "5.08 Econ" },
    t20i: { mat: 87, runs: "90 Wkts", hs: "5/4", avg: "23.10", sr: "6.96 Econ" },
    ipl: { mat: 176, runs: "181 Wkts", hs: "5/19", avg: "27.23", sr: "7.56 Econ" }
  },
  {
    name: "Suryakumar Yadav",
    country: "India",
    role: "Middle-Order Batter",
    photo: makePlayerPortraitDataUrl("SY", "#1e3a8a", "#38bdf8"),
    odi: { mat: 37, runs: "773", hs: "72*", avg: "25.76", sr: "105.02" },
    t20i: { mat: 78, runs: "2,570", hs: "117", avg: "40.79", sr: "167.86" },
    ipl: { mat: 150, runs: "3,594", hs: "103*", avg: "32.38", sr: "145.32" }
  },
  {
    name: "Hardik Pandya",
    country: "India",
    role: "Pace All-Rounder",
    photo: makePlayerPortraitDataUrl("HP", "#1e3a8a", "#38bdf8"),
    odi: { mat: 86, runs: "1,769", hs: "92*", avg: "34.01", sr: "110.35" },
    t20i: { mat: 109, runs: "1,700", hs: "71*", avg: "27.86", sr: "141.66" },
    ipl: { mat: 137, runs: "2,525", hs: "91", avg: "28.69", sr: "145.61" }
  },
  {
    name: "Heinrich Klaasen",
    country: "South Africa",
    role: "Wicketkeeper-Batter",
    photo: makePlayerPortraitDataUrl("HK", "#1e3a8a", "#38bdf8"),
    odi: { mat: 58, runs: "1,910", hs: "174", avg: "43.40", sr: "117.39" },
    t20i: { mat: 55, runs: "1,000", hs: "81", avg: "23.25", sr: "141.84" },
    ipl: { mat: 35, runs: "993", hs: "104", avg: "38.19", sr: "168.30" }
  }
];

const SAMPLE_BOWLING_PROFILES = {
  "Bhuvneshwar Kumar": {
    odi: { mat: 121, wkts: 141, bbi: "5/42", avg: "35.11", econ: "5.08" },
    t20i: { mat: 87, wkts: 90, bbi: "5/4", avg: "23.10", econ: "6.96" },
    ipl: { mat: 176, wkts: 181, bbi: "5/19", avg: "27.23", econ: "7.56" }
  },
  "Jasprit Bumrah": {
    odi: { mat: 89, wkts: 149, bbi: "6/19", avg: "23.55", econ: "4.59" },
    t20i: { mat: 70, wkts: 89, bbi: "3/7", avg: "17.74", econ: "6.27" },
    ipl: { mat: 133, wkts: 165, bbi: "5/10", avg: "22.51", econ: "7.30" }
  },
  "Rashid Khan": {
    odi: { mat: 109, wkts: 194, bbi: "7/18", avg: "19.86", econ: "4.24" },
    t20i: { mat: 93, wkts: 152, bbi: "5/3", avg: "13.80", econ: "6.07" },
    ipl: { mat: 121, wkts: 139, bbi: "4/24", avg: "21.37", econ: "6.72" }
  },
  "Hardik Pandya": {
    odi: { mat: 86, wkts: 84, bbi: "5/28", avg: "35.58", econ: "5.58" },
    t20i: { mat: 109, wkts: 89, bbi: "4/16", avg: "26.44", econ: "8.18" },
    ipl: { mat: 137, wkts: 64, bbi: "3/17", avg: "33.56", econ: "8.84" }
  },
  "Abhishek Sharma": {
    odi: { mat: 2, wkts: 1, bbi: "1/20", avg: "42.00", econ: "7.00" },
    t20i: { mat: 22, wkts: 3, bbi: "2/30", avg: "34.67", econ: "8.67" },
    ipl: { mat: 63, wkts: 9, bbi: "2/4", avg: "25.44", econ: "8.04" }
  },
  "Nitish Kumar Reddy": {
    odi: { mat: 3, wkts: 0, bbi: "—", avg: "—", econ: "7.50" },
    t20i: { mat: 10, wkts: 3, bbi: "2/23", avg: "24.33", econ: "8.11" },
    ipl: { mat: 15, wkts: 2, bbi: "1/17", avg: "38.50", econ: "9.62" }
  }
};

const DEFAULT_WATCHLIST_TEAMS = ["IND", "SRH", "AUS", "RSA", "KUW"];

const CREASELINE_THEMES = {
  cyan: { label: "Cyan Broadcast", accent: "#38bdf8", accent2: "#f59e0b" },
  emerald: { label: "Stadium Emerald", accent: "#34d399", accent2: "#fbbf24" },
  gold: { label: "Sunset Gold", accent: "#fbbf24", accent2: "#38bdf8" }
};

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
let compareLeftId = "";
let compareRightId = "";
let activeSimTab = "predict";
let p2pLeftName = SAMPLE_PLAYERS[0]?.name || "Virat Kohli";
let p2pRightName = SAMPLE_PLAYERS[1]?.name || "Rohit Sharma";
let activeThemeKey = localStorage.getItem("creaseline_theme") || "cyan";
let customOverBalls = [];
let deferredPwaPrompt = null;

let pinnedTeams = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem("creaseline_pinned_teams") || "null");
    return Array.isArray(saved) ? saved : ["IND", "SRH"];
  } catch {
    return ["IND", "SRH"];
  }
})();

let simStandingsData = [
  { team: "India", p: 5, w: 4, l: 1, nrr: 1.24, pts: 8 },
  { team: "Australia", p: 5, w: 3, l: 2, nrr: 0.81, pts: 6 },
  { team: "England", p: 5, w: 2, l: 3, nrr: -0.32, pts: 4 },
  { team: "South Africa", p: 5, w: 1, l: 4, nrr: -0.95, pts: 2 }
];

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

function savePinnedTeams() {
  try {
    localStorage.setItem("creaseline_pinned_teams", JSON.stringify(pinnedTeams));
  } catch {
    // Ignore storage quota errors
  }
}

function togglePinTeam(code) {
  const upper = String(code || "").toUpperCase();
  if (!upper) return;
  if (pinnedTeams.includes(upper)) {
    pinnedTeams = pinnedTeams.filter((t) => t !== upper);
  } else {
    pinnedTeams.push(upper);
  }
  savePinnedTeams();
  renderBroadcastMatch();
  renderMatchesGrid();
}

function sortMatchesByWatchlist(list) {
  return [...list].sort((a, b) => {
    const aPin = pinnedTeams.includes(a.teamA?.code) || pinnedTeams.includes(a.teamB?.code) ? 1 : 0;
    const bPin = pinnedTeams.includes(b.teamA?.code) || pinnedTeams.includes(b.teamB?.code) ? 1 : 0;
    return bPin - aPin;
  });
}

async function fetchCricApi(endpoint, params = {}, cacheTtlMs = 0) {
  if (MAINTENANCE_MODE) {
    return { status: "fail", reason: "Maintenance mode active (0 API hits)" };
  }

  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([k, v]) => k !== "apikey" && v !== undefined && v !== null)
  );
  const query = new URLSearchParams(cleanParams).toString();
  const cacheKey = `be_${endpoint}_${query}`;

  if (cacheTtlMs > 0) {
    const cached = getCached(cacheKey, cacheTtlMs);
    if (cached) return cached;
  }

  const fetchJson = async (path) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`${BACKEND_BASE}${path}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  try {
    let adapted = { status: "fail", data: [] };

    if (endpoint === "cricScore") {
      const json = await fetchJson("/api/matches?limit=50");
      const rows = Array.isArray(json.data) ? json.data : [];
      adapted = {
        status: "success",
        data: rows.map((m) => ({
          id: m.id,
          series_id: m.series_id,
          series: m.series || "International Cricket",
          t1: m.teamA?.name || "Team A",
          t2: m.teamB?.name || "Team B",
          t1s: m.teamA?.scoreText && m.teamA.scoreText !== "Yet to bat" ? m.teamA.scoreText : "",
          t2s: m.teamB?.scoreText && m.teamB.scoreText !== "Yet to bat" ? m.teamB.scoreText : "",
          ms: m.status === "LIVE" ? "live" : m.status === "UPCOMING" ? "fixture" : "result",
          status: m.status_text || m.result_text || "Scheduled",
          matchType: m.format || "T20",
          dateTimeGMT: m.start_time || "",
          venue: m.venue || "International Venue",
          _fromBackend: true,
        })),
      };
    } else if (endpoint === "match_scorecard") {
      const json = await fetchJson(`/api/matches/${encodeURIComponent(cleanParams.id)}/scorecard`);
      const sc = json.data || {};
      const innings = Array.isArray(sc.innings) ? sc.innings : [];
      adapted = {
        status: "success",
        data: {
          status: sc.status || "Scorecard",
          scorecard: innings.map((inn) => ({
            inning: `${inn.batting_team || "Innings"} — ${inn.runs ?? 0}/${inn.wickets ?? 0} (${inn.overs ?? "—"} ov)`,
            batting: (inn.batting || []).map((b) => ({
              batsman: { name: b.name || "Batter" },
              "dismissal-text": b.dismissal || "not out",
              r: b.runs ?? 0,
              b: b.balls ?? 0,
              "4s": b.fours ?? 0,
              "6s": b.sixes ?? 0,
              sr: b.strike_rate ?? "0.0",
            })),
            bowling: (inn.bowling || []).map((bw) => ({
              bowler: { name: bw.name || "Bowler" },
              o: bw.overs ?? 0,
              m: bw.maidens ?? 0,
              r: bw.runs ?? 0,
              w: bw.wickets ?? 0,
              eco: bw.economy ?? "0.0",
            })),
          })),
        },
      };
    } else if (endpoint === "matches") {
      const offset = Number(cleanParams.offset || 0);
      const json = await fetchJson(`/api/history?limit=25&offset=${offset}`);
      const rows = Array.isArray(json.data) ? json.data : [];
      adapted = {
        status: "success",
        data: rows.map((m) => ({
          id: m.id,
          series_id: m.series_id,
          name: `${m.teamA?.name || "Team A"} vs ${m.teamB?.name || "Team B"}, ${m.series || "Match"}`,
          venue: m.venue || "International Venue",
          date: m.start_time ? m.start_time.slice(0, 10) : "",
          matchStarted: m.status !== "UPCOMING",
          matchEnded: m.status === "RESULT" || m.status === "COMPLETED",
          matchType: m.format || "T20",
          teams: [m.teamA?.name || "Team A", m.teamB?.name || "Team B"],
          score: [
            { r: m.teamA?.scoreText || "—", w: "", o: "" },
            { r: m.teamB?.scoreText || "—", w: "", o: "" },
          ],
          status: m.status_text || m.result_text || "Completed",
          _fromBackend: true,
        })),
      };
    } else if (endpoint === "series_points") {
      let sid = cleanParams.id;
      if (!sid) {
        const sList = await fetchJson("/api/series?limit=25");
        const found = (sList.data || []).find((s) => s.has_standings);
        sid = found?.id;
      }
      if (sid) {
        const stJson = await fetchJson(`/api/series/${encodeURIComponent(sid)}/standings`);
        let rows = stJson.data?.rows || [];
        if (rows.length === 0) {
          const sList = await fetchJson("/api/series?limit=25");
          const found = (sList.data || []).find((s) => s.has_standings);
          if (found?.id) {
            const st2 = await fetchJson(`/api/series/${encodeURIComponent(found.id)}/standings`);
            rows = st2.data?.rows || [];
          }
        }
        adapted = {
          status: "success",
          data: rows.map((r) => ({
            teamname: r.team,
            matches: r.played,
            wins: r.won,
            loss: r.lost,
            nrr: r.nrr,
            points: r.pts,
          })),
        };
      }
    } else if (endpoint === "players") {
      const q = encodeURIComponent(cleanParams.search || "");
      const json = await fetchJson(`/api/players?q=${q}&limit=8`);
      const rows = Array.isArray(json.data) ? json.data : [];
      rows.forEach((p) => _backendPlayersCache.set(p.id, p));
      adapted = {
        status: "success",
        data: rows.map((p) => ({
          id: p.id,
          name: p.name,
          country: p.source_provider ? `${p.source_provider}${p.registry_id ? ` • ${p.registry_id}` : ""}` : "Cricket",
        })),
      };
    } else if (endpoint === "players_info") {
      const cachedP = _backendPlayersCache.get(cleanParams.id);
      adapted = cachedP
        ? {
            status: "success",
            data: {
              id: cachedP.id,
              name: cachedP.name,
              country: cachedP.source_provider || "Cricket",
              role: cachedP.registry_id ? `Registry ID: ${cachedP.registry_id}` : "Player",
              stats: [],
            },
          }
        : { status: "fail", reason: "Player not found" };
    }

    if (adapted.status === "success" && cacheTtlMs > 0) {
      setCached(cacheKey, adapted);
    }
    return adapted;
  } catch (err) {
    return { status: "fail", reason: err?.message || "Backend unavailable" };
  }
}

function isMajorCricketItem(item) {
  if (item && item._fromBackend) return true;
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
  const maxOv = oversMatch ? Math.min(50, Math.max(1, Math.ceil(Number(oversMatch[1])))) : 0;

  if (totalRuns <= 0 || maxOv <= 0) {
    return { oversAxis: Array.from({ length: 20 }, (_, i) => i + 1), worm: Array(20).fill(null) };
  }

  const worm = Array.from({ length: maxOv }, (_, idx) => {
    const ov = idx + 1;
    const ratio = ov / maxOv;
    const wave = isTeamA ? 0.96 : 1.03;
    return Math.min(totalRuns, Math.max(1, Math.round(totalRuns * ratio * wave)));
  });
  worm[maxOv - 1] = totalRuns;
  return { oversAxis: Array.from({ length: maxOv }, (_, i) => i + 1), worm };
}

function ensureMatchWormData(m) {
  if (!m) return m;
  const isOdi = String(m.format || "").toUpperCase() === "ODI";
  const maxAxisOvers = isOdi ? 50 : 20;

  const hasValidA = Array.isArray(m.teamAWorm) && m.teamAWorm.some((v) => typeof v === "number");
  const hasValidB = Array.isArray(m.teamBWorm) && m.teamBWorm.some((v) => typeof v === "number");

  if (!hasValidA) {
    const builtA = buildFallbackWorm(m.teamA?.score, m.teamA?.overs, true);
    m.teamAWorm = builtA.worm;
  }
  if (!hasValidB) {
    const builtB = buildFallbackWorm(m.teamB?.score, m.teamB?.overs, false);
    m.teamBWorm = builtB.worm;
  }

  const targetLen = Math.max(maxAxisOvers, m.teamAWorm?.length || 0, m.teamBWorm?.length || 0);
  m.oversAxis = Array.from({ length: targetLen }, (_, i) => i + 1);
  while ((m.teamAWorm?.length || 0) < targetLen) m.teamAWorm.push(null);
  while ((m.teamBWorm?.length || 0) < targetLen) m.teamBWorm.push(null);

  return m;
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

function getComparableMatches() {
  const map = new Map();
  [...getMatchesPool(), ...historyMatchesFeed, ...SAMPLE_MATCHES].forEach((m) => {
    if (m && m.id && !map.has(m.id)) {
      map.set(m.id, m);
    }
  });
  return [...map.values()];
}

function updateClock() {
  const clockEl = document.getElementById("clock-display");
  if (!clockEl) return;
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function renderQuotaStatusBanner(noticeText = "") {
  const bannerTarget = document.getElementById("match-banner");
  if (!bannerTarget) return;

  let alertEl = document.getElementById("quota-alert-banner");
  if (!noticeText) {
    if (alertEl) alertEl.remove();
    return;
  }

  if (!alertEl) {
    alertEl = document.createElement("div");
    alertEl.id = "quota-alert-banner";
    alertEl.className = "quota-alert-banner";
    bannerTarget.parentNode.insertBefore(alertEl, bannerTarget);
  }

  alertEl.innerHTML = `
    <div>
      <strong>Feed Status:</strong> ${escapeHtml(noticeText)} — Showing cached &amp; recent fixtures (0 extra API hits).
    </div>
    <button type="button" class="match-pill" onclick="MAINTENANCE_MODE=false; updateStatusBadge(); loadLiveApiData();">
      Retry Live Feed
    </button>
  `;
}

function syncTopbarModeChip() {
  const meta = document.querySelector(".topbar-meta") || document.querySelector(".topbar");
  if (!meta) return;

  let chip = document.getElementById("topbar-mode-chip");
  if (!chip) {
    chip = document.createElement("button");
    chip.id = "topbar-mode-chip";
    chip.type = "button";
    chip.className = "topbar-mode-chip";
    chip.addEventListener("click", () => {
      MAINTENANCE_MODE = !MAINTENANCE_MODE;
      updateStatusBadge();
      renderBroadcastMatch();
      renderSecondarySections();
      if (!MAINTENANCE_MODE) loadLiveApiData();
    });
    meta.appendChild(chip);
  }

  if (MAINTENANCE_MODE) {
    chip.className = "topbar-mode-chip maint";
    chip.textContent = "● Maintenance (0 Hits)";
  } else {
    chip.className = "topbar-mode-chip";
    chip.textContent = "● Live Mode";
  }
}

function applyCreaseLineTheme(key) {
  const theme = CREASELINE_THEMES[key] || CREASELINE_THEMES.cyan;
  activeThemeKey = CREASELINE_THEMES[key] ? key : "cyan";
  document.documentElement.style.setProperty("--accent", theme.accent);
  document.documentElement.style.setProperty("--accent-2", theme.accent2);
  try {
    localStorage.setItem("creaseline_theme", activeThemeKey);
  } catch {
    // Ignore storage errors
  }
}

function renderTopbarThemeSwitcher() {
  const meta = document.querySelector(".topbar-meta") || document.querySelector(".topbar");
  if (!meta) return;

  let sel = document.getElementById("theme-select-chip");
  if (!sel) {
    sel = document.createElement("select");
    sel.id = "theme-select-chip";
    sel.className = "theme-select-chip";
    sel.setAttribute("aria-label", "Broadcast Theme");
    sel.innerHTML = Object.entries(CREASELINE_THEMES)
      .map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`)
      .join("");
    sel.addEventListener("change", (e) => applyCreaseLineTheme(e.target.value));
    meta.appendChild(sel);
  }
  sel.value = activeThemeKey;
}

function updateStatusBadge(customLabel = "") {
  const pill = document.getElementById("feed-status");
  const btn = document.getElementById("toggle-maint-btn");
  if (!pill) return;

  if (MAINTENANCE_MODE) {
    pill.textContent = customLabel || "● Maintenance (0 API Hits)";
    pill.className = "status-pill status-sim";
    if (btn) btn.textContent = "Switch to Live API Mode";
    renderQuotaStatusBanner("");
  } else {
    const label = customLabel || "● Live API Enabled";
    pill.textContent = label;
    pill.className = "status-pill status-live";
    if (btn) btn.textContent = "Enable Maintenance Mode";
    if (label.includes("API Notice")) {
      renderQuotaStatusBanner(label.replace(/^●\s*/, ""));
    } else {
      renderQuotaStatusBanner("");
    }
  }
  syncTopbarModeChip();
}

function getActiveMatch() {
  const pool = [...getMatchesPool(), ...historyMatchesFeed];
  const found = pool.find((m) => m.id === selectedMatchId) || getMatchesPool()[0] || SAMPLE_MATCHES[0];
  return ensureMatchWormData(found);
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

function renderWatchlistBar() {
  const selectorBar = document.getElementById("match-selector-bar");
  if (!selectorBar) return;

  let watchWrap = document.getElementById("watchlist-bar");
  if (!watchWrap) {
    watchWrap = document.createElement("div");
    watchWrap.id = "watchlist-bar";
    watchWrap.className = "watchlist-bar";
    selectorBar.parentNode.insertBefore(watchWrap, selectorBar);
  }

  const dynamicCodes = getMatchesPool().flatMap((m) => [m.teamA?.code, m.teamB?.code]).filter(Boolean);
  const allCodes = [...new Set([...DEFAULT_WATCHLIST_TEAMS, ...dynamicCodes])].slice(0, 10);

  watchWrap.innerHTML = `
    <span class="muted-text" style="font-size:12px;">Watchlist:</span>
    ${allCodes
      .map((code) => {
        const isPinned = pinnedTeams.includes(code);
        return `
          <button
            type="button"
            class="watch-chip ${isPinned ? "pinned" : ""}"
            onclick="togglePinTeam('${escapeHtml(code)}')"
            title="Pin or unpin ${escapeHtml(code)} matches"
          >
            <span>${isPinned ? "★" : "☆"}</span>
            <span>${escapeHtml(code)}</span>
          </button>
        `;
      })
      .join("")}
  `;
}

function renderMatchSelector() {
  const bar = document.getElementById("match-selector-bar");
  if (!bar) return;

  const pool = sortMatchesByWatchlist(getMatchesPool());
  const filtered = pool.filter((m) => matchesSearchQuery(m, searchTerm));
  const list = filtered.length > 0 ? filtered : pool;

  if (!filtered.some((m) => m.id === selectedMatchId) && list[0]) {
    selectedMatchId = list[0].id;
  }

  bar.innerHTML = list
    .map((m) => {
      const starred = pinnedTeams.includes(m.teamA.code) || pinnedTeams.includes(m.teamB.code);
      return `
        <button
          type="button"
          class="match-pill ${m.id === selectedMatchId ? "active" : ""}"
          onclick="selectMatch('${escapeHtml(m.id)}')"
        >
          ${starred ? "★ " : ""}${escapeHtml(m.teamA.code)} vs ${escapeHtml(m.teamB.code)} • ${escapeHtml(m.status)}
        </button>
      `;
    })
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

function injectWinProbabilityMeter(m) {
  const scoreCard = document.getElementById("score-summary-card");
  if (!scoreCard || !m) return;

  const runsA = parseInt((m.teamA?.score?.match(/\d+/) || ["0"])[0], 10) || 0;
  const runsB = parseInt((m.teamB?.score?.match(/\d+/) || ["0"])[0], 10) || 0;
  const wktsA = parseInt((m.teamA?.score?.match(/\/(\d+)/) || ["", "0"])[1], 10) || 0;

  let probA = 50;
  const line = String(m.targetLine || "").toLowerCase();
  if (line.includes(m.teamA?.name?.toLowerCase()) && line.includes("won")) {
    probA = 100;
  } else if (line.includes(m.teamB?.name?.toLowerCase()) && line.includes("won")) {
    probA = 0;
  } else if (runsA > 0 || runsB > 0) {
    const diff = runsA - runsB;
    probA = Math.min(92, Math.max(8, Math.round(50 + diff * 0.35 - wktsA * 3.2)));
  }
  const probB = 100 - probA;

  let probBox = document.getElementById("win-prob-box");
  if (!probBox) {
    probBox = document.createElement("div");
    probBox.id = "win-prob-box";
    probBox.className = "win-prob-box";
    scoreCard.appendChild(probBox);
  }

  probBox.innerHTML = `
    <div class="win-prob-labels">
      <span style="color:#38bdf8;">${escapeHtml(m.teamA.code)} ${probA}%</span>
      <span class="muted-text">Win Probability</span>
      <span style="color:#f59e0b;">${probB}% ${escapeHtml(m.teamB.code)}</span>
    </div>
    <div class="win-prob-track">
      <div class="win-prob-a" style="width:${probA}%;"></div>
      <div class="win-prob-b" style="width:${probB}%;"></div>
    </div>
  `;
}

function switchBroadcastToolTab(tabName) {
  activeSimTab = tabName;
  renderChaseSimulator(getActiveMatch());
}

function getCacheStats() {
  let count = 0;
  let bytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("creaseline_")) {
        count++;
        bytes += (localStorage.getItem(k) || "").length * 2;
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return { count, kb: (bytes / 1024).toFixed(1) };
}

function clearCreaseLineApiCache() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("creaseline_") && k !== "creaseline_pinned_teams" && k !== "creaseline_theme") {
        keys.push(k);
      }
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore
  }
  renderChaseSimulator(getActiveMatch());
}

function computeScorePredictions() {
  const runs = Math.max(0, Number(document.getElementById("pred-runs")?.value || 0));
  const wkts = Math.min(10, Math.max(0, Number(document.getElementById("pred-wkts")?.value || 0)));
  const ovInput = Math.max(0, Number(document.getElementById("pred-overs")?.value || 0));
  const maxOv = Math.max(1, Number(document.getElementById("pred-max-overs")?.value || 20));

  const wholeOv = Math.floor(ovInput);
  const ballsPart = Math.min(5, Math.round((ovInput - wholeOv) * 10));
  const ballsBowled = wholeOv * 6 + ballsPart;
  const totalBalls = maxOv * 6;
  const ballsLeft = Math.max(0, totalBalls - ballsBowled);

  const crr = ballsBowled > 0 ? (runs * 6) / ballsBowled : 0;
  const wicketsPenalty = Math.max(0.65, 1 - wkts * 0.035);

  const linearTotal = ballsBowled > 0 ? Math.round(runs + (crr * ballsLeft) / 6) : runs;
  const accelTotal = ballsBowled > 0 ? Math.round(runs + ((crr * 1.25 * wicketsPenalty) * ballsLeft) / 6) : runs;
  const safeTotal = ballsBowled > 0 ? Math.round(runs + ((crr * 0.9 * wicketsPenalty) * ballsLeft) / 6) : runs;

  return {
    crr: crr.toFixed(2),
    ballsLeft,
    safeTotal,
    linearTotal,
    accelTotal
  };
}

function recalcScorePredictor() {
  const out = document.getElementById("pred-output-wrap");
  if (!out) return;

  const p = computeScorePredictions();
  out.innerHTML = `
    <div class="sim-output-strip">
      <span>Current RR: <strong>${p.crr}</strong></span>
      <span>Balls Remaining: <strong>${p.ballsLeft}</strong></span>
    </div>
    <div class="predictor-cards-row">
      <div class="pred-tier-box">
        <div class="pred-tier-label">Conservative (0.9x)</div>
        <div class="pred-tier-score">${p.safeTotal}</div>
        <div class="pred-tier-target">Target: ${p.safeTotal + 1}</div>
      </div>
      <div class="pred-tier-box featured">
        <div class="pred-tier-label">At Current Pace</div>
        <div class="pred-tier-score">${p.linearTotal}</div>
        <div class="pred-tier-target">Target: ${p.linearTotal + 1}</div>
      </div>
      <div class="pred-tier-box">
        <div class="pred-tier-label">Death Surge (1.25x)</div>
        <div class="pred-tier-score">${p.accelTotal}</div>
        <div class="pred-tier-target">Target: ${p.accelTotal + 1}</div>
      </div>
    </div>
  `;
}

function applyPredictedTargetToChase(mode = "linear") {
  const p = computeScorePredictions();
  const chosenTotal = mode === "accel" ? p.accelTotal : mode === "safe" ? p.safeTotal : p.linearTotal;
  const predictedTarget = chosenTotal + 1;

  activeSimTab = "chase";
  renderChaseSimulator(getActiveMatch());

  const targetInput = document.getElementById("sim-target");
  const scoreInput = document.getElementById("sim-score");
  const oversInput = document.getElementById("sim-overs");
  if (targetInput) targetInput.value = predictedTarget;
  if (scoreInput) scoreInput.value = 0;
  if (oversInput) oversInput.value = 0;
  recalcChaseSimulator();
}

function recalcDlsSimulator() {
  const out = document.getElementById("dls-output-strip");
  if (!out) return;

  const team1Total = Number(document.getElementById("dls-t1")?.value || 180);
  const origOv = Math.max(1, Number(document.getElementById("dls-orig-ov")?.value || 20));
  const revOv = Math.max(1, Math.min(origOv, Number(document.getElementById("dls-rev-ov")?.value || 15)));
  const wktsLost = Math.min(9, Math.max(0, Number(document.getElementById("dls-wkts")?.value || 2)));

  const overFactor = Math.pow(revOv / origOv, 0.85);
  const wicketFactor = 1 - wktsLost * 0.045;
  const parScore = Math.max(1, Math.round(team1Total * overFactor * wicketFactor));
  const revisedTarget = parScore + 1;

  out.innerHTML = `
    <span>DLS Par Score: <strong>${parScore}</strong></span>
    <span>Revised Target: <strong style="color:var(--accent);">${revisedTarget} in ${revOv} ov</strong></span>
    <span>Req. Rate: <strong>${(revisedTarget / revOv).toFixed(2)} RPO</strong></span>
  `;
}

function renderChaseSimulator(matchObj) {
  const scoreCard = document.getElementById("score-summary-card");
  if (!scoreCard) return;

  let simCard = document.getElementById("sim-widget-card");
  if (!simCard) {
    simCard = document.createElement("div");
    simCard.id = "sim-widget-card";
    simCard.className = "sim-widget-card";
    scoreCard.insertAdjacentElement("afterend", simCard);
  }

  const parsedTarget = parseInt((matchObj?.teamB?.score?.match(/\d+/) || ["175"])[0], 10) + 1;
  const parsedCurrent = parseInt((matchObj?.teamA?.score?.match(/\d+/) || ["110"])[0], 10);
  const parsedWkts = parseInt((matchObj?.teamA?.score?.match(/\/(\d+)/) || ["", "2"])[1], 10);
  const parsedOvers = parseFloat(matchObj?.teamA?.overs) || 13.0;
  const maxOvers = matchObj?.format === "ODI" ? 50 : 20;
  const cacheInfo = getCacheStats();

  const tabsHtml = `
    <div class="tool-tabs-row">
      <button type="button" class="tool-tab-btn ${activeSimTab === "predict" ? "active" : ""}" onclick="switchBroadcastToolTab('predict')">Score Predictor</button>
      <button type="button" class="tool-tab-btn ${activeSimTab === "chase" ? "active" : ""}" onclick="switchBroadcastToolTab('chase')">Chase Calculator</button>
      <button type="button" class="tool-tab-btn ${activeSimTab === "dls" ? "active" : ""}" onclick="switchBroadcastToolTab('dls')">DLS Rain Target</button>
      <button type="button" class="tool-tab-btn ${activeSimTab === "cache" ? "active" : ""}" onclick="switchBroadcastToolTab('cache')">Cache &amp; Shortcuts</button>
    </div>
  `;

  if (activeSimTab === "predict") {
    simCard.innerHTML = `
      ${tabsHtml}
      <div class="sim-grid">
        <div class="sim-field">
          <label for="pred-runs">Current Runs</label>
          <input id="pred-runs" type="number" min="0" value="${parsedCurrent}" oninput="recalcScorePredictor()" />
        </div>
        <div class="sim-field">
          <label for="pred-wkts">Wickets Lost</label>
          <input id="pred-wkts" type="number" min="0" max="10" value="${parsedWkts}" oninput="recalcScorePredictor()" />
        </div>
        <div class="sim-field">
          <label for="pred-overs">Overs Bowled</label>
          <input id="pred-overs" type="number" step="0.1" min="0.1" max="${maxOvers}" value="${Math.min(maxOvers, parsedOvers)}" oninput="recalcScorePredictor()" />
        </div>
        <div class="sim-field">
          <label for="pred-max-overs">Innings Overs</label>
          <input id="pred-max-overs" type="number" min="1" max="50" value="${maxOvers}" oninput="recalcScorePredictor()" />
        </div>
      </div>
      <div id="pred-output-wrap"></div>
      <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" class="compare-swap-btn" onclick="applyPredictedTargetToChase('linear')">Simulate Chasing Pace Target →</button>
        <button type="button" class="compare-swap-btn" onclick="applyPredictedTargetToChase('accel')">Simulate Death Surge Target →</button>
      </div>
    `;
    recalcScorePredictor();
    return;
  }

  if (activeSimTab === "dls") {
    simCard.innerHTML = `
      ${tabsHtml}
      <div class="sim-grid">
        <div class="sim-field">
          <label for="dls-t1">1st Innings Score</label>
          <input id="dls-t1" type="number" min="1" value="${Math.max(50, parsedTarget - 1)}" oninput="recalcDlsSimulator()" />
        </div>
        <div class="sim-field">
          <label for="dls-orig-ov">Original Overs</label>
          <input id="dls-orig-ov" type="number" min="5" max="50" value="${maxOvers}" oninput="recalcDlsSimulator()" />
        </div>
        <div class="sim-field">
          <label for="dls-rev-ov">Revised Chase Overs</label>
          <input id="dls-rev-ov" type="number" min="1" max="50" value="${Math.max(5, Math.round(maxOvers * 0.75))}" oninput="recalcDlsSimulator()" />
        </div>
        <div class="sim-field">
          <label for="dls-wkts">Wickets Lost</label>
          <input id="dls-wkts" type="number" min="0" max="9" value="2" oninput="recalcDlsSimulator()" />
        </div>
      </div>
      <div id="dls-output-strip" class="sim-output-strip"></div>
    `;
    recalcDlsSimulator();
    return;
  }

  if (activeSimTab === "cache") {
    simCard.innerHTML = `
      ${tabsHtml}
      <div style="font-size:12px;color:#cbd5e1;display:flex;flex-direction:column;gap:8px;">
        <div><strong>Local Cache Entries:</strong> ${cacheInfo.count} items (${cacheInfo.kb} KB stored in browser)</div>
        <div><strong>Keyboard Shortcuts:</strong> Press <code>1</code>–<code>5</code> to switch views, <code>/</code> to search.</div>
        <div>
          <button type="button" class="compare-swap-btn" onclick="clearCreaseLineApiCache()">Clear Cached API Payloads</button>
        </div>
      </div>
    `;
    return;
  }

  simCard.innerHTML = `
    ${tabsHtml}
    <div class="sim-grid">
      <div class="sim-field">
        <label for="sim-target">Target Runs</label>
        <input id="sim-target" type="number" min="1" value="${parsedTarget}" oninput="recalcChaseSimulator()" />
      </div>
      <div class="sim-field">
        <label for="sim-score">Current Score</label>
        <input id="sim-score" type="number" min="0" value="${parsedCurrent}" oninput="recalcChaseSimulator()" />
      </div>
      <div class="sim-field">
        <label for="sim-overs">Overs Bowled</label>
        <input id="sim-overs" type="number" step="0.1" min="0" max="${maxOvers}" value="${Math.min(maxOvers, parsedOvers)}" oninput="recalcChaseSimulator()" />
      </div>
      <div class="sim-field">
        <label for="sim-max-overs">Total Overs</label>
        <input id="sim-max-overs" type="number" min="1" max="50" value="${maxOvers}" oninput="recalcChaseSimulator()" />
      </div>
    </div>
    <div id="sim-output-strip" class="sim-output-strip"></div>
  `;

  recalcChaseSimulator();
}

function recalcChaseSimulator() {
  const out = document.getElementById("sim-output-strip");
  if (!out) return;

  const target = Number(document.getElementById("sim-target")?.value || 0);
  const score = Number(document.getElementById("sim-score")?.value || 0);
  const ovInput = Number(document.getElementById("sim-overs")?.value || 0);
  const maxOv = Math.max(1, Number(document.getElementById("sim-max-overs")?.value || 20));

  const wholeOv = Math.floor(ovInput);
  const ballsPart = Math.min(5, Math.round((ovInput - wholeOv) * 10));
  const ballsBowled = wholeOv * 6 + ballsPart;
  const totalBalls = maxOv * 6;
  const ballsLeft = Math.max(0, totalBalls - ballsBowled);
  const runsNeeded = Math.max(0, target - score);

  const crr = ballsBowled > 0 ? ((score * 6) / ballsBowled).toFixed(2) : "0.00";
  const rrr = ballsLeft > 0 ? ((runsNeeded * 6) / ballsLeft).toFixed(2) : runsNeeded === 0 ? "0.00" : "∞";
  const projected = ballsBowled > 0 ? Math.round((score * totalBalls) / ballsBowled) : 0;

  out.innerHTML = `
    <span>Need: <strong>${runsNeeded} runs</strong> in <strong>${ballsLeft} balls</strong></span>
    <span>CRR: <strong>${crr}</strong></span>
    <span>RRR: <strong style="color:var(--accent);">${rrr}</strong></span>
    <span>Projected: <strong>${projected}</strong></span>
  `;
}

function addCustomBall(token) {
  customOverBalls.push(token);
  renderBallLogBuilder();
}

function undoCustomBall() {
  customOverBalls.pop();
  renderBallLogBuilder();
}

function clearCustomBalls() {
  customOverBalls = [];
  renderBallLogBuilder();
}

function computeCustomOverStats() {
  let runs = 0;
  let wickets = 0;
  let boundaries = 0;
  let legalBalls = 0;

  customOverBalls.forEach((b) => {
    if (b === "W") {
      wickets++;
      legalBalls++;
    } else if (b === "Wd" || b === "Nb") {
      runs += 1;
    } else {
      const val = Number(b) || 0;
      runs += val;
      legalBalls++;
      if (val === 4 || val === 6) boundaries++;
    }
  });

  const oversText = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  return { runs, wickets, boundaries, legalBalls, oversText };
}

function pushOverRunsToSimulator() {
  const stats = computeCustomOverStats();
  const scoreInput = document.getElementById("sim-score");
  if (scoreInput) {
    scoreInput.value = Number(scoreInput.value || 0) + stats.runs;
    recalcChaseSimulator();
  }
}

function renderBallLogBuilder() {
  const simCard = document.getElementById("sim-widget-card");
  if (!simCard) return;

  let card = document.getElementById("ball-log-studio-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "ball-log-studio-card";
    card.className = "studio-card";
    simCard.insertAdjacentElement("afterend", card);
  }

  const stats = computeCustomOverStats();
  const pillsHtml = customOverBalls.length
    ? customOverBalls
        .map((b) => {
          const cls = b === "4" ? "ball-4" : b === "6" ? "ball-6" : b === "W" ? "ball-w" : "";
          return `<span class="ball-pill ${cls}">${escapeHtml(b)}</span>`;
        })
        .join("")
    : `<span class="muted-text">Tap ball outcomes below to simulate an over</span>`;

  card.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">Ball-by-Ball Over Builder</strong>
      <div class="compare-header-actions">
        <button type="button" class="compare-swap-btn" onclick="pushOverRunsToSimulator()">+ Add to Chase Sim</button>
        <button type="button" class="compare-swap-btn" onclick="undoCustomBall()">Undo</button>
        <button type="button" class="compare-swap-btn" onclick="clearCustomBalls()">Clear</button>
      </div>
    </div>
    <div class="ball-pills-row" style="margin-top:10px;">${pillsHtml}</div>
    <div class="ball-pad-grid">
      <button type="button" class="ball-pad-btn" onclick="addCustomBall('0')">0</button>
      <button type="button" class="ball-pad-btn" onclick="addCustomBall('1')">1</button>
      <button type="button" class="ball-pad-btn" onclick="addCustomBall('2')">2</button>
      <button type="button" class="ball-pad-btn" onclick="addCustomBall('3')">3</button>
      <button type="button" class="ball-pad-btn boundary" onclick="addCustomBall('4')">4</button>
      <button type="button" class="ball-pad-btn boundary" onclick="addCustomBall('6')">6</button>
      <button type="button" class="ball-pad-btn wicket" onclick="addCustomBall('W')">W</button>
      <button type="button" class="ball-pad-btn" onclick="addCustomBall('Wd')">Wd</button>
      <button type="button" class="ball-pad-btn" onclick="addCustomBall('Nb')">Nb</button>
    </div>
    <div class="sim-output-strip">
      <span>Over Tally: <strong>${stats.runs}/${stats.wickets}</strong> (${stats.oversText} ov)</span>
      <span>Boundaries: <strong>${stats.boundaries}</strong></span>
    </div>
  `;
}

function summarizeRunsAndOvers(m) {
  const aRuns = parseInt((m?.teamA?.score?.match(/\d+/) || ["0"])[0], 10) || 0;
  const bRuns = parseInt((m?.teamB?.score?.match(/\d+/) || ["0"])[0], 10) || 0;
  const totalRuns = aRuns + bRuns;
  const ovA = parseFloat(m?.teamA?.overs) || 0;
  const ovB = parseFloat(m?.teamB?.overs) || 0;
  const totalOv = ovA + ovB;
  const combinedRr = totalOv > 0 ? (totalRuns / totalOv).toFixed(2) : "—";
  return { aRuns, bRuns, totalRuns, combinedRr };
}

function swapComparisonFixtures() {
  const temp = compareLeftId;
  compareLeftId = compareRightId;
  compareRightId = temp;
  renderMatchComparison();
}

function renderMatchComparison() {
  const anchor = document.getElementById("full-scorecard-box") || document.getElementById("score-summary-card");
  if (!anchor) return;

  const pool = getComparableMatches();
  if (pool.length === 0) return;

  if (!compareLeftId || !pool.some((m) => m.id === compareLeftId)) {
    compareLeftId = selectedMatchId || pool[0].id;
  }
  if (!compareRightId || !pool.some((m) => m.id === compareRightId)) {
    compareRightId = (pool.find((m) => m.id !== compareLeftId) || pool[0]).id;
  }

  let card = document.getElementById("compare-section-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "compare-section-card";
    card.className = "compare-section-card";
    anchor.insertAdjacentElement("afterend", card);
  }

  const leftMatch = pool.find((m) => m.id === compareLeftId) || pool[0];
  const rightMatch = pool.find((m) => m.id === compareRightId) || pool[pool.length - 1];

  const optionsHtml = (selectedId) =>
    pool
      .map(
        (m) =>
          `<option value="${escapeHtml(m.id)}" ${m.id === selectedId ? "selected" : ""}>${escapeHtml(
            `${m.teamA.code} vs ${m.teamB.code} (${m.format || "T20"} • ${m.date || m.status})`
          )}</option>`
      )
      .join("");

  const renderCol = (m, label) => {
    const stats = summarizeRunsAndOvers(m);
    return `
      <div class="compare-col">
        <div class="muted-text" style="font-size:11px;">${escapeHtml(label)} • ${escapeHtml(m.format || "T20")}</div>
        <div style="font-weight:700;font-size:14px;margin:4px 0;">${escapeHtml(m.teamA.code)} vs ${escapeHtml(m.teamB.code)}</div>
        <div style="font-size:12px;color:var(--accent);margin-bottom:8px;">${escapeHtml(m.series)}</div>
        <div class="compare-row"><span>${escapeHtml(m.teamA.code)} Score</span><strong>${escapeHtml(m.teamA.score)} (${escapeHtml(m.teamA.overs)})</strong></div>
        <div class="compare-row"><span>${escapeHtml(m.teamB.code)} Score</span><strong>${escapeHtml(m.teamB.score)} (${escapeHtml(m.teamB.overs)})</strong></div>
        <div class="compare-row"><span>Combined Runs</span><strong>${stats.totalRuns}</strong></div>
        <div class="compare-row"><span>Combined RR</span><strong>${stats.combinedRr}</strong></div>
        <div class="compare-row"><span>Outcome / Status</span><strong>${escapeHtml(m.targetLine || m.status)}</strong></div>
      </div>
    `;
  };

  card.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">Side-by-Side Match Comparison</strong>
      <div class="compare-header-actions">
        <span class="muted-text" style="font-size:11px;">0 API Hits</span>
        <button type="button" class="compare-swap-btn" onclick="swapComparisonFixtures()">Swap Fixtures</button>
      </div>
    </div>
    <div class="compare-controls">
      <select id="compare-left-select" class="compare-select" onchange="compareLeftId=this.value; renderMatchComparison();">
        ${optionsHtml(leftMatch.id)}
      </select>
      <select id="compare-right-select" class="compare-select" onchange="compareRightId=this.value; renderMatchComparison();">
        ${optionsHtml(rightMatch.id)}
      </select>
    </div>
    <div class="compare-grid">
      ${renderCol(leftMatch, "Fixture A")}
      ${renderCol(rightMatch, "Fixture B")}
    </div>
  `;
}

function getMatchNotes(matchId) {
  try {
    const all = JSON.parse(localStorage.getItem("creaseline_match_notes") || "{}");
    return Array.isArray(all[matchId]) ? all[matchId] : [];
  } catch {
    return [];
  }
}

function saveMatchNote() {
  const input = document.getElementById("match-note-input");
  const text = String(input?.value || "").trim();
  if (!text) return;

  const m = getActiveMatch();
  try {
    const all = JSON.parse(localStorage.getItem("creaseline_match_notes") || "{}");
    const list = Array.isArray(all[m.id]) ? all[m.id] : [];
    list.unshift({ id: Date.now(), text, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
    all[m.id] = list.slice(0, 15);
    localStorage.setItem("creaseline_match_notes", JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }

  if (input) input.value = "";
  renderMatchNotesCard();
}

function deleteMatchNote(noteId) {
  const m = getActiveMatch();
  try {
    const all = JSON.parse(localStorage.getItem("creaseline_match_notes") || "{}");
    const list = Array.isArray(all[m.id]) ? all[m.id] : [];
    all[m.id] = list.filter((n) => n.id !== noteId);
    localStorage.setItem("creaseline_match_notes", JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }
  renderMatchNotesCard();
}

function renderMatchNotesCard() {
  const anchor = document.getElementById("compare-section-card") || document.getElementById("full-scorecard-box");
  if (!anchor) return;

  let card = document.getElementById("match-notes-studio-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "match-notes-studio-card";
    card.className = "studio-card";
    anchor.insertAdjacentElement("afterend", card);
  }

  const m = getActiveMatch();
  const notes = getMatchNotes(m.id);

  const notesHtml = notes.length
    ? notes
        .map(
          (n) => `
          <div class="note-item">
            <span><strong>[${escapeHtml(n.time)}]</strong> ${escapeHtml(n.text)}</span>
            <button type="button" class="compare-swap-btn" onclick="deleteMatchNote(${n.id})">✕</button>
          </div>
        `
        )
        .join("")
    : `<div class="muted-text" style="margin-top:8px;">No saved analyst notes for ${escapeHtml(m.teamA.code)} vs ${escapeHtml(m.teamB.code)} yet.</div>`;

  card.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">Match Analyst Notes (${escapeHtml(m.teamA.code)} vs ${escapeHtml(m.teamB.code)})</strong>
      <span class="muted-text" style="font-size:11px;">Saved Locally</span>
    </div>
    <div class="notes-row">
      <input id="match-note-input" class="notes-input" type="text" placeholder="Add key over, turning point, or player note..." onkeydown="if(event.key==='Enter'){event.preventDefault();saveMatchNote();}" />
      <button type="button" class="match-pill active" onclick="saveMatchNote()">Save Note</button>
    </div>
    ${notesHtml}
  `;
}

async function copyActiveMatchSummary() {
  const m = getActiveMatch();
  const btn = document.getElementById("copy-summary-btn");
  const text = [
    `CreaseLine Broadcast — ${m.series}`,
    `${m.teamA.name} (${m.teamA.code}): ${m.teamA.score} (${m.teamA.overs} ov)`,
    `${m.teamB.name} (${m.teamB.code}): ${m.teamB.score} (${m.teamB.overs} ov)`,
    `Status: ${m.targetLine} | CRR: ${m.crr} | RRR: ${m.rrr}`,
    `Venue: ${m.venue} (${m.date})`
  ].join("\n");

  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = "Copy Summary";
      }, 1800);
    }
  } catch {
    if (btn) btn.textContent = "Copy Failed";
  }
}

function injectCopySummaryButton() {
  const banner = document.getElementById("match-banner");
  if (!banner) return;

  let btn = document.getElementById("copy-summary-btn");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "copy-summary-btn";
    btn.type = "button";
    btn.className = "compare-swap-btn";
    btn.textContent = "Copy Summary";
    btn.addEventListener("click", copyActiveMatchSummary);
    const rightCol = banner.lastElementChild || banner;
    rightCol.appendChild(document.createElement("br"));
    rightCol.appendChild(btn);
  }
}

function renderBroadcastMatch() {
  renderWatchlistBar();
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
  injectCopySummaryButton();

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

  injectWinProbabilityMeter(m);
  renderChaseSimulator(m);
  renderBallLogBuilder();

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
  renderMatchComparison();
  renderMatchNotesCard();
}

function renderGameProgressChart(rawMatch) {
  const m = ensureMatchWormData(rawMatch);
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

  const labelStep = oversCount > 25 ? 10 : 4;
  const xLabels = m.oversAxis
    .filter((ov) => ov % labelStep === 0 || ov === 1 || ov === oversCount)
    .map((ov) => {
      const idx = m.oversAxis.indexOf(ov);
      return `<text x="${xAt(idx)}" y="${h - 6}" fill="#93a3b5" font-size="10" text-anchor="middle">${ov}</text>`;
    })
    .join("");

  const hoverTargets = m.oversAxis
    .map((ov, idx) => {
      const colW = Math.max(8, stepX);
      const rectX = Math.max(padL, xAt(idx) - colW / 2);
      const dotA =
        m.teamAWorm[idx] !== null
          ? `<circle cx="${xAt(idx)}" cy="${yAt(seriesA[idx])}" r="3" fill="#38bdf8" opacity="0.85" />`
          : "";
      const dotB =
        m.teamBWorm[idx] !== null
          ? `<circle cx="${xAt(idx)}" cy="${yAt(seriesB[idx])}" r="3" fill="#f59e0b" opacity="0.85" />`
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
        : "Loading or awaiting innings scorecard rows for this fixture."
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

  const filtered = sortMatchesByWatchlist(getMatchesPool()).filter((m) => {
    const statusOk = activeMatchFilter === "ALL" || m.status === activeMatchFilter;
    return statusOk && matchesSearchQuery(m, searchTerm);
  });

  if (filtered.length === 0) {
    matchesGrid.innerHTML = `<div class="muted-text">No matches found for "${escapeHtml(searchTerm)}".</div>`;
    return;
  }

  matchesGrid.innerHTML = filtered
    .map((m) => {
      const starred = pinnedTeams.includes(m.teamA.code) || pinnedTeams.includes(m.teamB.code);
      return `
        <div class="match-card" onclick="switchSection('analysis-view'); selectMatch('${escapeHtml(m.id)}');">
          <div class="muted-text">${starred ? "★ " : ""}${escapeHtml(m.series)} • ${escapeHtml(m.status)}</div>
          <div style="font-weight:700;margin-top:6px;">${escapeHtml(m.teamA.code)} ${escapeHtml(m.teamA.score)} vs ${escapeHtml(m.teamB.code)} ${escapeHtml(m.teamB.score)}</div>
          <div style="font-size:12px;color:var(--accent);margin-top:6px;">${escapeHtml(m.targetLine)}</div>
        </div>
      `;
    })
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

  updateStatusBadge("● Connecting Live API...");
  const scoreJson = await fetchCricApi("cricScore", {}, 180000);
  if (scoreJson.status === "success" && Array.isArray(scoreJson.data)) {
    const priority = { LIVE: 0, UPCOMING: 1, RESULT: 2 };
    liveMatchesFeed = scoreJson.data
      .filter(isMajorCricketItem)
      .map(normalizeLiveMatch)
      .sort((a, b) => priority[a.status] - priority[b.status])
      .slice(0, 50);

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
    } else {
      updateStatusBadge("● Live API (0 Active Fixtures)");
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

  if (!cleanQuery) {
    if (listEl) listEl.innerHTML = "";
    renderPlayerStatsSection();
    return;
  }

  if (MAINTENANCE_MODE) {
    const localHit = SAMPLE_PLAYERS.find((p) =>
      `${p.name} ${p.country} ${p.role}`.toLowerCase().includes(cleanQuery.toLowerCase())
    );
    renderSamplePlayer(localHit ? localHit.name : cleanQuery);
    return;
  }

  if (listEl) {
    listEl.innerHTML = `<span class="muted-text">Searching CricketData players for "${escapeHtml(cleanQuery)}"...</span>`;
  }

  const payload = await fetchCricApi("players", { search: cleanQuery, offset: "0" }, 3600000);
  if (payload.status !== "success" || !Array.isArray(payload.data) || payload.data.length === 0) {
    livePlayerSearchList = [];
    if (listEl) listEl.innerHTML = "";
    const localHit = SAMPLE_PLAYERS.find((p) =>
      `${p.name} ${p.country} ${p.role}`.toLowerCase().includes(cleanQuery.toLowerCase())
    );
    if (localHit) {
      renderSamplePlayer(localHit.name);
    } else if (box) {
      box.innerHTML = `<div class="muted-text">No players found for "${escapeHtml(cleanQuery)}".</div>`;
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

function buildBowlingTableHtml(playerName) {
  const bowl = SAMPLE_BOWLING_PROFILES[playerName];
  if (!bowl) return "";

  const formats = ["odi", "t20i", "ipl"];
  const rows = formats
    .filter((fmt) => bowl[fmt])
    .map((fmt) => {
      const row = bowl[fmt];
      return `
        <tr>
          <td><strong>${fmt.toUpperCase()}</strong></td>
          <td>${escapeHtml(row.mat)}</td>
          <td><strong>${escapeHtml(row.wkts)}</strong></td>
          <td>${escapeHtml(row.bbi)}</td>
          <td>${escapeHtml(row.avg)}</td>
          <td>${escapeHtml(row.econ)}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div style="margin-top:14px;">
      <div style="font-weight:700;font-size:13px;margin-bottom:6px;color:var(--accent);">Career Bowling</div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Format</th><th>Mat</th><th>Wkts</th><th>BBI</th><th>Avg</th><th>Econ</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function swapPlayerComparison() {
  const tmp = p2pLeftName;
  p2pLeftName = p2pRightName;
  p2pRightName = tmp;
  renderPlayerHeadToHead();
}

function renderPlayerHeadToHead() {
  const profileBox = document.getElementById("player-profile-box");
  if (!profileBox) return;

  let arena = document.getElementById("p2p-arena-card");
  if (!arena) {
    arena = document.createElement("div");
    arena.id = "p2p-arena-card";
    arena.className = "p2p-card";
    profileBox.insertAdjacentElement("afterend", arena);
  }

  const p1 = SAMPLE_PLAYERS.find((p) => p.name === p2pLeftName) || SAMPLE_PLAYERS[0];
  const p2 = SAMPLE_PLAYERS.find((p) => p.name === p2pRightName) || SAMPLE_PLAYERS[1];

  const options = (sel) =>
    SAMPLE_PLAYERS.map(
      (p) => `<option value="${escapeHtml(p.name)}" ${p.name === sel ? "selected" : ""}>${escapeHtml(p.name)} (${escapeHtml(p.country)})</option>`
    ).join("");

  const p1Header = `
    <span class="p2p-player-cell">
      ${p1?.photo ? `<img class="p2p-mini-avatar" src="${escapeHtml(p1.photo)}" alt="${escapeHtml(p1.name)}" />` : ""}
      <span>${escapeHtml(p1.name)}</span>
    </span>
  `;

  const p2Header = `
    <span class="p2p-player-cell">
      ${p2?.photo ? `<img class="p2p-mini-avatar" src="${escapeHtml(p2.photo)}" alt="${escapeHtml(p2.name)}" />` : ""}
      <span>${escapeHtml(p2.name)}</span>
    </span>
  `;

  arena.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">Head-to-Head Player Comparison</strong>
      <div class="compare-header-actions">
        <span class="muted-text" style="font-size:11px;">0 API Hits</span>
        <button type="button" class="compare-swap-btn" onclick="swapPlayerComparison()">Swap Players</button>
      </div>
    </div>
    <div class="p2p-controls">
      <select class="compare-select" onchange="p2pLeftName=this.value; renderPlayerHeadToHead();">${options(p1.name)}</select>
      <select class="compare-select" onchange="p2pRightName=this.value; renderPlayerHeadToHead();">${options(p2.name)}</select>
    </div>
    <div class="table-wrap" style="margin-top:12px;">
      <table class="data-table">
        <thead>
          <tr>
            <th>Metric</th>
            <th>${p1Header}</th>
            <th>${p2Header}</th>
          </tr>
        </thead>
        <tbody>
          <tr><td><strong>Role</strong></td><td>${escapeHtml(p1.role)}</td><td>${escapeHtml(p2.role)}</td></tr>
          <tr><td><strong>ODI Matches / Output</strong></td><td>${p1.odi.mat} • <strong>${escapeHtml(p1.odi.runs)}</strong></td><td>${p2.odi.mat} • <strong>${escapeHtml(p2.odi.runs)}</strong></td></tr>
          <tr><td><strong>ODI Avg / SR-Econ</strong></td><td>${escapeHtml(p1.odi.avg)} / ${escapeHtml(p1.odi.sr)}</td><td>${escapeHtml(p2.odi.avg)} / ${escapeHtml(p2.odi.sr)}</td></tr>
          <tr><td><strong>T20I Matches / Output</strong></td><td>${p1.t20i.mat} • <strong>${escapeHtml(p1.t20i.runs)}</strong></td><td>${p2.t20i.mat} • <strong>${escapeHtml(p2.t20i.runs)}</strong></td></tr>
          <tr><td><strong>T20I Avg / SR-Econ</strong></td><td>${escapeHtml(p1.t20i.avg)} / ${escapeHtml(p1.t20i.sr)}</td><td>${escapeHtml(p2.t20i.avg)} / ${escapeHtml(p2.t20i.sr)}</td></tr>
          <tr><td><strong>IPL Matches / Output</strong></td><td>${p1.ipl.mat} • <strong>${escapeHtml(p1.ipl.runs)}</strong></td><td>${p2.ipl.mat} • <strong>${escapeHtml(p2.ipl.runs)}</strong></td></tr>
        </tbody>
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
  renderPlayerHeadToHead();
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

  const portraitHtml = player.photo
    ? `<div class="player-portrait-lg"><img src="${escapeHtml(player.photo)}" alt="${escapeHtml(player.name)}" /></div>`
    : renderPlayerAvatar(player.name, "");

  box.innerHTML = `
    <div class="player-header">
      ${portraitHtml}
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
    ${buildBowlingTableHtml(player.name)}
  `;
}

function applySimulatedResult() {
  const winTeam = document.getElementById("nrr-win-team")?.value;
  const loseTeam = document.getElementById("nrr-lose-team")?.value;
  const margin = Math.max(0.05, Math.min(2.5, Number(document.getElementById("nrr-margin")?.value || 0.35)));
  if (!winTeam || !loseTeam || winTeam === loseTeam) return;

  simStandingsData = simStandingsData
    .map((row) => {
      if (row.team === winTeam) {
        return { ...row, p: row.p + 1, w: row.w + 1, pts: row.pts + 2, nrr: Number((row.nrr + margin).toFixed(3)) };
      }
      if (row.team === loseTeam) {
        return { ...row, p: row.p + 1, l: row.l + 1, nrr: Number((row.nrr - margin).toFixed(3)) };
      }
      return row;
    })
    .sort((a, b) => b.pts - a.pts || b.nrr - a.nrr);

  renderPointsWhatIfSimulator();
}

function resetSimulatedStandings() {
  simStandingsData = [
    { team: "India", p: 5, w: 4, l: 1, nrr: 1.24, pts: 8 },
    { team: "Australia", p: 5, w: 3, l: 2, nrr: 0.81, pts: 6 },
    { team: "England", p: 5, w: 2, l: 3, nrr: -0.32, pts: 4 },
    { team: "South Africa", p: 5, w: 1, l: 4, nrr: -0.95, pts: 2 }
  ];
  renderPointsWhatIfSimulator();
}

function renderPointsWhatIfSimulator() {
  const tbody = document.getElementById("standings-body");
  if (!tbody) return;

  tbody.innerHTML = simStandingsData
    .map(
      (t, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(t.team)}</strong></td>
        <td>${t.p}</td>
        <td>${t.w}</td>
        <td>${t.l}</td>
        <td>${t.nrr >= 0 ? `+${t.nrr.toFixed(3)}` : t.nrr.toFixed(3)}</td>
        <td><strong>${t.pts}</strong></td>
      </tr>
    `
    )
    .join("");

  const tableWrap = tbody.closest(".table-wrap") || tbody.parentElement;
  if (!tableWrap) return;

  let simBox = document.getElementById("nrr-sim-card");
  if (!simBox) {
    simBox = document.createElement("div");
    simBox.id = "nrr-sim-card";
    simBox.className = "nrr-sim-card";
    tableWrap.insertAdjacentElement("afterend", simBox);
  }

  const teamOptions = simStandingsData
    .map((t) => `<option value="${escapeHtml(t.team)}">${escapeHtml(t.team)}</option>`)
    .join("");

  simBox.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">Points &amp; NRR What-If Simulator</strong>
      <button type="button" class="compare-swap-btn" onclick="resetSimulatedStandings()">Reset Table</button>
    </div>
    <div class="nrr-sim-grid">
      <div>
        <label class="muted-text" style="display:block;font-size:11px;margin-bottom:4px;">Match Winner (+2 Pts)</label>
        <select id="nrr-win-team">${teamOptions}</select>
      </div>
      <div>
        <label class="muted-text" style="display:block;font-size:11px;margin-bottom:4px;">Loser</label>
        <select id="nrr-lose-team">${simStandingsData
          .map((t, i) => `<option value="${escapeHtml(t.team)}" ${i === 1 ? "selected" : ""}>${escapeHtml(t.team)}</option>`)
          .join("")}</select>
      </div>
      <div>
        <label class="muted-text" style="display:block;font-size:11px;margin-bottom:4px;">NRR Swing (+/-)</label>
        <input id="nrr-margin" type="number" step="0.05" min="0.05" max="2.5" value="0.35" />
      </div>
      <div style="display:flex;align-items:flex-end;">
        <button type="button" class="match-pill active" style="width:100%;" onclick="applySimulatedResult()">Simulate Result</button>
      </div>
    </div>
  `;
}

function renderSecondarySections() {
  renderMatchesGrid();
  renderHistoryGrid();
  renderPlayerStatsSection();
  renderPointsWhatIfSimulator();
}

function applyLiveSearch(rawValue) {
  searchTerm = String(rawValue || "").trim().toLowerCase();
  renderMatchSelector();
  renderMatchesGrid();
  renderHistoryGrid();
  renderPlayerStatsSection();
}

function syncMobileBottomNav(activeSectionId) {
  document.querySelectorAll("#mobile-bottom-nav .mobile-nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-section") === activeSectionId);
  });
}

function initMobileBottomNav() {
  if (document.getElementById("mobile-bottom-nav")) return;

  const sideLinks = [...document.querySelectorAll(".side-link")];
  if (sideLinks.length === 0) return;

  const navEl = document.createElement("nav");
  navEl.id = "mobile-bottom-nav";
  navEl.className = "mobile-bottom-nav";
  navEl.setAttribute("aria-label", "Mobile section navigation");

  const shortLabel = (text) => {
    const clean = String(text || "").trim();
    if (/analysis/i.test(clean)) return "Analysis";
    if (/live|matches/i.test(clean)) return "Matches";
    if (/history|archive|results/i.test(clean)) return "History";
    if (/player/i.test(clean)) return "Players";
    if (/points|standings|table/i.test(clean)) return "Standings";
    return clean.split(/\s+/)[0] || "Tab";
  };

  navEl.innerHTML = sideLinks
    .map((link) => {
      const secId = link.getAttribute("data-section") || "";
      const label = shortLabel(link.textContent);
      const isActive = link.classList.contains("active");
      return `
        <button
          type="button"
          class="mobile-nav-btn ${isActive ? "active" : ""}"
          data-section="${escapeHtml(secId)}"
          onclick="switchSection('${escapeHtml(secId)}')"
        >
          <span>${escapeHtml(label)}</span>
        </button>
      `;
    })
    .join("");

  document.body.appendChild(navEl);

  const currentActive =
    document.querySelector(".view-section.active")?.id ||
    sideLinks.find((l) => l.classList.contains("active"))?.getAttribute("data-section") ||
    "";
  syncMobileBottomNav(currentActive);
}

function switchSection(sectionId) {
  document.querySelectorAll(".view-section").forEach((sec) => sec.classList.remove("active"));
  document.getElementById(sectionId)?.classList.add("active");

  document.querySelectorAll(".side-link").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-section") === sectionId);
  });

  syncMobileBottomNav(sectionId);
}

function renderPwaInstallButton() {
  const meta = document.querySelector(".topbar-meta") || document.querySelector(".topbar");
  if (!meta || !deferredPwaPrompt) return;

  let btn = document.getElementById("pwa-install-btn");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "pwa-install-btn";
    btn.type = "button";
    btn.className = "compare-swap-btn";
    btn.textContent = "Install App";
    btn.addEventListener("click", async () => {
      if (!deferredPwaPrompt) return;
      deferredPwaPrompt.prompt();
      await deferredPwaPrompt.userChoice;
      deferredPwaPrompt = null;
      btn.remove();
    });
    meta.appendChild(btn);
  }
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  renderPwaInstallButton();
});

window.addEventListener("appinstalled", () => {
  deferredPwaPrompt = null;
  document.getElementById("pwa-install-btn")?.remove();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Ignore if unsupported
    });
  });
}

document.addEventListener("keydown", (e) => {
  const tag = (e.target?.tagName || "").toLowerCase();
  if (tag === "input" || tag === "select" || tag === "textarea") return;

  if (e.key === "/") {
    e.preventDefault();
    document.getElementById("global-search")?.focus();
    return;
  }

  const sections = [...document.querySelectorAll(".side-link")].map((b) => b.getAttribute("data-section"));
  const num = Number(e.key);
  if (num >= 1 && num <= sections.length && sections[num - 1]) {
    switchSection(sections[num - 1]);
  }
});

document.addEventListener("DOMContentLoaded", () => {
  applyCreaseLineTheme(activeThemeKey);
  updateClock();
  setInterval(updateClock, 30000);
  updateStatusBadge();
  renderTopbarThemeSwitcher();
  initMobileBottomNav();
  renderBroadcastMatch();
  renderSecondarySections();

  if (!MAINTENANCE_MODE) {
    loadLiveApiData();
    loadHistoryArchive(false);
    if (typeof EventSource !== "undefined" && !_sseSource) {
      _sseSource = new EventSource(`${BACKEND_BASE}/api/stream`);
      _sseSource.addEventListener("match_update", () => loadLiveApiData());
    }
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
// =========================================================
// 11-PLAYER PLAYING XI & C / VC BUILDER (LOCALSTORAGE)
// =========================================================

const PLAYING_XI_STORAGE_KEY = "creaseline_playing_xi";
const MAX_PLAYING_XI = 11;

function loadPlayingXiState() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYING_XI_STORAGE_KEY) || "null");
    if (raw && Array.isArray(raw.players)) {
      return {
        squadName: String(raw.squadName || "CreaseLine XI"),
        players: raw.players.slice(0, MAX_PLAYING_XI),
        captain: raw.captain || "",
        viceCaptain: raw.viceCaptain || ""
      };
    }
  } catch {
    // Ignore storage parse errors
  }

  const starter = (typeof SAMPLE_PLAYERS !== "undefined" ? SAMPLE_PLAYERS : [])
    .slice(0, MAX_PLAYING_XI)
    .map((p) => p.name);

  return {
    squadName: "CreaseLine XI",
    players: starter,
    captain: starter[0] || "",
    viceCaptain: starter[1] || ""
  };
}

let playingXiState = loadPlayingXiState();

function savePlayingXiState() {
  try {
    localStorage.setItem(PLAYING_XI_STORAGE_KEY, JSON.stringify(playingXiState));
  } catch {
    // Ignore storage quota errors
  }
}

function addPlayerToPlayingXi(name) {
  const clean = String(name || "").trim();
  if (!clean) return;
  if (playingXiState.players.includes(clean)) return;
  if (playingXiState.players.length >= MAX_PLAYING_XI) return;

  playingXiState.players.push(clean);
  if (!playingXiState.captain) playingXiState.captain = clean;
  else if (!playingXiState.viceCaptain && playingXiState.captain !== clean) {
    playingXiState.viceCaptain = clean;
  }

  savePlayingXiState();
  renderPlayingXiBuilder();
}

function removePlayerFromPlayingXi(name) {
  playingXiState.players = playingXiState.players.filter((p) => p !== name);
  if (playingXiState.captain === name) {
    playingXiState.captain = playingXiState.players[0] || "";
  }
  if (playingXiState.viceCaptain === name || playingXiState.viceCaptain === playingXiState.captain) {
    playingXiState.viceCaptain =
      playingXiState.players.find((p) => p !== playingXiState.captain) || "";
  }
  savePlayingXiState();
  renderPlayingXiBuilder();
}

function setXiCaptain(name) {
  playingXiState.captain = name;
  if (playingXiState.viceCaptain === name) {
    playingXiState.viceCaptain =
      playingXiState.players.find((p) => p !== name) || "";
  }
  savePlayingXiState();
  renderPlayingXiBuilder();
}

function setXiViceCaptain(name) {
  if (playingXiState.captain === name) return;
  playingXiState.viceCaptain = playingXiState.viceCaptain === name ? "" : name;
  savePlayingXiState();
  renderPlayingXiBuilder();
}

function clearPlayingXi() {
  playingXiState.players = [];
  playingXiState.captain = "";
  playingXiState.viceCaptain = "";
  savePlayingXiState();
  renderPlayingXiBuilder();
}

function addCustomXiFromInput() {
  const input = document.getElementById("xi-custom-name-input");
  if (!input) return;
  addPlayerToPlayingXi(input.value);
  input.value = "";
}

async function copyPlayingXiToClipboard() {
  const btn = document.getElementById("xi-copy-btn");
  const lines = [
    `${playingXiState.squadName} (${playingXiState.players.length}/${MAX_PLAYING_XI})`,
    ...playingXiState.players.map((p, idx) => {
      const tag =
        p === playingXiState.captain
          ? " (C - 2x)"
          : p === playingXiState.viceCaptain
          ? " (VC - 1.5x)"
          : "";
      return `${idx + 1}. ${p}${tag}`;
    })
  ];

  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    if (btn) {
      btn.textContent = "Copied XI!";
      setTimeout(() => {
        btn.textContent = "Copy XI";
      }, 1800);
    }
  } catch {
    if (btn) btn.textContent = "Copy Failed";
  }
}

function renderPlayingXiBuilder() {
  const playersView = document.getElementById("players-view");
  if (!playersView) return;

  let card = document.getElementById("xi-builder-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "xi-builder-card";
    card.className = "xi-builder-card";
    playersView.appendChild(card);
  }

  const rosterNames = (typeof SAMPLE_PLAYERS !== "undefined" ? SAMPLE_PLAYERS : []).map((p) => p.name);
  const availablePills = rosterNames
    .filter((n) => !playingXiState.players.includes(n))
    .map(
      (n) => `
      <button
        type="button"
        class="quick-pill"
        ${playingXiState.players.length >= MAX_PLAYING_XI ? "disabled" : ""}
        onclick="addPlayerToPlayingXi('${escapeHtml(n)}')"
      >
        + ${escapeHtml(n)}
      </button>
    `
    )
    .join("");

  const rowsHtml = playingXiState.players.length
    ? playingXiState.players
        .map((playerName, idx) => {
          const isC = playingXiState.captain === playerName;
          const isVc = playingXiState.viceCaptain === playerName;
          return `
            <div class="xi-slot-row">
              <div class="xi-slot-left">
                <span class="xi-slot-num">#${idx + 1}</span>
                <strong>${escapeHtml(playerName)}</strong>
                ${isC ? `<span class="live-tag">C (2x)</span>` : ""}
                ${isVc ? `<span class="live-tag" style="color:var(--accent-2);border-color:rgba(245,158,11,0.4);background:rgba(245,158,11,0.14);">VC (1.5x)</span>` : ""}
              </div>
              <div class="xi-slot-actions">
                <button
                  type="button"
                  class="xi-role-btn ${isC ? "is-c" : ""}"
                  onclick="setXiCaptain('${escapeHtml(playerName)}')"
                >
                  C
                </button>
                <button
                  type="button"
                  class="xi-role-btn ${isVc ? "is-vc" : ""}"
                  onclick="setXiViceCaptain('${escapeHtml(playerName)}')"
                >
                  VC
                </button>
                <button
                  type="button"
                  class="xi-role-btn"
                  onclick="removePlayerFromPlayingXi('${escapeHtml(playerName)}')"
                >
                  Remove
                </button>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="muted-text">No players selected yet. Add up to 11 players from the roster or type a name above.</div>`;

  card.innerHTML = `
    <div class="compare-header-row">
      <div>
        <strong style="font-size:14px;color:var(--accent);">Playing XI &amp; Captain / Vice-Captain Selector</strong>
        <div class="muted-text">
          Selected: <strong>${playingXiState.players.length} / ${MAX_PLAYING_XI}</strong> •
          C: <strong>${escapeHtml(playingXiState.captain || "None")}</strong> •
          VC: <strong>${escapeHtml(playingXiState.viceCaptain || "None")}</strong>
        </div>
      </div>
      <div class="compare-header-actions">
        <button id="xi-copy-btn" type="button" class="compare-swap-btn" onclick="copyPlayingXiToClipboard()">Copy XI</button>
        <button type="button" class="compare-swap-btn" onclick="clearPlayingXi()">Clear XI</button>
      </div>
    </div>

    <div class="xi-add-row">
      <input
        id="xi-custom-name-input"
        class="notes-input"
        type="text"
        placeholder="Add any custom player name (up to 11)..."
        onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomXiFromInput();}"
      />
      <button
        type="button"
        class="match-pill active"
        ${playingXiState.players.length >= MAX_PLAYING_XI ? "disabled" : ""}
        onclick="addCustomXiFromInput()"
      >
        Add Player
      </button>
    </div>

    ${availablePills ? `<div class="xi-roster-pool">${availablePills}</div>` : ""}

    <div class="xi-list">${rowsHtml}</div>
  `;
}

const _xiOrigRenderSecondary = typeof renderSecondarySections === "function" ? renderSecondarySections : null;
if (_xiOrigRenderSecondary) {
  renderSecondarySections = function () {
    _xiOrigRenderSecondary();
    renderPlayingXiBuilder();
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", renderPlayingXiBuilder);
} else {
  renderPlayingXiBuilder();
}
// =========================================================
// TEAM / COUNTRY FILTER BAR IN PLAYER STATS (0 API HITS)
// =========================================================

let activePlayerTeamFilter = "ALL";

function setPlayerTeamFilter(teamName) {
  activePlayerTeamFilter = teamName || "ALL";
  renderPlayerTeamFilterBar();
  renderPlayerStatsSection();
}

function renderPlayerTeamFilterBar() {
  const quickBox = document.getElementById("quick-players");
  if (!quickBox) return;

  let bar = document.getElementById("player-team-filter-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "player-team-filter-bar";
    bar.className = "filter-row";
    quickBox.parentNode.insertBefore(bar, quickBox);
  }

  const countries = [
    "ALL",
    ...new Set((typeof SAMPLE_PLAYERS !== "undefined" ? SAMPLE_PLAYERS : []).map((p) => p.country).filter(Boolean))
  ];

  bar.innerHTML = countries
    .map(
      (country) => `
      <button
        type="button"
        class="filter-btn ${activePlayerTeamFilter === country ? "active" : ""}"
        onclick="setPlayerTeamFilter('${escapeHtml(country)}')"
      >
        ${country === "ALL" ? "All Teams" : escapeHtml(country)}
      </button>
    `
    )
    .join("");
}

const _teamFilterOrigRenderPlayers = typeof renderPlayerStatsSection === "function" ? renderPlayerStatsSection : null;
if (_teamFilterOrigRenderPlayers) {
  renderPlayerStatsSection = function () {
    renderPlayerTeamFilterBar();

    const quickBox = document.getElementById("quick-players");
    const pool = typeof SAMPLE_PLAYERS !== "undefined" ? SAMPLE_PLAYERS : [];

    const filteredPlayers = pool.filter((p) => {
      const teamOk = activePlayerTeamFilter === "ALL" || p.country === activePlayerTeamFilter;
      const searchOk = !searchTerm || `${p.name} ${p.country} ${p.role}`.toLowerCase().includes(searchTerm);
      return teamOk && searchOk;
    });

    const pillsSource = filteredPlayers.length > 0 ? filteredPlayers : pool;
    if (!pillsSource.some((p) => p.name === selectedPlayerName) && pillsSource[0]) {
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
    if (typeof renderPlayerHeadToHead === "function") {
      renderPlayerHeadToHead();
    }
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    renderPlayerTeamFilterBar();
    renderPlayerStatsSection();
  });
} else {
  renderPlayerTeamFilterBar();
  renderPlayerStatsSection();
} 
// =========================================================
// PLAYER RECORDS & BETTER STATS FILTERS IN PLAYER STATS (0 HITS)
// =========================================================

let activePlayerRoleFilter = "ALL";
let activeRecordMetric = "ALL";

function parseNumericStat(val) {
  const match = String(val ?? "").replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function getBestFormatSummary(player, metric) {
  const formats = ["odi", "t20i", "ipl"];
  let best = { fmt: "T20I", label: "—", score: -1 };

  formats.forEach((fmt) => {
    const f = player?.[fmt];
    if (!f) return;

    let candidateScore = -1;
    let label = "";

    if (metric === "SR") {
      candidateScore = parseNumericStat(f.sr);
      label = `${f.sr} (${fmt.toUpperCase()})`;
    } else if (metric === "WKTS") {
      const hasWkts = String(f.runs || "").toLowerCase().includes("wkts");
      candidateScore = hasWkts ? parseNumericStat(f.runs) : -1;
      label = hasWkts ? `${f.runs} • Best ${f.hs} (${fmt.toUpperCase()})` : "—";
    } else {
      const isBatterTotal = !String(f.runs || "").toLowerCase().includes("wkts");
      candidateScore = isBatterTotal ? parseNumericStat(f.runs) : -1;
      label = isBatterTotal ? `${f.runs} • HS ${f.hs} (${fmt.toUpperCase()})` : `${f.runs} (${fmt.toUpperCase()})`;
    }

    if (candidateScore > best.score) {
      best = { fmt: fmt.toUpperCase(), label, score: candidateScore };
    }
  });

  return best;
}

function setPlayerRoleFilter(roleKey) {
  activePlayerRoleFilter = roleKey || "ALL";
  renderPlayerStatsSection();
}

function setRecordMetricFilter(metricKey) {
  activeRecordMetric = metricKey || "ALL";
  renderPlayerStatsSection();
}

function renderPlayerRecordsLeaderboard(pool) {
  const profileBox = document.getElementById("player-profile-box");
  if (!profileBox) return;

  let card = document.getElementById("player-records-leaderboard-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "player-records-leaderboard-card";
    card.className = "p2p-card";
    profileBox.insertAdjacentElement("afterend", card);
  }

  const metric = activeRecordMetric === "ALL" ? "RUNS" : activeRecordMetric;
  const ranked = [...pool]
    .map((p) => ({ player: p, best: getBestFormatSummary(p, metric) }))
    .filter((item) => item.best.score >= 0)
    .sort((a, b) => b.best.score - a.best.score);

  const headingText =
    metric === "SR"
      ? "Top Strike Rates Across Formats"
      : metric === "WKTS"
      ? "Top Wicket-Takers Across Formats"
      : "Top Run Totals & Highest Scores";

  const rowsHtml = ranked.length
    ? ranked
        .map(
          (item, idx) => `
          <tr style="cursor:pointer;" onclick="handleQuickPlayerClick('${escapeHtml(item.player.name)}')">
            <td>#${idx + 1}</td>
            <td><strong>${escapeHtml(item.player.name)}</strong> <span class="muted-text">(${escapeHtml(item.player.country)})</span></td>
            <td>${escapeHtml(item.player.role)}</td>
            <td><strong style="color:var(--accent);">${escapeHtml(item.best.label)}</strong></td>
          </tr>
        `
        )
        .join("")
    : `<tr><td colspan="4" class="muted-text">No matching records for the current filter.</td></tr>`;

  card.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">${escapeHtml(headingText)}</strong>
      <span class="muted-text" style="font-size:11px;">Click row to inspect profile • 0 API Hits</span>
    </div>
    <div class="table-wrap" style="margin-top:10px;">
      <table class="data-table">
        <thead>
          <tr><th>Rank</th><th>Player</th><th>Role</th><th>Best Record</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
}

function renderPlayerRecordsFilterBar() {
  const quickBox = document.getElementById("quick-players");
  if (!quickBox) return;

  let bar = document.getElementById("player-records-filter-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "player-records-filter-bar";
    bar.className = "filter-row";
    quickBox.parentNode.insertBefore(bar, quickBox);
  }

  const roles = [
    { key: "ALL", label: "All Roles" },
    { key: "BAT", label: "Batters" },
    { key: "BOWL", label: "Bowlers" },
    { key: "ALLROUND", label: "All-Rounders" }
  ];

  const metrics = [
    { key: "ALL", label: "All Records" },
    { key: "RUNS", label: "Most Runs / HS" },
    { key: "WKTS", label: "Most Wickets" },
    { key: "SR", label: "Best Strike Rate" }
  ];

  bar.innerHTML = `
    ${roles
      .map(
        (r) => `
        <button
          type="button"
          class="filter-btn ${activePlayerRoleFilter === r.key ? "active" : ""}"
          onclick="setPlayerRoleFilter('${r.key}')"
        >
          ${escapeHtml(r.label)}
        </button>
      `
      )
      .join("")}
    ${metrics
      .map(
        (m) => `
        <button
          type="button"
          class="quick-pill ${activeRecordMetric === m.key ? "active" : ""}"
          onclick="setRecordMetricFilter('${m.key}')"
        >
          ${escapeHtml(m.label)}
        </button>
      `
      )
      .join("")}
  `;
}

const _recordsOrigRenderPlayers = typeof renderPlayerStatsSection === "function" ? renderPlayerStatsSection : null;
if (_recordsOrigRenderPlayers) {
  renderPlayerStatsSection = function () {
    renderPlayerRecordsFilterBar();

    const quickBox = document.getElementById("quick-players");
    const pool = typeof SAMPLE_PLAYERS !== "undefined" ? SAMPLE_PLAYERS : [];

    const filteredPlayers = pool.filter((p) => {
      const teamOk =
        typeof activePlayerTeamFilter === "undefined" ||
        activePlayerTeamFilter === "ALL" ||
        p.country === activePlayerTeamFilter;

      const roleText = String(p.role || "").toLowerCase();
      const roleOk =
        activePlayerRoleFilter === "ALL" ||
        (activePlayerRoleFilter === "ALLROUND" && roleText.includes("all-rounder")) ||
        (activePlayerRoleFilter === "BOWL" && roleText.includes("bowler") && !roleText.includes("all-rounder")) ||
        (activePlayerRoleFilter === "BAT" &&
          (roleText.includes("batter") || roleText.includes("keeper")) &&
          !roleText.includes("all-rounder"));

      const searchOk =
        !searchTerm || `${p.name} ${p.country} ${p.role}`.toLowerCase().includes(searchTerm);

      return teamOk && roleOk && searchOk;
    });

    const pillsSource = filteredPlayers.length > 0 ? filteredPlayers : pool;
    if (!pillsSource.some((p) => p.name === selectedPlayerName) && pillsSource[0]) {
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
    if (typeof renderPlayerHeadToHead === "function") {
      renderPlayerHeadToHead();
    }
    renderPlayerRecordsLeaderboard(filteredPlayers.length > 0 ? filteredPlayers : pool);
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    renderPlayerRecordsFilterBar();
    renderPlayerStatsSection();
  });
} else {
  renderPlayerRecordsFilterBar();
  renderPlayerStatsSection();
}
// =========================================================
// FORMAT FILTER BUTTONS (ALL / TEST / ODI / T20I / IPL) IN PLAYER STATS
// =========================================================

let activePlayerFormatFilter = "ALL";

function setPlayerFormatFilter(fmtKey) {
  activePlayerFormatFilter = String(fmtKey || "ALL").toUpperCase();
  renderPlayerStatsSection();
}

function playerHasFormatData(player, fmtKey) {
  if (!fmtKey || fmtKey === "ALL") return true;
  const key = fmtKey.toLowerCase();
  const block = player?.[key];
  if (!block) return false;
  return Number(block.mat || 0) > 0 && String(block.runs || "—") !== "—";
}

const _fmtOrigGetBestFormat = typeof getBestFormatSummary === "function" ? getBestFormatSummary : null;
if (_fmtOrigGetBestFormat) {
  getBestFormatSummary = function (player, metric) {
    if (activePlayerFormatFilter === "ALL") {
      return _fmtOrigGetBestFormat(player, metric);
    }

    const fmtKey = activePlayerFormatFilter.toLowerCase();
    const f = player?.[fmtKey];
    if (!f || Number(f.mat || 0) <= 0 || String(f.runs || "—") === "—") {
      return { fmt: activePlayerFormatFilter, label: "—", score: -1 };
    }

    let score = -1;
    let label = "";
    if (metric === "SR") {
      score = parseNumericStat(f.sr);
      label = `${f.sr} (${activePlayerFormatFilter})`;
    } else if (metric === "WKTS") {
      const hasWkts = String(f.runs || "").toLowerCase().includes("wkts");
      score = hasWkts ? parseNumericStat(f.runs) : -1;
      label = hasWkts ? `${f.runs} • Best ${f.hs} (${activePlayerFormatFilter})` : "—";
    } else {
      const isBat = !String(f.runs || "").toLowerCase().includes("wkts");
      score = isBat ? parseNumericStat(f.runs) : -1;
      label = isBat ? `${f.runs} • HS ${f.hs} (${activePlayerFormatFilter})` : `${f.runs} (${activePlayerFormatFilter})`;
    }

    return { fmt: activePlayerFormatFilter, label, score };
  };
}

const _fmtOrigRenderRecordsBar = typeof renderPlayerRecordsFilterBar === "function" ? renderPlayerRecordsFilterBar : null;
if (_fmtOrigRenderRecordsBar) {
  renderPlayerRecordsFilterBar = function () {
    _fmtOrigRenderRecordsBar();
    const bar = document.getElementById("player-records-filter-bar");
    if (!bar) return;

    bar.querySelectorAll("[data-pfmt]").forEach((el) => el.remove());

    const formats = [
      { key: "ALL", label: "All Formats" },
      { key: "TEST", label: "TEST" },
      { key: "ODI", label: "ODI" },
      { key: "T20I", label: "T20I" },
      { key: "IPL", label: "IPL" }
    ];

    formats.forEach((f) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-pfmt", f.key);
      btn.className = `filter-btn ${activePlayerFormatFilter === f.key ? "active" : ""}`;
      btn.textContent = f.label;
      btn.onclick = () => setPlayerFormatFilter(f.key);
      bar.appendChild(btn);
    });
  };
}

const _fmtOrigRenderPlayersSection = typeof renderPlayerStatsSection === "function" ? renderPlayerStatsSection : null;
if (_fmtOrigRenderPlayersSection) {
  renderPlayerStatsSection = function () {
    _fmtOrigRenderPlayersSection();

    const pool = typeof SAMPLE_PLAYERS !== "undefined" ? SAMPLE_PLAYERS : [];
    const scopedPool = pool.filter((p) => {
      const teamOk =
        typeof activePlayerTeamFilter === "undefined" ||
        activePlayerTeamFilter === "ALL" ||
        p.country === activePlayerTeamFilter;

      const roleText = String(p.role || "").toLowerCase();
      const roleOk =
        typeof activePlayerRoleFilter === "undefined" ||
        activePlayerRoleFilter === "ALL" ||
        (activePlayerRoleFilter === "ALLROUND" && roleText.includes("all-rounder")) ||
        (activePlayerRoleFilter === "BOWL" && roleText.includes("bowler") && !roleText.includes("all-rounder")) ||
        (activePlayerRoleFilter === "BAT" &&
          (roleText.includes("batter") || roleText.includes("keeper")) &&
          !roleText.includes("all-rounder"));

      const fmtOk = playerHasFormatData(p, activePlayerFormatFilter);
      const searchOk =
        !searchTerm || `${p.name} ${p.country} ${p.role}`.toLowerCase().includes(searchTerm);

      return teamOk && roleOk && fmtOk && searchOk;
    });

    const quickBox = document.getElementById("quick-players");
    const listToShow = scopedPool.length > 0 ? scopedPool : pool;

    if (!listToShow.some((p) => p.name === selectedPlayerName) && listToShow[0]) {
      selectedPlayerName = listToShow[0].name;
      if (MAINTENANCE_MODE || !searchTerm) {
        renderSamplePlayer(selectedPlayerName);
      }
    }

    if (quickBox) {
      quickBox.innerHTML = listToShow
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

    if (typeof renderPlayerRecordsLeaderboard === "function") {
      renderPlayerRecordsLeaderboard(listToShow);
    }
  };
}

if (document.getElementById("quick-players")) {
  renderPlayerStatsSection();
}// =========================================================
// IPL RECORDS, STATS, SQUADS, AUCTION & ANALYSIS (0 HITS)
// =========================================================

let activeIplHubTab = "records";
let selectedIplSquadCode = "SRH";

const IPL_HUB_DATA = {
  records: [
    {
      title: "Batting Milestones & 2026 Leaders",
      rows: [
        ["Most Career Runs", "Virat Kohli (9,336)"],
        ["2026 Run Leader", "Vaibhav Sooryavanshi (776)"],
        ["Highest Individual Score", "Chris Gayle (175*)"],
        ["2026 Top Score", "KL Rahul (152*)"],
        ["Highest Chase Target", "PBKS chased 265 vs DC (2026)"]
      ]
    },
    {
      title: "Bowling & Franchise Records",
      rows: [
        ["Most Career Wickets", "Yuzvendra Chahal (233)"],
        ["2026 Wicket Leader", "Kagiso Rabada (29)"],
        ["Best Bowling Figures", "Alzarri Joseph (6/12)"],
        ["Defending Champion", "RCB (2026 Title vs GT)"],
        ["Lowest Team Total", "RCB — 49 vs KKR (2017)"]
      ]
    }
  ],
  stats: [
    {
      title: "Top Run-Scorers (2026)",
      rows: [
        ["1. Vaibhav Sooryavanshi", "776 runs"],
        ["2. Shubman Gill", "732 runs"],
        ["3. Sai Sudharsan", "722 runs"],
        ["4. Virat Kohli", "675 runs"],
        ["5. Heinrich Klaasen", "624 runs"]
      ]
    },
    {
      title: "Top Wicket-Takers (2026)",
      rows: [
        ["1. Kagiso Rabada", "29 wkts"],
        ["2. Bhuvneshwar Kumar", "28 wkts"],
        ["3. Jofra Archer", "25 wkts"],
        ["4. Rashid Khan / Anshul Kamboj", "21 wkts"]
      ]
    },
    {
      title: "Sixes & Strike Rates (2026)",
      rows: [
        ["Most Sixes", "Vaibhav Sooryavanshi (72)"],
        ["2nd Most Sixes", "Abhishek Sharma (43)"],
        ["Most Fours", "Sai Sudharsan (75)"],
        ["Best Economy (Top Bowl)", "Sunil Narine (6.65)"]
      ]
    }
  ],
  squads: {
    SRH: {
      name: "Sunrisers Hyderabad",
      purse: "₹40.15 Cr",
      count: "18 retained",
      players: [
        "Abhishek Sharma", "Heinrich Klaasen", "Ishan Kishan", "Nitish Kumar Reddy",
        "Pat Cummins*", "Aniket Verma", "Brydon Carse*", "Eshan Malinga*",
        "Harsh Dubey", "Khaleel Ahmed (T)", "Nathan Ellis* (T)", "T. Natarajan (T)",
        "Krains Fuletra", "Praful Hinge", "Sakib Hussain", "Salil Arora",
        "Shivang Kumar", "Smaran Ravichandran"
      ],
      releasedNote: "Travis Head & Liam Livingstone among major departures; Khaleel Ahmed, Nathan Ellis & T. Natarajan traded in."
    },
    RCB: {
      name: "Royal Challengers Bengaluru",
      purse: "₹14.15 Cr",
      count: "20 retained",
      players: [
        "Virat Kohli", "Rajat Patidar", "Phil Salt*", "Josh Hazlewood*",
        "Bhuvneshwar Kumar", "Jitesh Sharma", "Krunal Pandya", "Venkatesh Iyer",
        "Tim David*", "Yash Dayal", "Rasikh Dar", "Suyash Sharma",
        "Devdutt Padikkal", "Jacob Duffy*", "Jordan Cox*", "Nuwan Thushara*",
        "Romario Shepherd*", "Abhinandan Singh", "Kanishk Chouhan", "Vicky Ostwal"
      ],
      releasedNote: "Defending 2026 champions carrying a 20-player core and 7 overseas players into Goa."
    },
    GT: {
      name: "Gujarat Titans",
      purse: "₹8.75 Cr",
      count: "22 retained",
      players: [
        "Shubman Gill", "Sai Sudharsan", "Rashid Khan*", "Kagiso Rabada*",
        "Jos Buttler*", "Mohammed Siraj", "Prasidh Krishna", "Washington Sundar",
        "Harshal Patel (T)", "Gurnoor Singh Brar", "Glenn Phillips*", "Jason Holder*",
        "R. Sai Kishore", "Rahul Tewatia", "Anuj Rawat", "Ashok Sharma"
      ],
      releasedNote: "Highest retention count (22) with Harshal Patel traded in and smallest remaining purse (₹8.75 Cr)."
    },
    MI: {
      name: "Mumbai Indians",
      purse: "₹30.25 Cr",
      count: "16 retained",
      players: [
        "Rohit Sharma", "Jasprit Bumrah", "Suryakumar Yadav", "Tilak Varma",
        "Arshdeep Singh (T)", "Quinton de Kock*", "Ryan Rickelton*", "Mitchell Santner*",
        "Will Jacks*", "Shardul Thakur", "Sherfane Rutherford*", "Corbin Bosch*",
        "Naman Dhir", "Ashwani Kumar", "Raghu Sharma", "Raj Angad Bawa"
      ],
      releasedNote: "13 players released; Hardik Pandya traded out and Arshdeep Singh brought in."
    },
    CSK: {
      name: "Chennai Super Kings",
      purse: "₹28.05 Cr",
      count: "19 retained",
      players: [
        "Ruturaj Gaikwad", "Sanju Samson", "Shivam Dube", "Noor Ahmad*",
        "Dewald Brevis*", "Liam Livingstone* (T)", "Jack Edwards* (T)", "Jamie Overton*",
        "Akeal Hosein*", "Anshul Kamboj", "Ayush Mhatre", "Mukesh Choudhary",
        "Rahul Chahar", "Sarfaraz Khan", "Urvil Patel", "Kartik Sharma"
      ],
      releasedNote: "MS Dhoni released ahead of the 2027 cycle; Liam Livingstone and Jack Edwards traded in."
    },
    DC: {
      name: "Delhi Capitals",
      purse: "₹39.50 Cr",
      count: "16 retained",
      players: [
        "Rishabh Pant (T)", "KL Rahul", "Axar Patel", "Tristan Stubbs*",
        "David Miller*", "Mukesh Kumar", "Prithvi Shaw", "Ashutosh Sharma",
        "Sameer Rizvi", "Vipraj Nigam", "Zeeshan Ansari (T)", "Kyle Jamieson*",
        "Lungisani Ngidi*", "Auqib Dar", "Madhav Tiwari", "Tripurana Vijay"
      ],
      releasedNote: "Rishabh Pant returns via trade alongside a ₹39.50 Cr purse for targeted auction picks."
    },
    KKR: {
      name: "Kolkata Knight Riders",
      purse: "₹41.65 Cr",
      count: "17 retained",
      players: [
        "Rinku Singh", "Sunil Narine*", "Varun Chakaravarthy", "Harshit Rana",
        "Cameron Green*", "Finn Allen*", "Angkrish Raghuvanshi", "Ramandeep Singh",
        "Vaibhav Arora", "Kartik Tyagi", "Rovman Powell*", "Tim Seifert*",
        "Anukul Roy", "Manish Pandey", "Prashant Solanki", "Saurabh Dubey"
      ],
      releasedNote: "Second-largest purse (₹41.65 Cr) after releasing 12 players."
    },
    LSG: {
      name: "Lucknow Super Giants",
      purse: "₹47.45 Cr",
      count: "18 retained",
      players: [
        "Nicholas Pooran*", "Mitchell Marsh*", "Aiden Markram*", "Josh Inglis*",
        "Kuldeep Yadav (T)", "Sam Curran* (T)", "Mayank Yadav", "Mohsin Khan",
        "Ayush Badoni", "Abdul Samad", "Shahbaz Ahmed", "Arjun Tendulkar",
        "Akash Singh", "Prince Yadav", "Digvesh Rathi", "Arshin Kulkarni"
      ],
      releasedNote: "Largest remaining auction purse (₹47.45 Cr) with Kuldeep Yadav and Sam Curran traded in."
    },
    PBKS: {
      name: "Punjab Kings",
      purse: "₹18.60 Cr",
      count: "19 retained",
      players: [
        "Shreyas Iyer", "Hardik Pandya (T)", "Yuzvendra Chahal", "Prabhsimran Singh",
        "Priyansh Arya", "Shashank Singh", "Marco Jansen*", "Marcus Stoinis*",
        "Azmatullah Omarzai*", "Cooper Connolly*", "Harpreet Brar", "Suryansh Shedge",
        "Vyshak Vijaykumar", "Yash Thakur", "Ben Dwarshuis*", "Xavier Bartlett*"
      ],
      releasedNote: "Hardik Pandya traded in to pair with Shreyas Iyer and Yuzvendra Chahal."
    },
    RR: {
      name: "Rajasthan Royals",
      purse: "₹14.15 Cr",
      count: "19 retained",
      players: [
        "Yashasvi Jaiswal", "Vaibhav Sooryavanshi", "Ravindra Jadeja", "Dhruv Jurel",
        "Riyan Parag", "Mohammed Shami (T)", "Manimaran Siddharth (T)", "Jofra Archer*",
        "Ravi Bishnoi", "Sandeep Sharma", "Donovan Ferreira*", "Dasun Shanaka*",
        "Lhuan-dre Pretorius*", "Nandre Burger*", "Shubham Shubham", "Sushant Mishra"
      ],
      releasedNote: "Retained 2026 run-leader Vaibhav Sooryavanshi and Yashasvi Jaiswal; added Mohammed Shami via trade."
    }
  },
  auction: {
    date: "16 Dec, 2026 • 11:00 AM IST • Goa",
    poolSummary: "282 shortlisted players (208 Indian, 74 overseas; 76 capped, 206 uncapped) competing for 66 slots (25 overseas).",
    purses: [
      ["Lucknow Super Giants (LSG)", "₹47.45 Cr"],
      ["Kolkata Knight Riders (KKR)", "₹41.65 Cr"],
      ["Sunrisers Hyderabad (SRH)", "₹40.15 Cr"],
      ["Delhi Capitals (DC)", "₹39.50 Cr"],
      ["Mumbai Indians (MI)", "₹30.25 Cr"],
      ["Chennai Super Kings (CSK)", "₹28.05 Cr"],
      ["Punjab Kings (PBKS)", "₹18.60 Cr"],
      ["Rajasthan Royals (RR)", "₹14.15 Cr"],
      ["Royal Challengers Bengaluru (RCB)", "₹14.15 Cr"],
      ["Gujarat Titans (GT)", "₹8.75 Cr"]
    ]
  },
  analysis: [
    {
      title: "Purse vs. Slot Strategy Heading to Goa",
      rows: [
        ["Big-Spender Leverage", "LSG (₹47.45 Cr), KKR (₹41.65 Cr) & SRH (₹40.15 Cr)"],
        ["Tightest Cap Management", "GT (₹8.75 Cr) with 22 retained players"],
        ["Overseas Quota Focus", "25 overseas slots across 10 franchises"]
      ]
    },
    {
      title: "Key Tactical Shifts",
      rows: [
        ["Top-Order Firepower", "Vaibhav Sooryavanshi (776 in 2026) & Abhishek Sharma"],
        ["Pace & Death Bowling", "Rabada, Bumrah, Bhuvneshwar & Shami reshuffles"],
        ["High-Scoring Trend", "265 chase record underlines 200+ par scores"]
      ]
    }
  ]
};

function setIplHubTab(tab) {
  activeIplHubTab = tab;
  renderIplProHub();
}

function setIplSquad(code) {
  selectedIplSquadCode = code;
  renderIplProHub();
}

function renderIplProHub() {
  const anchor = document.getElementById("ipl-teams-news-hub") || document.getElementById("nrr-sim-card");
  if (!anchor) return;

  let hub = document.getElementById("ipl-pro-hub");
  if (!hub) {
    hub = document.createElement("div");
    hub.id = "ipl-pro-hub";
    hub.className = "ipl-pro-hub";
    anchor.insertAdjacentElement("afterend", hub);
  }

  const tabs = [
    { id: "records", label: "Records" },
    { id: "stats", label: "Stats" },
    { id: "squads", label: "Squads" },
    { id: "auction", label: "Auction" },
    { id: "analysis", label: "Analysis" }
  ];

  const tabsHtml = `
    <div class="ipl-pro-tabs">
      ${tabs
        .map(
          (t) => `
          <button
            type="button"
            class="filter-btn ${activeIplHubTab === t.id ? "active" : ""}"
            onclick="setIplHubTab('${t.id}')"
          >
            ${escapeHtml(t.label)}
          </button>
        `
        )
        .join("")}
    </div>
  `;

  let bodyHtml = "";

  if (activeIplHubTab === "records" || activeIplHubTab === "stats") {
    const boxes = IPL_HUB_DATA[activeIplHubTab];
    bodyHtml = `
      <div class="ipl-pro-grid">
        ${boxes
          .map(
            (b) => `
            <div class="ipl-pro-box">
              <h4>${escapeHtml(b.title)}</h4>
              ${b.rows
                .map(
                  ([k, v]) => `
                  <div class="ipl-stat-line">
                    <span>${escapeHtml(k)}</span>
                    <strong>${escapeHtml(v)}</strong>
                  </div>
                `
                )
                .join("")}
            </div>
          `
          )
          .join("")}
      </div>
    `;
  } else if (activeIplHubTab === "squads") {
    const codes = Object.keys(IPL_HUB_DATA.squads);
    const sq = IPL_HUB_DATA.squads[selectedIplSquadCode] || IPL_HUB_DATA.squads.SRH;
    bodyHtml = `
      <div class="filter-row">
        ${codes
          .map(
            (c) => `
            <button
              type="button"
              class="quick-pill ${selectedIplSquadCode === c ? "active" : ""}"
              onclick="setIplSquad('${c}')"
            >
              ${escapeHtml(c)}
            </button>
          `
          )
          .join("")}
      </div>
      <div class="ipl-pro-box">
        <div class="compare-header-row">
          <h4 style="margin:0;">${escapeHtml(sq.name)} (${escapeHtml(sq.count)})</h4>
          <strong style="color:var(--accent-2);font-size:12px;">Purse: ${escapeHtml(sq.purse)}</strong>
        </div>
        <div class="muted-text" style="margin-top:6px;">${escapeHtml(sq.releasedNote)}</div>
        <div class="ipl-squad-pills">
          ${sq.players
            .map((pl) => {
              const isTrade = pl.includes("(T)");
              return `<span class="ipl-roster-tag ${isTrade ? "trade" : ""}">${escapeHtml(pl)}</span>`;
            })
            .join("")}
        </div>
      </div>
    `;
  } else if (activeIplHubTab === "auction") {
    bodyHtml = `
      <div class="ipl-pro-grid">
        <div class="ipl-pro-box">
          <h4>IPL 2027 Auction Overview</h4>
          <div class="ipl-stat-line"><span>Date &amp; Venue</span><strong>${escapeHtml(IPL_HUB_DATA.auction.date)}</strong></div>
          <div class="muted-text" style="margin-top:8px;">${escapeHtml(IPL_HUB_DATA.auction.poolSummary)}</div>
        </div>
        <div class="ipl-pro-box">
          <h4>Remaining Purse by Franchise</h4>
          ${IPL_HUB_DATA.auction.purses
            .map(
              ([team, purse]) => `
              <div class="ipl-stat-line">
                <span>${escapeHtml(team)}</span>
                <strong>${escapeHtml(purse)}</strong>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
    `;
  } else if (activeIplHubTab === "analysis") {
    bodyHtml = `
      <div class="ipl-pro-grid">
        ${IPL_HUB_DATA.analysis
          .map(
            (b) => `
            <div class="ipl-pro-box">
              <h4>${escapeHtml(b.title)}</h4>
              ${b.rows
                .map(
                  ([k, v]) => `
                  <div class="ipl-stat-line">
                    <span>${escapeHtml(k)}</span>
                    <strong>${escapeHtml(v)}</strong>
                  </div>
                `
                )
                .join("")}
            </div>
          `
          )
          .join("")}
      </div>
    `;
  }

  hub.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:14px;color:var(--accent);">IPL Records, Stats, Squads, Auction &amp; Analysis</strong>
      <span class="muted-text" style="font-size:11px;">0 API Hits</span>
    </div>
    ${tabsHtml}
    ${bodyHtml}
  `;
}

const _iplProOrigRenderSecondary = typeof renderSecondarySections === "function" ? renderSecondarySections : null;
if (_iplProOrigRenderSecondary) {
  renderSecondarySections = function () {
    _iplProOrigRenderSecondary();
    renderIplProHub();
  };
}

renderIplProHub();
// =========================================================
// DEDICATED IPL TAB VIEW MOUNT & NAVIGATION SYNC (0 HITS)
// =========================================================

function mountIplTabContent() {
  const mount = document.getElementById("ipl-view-mount");
  if (!mount) return;

  if (typeof renderIplTeamsAndNewsHub === "function") {
    renderIplTeamsAndNewsHub();
  }
  if (typeof renderIplProHub === "function") {
    renderIplProHub();
  }

  const teamsHub = document.getElementById("ipl-teams-news-hub");
  const proHub = document.getElementById("ipl-pro-hub");

  if (teamsHub && teamsHub.parentElement !== mount) {
    mount.appendChild(teamsHub);
  }
  if (proHub && proHub.parentElement !== mount) {
    mount.appendChild(proHub);
  }
}

const _iplTabOrigSwitchSection = typeof switchSection === "function" ? switchSection : null;
if (_iplTabOrigSwitchSection) {
  switchSection = function (sectionId) {
    _iplTabOrigSwitchSection(sectionId);
    if (sectionId === "ipl-view") {
      mountIplTabContent();
    }
  };
}

const _iplTabOrigInitMobile = typeof initMobileBottomNav === "function" ? initMobileBottomNav : null;
if (_iplTabOrigInitMobile) {
  initMobileBottomNav = function () {
    _iplTabOrigInitMobile();
    const navEl = document.getElementById("mobile-bottom-nav");
    if (navEl && !navEl.querySelector("[data-section='ipl-view']")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mobile-nav-btn";
      btn.setAttribute("data-section", "ipl-view");
      btn.setAttribute("onclick", "switchSection('ipl-view')");
      btn.innerHTML = `<span>IPL</span>`;
      navEl.appendChild(btn);
    }
  };
}

const _iplTabOrigRenderSecondary = typeof renderSecondarySections === "function" ? renderSecondarySections : null;
if (_iplTabOrigRenderSecondary) {
  renderSecondarySections = function () {
    _iplTabOrigRenderSecondary();
    mountIplTabContent();
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initMobileBottomNav();
    mountIplTabContent();
  });
} else {
  initMobileBottomNav();
  mountIplTabContent();
}
// =========================================================
// BUILT-IN POST NEWS FORM IN IPL HUB (LOCALSTORAGE, 0 HITS)
// =========================================================

const CUSTOM_NEWS_STORAGE_KEY = "creaseline_custom_news";

function loadCustomNewsPosts() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_NEWS_STORAGE_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveCustomNewsPosts(list) {
  try {
    localStorage.setItem(CUSTOM_NEWS_STORAGE_KEY, JSON.stringify(list.slice(0, 25)));
  } catch {
    // Ignore storage quota errors
  }
}

function publishNewsFromForm() {
  const tagInput = document.getElementById("news-tag-input");
  const headlineInput = document.getElementById("news-headline-input");
  const summaryInput = document.getElementById("news-summary-input");

  const headline = String(headlineInput?.value || "").trim();
  const summary = String(summaryInput?.value || "").trim();
  const tag = String(tagInput?.value || "").trim() || "GAUTAM GAMBHIR";

  if (!headline) {
    if (headlineInput) headlineInput.focus();
    return;
  }

  const newPost = {
    id: `post-${Date.now()}`,
    date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    tag: tag.toUpperCase(),
    headline,
    summary: summary || "Published directly in CreaseLine IPL Hub.",
    isCustom: true
  };

  const currentCustom = loadCustomNewsPosts();
  currentCustom.unshift(newPost);
  saveCustomNewsPosts(currentCustom);

  if (headlineInput) headlineInput.value = "";
  if (summaryInput) summaryInput.value = "";

  if (typeof renderIplTeamsAndNewsHub === "function") {
    renderIplTeamsAndNewsHub();
  }
  if (typeof mountIplTabContent === "function") {
    mountIplTabContent();
  }
}

function deleteCustomNewsPost(postId) {
  const updated = loadCustomNewsPosts().filter((item) => item.id !== postId);
  saveCustomNewsPosts(updated);

  if (typeof renderIplTeamsAndNewsHub === "function") {
    renderIplTeamsAndNewsHub();
  }
  if (typeof mountIplTabContent === "function") {
    mountIplTabContent();
  }
}

const _composerOrigRenderNewsHub = typeof renderIplTeamsAndNewsHub === "function" ? renderIplTeamsAndNewsHub : null;
if (_composerOrigRenderNewsHub) {
  renderIplTeamsAndNewsHub = function () {
    _composerOrigRenderNewsHub();

    const hub = document.getElementById("ipl-teams-news-hub");
    const newsList = hub?.querySelector(".ipl-news-list");
    if (!hub || !newsList) return;

    const customPosts = loadCustomNewsPosts();
    const baseItems = typeof LATEST_IPL_NEWS !== "undefined" && Array.isArray(LATEST_IPL_NEWS) ? LATEST_IPL_NEWS : [];

    let composer = document.getElementById("ipl-news-composer");
    if (!composer) {
      composer = document.createElement("div");
      composer.id = "ipl-news-composer";
      composer.className = "news-composer-box";
      newsList.parentNode.insertBefore(composer, newsList);
    }

    composer.innerHTML = `
      <strong style="font-size:12px;color:var(--accent);">Post News Directly</strong>
      <div class="news-composer-grid">
        <input
          id="news-tag-input"
          class="news-composer-input"
          type="text"
          value="GAUTAM GAMBHIR"
          placeholder="Tag (e.g. GAUTAM GAMBHIR, IPL 2027)"
        />
        <input
          id="news-headline-input"
          class="news-composer-input"
          type="text"
          placeholder="Write news headline (e.g. Gautam Gambhir on squad roles)..."
          onkeydown="if(event.key==='Enter'){event.preventDefault();publishNewsFromForm();}"
        />
      </div>
      <textarea
        id="news-summary-input"
        class="news-composer-textarea"
        placeholder="Write your news summary or tactical notes..."
      ></textarea>
      <div class="news-composer-actions">
        <span class="muted-text">Saved in browser localStorage • 0 API Hits</span>
        <button type="button" class="match-pill active" onclick="publishNewsFromForm()">Publish News</button>
      </div>
    `;

    const combined = [
      ...customPosts,
      ...baseItems.filter((b) => !customPosts.some((c) => c.headline === b.headline))
    ];

    newsList.innerHTML = combined
      .map(
        (item) => `
        <div class="ipl-news-item">
          <div class="news-item-top">
            <span class="ipl-news-meta">${escapeHtml(item.tag)} • ${escapeHtml(item.date)}</span>
            ${
              item.isCustom && item.id
                ? `<button type="button" class="compare-swap-btn" onclick="deleteCustomNewsPost('${escapeHtml(item.id)}')">Delete</button>`
                : ""
            }
          </div>
          <div style="font-weight:700;margin-bottom:3px;">${escapeHtml(item.headline)}</div>
          <div class="muted-text">${escapeHtml(item.summary)}</div>
        </div>
      `
      )
      .join("");
  };
}

if (document.getElementById("ipl-teams-news-hub") || document.getElementById("nrr-sim-card")) {
  renderIplTeamsAndNewsHub();
  if (typeof mountIplTabContent === "function") {
    mountIplTabContent();
  }
}
// =========================================================
// DECEMBER 2026 SMAT FINAL & INDIA VS SRI LANKA SQUADS (0 HITS)
// =========================================================

const DEC_2026_FEATURED_MATCHES = [
  {
    id: "smat-final-bar-and-2026-12-06",
    series: "Syed Mushtaq Ali Trophy Elite Final, 2026–27",
    venue: "Vidarbha Cricket Association Stadium, Jamtha, Nagpur",
    date: "06 Dec, 2026 • 4:30 PM IST",
    status: "UPCOMING",
    format: "T20",
    teamA: { code: "BAR", name: "Baroda", score: "Yet to bat", overs: "0" },
    teamB: { code: "AND", name: "Andhra", score: "Yet to bat", overs: "0" },
    targetLine: "Final starts Dec 6, 2026 at 4:30 PM IST • Baroda vs Andhra",
    crr: "—",
    rrr: "—",
    batters: [
      { name: "Jitesh Sharma (BAR)", r: 0, b: 0, f4: 0, s6: 0, sr: "—" },
      { name: "Shaik Rasheed (AND)", r: 0, b: 0, f4: 0, s6: 0, sr: "—" }
    ],
    bowlers: [
      { name: "Nitish Kumar Reddy (AND)", o: 0, m: 0, r: 0, w: 0, eco: "—" }
    ],
    oversAxis: Array.from({ length: 20 }, (_, i) => i + 1),
    teamAWorm: Array(20).fill(null),
    teamBWorm: Array(20).fill(null),
    recentBalls: [],
    commentary: [
      { over: "FINAL PREVIEW", text: "Andhra topped Super League Group B (12 pts) to reach their maiden domestic final; Baroda topped Group A (12 pts) for their sixth SMAT final." }
    ],
    highlights: [
      { tag: "SMAT FINAL", caption: "Baroda vs Andhra at VCA Stadium, Jamtha on Dec 6 (4:30 PM IST)." },
      { tag: "KEY FORM", caption: "Jitesh Sharma hit a 17-ball 50 in the semis; Nitish Kumar Reddy & Shaik Rasheed powered Andhra's 205 chase." }
    ],
    innings: []
  },
  {
    id: "ind-sl-1st-odi-2026-12-13",
    series: "Sri Lanka Tour of India 2026 — 1st ODI",
    venue: "ACA-VDCA Cricket Stadium, Visakhapatnam",
    date: "13 Dec, 2026",
    status: "UPCOMING",
    format: "ODI",
    teamA: { code: "IND", name: "India", score: "Squad Ready", overs: "0" },
    teamB: { code: "SL", name: "Sri Lanka", score: "Squad Ready", overs: "0" },
    targetLine: "1st of 3 ODIs • Shubman Gill (C) vs Kusal Mendis (C)",
    crr: "—",
    rrr: "—",
    batters: [],
    bowlers: [],
    oversAxis: Array.from({ length: 50 }, (_, i) => i + 1),
    teamAWorm: Array(50).fill(null),
    teamBWorm: Array(50).fill(null),
    recentBalls: [],
    commentary: [
      { over: "SERIES OPENER", text: "Jasprit Bumrah, Ravindra Jadeja, and Washington Sundar return to India's ODI squad for the Visakhapatnam opener." }
    ],
    highlights: [
      { tag: "1ST ODI", caption: "Visakhapatnam (Dec 13), followed by Bengaluru (Dec 16) and Ahmedabad (Dec 19)." }
    ],
    innings: []
  },
  {
    id: "ind-sl-1st-t20i-2026-12-22",
    series: "Sri Lanka Tour of India 2026 — 1st T20I",
    venue: "Niranjan Shah Stadium, Rajkot",
    date: "22 Dec, 2026",
    status: "UPCOMING",
    format: "T20",
    teamA: { code: "IND", name: "India", score: "Squad Ready", overs: "0" },
    teamB: { code: "SL", name: "Sri Lanka", score: "Squad Ready", overs: "0" },
    targetLine: "1st of 3 T20Is • Shreyas Iyer (C) vs Kusal Mendis (C)",
    crr: "—",
    rrr: "—",
    batters: [],
    bowlers: [],
    oversAxis: Array.from({ length: 20 }, (_, i) => i + 1),
    teamAWorm: Array(20).fill(null),
    teamBWorm: Array(20).fill(null),
    recentBalls: [],
    commentary: [
      { over: "T20I SERIES", text: "Shreyas Iyer captains India's T20I squad with Tilak Varma as vice-captain; Vaibhav Sooryavanshi and Abhishek Sharma headline the top order." }
    ],
    highlights: [
      { tag: "1ST T20I", caption: "Rajkot (Dec 22), followed by Cuttack (Dec 24) and Pune (Dec 27)." }
    ],
    innings: []
  }
];

const DEC_2026_SERIES_SQUADS = {
  ind_odi: {
    title: "India ODI Squad (vs SL • Dec 13–19, 2026)",
    meta: "Captain: Shubman Gill • Vice-Captain: KL Rahul (WK)",
    players: [
      "Shubman Gill (C)", "Rohit Sharma", "Virat Kohli", "Shreyas Iyer",
      "KL Rahul (VC & WK)", "Ishan Kishan (WK)", "Ruturaj Gaikwad",
      "Washington Sundar", "Ravindra Jadeja", "Nitish Kumar Reddy",
      "Kuldeep Yadav", "Jasprit Bumrah", "Arshdeep Singh", "Gurnoor Brar", "Mohammed Siraj"
    ]
  },
  ind_t20i: {
    title: "India T20I Squad (vs SL • Dec 22–27, 2026)",
    meta: "Captain: Shreyas Iyer • Vice-Captain: Tilak Varma",
    players: [
      "Abhishek Sharma", "Vaibhav Sooryavanshi", "Tilak Varma (VC)", "Shreyas Iyer (C)",
      "Axar Patel", "Shahbaz Ahmed", "Naman Dhir", "Shivam Dube",
      "Ishan Kishan (WK)", "Prabhsimran Singh (WK)", "Varun Chakaravarthy",
      "Arshdeep Singh", "Prince Yadav", "Mohammed Siraj", "Gurnoor Brar"
    ]
  },
  sl_odi: {
    title: "Sri Lanka ODI Squad (Tour of India • Dec 2026)",
    meta: "Captain: Kusal Mendis",
    players: [
      "Pathum Nissanka", "Avishka Fernando", "Kusal Mendis (C)", "Pavan Rathnayake",
      "Kamindu Mendis", "Janith Liyanage", "Sonal Dinusha", "Dasun Shanaka",
      "Wanindu Hasaranga", "Dunith Wellalage", "Maheesh Theekshana",
      "Dushmantha Chameera", "Asitha Fernando", "Dilshan Madushanka", "Eshan Malinga"
    ]
  },
  sl_t20i: {
    title: "Sri Lanka T20I Squad (Tour of India • Dec 2026)",
    meta: "Captain: Kusal Mendis",
    players: [
      "Pathum Nissanka", "Sineth Jayawardena", "Lahiru Udara", "Kusal Mendis (C)",
      "Kamindu Mendis", "Chamindu Wickramasinghe", "Dasun Shanaka", "Janith Liyanage",
      "Vijayakanth Viyaskanth", "Tharindu Rathnayake", "Maheesh Theekshana",
      "Dushmantha Chameera", "Binura Fernando", "Nuwan Thushara", "Eshan Malinga"
    ]
  },
  smat_final: {
    title: "SMAT 2026–27 Final: Baroda vs Andhra (Dec 6 • 4:30 PM IST)",
    meta: "Venue: VCA Stadium, Jamtha, Nagpur • Key Stars",
    players: [
      "Nitish Kumar Reddy (AND)", "Shaik Rasheed (AND)", "Ashwin Hebbar (AND)",
      "Jitesh Sharma (BAR)", "Krunal Pandya (BAR)", "Hardik Pandya (BAR)"
    ]
  }
};

let activeSeriesSquadTab = "ind_odi";

[...DEC_2026_FEATURED_MATCHES].reverse().forEach((item) => {
  if (!SAMPLE_MATCHES.some((m) => m.id === item.id)) {
    SAMPLE_MATCHES.unshift(item);
  }
});

if (typeof DEFAULT_WATCHLIST_TEAMS !== "undefined") {
  ["BAR", "AND", "SL"].forEach((code) => {
    if (!DEFAULT_WATCHLIST_TEAMS.includes(code)) {
      DEFAULT_WATCHLIST_TEAMS.push(code);
    }
  });
}

if (SAMPLE_MATCHES[0]) {
  selectedMatchId = SAMPLE_MATCHES[0].id;
}

function setSeriesSquadTab(key) {
  activeSeriesSquadTab = key;
  renderDec2026SquadsHub();
}

function loadSquadTopElevenIntoXi(key) {
  const squad = DEC_2026_SERIES_SQUADS[key];
  if (!squad || typeof playingXiState === "undefined") return;

  const cleanNames = squad.players
    .slice(0, 11)
    .map((n) => n.replace(/\s*\([^)]*\)\s*/g, "").trim());

  playingXiState.squadName = squad.title;
  playingXiState.players = cleanNames;
  playingXiState.captain = cleanNames[0] || "";
  playingXiState.viceCaptain = cleanNames[1] || "";

  if (typeof savePlayingXiState === "function") savePlayingXiState();
  if (typeof renderPlayingXiBuilder === "function") renderPlayingXiBuilder();
  if (typeof switchSection === "function") switchSection("players-view");
}

function renderDec2026SquadsHub() {
  const anchor = document.getElementById("match-notes-studio-card") || document.getElementById("compare-section-card");
  if (!anchor) return;

  let card = document.getElementById("dec-2026-squads-hub");
  if (!card) {
    card = document.createElement("div");
    card.id = "dec-2026-squads-hub";
    card.className = "studio-card";
    anchor.insertAdjacentElement("afterend", card);
  }

  const tabs = [
    { key: "ind_odi", label: "IND ODI Squad" },
    { key: "ind_t20i", label: "IND T20I Squad" },
    { key: "sl_odi", label: "SL ODI Squad" },
    { key: "sl_t20i", label: "SL T20I Squad" },
    { key: "smat_final", label: "SMAT Final (BAR vs AND)" }
  ];

  const current = DEC_2026_SERIES_SQUADS[activeSeriesSquadTab] || DEC_2026_SERIES_SQUADS.ind_odi;

  card.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">December 2026 Official Squads &amp; SMAT Final Hub</strong>
      <div class="compare-header-actions">
        <span class="muted-text" style="font-size:11px;">0 API Hits</span>
        <button type="button" class="compare-swap-btn" onclick="loadSquadTopElevenIntoXi('${escapeHtml(activeSeriesSquadTab)}')">
          Load Top XI →
        </button>
      </div>
    </div>

    <div class="filter-row" style="margin-top:10px;">
      ${tabs
        .map(
          (t) => `
          <button
            type="button"
            class="filter-btn ${activeSeriesSquadTab === t.key ? "active" : ""}"
            onclick="setSeriesSquadTab('${t.key}')"
          >
            ${escapeHtml(t.label)}
          </button>
        `
        )
        .join("")}
    </div>

    <div style="font-weight:700;font-size:13px;">${escapeHtml(current.title)}</div>
    <div class="muted-text" style="margin-bottom:8px;">${escapeHtml(current.meta)}</div>
    <div class="ipl-squad-pills">
      ${current.players
        .map((pl) => `<span class="ipl-roster-tag">${escapeHtml(pl)}</span>`)
        .join("")}
    </div>
  `;
}

const _dec2026OrigRenderBroadcast = typeof renderBroadcastMatch === "function" ? renderBroadcastMatch : null;
if (_dec2026OrigRenderBroadcast) {
  renderBroadcastMatch = function () {
    _dec2026OrigRenderBroadcast();
    renderDec2026SquadsHub();
  };
}

renderBroadcastMatch();
renderSecondarySections();
// =========================================================
// JSON EXPORT & IMPORT BACKUP FOR CREASELINE DATA (0 HITS)
// =========================================================

const CREASELINE_BACKUP_KEYS = [
  "creaseline_match_notes",
  "creaseline_playing_xi",
  "creaseline_custom_news",
  "creaseline_pinned_teams",
  "creaseline_theme"
];

function buildCreaseLineBackupPayload() {
  const payload = {
    app: "CreaseLine.",
    exportedAt: new Date().toISOString(),
    data: {}
  };

  CREASELINE_BACKUP_KEYS.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          payload.data[key] = JSON.parse(raw);
        } catch {
          payload.data[key] = raw;
        }
      }
    } catch {
      // Ignore storage access errors
    }
  });

  return payload;
}

function exportCreaseLineJsonBackup() {
  const payload = buildCreaseLineBackupPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement("a");
  link.href = url;
  link.download = `creaseline-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  const statusEl = document.getElementById("backup-status-msg");
  if (statusEl) {
    statusEl.textContent = `Exported creaseline-backup-${stamp}.json`;
  }
}

function triggerCreaseLineJsonImport() {
  const input = document.getElementById("creaseline-import-file");
  if (input) input.click();
}

function handleCreaseLineJsonFile(event) {
  const file = event?.target?.files?.[0];
  const statusEl = document.getElementById("backup-status-msg");
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const bucket = parsed?.data && typeof parsed.data === "object" ? parsed.data : parsed;
      let restoredCount = 0;

      CREASELINE_BACKUP_KEYS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(bucket, key) && bucket[key] !== undefined) {
          const serialized =
            typeof bucket[key] === "string" ? bucket[key] : JSON.stringify(bucket[key]);
          localStorage.setItem(key, serialized);
          restoredCount++;
        }
      });

      if (typeof playingXiState !== "undefined" && typeof loadPlayingXiState === "function") {
        playingXiState = loadPlayingXiState();
      }
      if (typeof pinnedTeams !== "undefined") {
        try {
          const savedPins = JSON.parse(localStorage.getItem("creaseline_pinned_teams") || "null");
          if (Array.isArray(savedPins)) pinnedTeams = savedPins;
        } catch {
          // Ignore
        }
      }
      if (typeof applyCreaseLineTheme === "function") {
        const savedTheme = localStorage.getItem("creaseline_theme");
        if (savedTheme) applyCreaseLineTheme(savedTheme);
      }

      if (typeof renderBroadcastMatch === "function") renderBroadcastMatch();
      if (typeof renderSecondarySections === "function") renderSecondarySections();
      if (typeof renderPlayingXiBuilder === "function") renderPlayingXiBuilder();
      if (typeof mountIplTabContent === "function") mountIplTabContent();

      if (statusEl) {
        statusEl.textContent = `Restored ${restoredCount} data sets from ${file.name}.`;
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = "Invalid JSON backup file. Please choose a valid CreaseLine backup.";
      }
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function renderCreaseLineBackupCard() {
  const footer = document.querySelector(".sidebar-footer");
  const mainContent = document.querySelector(".content-wrap");
  const targetParent = footer || mainContent;
  if (!targetParent) return;

  let card = document.getElementById("creaseline-backup-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "creaseline-backup-card";
    card.className = "studio-card";
    card.style.marginTop = "12px";
    targetParent.appendChild(card);
  }

  card.innerHTML = `
    <strong style="font-size:12px;color:var(--accent);display:block;margin-bottom:6px;">JSON Backup &amp; Restore</strong>
    <div class="muted-text" style="margin-bottom:8px;">Notes, Playing XI, Custom News &amp; Watchlist</div>
    <div class="compare-header-actions">
      <button type="button" class="compare-swap-btn" onclick="exportCreaseLineJsonBackup()">Export JSON</button>
      <button type="button" class="compare-swap-btn" onclick="triggerCreaseLineJsonImport()">Import JSON</button>
    </div>
    <input
      id="creaseline-import-file"
      type="file"
      accept=".json,application/json"
      style="display:none;"
      onchange="handleCreaseLineJsonFile(event)"
    />
    <div id="backup-status-msg" class="muted-text" style="margin-top:8px;">0 API Hits • Local JSON</div>
  `;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", renderCreaseLineBackupCard);
} else {
  renderCreaseLineBackupCard();
}
// =========================================================
// CLEAN BROADCAST MODE — DISABLE ALL SIMULATORS (0 HITS)
// =========================================================

function removeAllSimulatorWidgets() {
  [
    "sim-widget-card",
    "ball-log-studio-card",
    "super-over-sim-card",
    "nrr-sim-card"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });
}

renderChaseSimulator = function () {
  removeAllSimulatorWidgets();
};

renderBallLogBuilder = function () {
  removeAllSimulatorWidgets();
};

if (typeof renderSuperOverSimulator === "function") {
  renderSuperOverSimulator = function () {
    removeAllSimulatorWidgets();
  };
}

if (typeof renderPointsWhatIfSimulator === "function") {
  renderPointsWhatIfSimulator = function () {
    const tbody = document.getElementById("standings-body");
    if (tbody && typeof simStandingsData !== "undefined") {
      tbody.innerHTML = simStandingsData
        .map(
          (t, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(t.team)}</strong></td>
            <td>${t.p}</td>
            <td>${t.w}</td>
            <td>${t.l}</td>
            <td>${t.nrr >= 0 ? `+${t.nrr.toFixed(3)}` : t.nrr.toFixed(3)}</td>
            <td><strong>${t.pts}</strong></td>
          </tr>
        `
        )
        .join("");
    }
    removeAllSimulatorWidgets();
  };
}

if (typeof renderUpcomingMatchdayStrip === "function") {
  renderUpcomingMatchdayStrip = function () {
    const anchor = document.getElementById("match-selector-bar");
    if (!anchor || typeof UPCOMING_DEC_FIXTURES === "undefined") return;

    let strip = document.getElementById("upcoming-matchday-strip");
    if (!strip) {
      strip = document.createElement("div");
      strip.id = "upcoming-matchday-strip";
      strip.className = "studio-card";
      strip.style.marginTop = "0";
      anchor.insertAdjacentElement("afterend", strip);
    }

    strip.innerHTML = `
      <div class="compare-header-row">
        <strong style="font-size:12px;color:var(--accent);">Upcoming Fixtures (Dec 6–7, 2026)</strong>
        <span class="muted-text" style="font-size:11px;">Tap fixture to view match center • 0 API Hits</span>
      </div>
      <div class="cards-grid" style="margin-top:10px;">
        ${UPCOMING_DEC_FIXTURES.map(
          (f) => `
          <div class="match-card" style="padding:10px 12px;" onclick="if(typeof selectMatch==='function'){selectMatch('${escapeHtml(f.id)}');}">
            <div class="muted-text">${escapeHtml(f.date)} • ${escapeHtml(f.league)}</div>
            <div style="font-weight:700;font-size:13px;margin-top:4px;">${escapeHtml(f.teams)}</div>
            <div class="muted-text" style="margin-top:2px;">${escapeHtml(f.venue)}</div>
          </div>
        `
        ).join("")}
      </div>
    `;
  };
}

removeAllSimulatorWidgets();
if (typeof renderBroadcastMatch === "function") renderBroadcastMatch();
if (typeof renderSecondarySections === "function") renderSecondarySections();
if (typeof renderUpcomingMatchdayStrip === "function") renderUpcomingMatchdayStrip();
// =========================================================
// ICC TEST, ODI & T20I RANKINGS + TEAM HEAD-TO-HEAD (0 HITS)
// =========================================================

let activeIccFormat = "T20I";
let activeIccCategory = "TEAMS";
let selectedH2hMatchupKey = "IND_SL";

const ICC_RANKINGS_DATA = {
  TEST: {
    TEAMS: [
      { rank: 1, name: "Australia", rating: 126, points: "3,654" },
      { rank: 2, name: "South Africa", rating: 115, points: "2,990" },
      { rank: 3, name: "India", rating: 112, points: "3,472" },
      { rank: 4, name: "England", rating: 108, points: "3,888" },
      { rank: 5, name: "New Zealand", rating: 98, points: "2,646" },
      { rank: 6, name: "Sri Lanka", rating: 89, points: "2,225" }
    ],
    BATTERS: [
      { rank: 1, name: "Joe Root (ENG)", rating: 895, points: "Test Batter" },
      { rank: 2, name: "Harry Brook (ENG)", rating: 854, points: "Test Batter" },
      { rank: 3, name: "Kane Williamson (NZ)", rating: 842, points: "Test Batter" },
      { rank: 4, name: "Yashasvi Jaiswal (IND)", rating: 825, points: "Test Batter" },
      { rank: 5, name: "Travis Head (AUS)", rating: 798, points: "Test Batter" }
    ],
    BOWLERS: [
      { rank: 1, name: "Jasprit Bumrah (IND)", rating: 904, points: "Test Bowler" },
      { rank: 2, name: "Kagiso Rabada (SA)", rating: 862, points: "Test Bowler" },
      { rank: 3, name: "Josh Hazlewood (AUS)", rating: 847, points: "Test Bowler" },
      { rank: 4, name: "Pat Cummins (AUS)", rating: 836, points: "Test Bowler" },
      { rank: 5, name: "Ravindra Jadeja (IND)", rating: 812, points: "Test Bowler" }
    ]
  },
  ODI: {
    TEAMS: [
      { rank: 1, name: "India", rating: 122, points: "4,392" },
      { rank: 2, name: "Australia", rating: 114, points: "3,762" },
      { rank: 3, name: "South Africa", rating: 109, points: "3,379" },
      { rank: 4, name: "New Zealand", rating: 105, points: "3,255" },
      { rank: 5, name: "Sri Lanka", rating: 99, points: "3,168" },
      { rank: 6, name: "England", rating: 95, points: "2,945" }
    ],
    BATTERS: [
      { rank: 1, name: "Shubman Gill (IND)", rating: 816, points: "ODI Batter" },
      { rank: 2, name: "Rohit Sharma (IND)", rating: 784, points: "ODI Batter" },
      { rank: 3, name: "Virat Kohli (IND)", rating: 772, points: "ODI Batter" },
      { rank: 4, name: "Heinrich Klaasen (SA)", rating: 758, points: "ODI Batter" },
      { rank: 5, name: "Pathum Nissanka (SL)", rating: 741, points: "ODI Batter" }
    ],
    BOWLERS: [
      { rank: 1, name: "Rashid Khan (AFG)", rating: 710, points: "ODI Bowler" },
      { rank: 2, name: "Maheesh Theekshana (SL)", rating: 689, points: "ODI Bowler" },
      { rank: 3, name: "Kuldeep Yadav (IND)", rating: 678, points: "ODI Bowler" },
      { rank: 4, name: "Keshav Maharaj (SA)", rating: 668, points: "ODI Bowler" },
      { rank: 5, name: "Jasprit Bumrah (IND)", rating: 660, points: "ODI Bowler" }
    ]
  },
  T20I: {
    TEAMS: [
      { rank: 1, name: "India", rating: 268, points: "11,256" },
      { rank: 2, name: "Australia", rating: 257, points: "9,509" },
      { rank: 3, name: "England", rating: 254, points: "9,652" },
      { rank: 4, name: "South Africa", rating: 250, points: "9,250" },
      { rank: 5, name: "New Zealand", rating: 247, points: "9,139" },
      { rank: 6, name: "Sri Lanka", rating: 236, points: "8,496" }
    ],
    BATTERS: [
      { rank: 1, name: "Abhishek Sharma (IND)", rating: 848, points: "T20I Batter" },
      { rank: 2, name: "Travis Head (AUS)", rating: 834, points: "T20I Batter" },
      { rank: 3, name: "Phil Salt (ENG)", rating: 812, points: "T20I Batter" },
      { rank: 4, name: "Tilak Varma (IND)", rating: 798, points: "T20I Batter" },
      { rank: 5, name: "Suryakumar Yadav (IND)", rating: 785, points: "T20I Batter" }
    ],
    BOWLERS: [
      { rank: 1, name: "Varun Chakaravarthy (IND)", rating: 732, points: "T20I Bowler" },
      { rank: 2, name: "Rashid Khan (AFG)", rating: 718, points: "T20I Bowler" },
      { rank: 3, name: "Arshdeep Singh (IND)", rating: 704, points: "T20I Bowler" },
      { rank: 4, name: "Wanindu Hasaranga (SL)", rating: 695, points: "T20I Bowler" },
      { rank: 5, name: "Adil Rashid (ENG)", rating: 688, points: "T20I Bowler" }
    ]
  }
};

const TEAM_H2H_ARCHIVE = {
  IND_SL: {
    label: "India vs Sri Lanka (White-Ball)",
    teamA: "IND",
    teamB: "SL",
    played: 202,
    winsA: 121,
    winsB: 68,
    noResult: 13,
    highestA: "414/7 (ODI)",
    highestB: "411/8 (ODI)",
    recentForm: ["IND", "IND", "SL", "IND", "IND"],
    note: "Previewing the Dec 13–27, 2026 3-ODI & 3-T20I tour across Visakhapatnam, Bengaluru, Ahmedabad, Rajkot, Cuttack & Pune."
  },
  IND_AUS: {
    label: "India vs Australia (All Formats)",
    teamA: "IND",
    teamB: "AUS",
    played: 298,
    winsA: 112,
    winsB: 145,
    noResult: 41,
    highestA: "705/7d (Test)",
    highestB: "674 (Test)",
    recentForm: ["IND", "AUS", "IND", "AUS", "IND"],
    note: "Tight white-ball parity balanced by Australia's historical home Test record."
  },
  IND_SA: {
    label: "India vs South Africa (White-Ball)",
    teamA: "IND",
    teamB: "SA",
    played: 125,
    winsA: 61,
    winsB: 60,
    noResult: 4,
    highestA: "401/3 (ODI)",
    highestB: "438/4 (ODI)",
    recentForm: ["IND", "IND", "SA", "IND", "IND"],
    note: "Razor-thin head-to-head margin highlighted by high-scoring T20I and ODI chases."
  },
  IND_ENG: {
    label: "India vs England (All Formats)",
    teamA: "IND",
    teamB: "ENG",
    played: 274,
    winsA: 113,
    winsB: 109,
    noResult: 52,
    highestA: "759/7d (Test)",
    highestB: "652 (Test)",
    recentForm: ["IND", "IND", "ENG", "IND", "IND"],
    note: "India hold a strong home advantage across Tests and bilateral white-ball series."
  },
  SRH_RCB: {
    label: "Sunrisers Hyderabad vs RCB (IPL)",
    teamA: "SRH",
    teamB: "RCB",
    played: 26,
    winsA: 14,
    winsB: 11,
    noResult: 1,
    highestA: "287/3 (IPL)",
    highestB: "262/7 (IPL)",
    recentForm: ["RCB", "SRH", "SRH", "RCB", "SRH"],
    note: "One of the IPL's highest-scoring rivalries, featuring SRH's all-time 287/3 total."
  }
};

function setIccFormat(fmt) {
  activeIccFormat = fmt;
  renderIccAndH2hHub();
}

function setIccCategory(cat) {
  activeIccCategory = cat;
  renderIccAndH2hHub();
}

function setH2hMatchup(key) {
  selectedH2hMatchupKey = key;
  renderIccAndH2hHub();
}

function swapH2hSides() {
  const item = TEAM_H2H_ARCHIVE[selectedH2hMatchupKey];
  if (!item) return;
  [item.teamA, item.teamB] = [item.teamB, item.teamA];
  [item.winsA, item.winsB] = [item.winsB, item.winsA];
  [item.highestA, item.highestB] = [item.highestB, item.highestA];
  renderIccAndH2hHub();
}

function renderIccAndH2hHub() {
  const standingsView = document.getElementById("standings-view");
  if (!standingsView) return;

  let wrapper = document.getElementById("icc-h2h-wrapper");
  if (!wrapper) {
    wrapper = document.createElement("div");
    wrapper.id = "icc-h2h-wrapper";
    wrapper.className = "icc-h2h-wrapper";
    standingsView.appendChild(wrapper);
  }

  const formatData = ICC_RANKINGS_DATA[activeIccFormat] || ICC_RANKINGS_DATA.T20I;
  const rows = formatData[activeIccCategory] || formatData.TEAMS;
  const h2h = TEAM_H2H_ARCHIVE[selectedH2hMatchupKey] || TEAM_H2H_ARCHIVE.IND_SL;

  wrapper.innerHTML = `
    <div class="icc-card">
      <div class="compare-header-row">
        <strong style="font-size:14px;color:var(--accent);">ICC Rankings (${escapeHtml(activeIccFormat)})</strong>
        <span class="muted-text" style="font-size:11px;">0 API Hits</span>
      </div>

      <div class="filter-row" style="margin-top:10px;">
        ${["TEST", "ODI", "T20I"]
          .map(
            (fmt) => `
            <button
              type="button"
              class="filter-btn ${activeIccFormat === fmt ? "active" : ""}"
              onclick="setIccFormat('${fmt}')"
            >
              ${fmt}
            </button>
          `
          )
          .join("")}
        ${[
          { key: "TEAMS", label: "Teams" },
          { key: "BATTERS", label: "Batters" },
          { key: "BOWLERS", label: "Bowlers" }
        ]
          .map(
            (cat) => `
            <button
              type="button"
              class="quick-pill ${activeIccCategory === cat.key ? "active" : ""}"
              onclick="setIccCategory('${cat.key}')"
            >
              ${cat.label}
            </button>
          `
          )
          .join("")}
      </div>

      <div class="table-wrap" style="margin-top:10px;">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${activeIccCategory === "TEAMS" ? "Team" : "Player"}</th>
              <th>Rating</th>
              <th>${activeIccCategory === "TEAMS" ? "Points" : "Role"}</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
                <tr>
                  <td><strong>${r.rank}</strong></td>
                  <td><strong>${escapeHtml(r.name)}</strong></td>
                  <td>${escapeHtml(r.rating)}</td>
                  <td class="muted-text">${escapeHtml(r.points)}</td>
                </tr>
              `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="h2h-card">
      <div class="compare-header-row">
        <strong style="font-size:14px;color:var(--accent);">Team Head-to-Head Archive</strong>
        <button type="button" class="compare-swap-btn" onclick="swapH2hSides()">Swap Sides</button>
      </div>

      <div class="h2h-selectors">
        <select
          class="compare-select"
          aria-label="Select Head-to-Head Rivalry"
          onchange="setH2hMatchup(this.value)"
          style="grid-column: 1 / -1;"
        >
          ${Object.entries(TEAM_H2H_ARCHIVE)
            .map(
              ([key, val]) => `
              <option value="${escapeHtml(key)}" ${selectedH2hMatchupKey === key ? "selected" : ""}>
                ${escapeHtml(val.label)}
              </option>
            `
            )
            .join("")}
        </select>
      </div>

      <div class="h2h-scoreboard">
        <div class="h2h-stat-pill">
          <div class="h2h-stat-num">${h2h.winsA}</div>
          <div class="h2h-stat-label">${escapeHtml(h2h.teamA)} Wins</div>
        </div>
        <div class="h2h-stat-pill">
          <div class="h2h-stat-num" style="color:var(--text);">${h2h.played}</div>
          <div class="h2h-stat-label">Played (${h2h.noResult} NR/Draw)</div>
        </div>
        <div class="h2h-stat-pill">
          <div class="h2h-stat-num" style="color:var(--accent-2);">${h2h.winsB}</div>
          <div class="h2h-stat-label">${escapeHtml(h2h.teamB)} Wins</div>
        </div>
      </div>

      <div class="ipl-stat-line" style="margin-top:12px;">
        <span>Highest Total (${escapeHtml(h2h.teamA)})</span>
        <strong>${escapeHtml(h2h.highestA)}</strong>
      </div>
      <div class="ipl-stat-line">
        <span>Highest Total (${escapeHtml(h2h.teamB)})</span>
        <strong>${escapeHtml(h2h.highestB)}</strong>
      </div>

      <div style="margin-top:10px;">
        <div class="muted-text" style="font-size:11px;">Last 5 Results</div>
        <div class="h2h-form-strip">
          ${h2h.recentForm
            .map((winner) => {
              const cls = winner === h2h.teamA ? "win-a" : winner === h2h.teamB ? "win-b" : "";
              return `<span class="form-badge ${cls}">${escapeHtml(winner)} W</span>`;
            })
            .join("")}
        </div>
      </div>

      <div class="muted-text" style="margin-top:10px;">${escapeHtml(h2h.note)}</div>
    </div>
  `;
}

const _iccOrigRenderSecondary = typeof renderSecondarySections === "function" ? renderSecondarySections : null;
if (_iccOrigRenderSecondary) {
  renderSecondarySections = function () {
    _iccOrigRenderSecondary();
    renderIccAndH2hHub();
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", renderIccAndH2hHub);
} else {
  renderIccAndH2hHub();
}
// =========================================================
// FALL OF WICKETS & PARTNERSHIP BAR BREAKDOWN (0 HITS)
// =========================================================

function buildMatchPartnershipsAndFow(matchObj) {
  const batters = Array.isArray(matchObj?.batters) ? matchObj.batters : [];
  const worm = Array.isArray(matchObj?.teamAWorm)
    ? matchObj.teamAWorm.filter((v) => typeof v === "number" && !Number.isNaN(v))
    : [];

  if (batters.length >= 2) {
    const stands = [];
    const fow = [];
    let runningTotal = 0;

    for (let i = 0; i < batters.length - 1; i += 2) {
      const b1 = batters[i];
      const b2 = batters[i + 1];
      const r1 = Number(b1?.r || 0);
      const r2 = Number(b2?.r || 0);
      const balls = Math.max(1, Number(b1?.b || 0) + Number(b2?.b || 0));
      const standRuns = Math.max(4, r1 + r2);
      runningTotal += standRuns;

      stands.push({
        label: `${b1.name} & ${b2.name}`,
        runs: standRuns,
        balls
      });

      const wktNum = stands.length;
      const approxOver = worm.length
        ? Math.min(worm.length, Math.max(1, Math.round((wktNum / Math.max(1, Math.ceil(batters.length / 2))) * worm.length)))
        : wktNum * 4;

      fow.push({
        wicket: wktNum,
        score: runningTotal,
        batter: b2.name,
        over: `${approxOver}.0`
      });
    }

    return { stands, fow };
  }

  return {
    stands: [
      { label: "Opener Stand (1st Wkt)", runs: 46, balls: 34 },
      { label: "Middle-Order Rebuild (2nd Wkt)", runs: 68, balls: 51 },
      { label: "Finish Push (3rd Wkt)", runs: 54, balls: 29 }
    ],
    fow: [
      { wicket: 1, score: 46, batter: "Top Order #1", over: "5.4" },
      { wicket: 2, score: 114, batter: "Top Order #2", over: "14.1" },
      { wicket: 3, score: 168, batter: "Middle Order #3", over: "19.0" }
    ]
  };
}

function renderFallOfWicketsAndPartnerships() {
  const analysisView = document.getElementById("analysis-view");
  if (!analysisView) return;

  let card = document.getElementById("fow-partnerships-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "fow-partnerships-card";
    card.className = "fow-partnerships-card";
    const fullScorecardPanel = document.getElementById("full-scorecard-box")?.closest(".panel-card");
    if (fullScorecardPanel) {
      fullScorecardPanel.insertAdjacentElement("beforebegin", card);
    } else {
      analysisView.appendChild(card);
    }
  }

  const activeMatch = typeof getActiveMatch === "function" ? getActiveMatch() : null;
  const { stands, fow } = buildMatchPartnershipsAndFow(activeMatch);
  const maxStandRuns = Math.max(1, ...stands.map((s) => Number(s.runs || 0)));

  const fowHtml = fow
    .map(
      (w) => `
      <span class="fow-chip">
        <strong>${w.wicket}-${w.score}</strong> (${escapeHtml(w.batter)}, ${escapeHtml(w.over)} ov)
      </span>
    `
    )
    .join("");

  const barsHtml = stands
    .map((s) => {
      const pct = Math.max(8, Math.min(100, Math.round((Number(s.runs || 0) / maxStandRuns) * 100)));
      return `
        <div class="partnership-item">
          <div class="partnership-meta">
            <strong>${escapeHtml(s.label)}</strong>
            <span><strong>${Number(s.runs || 0)}</strong> (${Number(s.balls || 0)}b)</span>
          </div>
          <div class="partnership-track">
            <div class="partnership-fill" style="width:${pct}%;"></div>
          </div>
        </div>
      `;
    })
    .join("");

  card.innerHTML = `
    <div class="compare-header-row">
      <strong style="font-size:13px;color:var(--accent);">Partnerships &amp; Fall of Wickets</strong>
      <span class="muted-text" style="font-size:11px;">0 API Hits</span>
    </div>

    <div class="fow-chips-row">${fowHtml}</div>
    <div class="partnership-bars-list">${barsHtml}</div>
  `;
}

const _fowOrigRenderBroadcast = typeof renderBroadcastMatch === "function" ? renderBroadcastMatch : null;
if (_fowOrigRenderBroadcast) {
  renderBroadcastMatch = function () {
    _fowOrigRenderBroadcast();
    renderFallOfWicketsAndPartnerships();
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", renderFallOfWicketsAndPartnerships);
} else {
  renderFallOfWicketsAndPartnerships();
}
// =========================================================
// OVER-BY-OVER MANHATTAN BAR CHART ALONGSIDE RUN WORM (0 HITS)
// =========================================================

function computePerOverRunsFromWorm(wormArr, fallbackTotal = 160, oversCount = 20) {
  const numeric = Array.isArray(wormArr)
    ? wormArr.filter((v) => typeof v === "number" && !Number.isNaN(v))
    : [];

  if (numeric.length > 0) {
    let prev = 0;
    return numeric.map((cum) => {
      const diff = Math.max(0, cum - prev);
      prev = cum;
      return diff;
    });
  }

  const perOver = Math.max(4, Math.round(fallbackTotal / Math.max(1, oversCount)));
  return Array.from({ length: oversCount }, (_, idx) => {
    const wave = ((idx * 3) % 7) - 3;
    return Math.max(1, perOver + wave);
  });
}

function ensureManhattanChartOption() {
  const selectEl = document.getElementById("chart-mode-select");
  if (!selectEl) return;

  if (!selectEl.querySelector("option[value='manhattan']")) {
    const opt = document.createElement("option");
    opt.value = "manhattan";
    opt.textContent = "Manhattan (Runs/Over)";
    selectEl.appendChild(opt);
  }
}

function renderManhattanChartInProgressBox() {
  ensureManhattanChartOption();
  const selectEl = document.getElementById("chart-mode-select");
  const chartBox = document.getElementById("game-progress-chart");
  if (!selectEl || !chartBox || selectEl.value !== "manhattan") return;

  const activeMatch = typeof getActiveMatch === "function" ? getActiveMatch() : null;
  const oversCount = Array.isArray(activeMatch?.oversAxis) && activeMatch.oversAxis.length
    ? activeMatch.oversAxis.length
    : 20;

  const runsA = computePerOverRunsFromWorm(activeMatch?.teamAWorm, 178, oversCount);
  const runsB = computePerOverRunsFromWorm(activeMatch?.teamBWorm, 166, oversCount);
  const peakRuns = Math.max(6, ...runsA, ...runsB);

  const codeA = activeMatch?.teamA?.code || "TM A";
  const codeB = activeMatch?.teamB?.code || "TM B";

  const colsHtml = Array.from({ length: oversCount }, (_, idx) => {
    const rA = runsA[idx] ?? 0;
    const rB = runsB[idx] ?? 0;
    const hA = Math.max(4, Math.min(100, Math.round((rA / peakRuns) * 100)));
    const hB = Math.max(4, Math.min(100, Math.round((rB / peakRuns) * 100)));

    return `
      <div class="manhattan-col" title="Over ${idx + 1}: ${escapeHtml(codeA)} ${rA} runs | ${escapeHtml(codeB)} ${rB} runs">
        <div class="manhattan-bar-pair">
          <div class="manhattan-bar-a" style="height:${hA}%;"></div>
          <div class="manhattan-bar-b" style="height:${hB}%;"></div>
        </div>
        <span class="manhattan-over-label">${idx + 1}</span>
      </div>
    `;
  }).join("");

  chartBox.innerHTML = `
    <div class="manhattan-chart-box">
      <div class="manhattan-legend">
        <span><strong style="color:var(--accent);">${escapeHtml(codeA)}</strong> (Peak: ${Math.max(...runsA)}/ov)</span>
        <span><strong style="color:var(--accent-2);">${escapeHtml(codeB)}</strong> (Peak: ${Math.max(...runsB)}/ov)</span>
      </div>
      <div class="manhattan-bars-row">${colsHtml}</div>
    </div>
  `;
}

const _manhattanOrigRenderBroadcast = typeof renderBroadcastMatch === "function" ? renderBroadcastMatch : null;
if (_manhattanOrigRenderBroadcast) {
  renderBroadcastMatch = function () {
    _manhattanOrigRenderBroadcast();
    ensureManhattanChartOption();
    renderManhattanChartInProgressBox();
  };
}

document.addEventListener("change", (event) => {
  if (event?.target?.id === "chart-mode-select") {
    if (event.target.value === "manhattan") {
      renderManhattanChartInProgressBox();
    } else if (typeof renderBroadcastMatch === "function") {
      renderBroadcastMatch();
    }
  }
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    ensureManhattanChartOption();
    renderManhattanChartInProgressBox();
  });
} else {
  ensureManhattanChartOption();
  renderManhattanChartInProgressBox();
}
async function renderPlayerProfileWithPicture(playerName) {
  const box = document.getElementById("player-profile-box");
  if (!box) return;

  if (typeof attachAvatarPathsToBulkPlayers === "function") attachAvatarPathsToBulkPlayers();

  const customMap = typeof loadCustomPlayerStatsMap === "function" ? loadCustomPlayerStatsMap() : {};
  const baseRoster = typeof NOTABLE_PLAYERS_2026 !== "undefined" ? NOTABLE_PLAYERS_2026 : {};
  const merged = { ...baseRoster, ...customMap };

  const targetName = String(
    playerName ||
      (typeof selectedPlayerName !== "undefined" ? selectedPlayerName : "") ||
      Object.keys(merged)[0] ||
      "Abhishek Sharma"
  ).trim();

  const matchedKey =
    Object.keys(merged).find((k) => k.toLowerCase() === targetName.toLowerCase()) || targetName;
  const p = merged[matchedKey] || {
    role: "Cricketer",
    team: "International / Domestic",
    avatar: toPlayerAvatarPath(matchedKey),
    rows: [{ fmt: "T20I", mat: "—", runs: "—", hs: "—", avg: "—", sr: "—" }]
  };

  const initials = matchedKey
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();

  const localSrc = p.avatar || toPlayerAvatarPath(matchedKey);

  box.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;">
      <img
        id="crease-player-avatar-img"
        src="${escapeHtml(localSrc)}"
        alt="${escapeHtml(matchedKey)}"
        width="60"
        height="60"
        style="width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid var(--accent);flex-shrink:0;"
        onerror="this.style.display='none';document.getElementById('crease-player-avatar-fallback').style.display='flex';"
      />
      <div
        id="crease-player-avatar-fallback"
        style="display:none;width:60px;height:60px;border-radius:50%;align-items:center;justify-content:center;background:var(--panel);border:2px solid var(--accent);font-weight:800;font-size:17px;color:var(--accent);flex-shrink:0;"
      >
        ${escapeHtml(initials)}
      </div>
      <div>
        <h3 style="margin:0;">${escapeHtml(matchedKey)}</h3>
        <div class="muted-text" style="margin-top:3px;">
          ${escapeHtml(p.team || "")} ${p.role ? `• ${escapeHtml(p.role)}` : ""}
        </div>
      </div>
    </div>
    <p id="historical-player-wiki-bio" class="muted-text" style="margin:10px 0 0;line-height:1.45;"></p>
    <div class="table-wrap" style="margin-top:12px;">
      <table class="data-table">
        <thead>
          <tr><th>Format</th><th>Mat</th><th>Runs / Wkts</th><th>HS / BBI</th><th>Avg</th><th>SR / Notes</th></tr>
        </thead>
        <tbody>
          ${(p.rows || [])
            .map(
              (r) => `
              <tr>
                <td><strong>${escapeHtml(r.fmt)}</strong></td>
                <td>${escapeHtml(r.mat)}</td>
                <td><strong>${escapeHtml(r.runs)}</strong></td>
                <td>${escapeHtml(r.hs)}</td>
                <td>${escapeHtml(r.avg)}</td>
                <td>${escapeHtml(r.sr)}</td>
              </tr>
            `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  if (typeof fetchHistoricalPlayerPhotoAndBio === "function") {
    const wikiData = await fetchHistoricalPlayerPhotoAndBio(matchedKey);
    const imgEl = document.getElementById("crease-player-avatar-img");
    const fallbackEl = document.getElementById("crease-player-avatar-fallback");
    const bioEl = document.getElementById("historical-player-wiki-bio");

    if (wikiData?.photo && imgEl) {
      imgEl.src = wikiData.photo;
      imgEl.style.display = "block";
      if (fallbackEl) fallbackEl.style.display = "none";
    }
    if (wikiData?.summary && bioEl) {
      bioEl.textContent = wikiData.summary;
    }
  }
}

if (typeof attachAvatarPathsToBulkPlayers === "function") attachAvatarPathsToBulkPlayers();
// =========================================================
// FILL EXISTING 100s & 50s CELLS IN LIVE API PLAYER TABLES
// =========================================================

function fillExistingMilestoneCells() {
  const box = document.getElementById("player-profile-box");
  if (!box) return;

  const table = box.querySelector("table");
  if (!table) return;

  const headers = [...table.querySelectorAll("thead th")].map((th) =>
    String(th.textContent || "").trim().toLowerCase()
  );
  const idx100 = headers.findIndex((h) => h === "100s" || h === "100");
  const idx50 = headers.findIndex((h) => h === "50s" || h === "50");
  if (idx100 === -1 && idx50 === -1) return;

  const headingEl = box.querySelector("h2, h3");
  const playerName = String(
    headingEl?.textContent ||
      document.getElementById("player-search-input")?.value ||
      ""
  ).trim();

  const db = typeof PLAYER_MILESTONES_DB !== "undefined" ? PLAYER_MILESTONES_DB : {};
  const matchedKey = Object.keys(db).find(
    (k) => k.toLowerCase() === playerName.toLowerCase()
  );
  const milestoneMap = matchedKey ? db[matchedKey] : {};

  let customStats = {};
  try {
    customStats = JSON.parse(localStorage.getItem("creaseline_custom_player_stats") || "{}");
  } catch {
    customStats = {};
  }
  const customKey = Object.keys(customStats).find(
    (k) => k.toLowerCase() === playerName.toLowerCase()
  );
  const customEntry = customKey ? customStats[customKey] : null;

  table.querySelectorAll("tbody tr").forEach((tr) => {
    const cells = tr.cells;
    if (!cells || !cells.length) return;

    const fmt = String(cells[0]?.textContent || "").trim().toUpperCase();
    const customRow = customEntry?.rows?.find(
      (r) => String(r.fmt || "").trim().toUpperCase() === fmt
    );
    const dbRow = milestoneMap[fmt] || milestoneMap[fmt.replace(/\s+2026$/, "")] || {};

    if (idx100 !== -1 && cells[idx100]) {
      const cur100 = String(cells[idx100].textContent || "").trim();
      if (!cur100 || cur100 === "-" || cur100 === "—") {
        const val100 = customRow?.hundreds ?? dbRow.hundreds;
        if (val100 !== undefined && val100 !== "—") {
          cells[idx100].innerHTML = `<strong>${escapeHtml(val100)}</strong>`;
        }
      }
    }

    if (idx50 !== -1 && cells[idx50]) {
      const cur50 = String(cells[idx50].textContent || "").trim();
      if (!cur50 || cur50 === "-" || cur50 === "—") {
        const val50 = customRow?.fifties ?? dbRow.fifties;
        if (val50 !== undefined && val50 !== "—") {
          cells[idx50].textContent = val50;
        }
      }
    }
  });
}

// Also capture 100 / 50 counts directly from Live API player_info payloads
const _origFetchForMilestones = window.fetch;
if (typeof _origFetchForMilestones === "function" && !window._creaseMilestoneFetchHooked) {
  window._creaseMilestoneFetchHooked = true;
  window.fetch = async function (...args) {
    const response = await _origFetchForMilestones.apply(this, args);
    try {
      const url = String(args[0]?.url || args[0] || "");
      if (/players_info/i.test(url)) {
        const clone = response.clone();
        const json = await clone.json();
        const pData = json?.data;
        if (pData?.name && Array.isArray(pData.stats) && typeof PLAYER_MILESTONES_DB !== "undefined") {
          const entry = PLAYER_MILESTONES_DB[pData.name] || {};
          pData.stats.forEach((s) => {
            if (String(s.fn || "").toLowerCase() !== "batting") return;
            const fmt = String(s.matchtype || "").toUpperCase();
            if (!fmt) return;
            entry[fmt] = entry[fmt] || {};
            const statKey = String(s.stat || "").trim();
            if (statKey === "100" || statKey === "100s") entry[fmt].hundreds = String(s.value ?? "—");
            if (statKey === "50" || statKey === "50s") entry[fmt].fifties = String(s.value ?? "—");
          });
          PLAYER_MILESTONES_DB[pData.name] = entry;
          setTimeout(fillExistingMilestoneCells, 120);
        }
      }
    } catch {
      // Ignore non-JSON or unrelated responses
    }
    return response;
  };
}

const _existingMilestoneBox = document.getElementById("player-profile-box");
if (_existingMilestoneBox) {
  const _existingMilestoneObserver = new MutationObserver(() => {
    fillExistingMilestoneCells();
  });
  _existingMilestoneObserver.observe(_existingMilestoneBox, { childList: true, subtree: true });
  fillExistingMilestoneCells();
}
