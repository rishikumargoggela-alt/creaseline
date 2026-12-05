// Set MAINTENANCE_MODE = true to block live API calls while developing (0 API hits).
// Set MAINTENANCE_MODE = false when your daily API quota is ready and you want live data.
let MAINTENANCE_MODE = true;

const CRICKET_API_KEY = "5ebd5062-faaa-4357-a040-a991550ff58b";
const API_BASE = "https://api.cricapi.com/v1";

const SAMPLE_MATCHES = [
  {
    id: "sample-ind-afg",
    series: "India Tour of Afghanistan, 2nd T20I",
    venue: "Narendra Modi Stadium, Ahmedabad",
    date: "17 July, 2021",
    status: "LIVE",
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

let selectedMatchId = SAMPLE_MATCHES[0].id;
let chartMode = "worm";
let fullScorecardExpanded = true;

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateClock() {
  const clockEl = document.getElementById("clock-display");
  if (!clockEl) return;
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function updateStatusBadge() {
  const pill = document.getElementById("feed-status");
  const btn = document.getElementById("toggle-maint-btn");
  if (!pill) return;
  if (MAINTENANCE_MODE) {
    pill.textContent = "● Maintenance (0 API Hits)";
    pill.className = "status-pill status-sim";
    if (btn) btn.textContent = "Switch to Live API Mode";
  } else {
    pill.textContent = "● Live API Enabled";
    pill.className = "status-pill status-live";
    if (btn) btn.textContent = "Enable Maintenance Mode";
  }
}

function getActiveMatch() {
  return SAMPLE_MATCHES.find((m) => m.id === selectedMatchId) || SAMPLE_MATCHES[0];
}

function renderMatchSelector() {
  const bar = document.getElementById("match-selector-bar");
  if (!bar) return;
  bar.innerHTML = SAMPLE_MATCHES.map(
    (m) => `
      <button
        type="button"
        class="match-pill ${m.id === selectedMatchId ? "active" : ""}"
        onclick="selectMatch('${escapeHtml(m.id)}')"
      >
        ${escapeHtml(m.teamA.code)} vs ${escapeHtml(m.teamB.code)} • ${escapeHtml(m.status)}
      </button>
    `
  ).join("");
}

function selectMatch(id) {
  selectedMatchId = id;
  renderBroadcastMatch();
}

function renderBroadcastMatch() {
  renderMatchSelector();
  const m = getActiveMatch();

  document.getElementById("match-date-label").textContent = `${m.date} • ${m.venue}`;
  document.getElementById("match-banner").innerHTML = `
    <div>
      <span class="live-tag">${escapeHtml(m.status)}</span>
      <h1>${escapeHtml(m.series)}</h1>
      <div class="muted-text">Live from ${escapeHtml(m.venue)}</div>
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

  const batterRows = m.batters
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
    .join("");

  const bowlerRows = m.bowlers
    .map(
      (bw) => `
        <tr>
          <td><strong>${escapeHtml(bw.name)}</strong></td>
          <td>${escapeHtml(bw.o)}-${bw.m}-${bw.r}-${bw.w}</td>
          <td>${escapeHtml(bw.eco)}</td>
        </tr>
      `
    )
    .join("");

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
    val === null
      ? null
      : chartMode === "worm"
      ? val
      : Number((val / (i + 1)).toFixed(2))
  );
  const seriesB = m.teamBWorm.map((val, i) =>
    val === null
      ? null
      : chartMode === "worm"
      ? val
      : Number((val / (i + 1)).toFixed(2))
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

  const pills = m.recentBalls
    .map((b) => {
      const cls = b === "4" ? "ball-4" : b === "6" ? "ball-6" : b === "W" ? "ball-w" : "";
      return `<span class="ball-pill ${cls}">${escapeHtml(b)}</span>`;
    })
    .join("");

  const items = m.commentary
    .map((c) =>
      c.isOverWrap
        ? `<div class="over-wrap-box"><strong>${escapeHtml(c.over)}</strong> — ${escapeHtml(c.text)}</div>`
        : `<div class="comm-item"><strong>${escapeHtml(c.over)}</strong> ${escapeHtml(c.text)}</div>`
    )
    .join("");

  feed.innerHTML = `<div class="ball-pills-row">${pills}</div>${items}`;
}

function renderHighlights(m) {
  const box = document.getElementById("highlights-strip");
  if (!box) return;
  box.innerHTML = m.highlights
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

  box.innerHTML = m.innings
    .map((inn) => {
      const batRows = inn.batting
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

      const bowlRows = inn.bowling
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

function renderSecondarySections() {
  const matchesGrid = document.getElementById("matches-grid");
  const historyGrid = document.getElementById("history-grid");
  if (matchesGrid) {
    matchesGrid.innerHTML = SAMPLE_MATCHES.map(
      (m) => `
        <div class="match-card" onclick="switchSection('analysis-view'); selectMatch('${escapeHtml(m.id)}');">
          <div class="muted-text">${escapeHtml(m.series)} • ${escapeHtml(m.status)}</div>
          <div style="font-weight:700;margin-top:6px;">${escapeHtml(m.teamA.code)} ${escapeHtml(m.teamA.score)} vs ${escapeHtml(m.teamB.code)} ${escapeHtml(m.teamB.score)}</div>
          <div style="font-size:12px;color:var(--accent);margin-top:6px;">${escapeHtml(m.targetLine)}</div>
        </div>
      `
    ).join("");
  }
  if (historyGrid) {
    historyGrid.innerHTML = matchesGrid ? matchesGrid.innerHTML : "";
  }

  const quickBox = document.getElementById("quick-players");
  const names = ["Virat Kohli", "Rohit Sharma", "Jasprit Bumrah", "Rashid Khan"];
  if (quickBox) {
    quickBox.innerHTML = names
      .map((n) => `<button type="button" class="quick-pill" onclick="renderSamplePlayer('${escapeHtml(n)}')">${escapeHtml(n)}</button>`)
      .join("");
  }
  renderSamplePlayer("Virat Kohli");

  const standingsBody = document.getElementById("standings-body");
  if (standingsBody) {
    standingsBody.innerHTML = `
      <tr><td>1</td><td><strong>India</strong></td><td>5</td><td>4</td><td>1</td><td>+1.240</td><td><strong>8</strong></td></tr>
      <tr><td>2</td><td><strong>Australia</strong></td><td>5</td><td>3</td><td>2</td><td>+0.810</td><td><strong>6</strong></td></tr>
      <tr><td>3</td><td><strong>England</strong></td><td>5</td><td>2</td><td>3</td><td>-0.320</td><td><strong>4</strong></td></tr>
    `;
  }
}

function renderSamplePlayer(name) {
  const box = document.getElementById("player-profile-box");
  if (!box) return;
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  box.innerHTML = `
    <div class="player-header">
      <div class="avatar-circle">${escapeHtml(initials)}</div>
      <div>
        <h3 style="margin:0;">${escapeHtml(name)}</h3>
        <div class="muted-text">International &amp; Franchise Profile (${MAINTENANCE_MODE ? "Maintenance Sample" : "Live"})</div>
      </div>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Format</th><th>Mat</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th></tr></thead>
        <tbody>
          <tr><td><strong>ODI</strong></td><td>295</td><td><strong>13,906</strong></td><td>183</td><td>58.18</td><td>93.54</td></tr>
          <tr><td><strong>T20I</strong></td><td>125</td><td><strong>4,188</strong></td><td>122*</td><td>48.69</td><td>137.04</td></tr>
          <tr><td><strong>IPL</strong></td><td>252</td><td><strong>8,004</strong></td><td>113*</td><td>38.66</td><td>131.97</td></tr>
        </tbody>
      </table>
    </div>
  `;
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

  document.querySelectorAll(".side-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchSection(btn.getAttribute("data-section"));
    });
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
    renderSecondarySections();
  });
});
