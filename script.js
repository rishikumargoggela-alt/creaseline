const MAINTENANCE_MODE = true;

const CRICKET_API_KEY = "5ebd5062-faaa-4357-a040-a991550ff58b";
const API_BASE = "https://api.cricapi.com/v1";

// Major international teams, premier T20 leagues, Indian domestic & T10 leagues
const MAJOR_CRICKET_KEYWORDS = [
  "india", "australia", "england", "south africa", "new zealand",
  "pakistan", "sri lanka", "west indies", "bangladesh", "afghanistan",
  "ireland", "zimbabwe", "netherlands", "scotland", "namibia", "nepal", "usa", "oman",
  "uae", "united arab emirates", "canada", "kuwait", "jersey", "italy", "uganda", "bhutan", "thailand",
  "icc", "world cup", "champions trophy", "ashes", "border-gavaskar", "qualifier",
  "ipl", "indian premier league", "wpl", "bbl", "big bash", "psl", "cpl",
  "sa20", "ilt20", "the hundred", "mlc", "major league cricket",
  "syed mushtaq", "ranji", "vijay hazare",
  "t10", "abu dhabi t10", "zim afro t10", "us masters t10", "lanka t10", "european cricket"
];

let liveMatchesData = [];
let historyMatchesData = [];
let standingsData = [];
let historyOffset = 0;

let activeFilter = "ALL";
let activeHistoryFormat = "ALL";
let searchQuery = "";
let historySearchQuery = "";

function applyMaintenanceMode() {
  if (!MAINTENANCE_MODE) return false;

  const pill = document.getElementById("feed-status");
  if (pill) {
    pill.textContent = "● Under Maintenance";
    pill.className = "status-pill status-sim";
  }

  const mainEl = document.querySelector("main.wrap");
  if (!mainEl) return true;

  mainEl.innerHTML = `
    <section class="section" style="margin:56px 0;">
      <div class="player-profile-card" style="text-align:center;padding:44px 24px;">
        <span class="status-pill status-sim" style="margin-bottom:14px;">● Under Maintenance</span>
        <h1 style="margin:0 0 10px;font-size:clamp(26px,4vw,42px);">CreaseLine. is under maintenance</h1>
        <p style="margin:0 auto 20px;max-width:560px;color:#5b6863;font-size:15px;">
          We are actively developing new features, match scorecards, player stats, and API quota optimizations.
          Please check back shortly.
        </p>
        <span class="status-pill status-live">Development in Progress</span>
      </div>
    </section>
  `;

  return true;
}

// Local cache helper (conserves daily API quota)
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
  if (MAINTENANCE_MODE) return { status: "fail", reason: "Maintenance mode active" };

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

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getInitials(name) {
  const parts = String(name || "P").trim().split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isMajorMatch(matchObj) {
  const haystack = `${matchObj.name || ""} ${matchObj.series || ""} ${matchObj.t1 || ""} ${matchObj.t2 || ""} ${(matchObj.teams || []).join(" ")}`.toLowerCase();
  if (haystack.includes("softball") || haystack.includes("tape ball")) {
    return false;
  }
  return MAJOR_CRICKET_KEYWORDS.some((kw) => haystack.includes(kw));
}

function updateFeedBadge(isLiveApi, labelText) {
  const pill = document.getElementById("feed-status");
  if (!pill) return;
  pill.textContent = labelText || (isLiveApi ? "● Live Cricket API" : "● Feed Notice");
  pill.className = `status-pill ${isLiveApi ? "status-live" : "status-sim"}`;
}

// ==========================================
// 1. LIVE & RECENT MATCHES
// ==========================================
function normalizeCricScore(m, idx) {
  const ms = (m.ms || "").toLowerCase();
  let statusLabel = "UPCOMING";
  if (ms === "live") statusLabel = "LIVE";
  else if (ms === "result") statusLabel = "RESULT";

  const cleanName = (str) => String(str || "Team").replace(/\s*\[.*?\]\s*/g, "").trim();

  return {
    id: m.id || `match-${idx}`,
    seriesId: m.series_id || null,
    series: m.series || `${(m.matchType || "Cricket").toUpperCase()} Match`,
    status: statusLabel,
    format: (m.matchType || "T20").toUpperCase(),
    date: m.dateTimeGMT ? m.dateTimeGMT.split("T")[0] : "",
    teamA: {
      name: cleanName(m.t1),
      scoreText: m.t1s && m.t1s.trim() !== "" ? m.t1s : "Yet to bat"
    },
    teamB: {
      name: cleanName(m.t2),
      scoreText: m.t2s && m.t2s.trim() !== "" ? m.t2s : "Yet to bat"
    },
    summary: m.status || "Scheduled",
    venue: m.venue || "International Venue"
  };
}

async function loadLiveMatches(forceRefresh = false) {
  if (MAINTENANCE_MODE) return;

  try {
    const payload = await fetchCricApi("cricScore", {}, forceRefresh ? 0 : 180000);

    if (payload.status !== "success" || !Array.isArray(payload.data)) {
      updateFeedBadge(false, `● API Notice: ${payload.reason || "Unable to load live feed"}`);
      renderLiveMatches();
      return;
    }

    const priority = { LIVE: 0, UPCOMING: 1, RESULT: 2 };

    liveMatchesData = payload.data
      .filter(isMajorMatch)
      .map(normalizeCricScore)
      .sort((a, b) => priority[a.status] - priority[b.status])
      .slice(0, 24);

    const liveCount = liveMatchesData.filter((m) => m.status === "LIVE").length;
    updateFeedBadge(
      true,
      `● Live Cricket API (${liveCount} Live • ${liveMatchesData.length} Major Matches)`
    );
    renderLiveMatches();

    const withSeries = liveMatchesData.find((m) => m.seriesId);
    if (withSeries) {
      await loadRealPointsTable(withSeries.seriesId, withSeries.series);
    } else {
      renderStandings();
    }
  } catch (err) {
    console.warn("Live feed error:", err);
    updateFeedBadge(false, "● Network Error Loading Live API");
  }
}

function renderLiveMatches() {
  const grid = document.getElementById("matches-grid");
  if (!grid) return;

  const filtered = liveMatchesData.filter((m) => {
    const matchesTab = activeFilter === "ALL" || m.status === activeFilter;
    const haystack = `${m.series} ${m.teamA.name} ${m.teamB.name} ${m.venue} ${m.summary}`.toLowerCase();
    const matchesSearch = !searchQuery || haystack.includes(searchQuery);
    return matchesTab && matchesSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">No international, league, or T10 matches found for this filter right now.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((m) => renderMatchCardHtml(m)).join("");
}

function renderMatchCardHtml(m) {
  const badgeClass =
    m.status === "LIVE" ? "badge-live" : m.status === "RESULT" ? "badge-result" : "badge-upcoming";

  return `
    <article class="match-card" onclick="openFullMatchAnalysis('${escapeHtml(m.id)}')">
      <div>
        <div class="match-top">
          <span class="match-series">${escapeHtml(m.series)}</span>
          <span class="match-badge ${badgeClass}">${escapeHtml(m.status)}</span>
        </div>
        <div class="team-row">
          <span>${escapeHtml(m.teamA.name)}</span>
          <span>${escapeHtml(m.teamA.scoreText)}</span>
        </div>
        <div class="team-row">
          <span>${escapeHtml(m.teamB.name)}</span>
          <span>${escapeHtml(m.teamB.scoreText)}</span>
        </div>
      </div>
      <div>
        <p class="match-summary">${escapeHtml(m.summary)}</p>
        <div class="match-cta">View Full Scorecard &amp; Analysis →</div>
      </div>
    </article>
  `;
}

// ==========================================
// 2. OLD MATCHES HISTORY ARCHIVE
// ==========================================
function detectMatchFormat(m) {
  const rawType = String(m.matchType || "").toUpperCase();
  const title = `${m.name || ""} ${m.series || ""}`.toLowerCase();
  if (title.includes("t10")) return "T10";
  if (rawType.includes("TEST") || title.includes("test")) return "TEST";
  if (rawType.includes("ODI") || title.includes("odi")) return "ODI";
  return "T20";
}

function normalizeHistoryMatch(m, idx) {
  const t1 = m.teamInfo?.[0] || { name: m.teams?.[0] || "Team A" };
  const t2 = m.teamInfo?.[1] || { name: m.teams?.[1] || "Team B" };

  const s1 = Array.isArray(m.score)
    ? m.score.find((s) => s.inning && s.inning.toLowerCase().includes(t1.name.toLowerCase())) || m.score[0]
    : null;
  const s2 = Array.isArray(m.score)
    ? m.score.find((s) => s.inning && s.inning.toLowerCase().includes(t2.name.toLowerCase())) || m.score[1]
    : null;

  let statusLabel = "UPCOMING";
  if (m.matchEnded) statusLabel = "RESULT";
  else if (m.matchStarted) statusLabel = "LIVE";

  return {
    id: m.id || `hist-${idx}`,
    seriesId: m.series_id || null,
    series: `${m.name || "Cricket Match"} ${m.date ? `• ${m.date}` : ""}`,
    status: statusLabel,
    format: detectMatchFormat(m),
    date: m.date || "",
    teamA: {
      name: t1.name,
      scoreText: s1 ? `${s1.r}/${s1.w} (${s1.o})` : "—"
    },
    teamB: {
      name: t2.name,
      scoreText: s2 ? `${s2.r}/${s2.w} (${s2.o})` : "—"
    },
    summary: m.status || "Completed",
    venue: m.venue || "International Venue"
  };
}

async function loadMatchHistory(append = false) {
  if (MAINTENANCE_MODE) return;

  const grid = document.getElementById("history-grid");
  const loadBtn = document.getElementById("load-history-btn");
  const moreBtn = document.getElementById("more-history-btn");

  if (!append) {
    historyOffset = 0;
    historyMatchesData = [];
    if (grid) grid.innerHTML = `<div class="empty-state">Loading match archive...</div>`;
  }

  try {
    const payload = await fetchCricApi("matches", { offset: String(historyOffset) }, 1800000);

    if (payload.status !== "success" || !Array.isArray(payload.data)) {
      if (grid) {
        grid.innerHTML = `<div class="empty-state">API Notice: ${escapeHtml(payload.reason || "Unable to load match history")}</div>`;
      }
      return;
    }

    const majorArchive = payload.data.filter(isMajorMatch).map(normalizeHistoryMatch);
    const existingIds = new Set(historyMatchesData.map((item) => item.id));
    majorArchive.forEach((item) => {
      if (!existingIds.has(item.id)) {
        historyMatchesData.push(item);
        existingIds.add(item.id);
      }
    });

    historyOffset += 25;

    if (loadBtn) loadBtn.textContent = "Reload History";
    if (moreBtn) moreBtn.style.display = "inline-flex";

    renderHistoryMatches();
  } catch (err) {
    console.warn("History fetch error:", err);
    if (grid) grid.innerHTML = `<div class="empty-state">Error loading match history.</div>`;
  }
}

function renderHistoryMatches() {
  const grid = document.getElementById("history-grid");
  const meta = document.getElementById("history-meta");
  if (!grid) return;

  const filtered = historyMatchesData.filter((m) => {
    const matchesFmt = activeHistoryFormat === "ALL" || m.format === activeHistoryFormat;
    const haystack = `${m.series} ${m.format} ${m.teamA.name} ${m.teamB.name} ${m.venue} ${m.summary}`.toLowerCase();
    const matchesSearch = !historySearchQuery || haystack.includes(historySearchQuery);
    return matchesFmt && matchesSearch;
  });

  if (meta) {
    meta.textContent = `Showing ${filtered.length} of ${historyMatchesData.length} loaded archive matches`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">No matching archived games here. Try another format tab or click <strong>Older Matches (+25)</strong>.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((m) => renderMatchCardHtml(m)).join("");
}

// ==========================================
// 3. COMPLETE MATCH ANALYSIS & SCORECARD MODAL
// ==========================================
async function openFullMatchAnalysis(matchId) {
  if (MAINTENANCE_MODE) return;

  const modal = document.getElementById("match-modal");
  const modalBody = document.getElementById("modal-body");
  if (!modal || !modalBody) return;

  modal.style.display = "flex";
  modalBody.innerHTML = `<p style="padding:20px;text-align:center;color:#5b6863;">Loading full match scorecard &amp; analysis...</p>`;

  try {
    const payload = await fetchCricApi("match_scorecard", { id: matchId }, 600000);

    if (payload.status !== "success" || !payload.data) {
      const basic = [...liveMatchesData, ...historyMatchesData].find((m) => m.id === matchId);
      modalBody.innerHTML = `
        <h3 id="modal-title" style="margin:0 0 6px;">${escapeHtml(basic?.teamA.name || "Match")} vs ${escapeHtml(basic?.teamB.name || "Details")}</h3>
        <p style="margin:0 0 10px;color:#5b6863;font-size:14px;">${escapeHtml(basic?.series || "")} • ${escapeHtml(basic?.venue || "")}</p>
        <p style="margin:0 0 14px;font-weight:700;color:#176b4b;">${escapeHtml(basic?.summary || payload.reason || "Detailed scorecard not yet available for this fixture.")}</p>
      `;
      return;
    }

    const m = payload.data;
    const scorecards = Array.isArray(m.scorecard) ? m.scorecard : [];

    let totalFours = 0;
    let totalSixes = 0;
    let topBatter = { name: "—", runs: -1, balls: 0 };
    let topBowler = { name: "—", wickets: -1, runs: 999, overs: "0" };

    scorecards.forEach((inn) => {
      (inn.batting || []).forEach((b) => {
        const r = Number(b.r) || 0;
        const f = Number(b["4s"]) || 0;
        const s = Number(b["6s"]) || 0;
        totalFours += f;
        totalSixes += s;
        if (r > topBatter.runs) {
          topBatter = { name: b.batsman?.name || "Batter", runs: r, balls: b.b || 0 };
        }
      });

      (inn.bowling || []).forEach((bw) => {
        const w = Number(bw.w) || 0;
        const r = Number(bw.r) || 0;
        if (w > topBowler.wickets || (w === topBowler.wickets && r < topBowler.runs)) {
          topBowler = { name: bw.bowler?.name || "Bowler", wickets: w, runs: r, overs: bw.o || "0" };
        }
      });
    });

    const inningsHtml =
      scorecards.length === 0
        ? `<p style="color:#5b6863;">Ball-by-ball innings scorecard has not started yet.</p>`
        : scorecards
            .map((inn) => {
              const battingRows = (inn.batting || [])
                .map(
                  (b) => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(b.batsman?.name || "Batter")}</strong>
                      <span class="dismissal-text">${escapeHtml(b["dismissal-text"] || "not out")}</span>
                    </td>
                    <td><strong>${escapeHtml(b.r ?? 0)}</strong></td>
                    <td>${escapeHtml(b.b ?? 0)}</td>
                    <td>${escapeHtml(b["4s"] ?? 0)}</td>
                    <td>${escapeHtml(b["6s"] ?? 0)}</td>
                    <td>${escapeHtml(b.sr ?? "0.0")}</td>
                  </tr>
                `
                )
                .join("");

              const bowlingRows = (inn.bowling || [])
                .map(
                  (bw) => `
                  <tr>
                    <td><strong>${escapeHtml(bw.bowler?.name || "Bowler")}</strong></td>
                    <td>${escapeHtml(bw.o ?? 0)}</td>
                    <td>${escapeHtml(bw.m ?? 0)}</td>
                    <td>${escapeHtml(bw.r ?? 0)}</td>
                    <td><strong>${escapeHtml(bw.w ?? 0)}</strong></td>
                    <td>${escapeHtml(bw.eco ?? "0.0")}</td>
                  </tr>
                `
                )
                .join("");

              return `
                <div class="inning-block">
                  <div class="inning-title">${escapeHtml(inn.inning || "Innings Scorecard")}</div>
                  <div class="table-wrap">
                    <table class="scorecard-table">
                      <thead>
                        <tr>
                          <th>Batter</th>
                          <th>R</th>
                          <th>B</th>
                          <th>4s</th>
                          <th>6s</th>
                          <th>SR</th>
                        </tr>
                      </thead>
                      <tbody>${battingRows || `<tr><td colspan="6">No batting data</td></tr>`}</tbody>
                    </table>
                  </div>
                  <div class="table-wrap">
                    <table class="scorecard-table">
                      <thead>
                        <tr>
                          <th>Bowler</th>
                          <th>O</th>
                          <th>M</th>
                          <th>R</th>
                          <th>W</th>
                          <th>Econ</th>
                        </tr>
                      </thead>
                      <tbody>${bowlingRows || `<tr><td colspan="6">No bowling data</td></tr>`}</tbody>
                    </table>
                  </div>
                </div>
              `;
            })
            .join("");

    modalBody.innerHTML = `
      <h3 id="modal-title" style="margin:0 0 6px;">${escapeHtml(m.name || "Match Scorecard")}</h3>
      <p style="margin:0 0 8px;color:#5b6863;font-size:13px;">
        ${escapeHtml((m.matchType || "").toUpperCase())} • ${escapeHtml(m.venue || "Venue TBA")} • ${escapeHtml(m.date || "")}
      </p>
      <p style="margin:0 0 14px;font-weight:700;color:#176b4b;font-size:15px;">${escapeHtml(m.status || "")}</p>

      <div class="analysis-grid">
        <div class="meta-box">
          <span class="meta-label">Toss</span>
          <span class="meta-value">${escapeHtml(
            m.tossWinner ? `${m.tossWinner} (${m.tossChoice || "elected"})` : "Not recorded"
          )}</span>
        </div>
        <div class="meta-box">
          <span class="meta-label">Top Batter</span>
          <span class="meta-value">${
            topBatter.runs >= 0 ? `${escapeHtml(topBatter.name)} (${topBatter.runs} off ${topBatter.balls})` : "—"
          }</span>
        </div>
        <div class="meta-box">
          <span class="meta-label">Top Bowler</span>
          <span class="meta-value">${
            topBowler.wickets >= 0 ? `${escapeHtml(topBowler.name)} (${topBowler.wickets}/${topBowler.runs})` : "—"
          }</span>
        </div>
        <div class="meta-box">
          <span class="meta-label">Match Boundaries</span>
          <span class="meta-value">${totalFours} Fours • ${totalSixes} Sixes</span>
        </div>
      </div>

      ${inningsHtml}
    `;
  } catch (err) {
    console.warn("Scorecard load error:", err);
    modalBody.innerHTML = `<p style="color:#d93025;">Error loading full scorecard. Please try again.</p>`;
  }
}

function closeMatchModal() {
  const modal = document.getElementById("match-modal");
  if (modal) modal.style.display = "none";
}

// ==========================================
// 4. PLAYER CAREER STATS + PHOTOS + SEARCH
// ==========================================
function extractPlayerPhoto(playerObj) {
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

function renderAvatarHtml(name, photoUrl, sizeClass = "") {
  const initials = escapeHtml(getInitials(name));
  if (!photoUrl) {
    return `<div class="player-photo-wrap ${sizeClass}">${initials}</div>`;
  }
  return `
    <div class="player-photo-wrap ${sizeClass}">
      <img
        src="${escapeHtml(photoUrl)}"
        alt="${escapeHtml(name)}"
        loading="lazy"
        onerror="this.remove(); this.parentElement.textContent='${initials}';"
      />
    </div>
  `;
}

async function searchPlayers(query) {
  if (MAINTENANCE_MODE) return;

  const listEl = document.getElementById("player-results-list");
  const profileBox = document.getElementById("player-profile-box");
  if (!listEl || !profileBox) return;

  listEl.innerHTML = `<span style="font-size:13px;color:#5b6863;">Searching players...</span>`;

  try {
    const payload = await fetchCricApi("players", { search: query, offset: "0" }, 3600000);

    if (payload.status !== "success" || !Array.isArray(payload.data) || payload.data.length === 0) {
      listEl.innerHTML = "";
      profileBox.innerHTML = `<div class="empty-state">No players found matching "${escapeHtml(query)}".</div>`;
      return;
    }

    const players = payload.data.slice(0, 8);
    listEl.innerHTML = players
      .map((p, idx) => {
        const photoUrl = extractPlayerPhoto(p);
        return `
          <button
            type="button"
            class="player-chip ${idx === 0 ? "active" : ""}"
            onclick="loadPlayerCareerStats('${escapeHtml(p.id)}', this)"
          >
            ${
              photoUrl
                ? `<img src="${escapeHtml(photoUrl)}" alt="" style="width:22px;height:22px;border-radius:50%;object-fit:cover;object-position:top center;" onerror="this.style.display='none'" />`
                : ""
            }
            <span>${escapeHtml(p.name)} (${escapeHtml(p.country || "Intl")})</span>
          </button>
        `;
      })
      .join("");

    await loadPlayerCareerStats(players[0].id);
  } catch (err) {
    console.warn("Player search error:", err);
    listEl.innerHTML = "";
    profileBox.innerHTML = `<div class="empty-state">Error searching player database.</div>`;
  }
}

async function loadPlayerCareerStats(playerId, chipBtn = null) {
  if (MAINTENANCE_MODE) return;

  if (chipBtn) {
    document.querySelectorAll(".player-chip").forEach((c) => c.classList.remove("active"));
    chipBtn.classList.add("active");
  }

  const profileBox = document.getElementById("player-profile-box");
  if (!profileBox) return;

  profileBox.innerHTML = `<div class="empty-state">Loading player photo &amp; career statistics...</div>`;

  try {
    const payload = await fetchCricApi("players_info", { id: playerId }, 3600000);

    if (payload.status !== "success" || !payload.data) {
      profileBox.innerHTML = `<div class="empty-state">Unable to load stats for this player.</div>`;
      return;
    }

    const p = payload.data;
    const photoUrl = extractPlayerPhoto(p);
    const stats = Array.isArray(p.stats) ? p.stats : [];

    const formats = ["test", "odi", "t20i", "ipl"];
    const getStat = (fn, matchtype, statName) => {
      const found = stats.find(
        (s) =>
          (s.fn || "").toLowerCase() === fn &&
          (s.matchtype || "").toLowerCase() === matchtype &&
          (s.stat || "").toLowerCase() === statName.toLowerCase()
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

    profileBox.innerHTML = `
      <div class="player-profile-card">
        <div class="player-header">
          <div class="player-identity">
            ${renderAvatarHtml(p.name || "Player", photoUrl)}
            <div>
              <h3 style="margin:0 0 4px;font-size:22px;">${escapeHtml(p.name || "Player")}</h3>
              <span style="color:#176b4b;font-weight:700;font-size:14px;">${escapeHtml(p.country || "International")}</span>
            </div>
          </div>
          <span class="status-pill status-live">${escapeHtml(p.role || "Cricketer")}</span>
        </div>

        <div class="player-meta-grid">
          <div class="meta-box">
            <span class="meta-label">Batting Style</span>
            <span class="meta-value">${escapeHtml(p.battingStyle || "—")}</span>
          </div>
          <div class="meta-box">
            <span class="meta-label">Bowling Style</span>
            <span class="meta-value">${escapeHtml(p.bowlingStyle || "—")}</span>
          </div>
          <div class="meta-box">
            <span class="meta-label">Date of Birth</span>
            <span class="meta-value">${escapeHtml(p.dateOfBirth ? p.dateOfBirth.split("T")[0] : "—")}</span>
          </div>
          <div class="meta-box">
            <span class="meta-label">Birthplace</span>
            <span class="meta-value">${escapeHtml(p.placeOfBirth || "—")}</span>
          </div>
        </div>

        <h4 style="margin:0 0 8px;">Career Batting Summary</h4>
        <div class="table-wrap">
          <table class="scorecard-table">
            <thead>
              <tr>
                <th>Format</th>
                <th>Mat</th>
                <th>Inn</th>
                <th>Runs</th>
                <th>HS</th>
                <th>Avg</th>
                <th>SR</th>
                <th>100s</th>
                <th>50s</th>
              </tr>
            </thead>
            <tbody>${battingRows}</tbody>
          </table>
        </div>

        <h4 style="margin:14px 0 8px;">Career Bowling Summary</h4>
        <div class="table-wrap">
          <table class="scorecard-table">
            <thead>
              <tr>
                <th>Format</th>
                <th>Mat</th>
                <th>Inn</th>
                <th>Balls</th>
                <th>Runs</th>
                <th>Wkts</th>
                <th>BBI</th>
                <th>Avg</th>
                <th>Econ</th>
              </tr>
            </thead>
            <tbody>${bowlingRows}</tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    console.warn("Player info error:", err);
    profileBox.innerHTML = `<div class="empty-state">Error loading player career details.</div>`;
  }
}

// ==========================================
// 5. SERIES POINTS TABLE
// ==========================================
async function loadRealPointsTable(seriesId, seriesName) {
  if (MAINTENANCE_MODE) return;

  const heading = document.querySelector("#standings h2");
  const subtitle = document.querySelector("#standings .section-subtitle");

  if (!seriesId) {
    standingsData = [];
    renderStandings();
    return;
  }

  try {
    const json = await fetchCricApi("series_points", { id: seriesId }, 1800000);

    if (json.status === "success" && Array.isArray(json.data) && json.data.length > 0) {
      standingsData = json.data.map((team, index) => ({
        pos: index + 1,
        team: team.teamname || team.shortname || "Team",
        played: team.matches ?? 0,
        won: team.wins ?? 0,
        lost: team.loss ?? 0,
        nrr: team.nrr !== undefined && team.nrr !== null ? String(team.nrr) : "0.000",
        pts: team.points ?? (team.wins ? team.wins * 2 : 0)
      }));

      if (heading) heading.textContent = `${seriesName || "Tournament"} — Points Table`;
      if (subtitle) subtitle.textContent = "Live official standings from CricketData.org";
    } else {
      standingsData = [];
    }
  } catch (err) {
    console.warn("Points table fetch failed:", err);
    standingsData = [];
  }

  renderStandings();
}

function renderStandings() {
  const tbody = document.getElementById("standings-body");
  if (!tbody) return;

  if (standingsData.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;color:#5b6863;padding:20px;">
          No official tournament points table available for the currently active matches.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = standingsData
    .map(
      (row) => `
      <tr>
        <td>${escapeHtml(row.pos)}</td>
        <td><strong>${escapeHtml(row.team)}</strong></td>
        <td>${escapeHtml(row.played)}</td>
        <td>${escapeHtml(row.won)}</td>
        <td>${escapeHtml(row.lost)}</td>
        <td>${escapeHtml(row.nrr)}</td>
        <td><strong>${escapeHtml(row.pts)}</strong></td>
      </tr>
    `
    )
    .join("");
}

// ==========================================
// INITIALIZATION & EVENT LISTENERS
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  if (applyMaintenanceMode()) return;

  loadLiveMatches(false);

  document.getElementById("refresh-live-btn")?.addEventListener("click", () => {
    loadLiveMatches(true);
  });

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.getAttribute("data-filter") || "ALL";
      renderLiveMatches();
    });
  });

  document.getElementById("search-input")?.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    renderLiveMatches();
  });

  document.getElementById("load-history-btn")?.addEventListener("click", () => {
    loadMatchHistory(false);
  });

  document.getElementById("more-history-btn")?.addEventListener("click", () => {
    loadMatchHistory(true);
  });

  document.querySelectorAll("[data-hfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-hfilter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeHistoryFormat = btn.getAttribute("data-hfilter") || "ALL";
      renderHistoryMatches();
    });
  });

  document.getElementById("history-search-input")?.addEventListener("input", (e) => {
    historySearchQuery = e.target.value.trim().toLowerCase();
    renderHistoryMatches();
  });

  document.querySelectorAll(".quick-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      const name = pill.getAttribute("data-player") || "";
      const input = document.getElementById("player-search-input");
      if (input) input.value = name;
      if (name) searchPlayers(name);
    });
  });

  document.getElementById("player-search-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = document.getElementById("player-search-input")?.value.trim();
    if (q) searchPlayers(q);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMatchModal();
  });
});
