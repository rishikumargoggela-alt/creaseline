// 1. PASTE YOUR FREE CRICKETDATA.ORG API KEY INSIDE THE QUOTES BELOW:
const CRICKET_API_KEY = "https://api.cricapi.com/v1/match_xi?apikey=5ebd5062-faaa-4357-a040-a991550ff58b&id=78258d15-cab5-452e-9331-0801fd16acf7";

const FEED_API_URL = CRICKET_API_KEY && CRICKET_API_KEY !== "https://api.cricapi.com/v1/match_xi?apikey=5ebd5062-faaa-4357-a040-a991550ff58b&id=78258d15-cab5-452e-9331-0801fd16acf7"
  ? `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(CRICKET_API_KEY)}&offset=0`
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

// ICC T20 Series Points Table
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

// Update Status Pill (Live API vs Simulated)
function updateFeedBadge(isLiveApi, labelText) {
  const pill = document.getElementById("feed-status") || document.querySelector(".status-pill, .feed-badge");
  if (!pill) return;
  pill.textContent = labelText || (isLiveApi ? "● Live Cricket API" : "● Simulated Live Feed");
  pill.style.background = isLiveApi ? "#e6f6ec" : "#fff7e6";
  pill.style.color = isLiveApi ? "#137333" : "#9a6700";
}

// Fetch Real-Time Scores from CricketData.org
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

// Simulated Ball-by-Ball Fallback (when no API key is configured)
function simulateLiveBall() {
  const liveMatch = matchesData.find((m) => m.status === "LIVE");
  if (!liveMatch || liveMatch.teamA.score === null) return;

  const outcomes = [0, 1, 1, 2, 4, 6];
  const runs = outcomes[Math.floor(Math.random() * outcomes.length)];
  liveMatch.teamA.score += runs;

  const [ov, ball] = liveMatch.teamA.overs.split(".").map(Number);
  const nextBall = ball + 1 >= 6 ? 0 : ball + 1;
  const nextOv = ball + 1 >= 6 ? ov + 1 : ov;
  liveMatch.teamA.overs = `${nextOv}.${nextBall}`;

  liveMatch.commentary.unshift(
    `${liveMatch.teamA.overs}: ${runs === 6 ? "SIX! Massive hit!" : runs === 4 ? "FOUR! Crisp boundary." : `${runs} run(s) added.`}`
  );
  if (liveMatch.commentary.length > 6) liveMatch.commentary.pop();

  renderMatches();
}

// Render Match Cards
function renderMatches() {
  const grid = document.getElementById("matches-grid") || document.querySelector(".matches-grid, .cards-grid");
  if (!grid) return;

  const filtered = matchesData.filter((m) => {
    const matchesTab = activeFilter === "ALL" || m.status === activeFilter;
    const text = `${m.series} ${m.teamA.name} ${m.teamB.name} ${m.venue} ${m.summary}`.toLowerCase();
    const matchesSearch = !searchQuery || text.includes(searchQuery);
    return matchesTab && matchesSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<p style="padding:1.5rem;color:#5f6b66;">No matches found matching your filter.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((m) => {
      const scoreAStr = m.teamA.score !== null ? `${m.teamA.score}/${m.teamA.wickets} (${m.teamA.overs})` : "Yet to bat";
      const scoreBStr = m.teamB.score !== null ? `${m.teamB.score}/${m.teamB.wickets} (${m.teamB.overs})` : "Yet to bat";
      const badgeColor = m.status === "LIVE" ? "#d93025" : m.status === "RESULT" ? "#176b4b" : "#b06000";

      return `
        <article class="match-card" onclick="openMatchModal('${m.id}')" style="cursor:pointer;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:12px;color:#5f6b66;font-weight:600;">${m.series}</span>
            <span style="font-size:11px;font-weight:700;color:#fff;background:${badgeColor};padding:2px 8px;border-radius:999px;">${m.status}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin:6px 0;font-weight:700;">
            <span>${m.teamA.name}</span>
            <span>${scoreAStr}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin:6px 0;font-weight:700;">
            <span>${m.teamB.name}</span>
            <span>${scoreBStr}</span>
          </div>
          <p style="margin-top:10px;font-size:13px;color:#176b4b;font-weight:600;">${m.summary}</p>
        </article>
      `;
    })
    .join("");
}

// Render Points Table
function renderStandings() {
  const tbody = document.getElementById("standings-body") || document.querySelector("#points-table tbody, table tbody");
  if (!tbody) return;

  tbody.innerHTML = standingsData
    .map(
      (row) => `
      <tr>
        <td>${row.pos}</td>
        <td><strong>${row.team}</strong></td>
        <td>${row.played}</td>
        <td>${row.won}</td>
        <td>${row.lost}</td>
        <td>${row.nrr}</td>
        <td><strong>${row.pts}</strong></td>
      </tr>
    `
    )
    .join("");
}

// Match Details Modal
function openMatchModal(matchId) {
  const match = matchesData.find((m) => m.id === matchId);
  if (!match) return;

  const modal = document.getElementById("match-modal");
  const modalBody = document.getElementById("modal-body");
  if (!modal || !modalBody) return;

  modalBody.innerHTML = `
    <h3 style="margin-top:0;">${match.teamA.name} vs ${match.teamB.name}</h3>
    <p style="color:#5f6b66;font-size:14px;">${match.series} • ${match.venue}</p>
    <p style="font-weight:700;color:#176b4b;">${match.summary}</p>
    <hr style="border:none;border-top:1px solid #e5ebe8;margin:12px 0;" />
    <h4>Match Updates & Commentary</h4>
    <ul style="padding-left:18px;line-height:1.6;">
      ${match.commentary.map((line) => `<li>${line}</li>`).join("")}
    </ul>
  `;
  modal.style.display = "flex";
}

function closeMatchModal() {
  const modal = document.getElementById("match-modal");
  if (modal) modal.style.display = "none";
}

// Initialize App & Event Listeners
document.addEventListener("DOMContentLoaded", () => {
  renderStandings();
  loadLiveMatches();

  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeFilter = btn.getAttribute("data-filter");
      renderMatches();
    });
  });

  const searchInput = document.getElementById("search-input") || document.querySelector("input[type='search'], input[placeholder*='Search']");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderMatches();
    });
  }

  // Refresh every 60 seconds (keeps your free 100 hits/day API quota safe)
  setInterval(() => {
    if (FEED_API_URL) {
      loadLiveMatches();
    } else {
      simulateLiveBall();
    }
  }, 60000);
});
