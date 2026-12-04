const CRICKET_API_KEY = "5ebd5062-faaa-4357-a040-a991550ff58b";

const MATCHES_API_URL = `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(CRICKET_API_KEY)}&offset=0`;
const SERIES_POINTS_API_BASE = `https://api.cricapi.com/v1/series_points?apikey=${encodeURIComponent(CRICKET_API_KEY)}`;

// Major international teams, premier T20 leagues, Indian domestic & T10 leagues
const MAJOR_CRICKET_KEYWORDS = [
  "india", "australia", "england", "south africa", "new zealand",
  "pakistan", "sri lanka", "west indies", "bangladesh", "afghanistan",
  "ireland", "zimbabwe", "netherlands", "scotland", "namibia", "nepal", "usa", "oman",
  "icc", "world cup", "champions trophy", "ashes", "border-gavaskar",
  "ipl", "indian premier league", "wpl", "bbl", "big bash", "psl", "cpl",
  "sa20", "ilt20", "the hundred", "mlc", "major league cricket",
  "syed mushtaq", "ranji", "vijay hazare",
  "t10", "abu dhabi t10", "zim afro t10", "us masters t10", "lanka t10", "european cricket"
];

let matchesData = [];
let standingsData = [];
let activeFilter = "ALL";
let searchQuery = "";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isMajorMatch(matchObj) {
  const haystack = `${matchObj.name || ""} ${(matchObj.teams || []).join(" ")} ${matchObj.series || ""}`.toLowerCase();
  if (haystack.includes("softball") || haystack.includes("tape ball")) {
    return false;
  }
  return MAJOR_CRICKET_KEYWORDS.some((kw) => haystack.includes(kw));
}

function updateFeedBadge(isLiveApi, labelText) {
  const pill = document.getElementById("feed-status");
  if (!pill) return;
  pill.textContent = labelText || (isLiveApi ? "● Live Cricket API (International, Leagues & T10)" : "● Feed Offline");
  pill.className = `status-pill ${isLiveApi ? "status-live" : "status-sim"}`;
}

async function loadRealPointsTable(seriesId, seriesName) {
  const heading = document.querySelector("#standings h2");
  const subtitle = document.querySelector("#standings .section-subtitle");

  if (!seriesId) {
    standingsData = [];
    if (heading) heading.textContent = "Series Points Table";
    if (subtitle) subtitle.textContent = "No active tournament standings available right now.";
    renderStandings();
    return;
  }

  try {
    const res = await fetch(`${SERIES_POINTS_API_BASE}&id=${encodeURIComponent(seriesId)}`);
    const json = await res.json();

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
      if (heading) heading.textContent = "Series Points Table";
      if (subtitle) subtitle.textContent = "Points table not published for current bilateral matches.";
    }
  } catch (err) {
    console.warn("Points table fetch failed:", err);
    standingsData = [];
  }

  renderStandings();
}

async function loadLiveMatches() {
  try {
    const response = await fetch(MATCHES_API_URL);
    const payload = await response.json();

    if (payload.status !== "success" || !Array.isArray(payload.data)) {
      updateFeedBadge(false, `● API Notice: ${payload.reason || "Unable to load matches"}`);
      return;
    }

    // Filter out minor softball/tape-ball matches; fallback to non-softball matches if needed
    let filteredRaw = payload.data.filter(isMajorMatch);
    if (filteredRaw.length === 0) {
      filteredRaw = payload.data.filter((m) => !(m.name || "").toLowerCase().includes("softball"));
    }

    // Sort LIVE matches first, then UPCOMING, then RESULT
    const priority = { LIVE: 0, UPCOMING: 1, RESULT: 2 };

    matchesData = filteredRaw
      .map((m, idx) => {
        const t1 = m.teamInfo?.[0] || { name: m.teams?.[0] || "Team A", shortname: "T1" };
        const t2 = m.teamInfo?.[1] || { name: m.teams?.[1] || "Team B", shortname: "T2" };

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
          id: m.id || `api-match-${idx}`,
          seriesId: m.series_id || null,
          series: m.name || m.matchType?.toUpperCase() || "International Cricket",
          status: statusLabel,
          format: (m.matchType || "T20").toUpperCase(),
          teamA: {
            name: t1.name,
            code: t1.shortname || t1.name.slice(0, 3).toUpperCase(),
            score: s1 ? s1.r : null,
            wickets: s1 ? s1.w : null,
            overs: s1 ? String(s1.o) : null
          },
          teamB: {
            name: t2.name,
            code: t2.shortname || t2.name.slice(0, 3).toUpperCase(),
            score: s2 ? s2.r : null,
            wickets: s2 ? s2.w : null,
            overs: s2 ? String(s2.o) : null
          },
          summary: m.status || "Scheduled",
          venue: m.venue || "International Venue",
          commentary: [
            `Status: ${m.status || "Updates active"}`,
            `Format: ${(m.matchType || "Cricket").toUpperCase()} • Venue: ${m.venue || "TBA"}`
          ]
        };
      })
      .sort((a, b) => priority[a.status] - priority[b.status])
      .slice(0, 12);

    updateFeedBadge(true, `● Live Cricket API (${matchesData.length} Matches)`);
    renderMatches();

    // Load real points table for the first match that has a seriesId
    const matchWithSeries = matchesData.find((m) => m.seriesId);
    if (matchWithSeries) {
      await loadRealPointsTable(matchWithSeries.seriesId, matchWithSeries.series.split(",")[0]);
    } else {
      await loadRealPointsTable(null, "");
    }
  } catch (err) {
    console.warn("Live API fetch error:", err);
    updateFeedBadge(false, "● Network Error Loading Live API");
  }
}

function formatScore(team) {
  if (team.score === null || team.score === undefined) return "Yet to bat";
  const wkts = team.wickets !== null && team.wickets !== undefined ? `/${team.wickets}` : "";
  const ovs = team.overs ? ` (${team.overs})` : "";
  return `${team.score}${wkts}${ovs}`;
}

function renderMatches() {
  const grid = document.getElementById("matches-grid");
  if (!grid) return;

  const filtered = matchesData.filter((m) => {
    const matchesTab = activeFilter === "ALL" || m.status === activeFilter;
    const haystack = `${m.series} ${m.teamA.name} ${m.teamB.name} ${m.venue} ${m.summary}`.toLowerCase();
    const matchesSearch = !searchQuery || haystack.includes(searchQuery);
    return matchesTab && matchesSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">No international, major league, or T10 matches found for this filter right now.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((m) => {
      const badgeClass =
        m.status === "LIVE" ? "badge-live" : m.status === "RESULT" ? "badge-result" : "badge-upcoming";

      return `
        <article class="match-card" onclick="openMatchModal('${escapeHtml(m.id)}')">
          <div class="match-top">
            <span class="match-series">${escapeHtml(m.series)}</span>
            <span class="match-badge ${badgeClass}">${escapeHtml(m.status)}</span>
          </div>
          <div class="team-row">
            <span>${escapeHtml(m.teamA.name)}</span>
            <span>${escapeHtml(formatScore(m.teamA))}</span>
          </div>
          <div class="team-row">
            <span>${escapeHtml(m.teamB.name)}</span>
            <span>${escapeHtml(formatScore(m.teamB))}</span>
          </div>
          <p class="match-summary">${escapeHtml(m.summary)}</p>
        </article>
      `;
    })
    .join("");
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

function openMatchModal(matchId) {
  const match = matchesData.find((m) => m.id === matchId);
  if (!match) return;

  const modal = document.getElementById("match-modal");
  const modalBody = document.getElementById("modal-body");
  if (!modal || !modalBody) return;

  modalBody.innerHTML = `
    <h3 id="modal-title" style="margin:0 0 6px;">${escapeHtml(match.teamA.name)} vs ${escapeHtml(match.teamB.name)}</h3>
    <p style="margin:0 0 10px;color:#5b6863;font-size:14px;">${escapeHtml(match.series)} • ${escapeHtml(match.venue)}</p>
    <p style="margin:0 0 14px;font-weight:700;color:#176b4b;">${escapeHtml(match.summary)}</p>
    <hr style="border:none;border-top:1px solid #e2e8e5;margin:12px 0;" />
    <h4 style="margin:0 0 8px;">Match Details</h4>
    <ul style="margin:0;padding-left:18px;line-height:1.6;">
      ${match.commentary.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
    </ul>
  `;
  modal.style.display = "flex";
}

function closeMatchModal() {
  const modal = document.getElementById("match-modal");
  if (modal) modal.style.display = "none";
}

document.addEventListener("DOMContentLoaded", () => {
  loadLiveMatches();

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.getAttribute("data-filter") || "ALL";
      renderMatches();
    });
  });

  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderMatches();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMatchModal();
  });

  // Refresh every 2 minutes so 2 API calls/cycle fit comfortably inside your 100 hits/day free quota
  setInterval(loadLiveMatches, 120000);
});
