const API_BASE = (window.CREASELINE_CONFIG && window.CREASELINE_CONFIG.API_BASE) || "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 10000;

const PREVIEW_MATCHES = [
  {
    id: "preview-ind-afg",
    series: "India Tour of Afghanistan, 2nd T20I",
    format: "T20",
    venue: "Narendra Modi Stadium, Ahmedabad",
    status: "LIVE",
    status_text: "IND need 53 runs from 41 balls",
    source_provider: "preview",
    data_freshness: "PREVIEW",
    is_stale: false,
    start_time: "2026-12-05T14:00:00Z",
    teamA: { name: "India", scoreText: "108/2 (13.1)" },
    teamB: { name: "Afghanistan", scoreText: "160/7 (20)" },
  },
  {
    id: "preview-aus-eng",
    series: "T20 International Series, 3rd T20I",
    format: "T20",
    venue: "Melbourne Cricket Ground, Melbourne",
    status: "RESULT",
    status_text: "Australia won by 14 runs",
    source_provider: "preview",
    data_freshness: "PREVIEW",
    is_stale: false,
    start_time: "2026-12-04T08:00:00Z",
    teamA: { name: "Australia", scoreText: "188/5 (20)" },
    teamB: { name: "England", scoreText: "174/8 (20)" },
  },
];

const FEATURED_PLAYERS = [
  {
    name: "Virat Kohli",
    country: "India",
    role: "Top-Order Batter",
    odi: { mat: 295, runs: "13,906", hs: "183", avg: "58.18", sr: "93.54" },
    t20i: { mat: 125, runs: "4,188", hs: "122*", avg: "48.69", sr: "137.04" },
    ipl: { mat: 252, runs: "8,004", hs: "113*", avg: "38.66", sr: "131.97" },
  },
  {
    name: "Rohit Sharma",
    country: "India",
    role: "Opening Batter",
    odi: { mat: 265, runs: "10,866", hs: "264", avg: "49.16", sr: "91.97" },
    t20i: { mat: 159, runs: "4,231", hs: "121*", avg: "31.34", sr: "140.89" },
    ipl: { mat: 257, runs: "6,628", hs: "109*", avg: "29.58", sr: "131.14" },
  },
  {
    name: "Jasprit Bumrah",
    country: "India",
    role: "Right-Arm Fast Bowler",
    odi: { mat: 89, runs: "149 Wkts", hs: "6/19", avg: "23.55", sr: "4.59 Econ" },
    t20i: { mat: 70, runs: "89 Wkts", hs: "3/7", avg: "17.74", sr: "6.27 Econ" },
    ipl: { mat: 133, runs: "165 Wkts", hs: "5/10", avg: "22.51", sr: "7.30 Econ" },
  },
  {
    name: "Rashid Khan",
    country: "Afghanistan",
    role: "Leg-Spin All-Rounder",
    odi: { mat: 109, runs: "194 Wkts", hs: "7/18", avg: "19.86", sr: "4.24 Econ" },
    t20i: { mat: 93, runs: "152 Wkts", hs: "5/3", avg: "13.80", sr: "6.07 Econ" },
    ipl: { mat: 121, runs: "139 Wkts", hs: "4/24", avg: "21.37", sr: "6.72 Econ" },
  },
];

let matchesData = [];
let historyData = [];
let historyOffset = 0;
let standingsData = [];
let activeFilter = "ALL";
let activeHistoryFilter = "ALL";
let searchQuery = "";
let previewMode = false;
let sseSource = null;
let modalActiveTab = "scorecard";
let modalChartMode = "worm";
let currentModalMatch = null;
let currentModalScorecard = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function fetchJsonWithTimeout(url, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr;
}

function updateFeedBadge(isConnected, labelText) {
  const pill = document.getElementById("feed-status");
  if (!pill) return;
  pill.textContent = labelText;
  pill.className = `status-pill ${isConnected ? "status-live" : "status-sim"}`;
}

function updateTimestampLabel(isoString) {
  const el = document.getElementById("last-updated");
  if (!el) return;
  if (!isoString) {
    el.textContent = "";
    return;
  }
  const dt = new Date(isoString);
  el.textContent = `Last updated: ${dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
}

function updateStaleBanner(matches, statusInfo) {
  const banner = document.getElementById("stale-banner");
  if (!banner) return;
  if (previewMode) {
    banner.style.display = "block";
    banner.textContent = "Preview mode active: showing offline sample matches (0 backend/provider requests).";
    return;
  }
  const hasStaleLive = matches.some((m) => m.status === "LIVE" && m.is_stale);
  const liveSupported = statusInfo && statusInfo.supports_live_polling;

  if (hasStaleLive) {
    banner.style.display = "block";
    banner.textContent = "Notice: One or more live matches have stale data because the upstream provider has not published a recent update.";
  } else if (statusInfo && !liveSupported) {
    banner.style.display = "block";
    banner.textContent = "Historical & cached mode: Live polling is disabled on the backend.";
  } else {
    banner.style.display = "none";
  }
}

async function loadMatches() {
  if (previewMode) {
    matchesData = PREVIEW_MATCHES;
    updateFeedBadge(false, `● Preview Mode (${matchesData.length} Sample Matches)`);
    updateTimestampLabel(new Date().toISOString());
    updateStaleBanner(matchesData, null);
    renderMatches();
    return;
  }

  const grid = document.getElementById("matches-grid");
  if (grid && matchesData.length === 0) {
    grid.innerHTML = `<div class="empty-state">Loading cricket data from CreaseLine backend...</div>`;
  }

  try {
    const params = new URLSearchParams({ limit: "100" });
    if (activeFilter !== "ALL") params.set("status", activeFilter);
    if (searchQuery) params.set("q", searchQuery);

    const [matchesRes, statusRes] = await Promise.all([
      fetchJsonWithTimeout(`${API_BASE}/api/matches?${params.toString()}`),
      fetchJsonWithTimeout(`${API_BASE}/api/data-status`).catch(() => null),
    ]);

    matchesData = Array.isArray(matchesRes.data) ? matchesRes.data : [];
    const liveCount = matchesData.filter((m) => m.status === "LIVE").length;
    const isLiveMode = Boolean(statusRes && statusRes.supports_live_polling);

    if (isLiveMode) {
      updateFeedBadge(true, `● Live Feed (${liveCount} Live • ${matchesData.length} Matches)`);
    } else {
      updateFeedBadge(true, `● Backend Connected (${matchesData.length} Verified Matches)`);
    }

    updateTimestampLabel((statusRes && statusRes.latest_data_update) || new Date().toISOString());
    updateStaleBanner(matchesData, statusRes);
    renderMatches();
  } catch (err) {
    console.warn("Backend fetch error:", err);
    updateFeedBadge(false, "● Backend Unavailable");
    if (grid && matchesData.length === 0) {
      grid.innerHTML = `<div class="empty-state">Unable to reach CreaseLine backend API. Please verify the server is running and retry.</div>`;
    }
  }
}

function buildMatchCardHtml(m) {
  const badgeClass =
    m.status === "LIVE"
      ? "badge-live"
      : m.status === "RESULT" || m.status === "COMPLETED"
        ? "badge-result"
        : "badge-upcoming";
  const staleTag = m.is_stale ? " (Stale)" : "";
  const dateStr = m.start_time ? new Date(m.start_time).toLocaleDateString() : "";

  return `
    <article class="match-card" onclick="openMatchModal('${escapeHtml(m.id)}')">
      <div class="match-top">
        <span class="match-series">${escapeHtml(m.series)} • ${escapeHtml(m.format)}</span>
        <span class="match-badge ${badgeClass}">${escapeHtml(m.status)}${escapeHtml(staleTag)}</span>
      </div>
      <div class="team-row">
        <span>${escapeHtml(m.teamA.name)}</span>
        <span>${escapeHtml(m.teamA.scoreText)}</span>
      </div>
      <div class="team-row">
        <span>${escapeHtml(m.teamB.name)}</span>
        <span>${escapeHtml(m.teamB.scoreText)}</span>
      </div>
      <p class="match-summary">${escapeHtml(m.status_text)}</p>
      <div class="match-meta-row">
        <span>${escapeHtml(m.venue)}</span>
        <span>${escapeHtml(dateStr)} • ${escapeHtml(m.source_provider)}</span>
      </div>
    </article>
  `;
}

function renderMatches() {
  const grid = document.getElementById("matches-grid");
  if (!grid) return;

  const filtered = matchesData.filter((m) => {
    const matchesTab =
      activeFilter === "ALL" ||
      (activeFilter === "RESULT"
        ? m.status === "RESULT" || m.status === "COMPLETED"
        : m.status === activeFilter);
    const haystack = `${m.series} ${m.teamA.name} ${m.teamB.name} ${m.venue} ${m.status_text}`.toLowerCase();
    const matchesSearch = !searchQuery || haystack.includes(searchQuery);
    return matchesTab && matchesSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">No matches found for the selected filter.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(buildMatchCardHtml).join("");
}

async function loadHistoryArchive(append = false) {
  const grid = document.getElementById("history-grid");
  const moreBtn = document.getElementById("more-history-btn");
  if (!grid) return;

  if (previewMode) {
    historyData = PREVIEW_MATCHES.filter((m) => m.status === "RESULT");
    if (moreBtn) moreBtn.style.display = "none";
    renderHistoryArchive();
    return;
  }

  if (!append) {
    historyOffset = 0;
    historyData = [];
  }

  try {
    const params = new URLSearchParams({ limit: "25", offset: String(historyOffset) });
    if (activeHistoryFilter !== "ALL") params.set("format", activeHistoryFilter);
    const res = await fetchJsonWithTimeout(`${API_BASE}/api/history?${params.toString()}`);
    const items = Array.isArray(res.data) ? res.data : [];
    historyData = [...historyData, ...items];
    historyOffset += items.length;
    if (moreBtn) {
      moreBtn.style.display = res.meta && res.meta.has_more ? "inline-flex" : "none";
    }
    renderHistoryArchive();
  } catch (err) {
    console.warn("History archive fetch error:", err);
    grid.innerHTML = `<div class="empty-state">Unable to load historical match archive.</div>`;
  }
}

function renderHistoryArchive() {
  const grid = document.getElementById("history-grid");
  if (!grid) return;
  if (historyData.length === 0) {
    grid.innerHTML = `<div class="empty-state">No archived matches found for this format.</div>`;
    return;
  }
  grid.innerHTML = historyData.map(buildMatchCardHtml).join("");
}

function renderFeaturedPlayers() {
  const quick = document.getElementById("quick-players");
  if (!quick) return;
  quick.innerHTML = FEATURED_PLAYERS.map(
    (p, idx) => `
    <button type="button" class="filter-btn ${idx === 0 ? "active" : ""}" onclick="selectFeaturedPlayer('${escapeHtml(p.name)}', this)">
      ${escapeHtml(p.name)}
    </button>
  `
  ).join("");
  selectFeaturedPlayer(FEATURED_PLAYERS[0].name);
}

function selectFeaturedPlayer(name, btn = null) {
  if (btn) {
    document.querySelectorAll("#quick-players .filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  }
  const p = FEATURED_PLAYERS.find((x) => x.name === name) || FEATURED_PLAYERS[0];
  const box = document.getElementById("player-profile-box");
  if (!box) return;

  box.innerHTML = `
    <h3 style="margin:0 0 4px;">${escapeHtml(p.name)}</h3>
    <p style="margin:0 0 12px;color:#5b6863;font-size:14px;">${escapeHtml(p.country)} • ${escapeHtml(p.role)} (Reference Career Splits)</p>
    <div style="overflow-x:auto;">
      <table class="scorecard-table">
        <thead><tr><th>Format</th><th>Mat</th><th>Runs / Wkts</th><th>Best / HS</th><th>Avg</th><th>SR / Econ</th></tr></thead>
        <tbody>
          <tr><td><strong>ODI</strong></td><td>${escapeHtml(p.odi.mat)}</td><td>${escapeHtml(p.odi.runs)}</td><td>${escapeHtml(p.odi.hs)}</td><td>${escapeHtml(p.odi.avg)}</td><td>${escapeHtml(p.odi.sr)}</td></tr>
          <tr><td><strong>T20I</strong></td><td>${escapeHtml(p.t20i.mat)}</td><td>${escapeHtml(p.t20i.runs)}</td><td>${escapeHtml(p.t20i.hs)}</td><td>${escapeHtml(p.t20i.avg)}</td><td>${escapeHtml(p.t20i.sr)}</td></tr>
          <tr><td><strong>IPL</strong></td><td>${escapeHtml(p.ipl.mat)}</td><td>${escapeHtml(p.ipl.runs)}</td><td>${escapeHtml(p.ipl.hs)}</td><td>${escapeHtml(p.ipl.avg)}</td><td>${escapeHtml(p.ipl.sr)}</td></tr>
        </tbody>
      </table>
    </div>
  `;
}

async function searchPlayers(query) {
  const clean = String(query || "").trim();
  const listEl = document.getElementById("player-results-list");
  const box = document.getElementById("player-profile-box");
  if (!clean) return;

  const featured = FEATURED_PLAYERS.find((p) => p.name.toLowerCase().includes(clean.toLowerCase()));
  if (previewMode) {
    if (featured) selectFeaturedPlayer(featured.name);
    else if (box) box.innerHTML = `<p style="margin:0;color:#5b6863;">No preview player found for "${escapeHtml(clean)}".</p>`;
    return;
  }

  try {
    const res = await fetchJsonWithTimeout(`${API_BASE}/api/players?q=${encodeURIComponent(clean)}&limit=8`);
    const rows = Array.isArray(res.data) ? res.data : [];
    if (rows.length === 0) {
      if (listEl) listEl.innerHTML = "";
      if (featured) selectFeaturedPlayer(featured.name);
      else if (box) box.innerHTML = `<p style="margin:0;color:#5b6863;">No ingested players found for "${escapeHtml(clean)}".</p>`;
      return;
    }

    if (listEl) {
      listEl.innerHTML = rows
        .map(
          (p, i) => `
          <button type="button" class="filter-btn ${i === 0 ? "active" : ""}" onclick="showBackendPlayer('${escapeHtml(p.name)}', '${escapeHtml(p.source_provider)}', '${escapeHtml(p.registry_id || "N/A")}', this)">
            ${escapeHtml(p.name)}
          </button>
        `
        )
        .join("");
    }
    showBackendPlayer(rows[0].name, rows[0].source_provider, rows[0].registry_id || "N/A");
  } catch (err) {
    console.warn("Player search failed:", err);
  }
}

function showBackendPlayer(name, provider, registryId, btn = null) {
  if (btn) {
    document.querySelectorAll("#player-results-list .filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  }
  const box = document.getElementById("player-profile-box");
  if (!box) return;
  box.innerHTML = `
    <h3 style="margin:0 0 4px;">${escapeHtml(name)}</h3>
    <p style="margin:0;color:#5b6863;font-size:14px;">Source: ${escapeHtml(provider)} • Registry ID: ${escapeHtml(registryId)}</p>
  `;
}

async function loadStandings() {
  const heading = document.querySelector("#standings h2");
  const subtitle = document.querySelector("#standings .section-subtitle");
  const selectEl = document.getElementById("series-select");

  try {
    const seriesRes = await fetchJsonWithTimeout(`${API_BASE}/api/series?limit=25`);
    const withStandings = (seriesRes.data || []).filter((s) => s.has_standings);

    if (withStandings.length === 0) {
      standingsData = [];
      if (selectEl) selectEl.style.display = "none";
      if (heading) heading.textContent = "Series Points Table";
      if (subtitle) subtitle.textContent = "No verified tournament standings available right now.";
      renderStandings();
      return;
    }

    if (selectEl) {
      selectEl.style.display = "inline-block";
      selectEl.innerHTML = withStandings
        .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} ${escapeHtml(s.season || "")}</option>`)
        .join("");
      selectEl.onchange = () => fetchSeriesStandings(selectEl.value);
    }

    await fetchSeriesStandings(withStandings[0].id);
  } catch (err) {
    console.warn("Series standings load failed:", err);
    standingsData = [];
    renderStandings();
  }
}

async function fetchSeriesStandings(seriesId) {
  const heading = document.querySelector("#standings h2");
  const subtitle = document.querySelector("#standings .section-subtitle");

  try {
    const res = await fetchJsonWithTimeout(`${API_BASE}/api/series/${encodeURIComponent(seriesId)}/standings`);
    const payload = res.data || {};
    standingsData = payload.rows || [];
    if (heading) heading.textContent = `${payload.series_name || "Tournament"} — Points Table`;
    if (subtitle) subtitle.textContent = `Source: ${payload.source_provider || "verified provider"}`;
  } catch (err) {
    console.warn("Standings fetch error:", err);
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
          No official tournament points table available for the currently tracked series.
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

function renderScorecardHtml(scorecard) {
  if (!scorecard || !Array.isArray(scorecard.innings) || scorecard.innings.length === 0) {
    return `<p style="color:#5b6863;font-size:13px;">Full scorecard is not available for this match yet.</p>`;
  }

  return scorecard.innings
    .map((inn) => {
      const batRows = (inn.batting || [])
        .map(
          (b) => `
          <tr>
            <td><strong>${escapeHtml(b.name)}</strong><br><small style="color:#5b6863;">${escapeHtml(b.dismissal || "")}</small></td>
            <td>${escapeHtml(b.runs ?? "-")}</td>
            <td>${escapeHtml(b.balls ?? "-")}</td>
            <td>${escapeHtml(b.fours ?? "-")}</td>
            <td>${escapeHtml(b.sixes ?? "-")}</td>
            <td>${escapeHtml(b.strike_rate ?? "-")}</td>
          </tr>`
        )
        .join("");

      const bowlRows = (inn.bowling || [])
        .map(
          (bw) => `
          <tr>
            <td><strong>${escapeHtml(bw.name)}</strong></td>
            <td>${escapeHtml(bw.overs ?? "-")}</td>
            <td>${escapeHtml(bw.runs ?? "-")}</td>
            <td>${escapeHtml(bw.wickets ?? "-")}</td>
            <td>${escapeHtml(bw.economy ?? "-")}</td>
          </tr>`
        )
        .join("");

      return `
        <div style="margin-top:14px;">
          <h4 style="margin:0 0 6px;">${escapeHtml(inn.batting_team)} — ${escapeHtml(inn.runs)}/${escapeHtml(inn.wickets)} (${escapeHtml(inn.overs || "-")} ov)</h4>
          ${batRows ? `<table class="scorecard-table"><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>${batRows}</tbody></table>` : ""}
          ${bowlRows ? `<table class="scorecard-table"><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead><tbody>${bowlRows}</tbody></table>` : ""}
        </div>
      `;
    })
    .join("");
}

function renderProgressChartHtml(match, scorecard) {
  const innings = scorecard && Array.isArray(scorecard.innings) ? scorecard.innings : [];
  if (innings.length === 0) {
    return `<p style="color:#5b6863;font-size:13px;">Innings progression data is unavailable for this match.</p>`;
  }
  const maxRuns = Math.max(...innings.map((i) => Number(i.runs || 0)), 100);
  const bars = innings
    .map((inn, idx) => {
      const runs = Number(inn.runs || 0);
      const ovNum = parseFloat(inn.overs || "20") || 20;
      const rr = (runs / Math.max(ovNum, 1)).toFixed(2);
      const pct = Math.min(100, Math.round((modalChartMode === "runrate" ? Number(rr) * 6 : runs) / (modalChartMode === "runrate" ? 90 : maxRuns) * 100));
      const color = idx % 2 === 0 ? "#176b4b" : "#17231f";
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;">
            <span>${escapeHtml(inn.batting_team)}</span>
            <span>${modalChartMode === "runrate" ? `${escapeHtml(rr)} RPO` : `${escapeHtml(runs)}/${escapeHtml(inn.wickets)} (${escapeHtml(inn.overs || "-")} ov)`}</span>
          </div>
          <div style="height:10px;background:#e2e8e5;border-radius:999px;overflow:hidden;margin-top:4px;">
            <div style="width:${pct}%;height:100%;background:${color};"></div>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
      <strong style="font-size:13px;">Innings Comparison</strong>
      <select id="modal-chart-mode" class="search-input" style="min-width:170px;padding:4px 10px;font-size:12px;" onchange="modalChartMode=this.value;renderModalTabContent()">
        <option value="worm" ${modalChartMode === "worm" ? "selected" : ""}>Total Runs</option>
        <option value="runrate" ${modalChartMode === "runrate" ? "selected" : ""}>Run Rate (RPO)</option>
      </select>
    </div>
    <div class="chart-box">${bars}</div>
  `;
}

function renderModalTabContent() {
  const container = document.getElementById("modal-tab-content");
  if (!container || !currentModalMatch) return;
  if (modalActiveTab === "scorecard") {
    container.innerHTML = currentModalScorecard
      ? renderScorecardHtml(currentModalScorecard)
      : `<p style="color:#5b6863;font-size:13px;">Loading scorecard...</p>`;
  } else if (modalActiveTab === "progress") {
    container.innerHTML = renderProgressChartHtml(currentModalMatch, currentModalScorecard);
  } else {
    container.innerHTML = `
      <ul style="margin:0;padding-left:18px;line-height:1.7;font-size:14px;">
        <li><strong>Status:</strong> ${escapeHtml(currentModalMatch.status_text)}</li>
        <li><strong>Format:</strong> ${escapeHtml(currentModalMatch.format)}</li>
        <li><strong>Venue:</strong> ${escapeHtml(currentModalMatch.venue)}</li>
        <li><strong>Source:</strong> ${escapeHtml(currentModalMatch.source_provider)} (${escapeHtml(currentModalMatch.data_freshness)})</li>
      </ul>
    `;
  }
}

function setModalTab(tab) {
  modalActiveTab = tab;
  document.querySelectorAll("[data-mtab]").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-mtab") === tab);
  });
  renderModalTabContent();
}

async function openMatchModal(matchId) {
  const match = [...matchesData, ...historyData].find((m) => m.id === matchId);
  if (!match) return;

  currentModalMatch = match;
  currentModalScorecard = null;
  modalActiveTab = "scorecard";

  const modal = document.getElementById("match-modal");
  const modalBody = document.getElementById("modal-body");
  if (!modal || !modalBody) return;

  modalBody.innerHTML = `
    <h3 id="modal-title" style="margin:0 0 6px;">${escapeHtml(match.teamA.name)} vs ${escapeHtml(match.teamB.name)}</h3>
    <p style="margin:0 0 8px;color:#5b6863;font-size:14px;">${escapeHtml(match.series)} • ${escapeHtml(match.format)} • ${escapeHtml(match.venue)}</p>
    <p style="margin:0 0 10px;font-weight:700;color:#176b4b;">${escapeHtml(match.status_text)}</p>
    <div class="modal-tabs">
      <button type="button" data-mtab="scorecard" class="filter-btn active" onclick="setModalTab('scorecard')">Scorecard</button>
      <button type="button" data-mtab="progress" class="filter-btn" onclick="setModalTab('progress')">Game Progress</button>
      <button type="button" data-mtab="details" class="filter-btn" onclick="setModalTab('details')">Match Info</button>
    </div>
    <div id="modal-tab-content">Loading scorecard...</div>
  `;
  modal.style.display = "flex";

  if (previewMode) {
    currentModalScorecard = { innings: [] };
    renderModalTabContent();
    return;
  }

  try {
    const res = await fetchJsonWithTimeout(`${API_BASE}/api/matches/${encodeURIComponent(matchId)}/scorecard`);
    currentModalScorecard = res.data;
    renderModalTabContent();
  } catch (err) {
    const el = document.getElementById("modal-tab-content");
    if (el) el.innerHTML = `<p style="color:#5b6863;font-size:13px;">Could not load scorecard (${escapeHtml(err.message)}).</p>`;
  }
}

function closeMatchModal() {
  const modal = document.getElementById("match-modal");
  if (modal) modal.style.display = "none";
}

function connectRealtimeStream() {
  if (previewMode || typeof EventSource === "undefined") return;
  if (sseSource) sseSource.close();
  sseSource = new EventSource(`${API_BASE}/api/stream`);
  sseSource.addEventListener("match_update", () => {
    loadMatches();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  loadMatches();
  loadHistoryArchive(false);
  renderFeaturedPlayers();
  loadStandings();
  connectRealtimeStream();

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.getAttribute("data-filter") || "ALL";
      loadMatches();
    });
  });

  document.querySelectorAll("[data-hfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-hfilter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeHistoryFilter = btn.getAttribute("data-hfilter") || "ALL";
      loadHistoryArchive(false);
    });
  });

  document.getElementById("load-history-btn")?.addEventListener("click", () => loadHistoryArchive(false));
  document.getElementById("more-history-btn")?.addEventListener("click", () => loadHistoryArchive(true));

  document.getElementById("player-search-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("player-search-input")?.value || "";
    searchPlayers(val);
  });

  document.getElementById("toggle-preview-btn")?.addEventListener("click", (e) => {
    previewMode = !previewMode;
    e.target.textContent = previewMode ? "Switch to Live Backend" : "Switch to Preview Data";
    e.target.classList.toggle("active", previewMode);
    loadMatches();
    loadHistoryArchive(false);
  });

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(loadMatches, 250);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMatchModal();
  });

  setInterval(() => {
    if (!previewMode) loadMatches();
  }, 60000);
});
