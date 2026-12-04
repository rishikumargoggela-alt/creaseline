// 1. PASTE YOUR FREE CRICKETDATA.ORG API KEY INSIDE THE QUOTES BELOW:
const CRICKET_API_KEY = "5ebd5062-faaa-4357-a040-a991550ff58b";

const FEED_API_URL =
  CRICKET_API_KEY && CRICKET_API_KEY.trim() !== "" && CRICKET_API_KEY !== "5ebd5062-faaa-4357-a040-a991550ff58b"
    ? `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(CRICKET_API_KEY.trim())}&offset=0`
    : "";

// Fallback / Local & Simulated Match Data
let matchesData = [
  {
    id: "ind-aus-t20",
    series: "ICC T20 Series • 3rd T20I",
    status: "LIVE",
    format: "T20I",
    teamA: { name: "India", code: "IND", score: 178, wickets: 4, overs: "18.2" },
    teamB: { name: "Australia", code: "AUS", score: 174, wickets: 7, overs: "20.0" },
    summary: "India need 5 runs in 10 balls • RRR: 3.00",
    venue: "Wankhede Stadium, Mumbai",
    commentary: [
      "18.2: Hardik Pandya to Zampa — FOUR! Driven cleanly through extra cover.",
      "18.1: Hardik Pandya to Suryakumar — 1 run, tucked toward square leg.",
      "17.6: Starc to Hardik Pandya — SIX! Lofted high over long-on!"
    ]
  },
  {
    id: "eng-sa-odi",
    series: "Bilateral ODI Series • 2nd ODI",
    status: "LIVE",
    format: "ODI",
    teamA: { name: "England", code: "ENG", score: 242, wickets: 6, overs: "43.4" },
    teamB: { name: "South Africa", code: "SA", score: null, wickets: null, overs: null },
    summary: "South Africa elected to bowl first • CRR: 5.54",
    venue: "Lord's, London",
    commentary: [
      "43.4: Rabada to Brook — 2 runs, clipped wide of mid-wicket.",
      "43.3: Rabada to Brook — Dot ball, good length outside off."
    ]
  },
  {
    id: "nz-pak-test",
    series: "ICC World Test Championship • Day 3",
    status: "RESULT",
    format: "Test",
    teamA: { name: "New Zealand", code: "NZ", score: 348, wickets: 10, overs: "98.4" },
    teamB: { name: "Pakistan", code: "PAK", score: 289, wickets: 10, overs: "84.1" },
    summary: "New Zealand won by 59 runs",
    venue: "Basin Reserve, Wellington",
    commentary: [
      "84.1: Matt Henry cleans up the tail — New Zealand seal a 59-run victory."
    ]
  },
  {
    id: "wi-sl-t20",
    series: "Caribbean T20 Cup • 1st T20I",
    status: "UPCOMING",
    format: "T20I",
    teamA: { name: "West Indies", code: "WI", score: null, wickets: null, overs: null },
    teamB: { name: "Sri Lanka", code: "SL", score: null, wickets: null, overs: null },
    summary: "Starts today at 7:30 PM IST",
    venue: "Kensington Oval, Bridgetown",
    commentary: [
      "Toss scheduled 30 minutes prior to first ball."
    ]
  }
];

// Series Points Table Data
const standingsData = [
  { pos: 1, team: "India", played: 5, won: 4, lost: 1, nrr: "+1.425", pts: 8 },
  { pos: 2, team: "Australia", played: 5, won: 4, lost: 1, nrr: "+0.980", pts: 8 },
  { pos: 3, team: "South Africa", played: 5, won: 3, lost: 2, nrr: "+0.412", pts: 6 },
  { pos: 4, team: "England", played: 5, won: 2, lost: 3, nrr: "-0.115", pts: 4 },
  { pos: 5, team: "New Zealand", played: 5, won: 2, lost: 3, nrr: "-0.340", pts: 4 },
  { pos: 6, team: "Pakistan", played: 5, won: 0, lost: 5, nrr: "-1.890", pts: 0 }
];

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

function updateFeedBadge(isLiveApi, labelText) {
  const pill = document.getElementById("feed-status");
  if (!pill) return;
  pill.textContent = labelText || (isLiveApi ? "● Live Cricket API" : "● Simulated Live Feed");
  pill.className = `status-pill ${isLiveApi ? "status-live" : "status-sim"}`;
}

async function loadLiveMatches() {
  if (!FEED_API_URL) {
    updateFeedBadge(false, "● Simulated Live Feed");
    renderMatches();
    return;
  }

  try {
    const response = await fetch(FEED_API_URL);
    const payload = await response.json();

    if (payload.status !== "success" || !Array.isArray(payload.data) || payload.data.length === 0) {
      updateFeedBadge(false, "● Simulated Live Feed (No Active API Matches)");
      renderMatches();
      return;
    }

    matchesData = payload.data.slice(0, 12).map((m, idx) => {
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
        summary: m.status || "Match in progress",
        venue: m.venue || "International Venue",
        commentary: [
          `Status: ${m.status || "Live updates active"}`,
          `Format: ${(m.matchType || "Cricket").toUpperCase()} • Venue: ${m.venue || "TBA"}`
        ]
      };
    });

    updateFeedBadge(true, "● Live Cricket API");
    renderMatches();
  } catch (err) {
    console.warn("Live API fetch error, using fallback feed:", err);
    updateFeedBadge(false, "● Simulated Live Feed");
    renderMatches();
  }
}

function simulateLiveBall() {
  const liveMatch = matchesData.find((m) => m.status === "LIVE");
  if (!liveMatch || liveMatch.teamA.score === null) return;

  const outcomes = [0, 1, 1, 2, 4, 6];
  const runs = outcomes[Math.floor(Math.random() * outcomes.length)];
  liveMatch.teamA.score += runs;

  const [ov, ball] = String(liveMatch.teamA.overs || "0.0").split(".").map(Number);
  const safeOv = Number.isFinite(ov) ? ov : 0;
  const safeBall = Number.isFinite(ball) ? ball : 0;
  const nextBall = safeBall + 1 >= 6 ? 0 : safeBall + 1;
  const nextOv = safeBall + 1 >= 6 ? safeOv + 1 : safeOv;
  liveMatch.teamA.overs = `${nextOv}.${nextBall}`;

  liveMatch.commentary.unshift(
    `${liveMatch.teamA.overs}: ${
      runs === 6 ? "SIX! Massive hit!" : runs === 4 ? "FOUR! Crisp boundary." : `${runs} run(s) added.`
    }`
  );
  if (liveMatch.commentary.length > 6) liveMatch.commentary.pop();

  renderMatches();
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
    grid.innerHTML = `<div class="empty-state">No matches found matching your filter or search.</div>`;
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
    <h4 style="margin:0 0 8px;">Match Updates &amp; Commentary</h4>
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
  renderStandings();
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

  // Refresh every 60 seconds (keeps your free 100 hits/day API quota safe)
  setInterval(() => {
    if (FEED_API_URL) {
      loadLiveMatches();
    } else {
      simulateLiveBall();
    }
  }, 60000);
});
