// =================================
// CREASELINE - LIVE SCORE ENGINE
// =================================

const matchesData = [
    {
        id: "m1",
        series: "ICC T20 Series",
        venue: "Wankhede Stadium",
        status: "live",
        teamA: { name: "India", score: 164, wickets: 4, overs: 17, balls: 2 },
        teamB: { name: "Australia", score: 171, wickets: 6, overs: 20, balls: 0 },
        target: 172,
        recentBalls: [1, 4, 0, "W", 6, 1],
        commentary: [
            "17.2 — Starc to Suryakumar, 1 run, tucked neatly behind square leg.",
            "17.1 — Starc to Pandya, SIX! Launched high over long-on!"
        ],
        summary: "India need 8 runs off 16 balls",
        batting: [
            { name: "Suryakumar Yadav*", runs: 54, balls: 28, fours: 5, sixes: 3 },
            { name: "Hardik Pandya*", runs: 22, balls: 11, fours: 2, sixes: 1 },
            { name: "Virat Kohli", runs: 46, balls: 34, fours: 4, sixes: 1 }
        ],
        bowling: [
            { name: "Mitchell Starc", overs: "3.2", runs: 34, wickets: 2 },
            { name: "Adam Zampa", overs: "4.0", runs: 29, wickets: 1 }
        ]
    },
    {
        id: "m2",
        series: "Sheffield Shield",
        venue: "MCG, Melbourne",
        status: "live",
        teamA: { name: "Victoria", score: 248, wickets: 5, overs: 64, balls: 1 },
        teamB: { name: "NSW", score: 312, wickets: 10, overs: 88, balls: 0 },
        target: null,
        recentBalls: [0, 0, 2, 0, 1, 0],
        commentary: [
            "64.1 — Lyon to Handscomb, no run, defended solidly off the front foot."
        ],
        summary: "Day 2 - Session 2 • Victoria trail by 64 runs",
        batting: [
            { name: "Peter Handscomb*", runs: 88, balls: 142, fours: 9, sixes: 0 },
            { name: "Will Sutherland*", runs: 31, balls: 54, fours: 3, sixes: 0 }
        ],
        bowling: [
            { name: "Nathan Lyon", overs: "21.1", runs: 68, wickets: 3 },
            { name: "Sean Abbott", overs: "15.0", runs: 52, wickets: 2 }
        ]
    },
    {
        id: "m3",
        series: "ODI Bilateral",
        venue: "Edgbaston",
        status: "upcoming",
        teamA: { name: "England", score: null, wickets: null, overs: null, balls: null },
        teamB: { name: "South Africa", score: null, wickets: null, overs: null, balls: null },
        target: null,
        recentBalls: [],
        commentary: [],
        summary: "Starts tomorrow at 15:30 IST",
        batting: [],
        bowling: []
    },
    {
        id: "m4",
        series: "T20 International",
        venue: "R. Premadasa Stadium",
        status: "recent",
        teamA: { name: "Sri Lanka", score: 158, wickets: 8, overs: 20, balls: 0 },
        teamB: { name: "New Zealand", score: 162, wickets: 3, overs: 18, balls: 2 },
        target: null,
        recentBalls: [1, 2, 4, 1, 6],
        commentary: [
            "18.2 — Hasaranga to Ravindra, SIX! Finished in style over mid-wicket."
        ],
        summary: "New Zealand won by 7 wickets",
        batting: [
            { name: "Rachin Ravindra*", runs: 68, balls: 45, fours: 6, sixes: 2 },
            { name: "Daryl Mitchell*", runs: 41, balls: 26, fours: 3, sixes: 2 }
        ],
        bowling: [
            { name: "Wanindu Hasaranga", overs: "4.0", runs: 27, wickets: 2 }
        ]
    }
];

const CRICKET_API_KEY = ""; // Paste your CricketData.org API key here when ready
const FEED_API_URL = CRICKET_API_KEY
    ? `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(CRICKET_API_KEY)}&offset=0`
    : null;

const newsData = [
    {
        tag: "Match Report",
        title: "Death-over surge puts India on the brink in Mumbai thriller",
        desc: "Suryakumar Yadav's fifty keeps the chase ahead of the asking rate heading into the final three overs at Wankhede."
    },
    {
        tag: "Series Preview",
        title: "England name pace-heavy XI ahead of Edgbaston ODI opener",
        desc: "New-ball swing expected under overcast skies as South Africa prepare for a three-match bilateral clash."
    },
    {
        tag: "Stats Corner",
        title: "Why middle-overs spin economy decides modern T20 chases",
        desc: "Teams conceding under 6.5 RPO between overs 7 and 15 win nearly 70% of evening fixtures."
    }
];

const standingsData = [
    { pos: 1, team: "India", played: 4, won: 3, lost: 1, nr: 0, nrr: "+1.420", pts: 6, qualify: true },
    { pos: 2, team: "New Zealand", played: 4, won: 3, lost: 1, nr: 0, nrr: "+0.895", pts: 6, qualify: true },
    { pos: 3, team: "Australia", played: 4, won: 2, lost: 2, nr: 0, nrr: "+0.110", pts: 4, qualify: false },
    { pos: 4, team: "South Africa", played: 4, won: 1, lost: 3, nr: 0, nrr: "-0.640", pts: 2, qualify: false },
    { pos: 5, team: "Sri Lanka", played: 4, won: 1, lost: 3, nr: 0, nrr: "-1.185", pts: 2, qualify: false }
];

let activeFilter = "all";
let searchQuery = "";
let openMatchId = null;

const matchesContainer = document.getElementById("matches-container");
const standingsBody = document.getElementById("standings-body");
const newsContainer = document.getElementById("news-container");
const feedModeEl = document.getElementById("feed-mode");
const tabButtons = document.querySelectorAll(".tab-btn");
const navLinks = document.querySelectorAll(".nav-link");
const searchInput = document.getElementById("match-search");
const refreshBtn = document.getElementById("refresh-btn");
const modal = document.getElementById("scorecard-modal");
const modalBody = document.getElementById("modal-body");
const closeModalBtn = document.getElementById("close-modal");

function formatTeamScore(team) {
    if (team.score === null) return "Yet to bat";
    return `${team.score}/${team.wickets} (${team.overs}.${team.balls} ov)`;
}

function calcRunRate(team) {
    if (team.score === null) return "-";
    const totalOvers = team.overs + team.balls / 6;
    return totalOvers > 0 ? (team.score / totalOvers).toFixed(2) : "0.00";
}

function calcReqRunRate(match) {
    if (!match.target || match.status !== "live") return null;
    const runsNeeded = Math.max(0, match.target - match.teamA.score);
    const ballsUsed = match.teamA.overs * 6 + match.teamA.balls;
    const ballsLeft = Math.max(0, 120 - ballsUsed);
    if (ballsLeft === 0 || runsNeeded === 0) return null;
    return ((runsNeeded / ballsLeft) * 6).toFixed(2);
}

function renderRecentBalls(balls) {
    if (!balls || balls.length === 0) return "";
    return `
        <div class="recent-balls">
            ${balls.map((b) => `<span class="ball-pill ball-${b}">${b}</span>`).join("")}
        </div>
    `;
}

function setFilter(filterValue) {
    activeFilter = filterValue;
    tabButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.filter === filterValue);
    });
    renderMatches();
}

function renderMatches() {
    const query = searchQuery.trim().toLowerCase();

    const filtered = matchesData.filter((m) => {
        const matchesTab = activeFilter === "all" || m.status === activeFilter;
        const matchesText = !query ||
            m.teamA.name.toLowerCase().includes(query) ||
            m.teamB.name.toLowerCase().includes(query) ||
            m.series.toLowerCase().includes(query) ||
            m.venue.toLowerCase().includes(query);
        return matchesTab && matchesText;
    });

    if (filtered.length === 0) {
        matchesContainer.innerHTML = `<p style="color:#4b6158;">No matches found for "${searchInput ? searchInput.value : query}".</p>`;
        return;
    }

    matchesContainer.innerHTML = filtered.map((match) => {
        const rrr = calcReqRunRate(match);
        const rateText = rrr ? ` • RRR: ${rrr}` : "";
        return `
            <article class="match-card" onclick="openScorecard('${match.id}')">
                <div class="match-top">
                    <span>${match.series} • ${match.venue}</span>
                    <span class="status-badge status-${match.status}">
                        ${match.status === "live" ? "● Live" : match.status === "upcoming" ? "Upcoming" : "Result"}
                    </span>
                </div>

                <div class="team-row">
                    <span class="team-name">${match.teamA.name}</span>
                    <span class="team-score">${formatTeamScore(match.teamA)}</span>
                </div>

                <div class="team-row">
                    <span class="team-name">${match.teamB.name}</span>
                    <span class="team-score">${formatTeamScore(match.teamB)}</span>
                </div>

                ${renderRecentBalls(match.recentBalls)}

                ${match.commentary.length ? `<div class="live-commentary">${match.commentary[0]}</div>` : ""}

                <div class="match-status-text">${match.summary}${rateText}</div>
            </article>
        `;
    }).join("");

    if (openMatchId) renderModalContent(openMatchId);
}

function renderStandings() {
    if (!standingsBody) return;
    standingsBody.innerHTML = standingsData.map((row) => `
        <tr class="${row.qualify ? "qualify-row" : ""}">
            <td>${row.pos}</td>
            <td><strong>${row.team}</strong></td>
            <td>${row.played}</td>
            <td>${row.won}</td>
            <td>${row.lost}</td>
            <td>${row.nr}</td>
            <td>${row.nrr}</td>
            <td class="pts-cell">${row.pts}</td>
        </tr>
    `).join("");
}

function renderNews() {
    if (!newsContainer) return;
    newsContainer.innerHTML = newsData.map((item) => `
        <article class="news-card">
            <span class="news-tag">${item.tag}</span>
            <h3>${item.title}</h3>
            <p>${item.desc}</p>
        </article>
    `).join("");
}

function openScorecard(matchId) {
    openMatchId = matchId;
    renderModalContent(matchId);
    modal.classList.remove("hidden");
}

function renderModalContent(matchId) {
    const m = matchesData.find((item) => item.id === matchId);
    if (!m) return;

    const crr = calcRunRate(m.teamA);
    const rrr = calcReqRunRate(m);
    const rateSummary = [
        crr !== "-" ? `CRR: ${crr}` : null,
        rrr ? `RRR: ${rrr}` : null
    ].filter(Boolean).join(" • ");

    modalBody.innerHTML = `
        <p style="font-size:13px;color:#4b6158;font-weight:bold;">${m.series} • ${m.venue}</p>
        <h2 style="color:#075c42;margin:6px 0;">${m.teamA.name} vs ${m.teamB.name}</h2>
        <p style="font-weight:bold;margin-bottom:10px;">${m.summary}${rateSummary ? ` • ${rateSummary}` : ""}</p>
        ${renderRecentBalls(m.recentBalls)}

        <h3 style="margin-top:18px;color:#087451;">Batting</h3>
        ${m.batting.length ? `
            <table class="score-table">
                <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
                <tbody>
                    ${m.batting.map((b) => `
                        <tr>
                            <td><strong>${b.name}</strong></td>
                            <td>${b.runs}</td>
                            <td>${b.balls}</td>
                            <td>${b.fours}</td>
                            <td>${b.sixes}</td>
                            <td>${((b.runs / b.balls) * 100).toFixed(1)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        ` : `<p style="margin:8px 0;color:#4b6158;">Match has not started yet.</p>`}

        <h3 style="color:#087451;">Bowling</h3>
        ${m.bowling.length ? `
            <table class="score-table">
                <thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead>
                <tbody>
                    ${m.bowling.map((bw) => `
                        <tr>
                            <td><strong>${bw.name}</strong></td>
                            <td>${bw.overs}</td>
                            <td>${bw.runs}</td>
                            <td>${bw.wickets}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        ` : `<p style="margin:8px 0;color:#4b6158;">No bowling figures yet.</p>`}

        ${m.commentary.length ? `
            <h3 style="color:#087451;">Ball-by-Ball Commentary</h3>
            <ul class="commentary-list">
                ${m.commentary.map((line) => `<li>${line}</li>`).join("")}
            </ul>
        ` : ""}
    `;
}

function mapApiMatch(item, index) {
    const teams = item.teams || ["Team A", "Team B"];
    const scores = Array.isArray(item.score) ? item.score : [];
    const isLive = Boolean(item.matchStarted && !item.matchEnded);
    const status = isLive ? "live" : item.matchEnded ? "recent" : "upcoming";

    function parseTeam(teamName, idx) {
        const sc = scores[idx];
        if (!sc) return { name: teamName, score: null, wickets: null, overs: null, balls: null };
        const ovWhole = Math.floor(Number(sc.o || 0));
        const ovPart = Math.round((Number(sc.o || 0) - ovWhole) * 10);
        return {
            name: teamName,
            score: Number(sc.r ?? 0),
            wickets: Number(sc.w ?? 0),
            overs: ovWhole,
            balls: ovPart
        };
    }

    return {
        id: item.id || `api-${index}`,
        series: item.matchType ? item.matchType.toUpperCase() : "Cricket Match",
        venue: item.venue || "International Venue",
        status,
        teamA: parseTeam(teams[0], 0),
        teamB: parseTeam(teams[1], 1),
        target: null,
        recentBalls: [],
        commentary: [],
        summary: item.status || (status === "upcoming" ? "Match yet to begin" : "Score update"),
        batting: [],
        bowling: []
    };
}

async function loadLiveMatches() {
    if (!FEED_API_URL) {
        if (feedModeEl) feedModeEl.textContent = "Simulated Live Feed";
        renderMatches();
        return;
    }

    try {
        const res = await fetch(FEED_API_URL);
        const data = await res.json();
        if (data.status === "success" && Array.isArray(data.data) && data.data.length > 0) {
            matchesData.length = 0;
            data.data.slice(0, 8).forEach((m, i) => matchesData.push(mapApiMatch(m, i)));
            if (feedModeEl) feedModeEl.textContent = "● Live Cricket API";
            renderMatches();
            return;
        }
        throw new Error("Empty or non-success API response");
    } catch (err) {
        if (feedModeEl) feedModeEl.textContent = "Simulated Live Feed (Fallback)";
        renderMatches();
    }
}

function simulateLiveBall() {
    const t20 = matchesData.find((m) => m.id === "m1" && m.status === "live");
    if (!t20) return;

    const team = t20.teamA;
    team.balls += 1;
    if (team.balls === 6) {
        team.overs += 1;
        team.balls = 0;
    }

    const ballLabel = `${team.overs}.${team.balls}`;
    const outcomes = [
        { val: 0, text: `${ballLabel} — Good length outside off, defended to cover.` },
        { val: 1, text: `${ballLabel} — Worked into the gap at mid-wicket for a quick single.` },
        { val: 2, text: `${ballLabel} — Driven through deep extra cover, they push hard for two.` },
        { val: 4, text: `${ballLabel} — FOUR! Cracking square cut races to the boundary!` },
        { val: 6, text: `${ballLabel} — SIX! Picked up cleanly over deep square leg!` },
        { val: "W", text: `${ballLabel} — OUT! Caught at deep mid-wicket looking for the big hit!` }
    ];
    const event = outcomes[Math.floor(Math.random() * outcomes.length)];

    t20.recentBalls.push(event.val);
    if (t20.recentBalls.length > 6) t20.recentBalls.shift();

    t20.commentary.unshift(event.text);
    if (t20.commentary.length > 6) t20.commentary.pop();

    if (event.val === "W") {
        team.wickets += 1;
    } else {
        team.score += event.val;
        t20.batting[0].runs += event.val;
        t20.batting[0].balls += 1;
        if (event.val === 4) t20.batting[0].fours += 1;
        if (event.val === 6) t20.batting[0].sixes += 1;
    }

    const ballsLeft = 120 - (team.overs * 6 + team.balls);
    const runsNeeded = Math.max(0, t20.target - team.score);

    if (team.score >= t20.target) {
        t20.status = "recent";
        t20.summary = `${team.name} won by ${10 - team.wickets} wickets`;
    } else if (team.wickets >= 10 || ballsLeft <= 0) {
        t20.status = "recent";
        t20.summary = `${t20.teamB.name} won by ${runsNeeded} runs`;
    } else {
        t20.summary = `${team.name} need ${runsNeeded} runs off ${ballsLeft} balls`;
    }

    renderMatches();
}

closeModalBtn.addEventListener("click", () => {
    modal.classList.add("hidden");
    openMatchId = null;
});

modal.addEventListener("click", (e) => {
    if (e.target === modal) {
        modal.classList.add("hidden");
        openMatchId = null;
    }
});

tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
});

navLinks.forEach((link) => {
    link.addEventListener("click", () => {
        navLinks.forEach((l) => l.classList.remove("active"));
        link.classList.add("active");
        const navTarget = link.dataset.nav;
        if (navTarget === "all" || navTarget === "upcoming" || navTarget === "recent") {
            setFilter(navTarget);
        }
    });
});

if (searchInput) {
    searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        renderMatches();
    });
}

if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
        if (FEED_API_URL) {
            loadLiveMatches();
        } else {
            simulateLiveBall();
        }
    });
}

loadLiveMatches();
renderStandings();
renderNews();
setInterval(() => {
    if (FEED_API_URL) {
        loadLiveMatches();
    } else {
        simulateLiveBall();
    }
}, 4000);