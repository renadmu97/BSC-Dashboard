// ── CONFIG ──────────────────────────────────────────────
const MONTHS = ['Jan','Feb','Mar','Apr','May'];
const MONTH_NO = {Jan:1,Feb:2,Mar:3,Apr:4,May:5};

const CATEGORY_MAP = {
  'GWP': 'Financial',
  'Insurance Revenue': 'Financial',
  'Net insurance result': 'Financial',
  'Earned Premium': 'Financial',
  'Underwriting Profit': 'Financial',
  'Average days delinquent (ADD)': 'Financial',
  'NPS': 'Customer',
  'Operational and Digital Excellence': 'Internal Process',
  'Sustainable Engagement': 'People'
};

const CAT_ORDER = ['Financial','Customer','Internal Process','People'];

const CAT_STYLE = {
  'Financial':        {cls:'fin', color:'#a78bfa', stripe:'#7c3aed', label:'Financial · Extraordinary Results'},
  'Customer':         {cls:'cust', color:'#fb923c', stripe:'#fb923c', label:'Customer · Customer Experience'},
  'Internal Process': {cls:'proc', color:'#34d399', stripe:'#34d399', label:'Internal Process · Operational Excellence'},
  'People':           {cls:'ppl', color:'#f472b6', stripe:'#f472b6', label:'People · Passionate People'}
};

// ── STATE ────────────────────────────────────────────────
let ALL_DATA = [];
let selectedMonth = 'Apr';
let selectedLeader = 'Health CEO';
let currentView = 'scorecard';
let filterText = '';

// ── CALC ─────────────────────────────────────────────────
function calcPerf(actual, target, direction) {
  if (target === 0 || actual === null || actual === undefined) return null;
  const dir = (direction || '').trim();
  let p;
  if (dir === 'Higher Better') p = actual / target;
  else if (dir === 'Lower Better') p = actual !== 0 ? target / actual : null;
  else if (dir === 'Lower Better 2') p = 1 - ((actual - target) / target);
  else return null;
  if (p === null) return null;
  return Math.max(p, 0); // floor at 0, no ceiling
}

function getRows(month, leader) {
  return ALL_DATA.filter(r =>
    r.month === month &&
    r.leader === leader &&
    r.weight > 0 &&
    r.actual !== null
  );
}

function calcOverall(rows) {
  return rows.reduce((sum, r) => {
    const p = calcPerf(r.actual, r.target, r.direction);
    return p !== null ? sum + p * r.weight : sum;
  }, 0);
}

function calcCategoryAchievement(rows, cat) {
  return rows
    .filter(r => CATEGORY_MAP[r.kpi1] === cat)
    .reduce((sum, r) => {
      const p = calcPerf(r.actual, r.target, r.direction);
      return p !== null ? sum + p * r.weight : sum;
    }, 0);
}

function calcCategoryWeight(rows, cat) {
  return rows.filter(r => CATEGORY_MAP[r.kpi1] === cat).reduce((s,r) => s + r.weight, 0);
}

function pct(v, dec=1) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  return (v * 100).toFixed(dec) + '%';
}

function fmtNum(v) {
  if (v === null || v === undefined) return '—';
  const abs = Math.abs(v);
  if (abs >= 1000) return (v/1000).toFixed(1) + 'K';
  if (abs < 10) return v.toFixed(2);
  return v.toFixed(1);
}

function perfColor(p) {
  if (p === null) return '#8b8ab0';
  if (p >= 1.0) return '#34d399';
  if (p >= 0.8) return '#facc15';
  if (p >= 0.5) return '#fb923c';
  return '#f87171';
}

// ── INIT ─────────────────────────────────────────────────
async function init() {
  const res = await fetch('data.json');
  ALL_DATA = await res.json();

  // Get unique leaders
  const leaders = [...new Set(ALL_DATA.map(r => r.leader))].sort();
  if (!leaders.includes(selectedLeader)) selectedLeader = leaders[0];

  buildMonthSlicer();
  buildLeaderPills(leaders);
  render();
}

// ── SLICERS ──────────────────────────────────────────────
function buildMonthSlicer() {
  const el = document.getElementById('month-slicer');
  el.innerHTML = MONTHS.map(m => `
    <div class="month-pill ${m===selectedMonth?'active':''}" onclick="selectMonth('${m}')">${m}</div>
  `).join('');
}

function buildLeaderPills(leaders) {
  const el = document.getElementById('leader-row');
  el.innerHTML = leaders.map(l => `
    <div class="leader-pill ${l===selectedLeader?'active':''}" onclick="selectLeader('${l}')">${l}</div>
  `).join('');
}

function selectMonth(m) {
  selectedMonth = m;
  buildMonthSlicer();
  render();
}

function selectLeader(l) {
  selectedLeader = l;
  document.querySelectorAll('.leader-pill').forEach(el => {
    el.classList.toggle('active', el.textContent === l);
  });
  render();
}

function switchView(v) {
  currentView = v;
  document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.classList.toggle('active', el.dataset.view === v);
  });
  document.getElementById('view-scorecard').style.display = v === 'scorecard' ? '' : 'none';
  document.getElementById('view-compare').style.display = v === 'compare' ? '' : 'none';
  render();
}

function filterTable(val) {
  filterText = val.toLowerCase();
  renderTable();
}

// ── MAIN RENDER ──────────────────────────────────────────
function render() {
  const rows = getRows(selectedMonth, selectedLeader);
  const overall = calcOverall(rows);

  // Update topbar
  document.getElementById('topbar-title').textContent = `${selectedLeader} · Balance Score Card`;
  document.getElementById('topbar-sub').textContent = `${selectedMonth} 2026 · YTD Cumulative · Non-zero weight KPIs only`;
  document.getElementById('footer-month').textContent = selectedMonth;
  document.getElementById('footer-leader').textContent = selectedLeader;

  // Update category cards
  renderCards(rows, overall);

  // Sidebar badges
  CAT_ORDER.forEach(cat => {
    const cls = CAT_STYLE[cat].cls;
    const ach = calcCategoryAchievement(rows, cat);
    const el = document.getElementById(`sidebar-${cls}-pct`);
    if (el) el.textContent = pct(ach);
  });

  if (currentView === 'scorecard') {
    renderTable();
    renderTrend();
    renderSpotlight(rows);
  } else {
    renderCompare();
  }
}

// ── CARDS ────────────────────────────────────────────────
function renderCards(rows, overall) {
  // Overall
  document.getElementById('card-overall').textContent = pct(overall);
  document.getElementById('bar-overall').style.width = Math.min(overall*100, 100) + '%';

  // Get prev month trend
  const prevIdx = MONTHS.indexOf(selectedMonth) - 1;
  if (prevIdx >= 0) {
    const prevMonth = MONTHS[prevIdx];
    const prevRows = getRows(prevMonth, selectedLeader);
    const prevOverall = calcOverall(prevRows);
    const diff = overall - prevOverall;
    const sign = diff >= 0 ? '↑' : '↓';
    document.getElementById('card-overall-sub').textContent =
      `vs ${pct(prevOverall)} in ${prevMonth} · ${sign} ${pct(Math.abs(diff),'1')}`;
  } else {
    document.getElementById('card-overall-sub').textContent = 'First month of data';
  }

  // Category cards
  CAT_ORDER.forEach(cat => {
    const cls = CAT_STYLE[cat].cls;
    const ach = calcCategoryAchievement(rows, cat);
    const wt = calcCategoryWeight(rows, cat);
    document.getElementById(`card-${cls}`).textContent = pct(ach);
    document.getElementById(`card-${cls}-w`).textContent = `Category weight: ${pct(wt)}`;
    document.getElementById(`bar-${cls}`).style.width = Math.min(ach * 100 / (wt || 1), 100) + '%';
  });
}

// ── TABLE ────────────────────────────────────────────────
function renderTable() {
  const rows = getRows(selectedMonth, selectedLeader);
  const tbody = document.getElementById('sc-tbody');
  const sc_sub = document.getElementById('sc-sub');
  sc_sub.textContent = `${selectedLeader} · ${selectedMonth} 2026 · ${rows.length} KPIs`;

  // Group by category then kpi1
  const grouped = {};
  CAT_ORDER.forEach(cat => { grouped[cat] = {}; });

  rows.forEach(r => {
    const cat = CATEGORY_MAP[r.kpi1] || 'Financial';
    if (!grouped[cat]) grouped[cat] = {};
    if (!grouped[cat][r.kpi1]) grouped[cat][r.kpi1] = [];
    grouped[cat][r.kpi1].push(r);
  });

  let html = '';
  let grandTotal = 0;

  CAT_ORDER.forEach(cat => {
    const kpi1s = grouped[cat];
    if (!kpi1s || Object.keys(kpi1s).length === 0) return;

    const style = CAT_STYLE[cat];
    const cls = style.cls;
    const catAch = calcCategoryAchievement(rows.filter(r => CATEGORY_MAP[r.kpi1] === cat), cat);
    const catWt = calcCategoryWeight(rows.filter(r => CATEGORY_MAP[r.kpi1] === cat), cat);
    grandTotal += catAch;

    // Category header
    html += `<tr class="cat-header-row ${cls}-row">
      <td colspan="4" style="color:${style.color};font-weight:700">
        <span style="margin-right:8px">●</span>${style.label}
      </td>
      <td class="right" style="color:${style.color}">${pct(catWt)}</td>
      <td class="right" style="color:${style.color};font-size:12px">${pct(catAch)}</td>
    </tr>`;

    // KPI rows
    Object.entries(kpi1s).forEach(([kpi1, kpiRows]) => {
      kpiRows.forEach(r => {
        // Apply search filter
        if (filterText && !r.kpi1.toLowerCase().includes(filterText) && !r.kpi2.toLowerCase().includes(filterText)) return;

        const perf = calcPerf(r.actual, r.target, r.direction);
        const wa = perf !== null ? perf * r.weight : null;
        const color = perfColor(perf);
        const barW = perf !== null ? Math.min(Math.max(perf * 100, 0), 100) : 0;

        html += `<tr class="kpi-data-row ${cls}-row">
          <td class="kpi-l1">${r.kpi1}</td>
          <td class="kpi-l2">${r.kpi2}</td>
          <td class="right kpi-num">${fmtNum(r.target)}</td>
          <td class="right kpi-num">${fmtNum(r.actual)}</td>
          <td class="right">
            <div class="perf-cell">
              <div class="perf-bar-bg">
                <div class="perf-bar-fill" style="width:${barW}%;background:${color}"></div>
              </div>
              <span class="perf-pct" style="color:${color}">${perf !== null ? pct(perf,0) : '—'}</span>
            </div>
          </td>
          <td class="right" style="color:${color};font-weight:700">${pct(wa)}</td>
        </tr>`;
      });
    });

    // Subtotal
    html += `<tr class="cat-subtotal-row ${cls}-row">
      <td colspan="4" style="color:${style.color};font-size:9px;letter-spacing:0.5px;text-transform:uppercase">${cat} Subtotal</td>
      <td class="right" style="color:${style.color}">${pct(catWt)}</td>
      <td class="right" style="color:${style.color}">${pct(catAch)}</td>
    </tr>`;
  });

  // Grand total
  html += `<tr class="grand-total-row">
    <td colspan="4" style="color:#c4b5fd;font-size:11px;letter-spacing:0.3px">
      OVERALL ACHIEVEMENT · ${selectedLeader} · ${selectedMonth} 2026
    </td>
    <td class="right" style="color:#c4b5fd">100%</td>
    <td class="right" style="font-size:16px;background:linear-gradient(135deg,#fff,#c4b5fd);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${pct(grandTotal)}</td>
  </tr>`;

  tbody.innerHTML = html;
}

// ── TREND CHART ──────────────────────────────────────────
function renderTrend() {
  const svg = document.getElementById('trend-svg');
  document.getElementById('trend-sub').textContent = `${selectedLeader} · Overall Achievement`;

  const vals = MONTHS.map(m => {
    const rows = getRows(m, selectedLeader);
    return rows.length > 0 ? calcOverall(rows) : null;
  });

  // Filter to available months
  const points = MONTHS.map((m, i) => ({ m, v: vals[i] })).filter(p => p.v !== null);
  if (points.length < 2) { svg.innerHTML = '<text x="140" y="50" fill="rgba(255,255,255,0.3)" text-anchor="middle" font-size="11">Not enough data</text>'; return; }

  const W = 280, H = 85, PAD = 20;
  const minV = Math.min(...points.map(p => p.v)) * 0.95;
  const maxV = Math.max(...points.map(p => p.v)) * 1.05;
  const xStep = (W - PAD*2) / (points.length - 1);

  const cx = i => PAD + i * xStep;
  const cy = v => H - PAD - ((v - minV) / (maxV - minV)) * (H - PAD*2);

  const pathD = points.map((p,i) => `${i===0?'M':'L'}${cx(i)},${cy(p.v)}`).join(' ');
  const areaD = pathD + ` L${cx(points.length-1)},${H} L${cx(0)},${H} Z`;

  let html = `<defs>
    <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
    </linearGradient>
  </defs>`;

  // Grid lines
  [0.25,0.5,0.75].forEach(t => {
    const y = H - PAD - t * (H - PAD*2);
    html += `<line x1="${PAD}" y1="${y}" x2="${W-PAD}" y2="${y}" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>`;
  });

  // Area + line
  html += `<path d="${areaD}" fill="url(#tg)"/>`;
  html += `<path d="${pathD}" fill="none" stroke="#7c3aed" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

  // Dots + labels
  points.forEach((p, i) => {
    const x = cx(i), y = cy(p.v);
    const isLast = i === points.length - 1;
    const isSel = p.m === selectedMonth;
    html += `<circle cx="${x}" cy="${y}" r="${isSel?5:3}" fill="${isSel?'#7c3aed':'#5b21b6'}" stroke="#fff" stroke-width="${isSel?1.5:0}"/>`;
    html += `<text x="${x}" y="${y-8}" fill="${isSel?'#c4b5fd':'rgba(255,255,255,0.4)'}" font-size="${isSel?9:8}" text-anchor="middle" font-weight="${isSel?'700':'400'}">${pct(p.v,1)}</text>`;
    html += `<text x="${x}" y="${H-4}" fill="rgba(255,255,255,0.3)" font-size="8" text-anchor="middle">${p.m}</text>`;
  });

  svg.innerHTML = html;
}

// ── SPOTLIGHT ────────────────────────────────────────────
function renderSpotlight(rows) {
  if (!rows.length) { document.getElementById('spotlight-grid').innerHTML = '<div style="color:var(--text-muted);font-size:11px;padding:8px">No data available</div>'; return; }

  const withPerf = rows.map(r => ({ ...r, perf: calcPerf(r.actual, r.target, r.direction) })).filter(r => r.perf !== null);
  if (!withPerf.length) return;

  const best = [...withPerf].sort((a,b) => b.perf - a.perf)[0];
  const worst = [...withPerf].sort((a,b) => a.perf - b.perf)[0];
  const onTarget = withPerf.filter(r => r.perf >= 0.99 && r.perf <= 1.01);
  const atRisk = withPerf.filter(r => r.perf < 0.5);

  const items = [
    { label: 'Top Performer', val: pct(best.perf,0), sub: best.kpi2, color: '#34d399', border: 'rgba(52,211,153,0.2)' },
    { label: 'Needs Attention', val: pct(worst.perf,0), sub: worst.kpi2, color: '#f87171', border: 'rgba(248,113,113,0.2)' },
    { label: 'On Target', val: onTarget.length + ' KPIs', sub: onTarget.map(r=>r.kpi2).slice(0,2).join(', ') || '—', color: '#a78bfa', border: 'rgba(167,139,250,0.2)' },
    { label: 'At Risk (<50%)', val: atRisk.length + ' KPIs', sub: atRisk.map(r=>r.kpi2).slice(0,2).join(', ') || 'None', color: '#fb923c', border: 'rgba(251,146,60,0.2)' }
  ];

  document.getElementById('spotlight-grid').innerHTML = items.map(item => `
    <div class="spot-item" style="border-color:${item.border}">
      <div class="spot-label">${item.label}</div>
      <div class="spot-val" style="color:${item.color}">${item.val}</div>
      <div class="spot-sub">${item.sub}</div>
    </div>
  `).join('');
}

// ── COMPARE VIEW ─────────────────────────────────────────
function renderCompare() {
  const leaders = [...new Set(ALL_DATA.map(r => r.leader))].sort();
  document.getElementById('compare-sub').textContent = `${selectedMonth} 2026 · All leaders ranked by Overall Achievement`;

  // Calculate scores for all leaders
  const scores = leaders.map(l => {
    const rows = getRows(selectedMonth, l);
    const overall = calcOverall(rows);
    const cats = {};
    CAT_ORDER.forEach(cat => {
      cats[cat] = { ach: calcCategoryAchievement(rows.filter(r => CATEGORY_MAP[r.kpi1] === cat), cat), wt: calcCategoryWeight(rows.filter(r => CATEGORY_MAP[r.kpi1] === cat), cat) };
    });
    return { leader: l, overall, cats };
  }).sort((a,b) => b.overall - a.overall);

  const maxOverall = Math.max(...scores.map(s => s.overall));

  // Bar chart
  const barColors = ['#34d399','#34d399','#a78bfa','#facc15','#facc15','#fb923c','#fb923c'];
  document.getElementById('compare-bars').innerHTML = scores.map((s, i) => `
    <div class="compare-bar-row">
      <div class="compare-bar-meta">
        <span class="compare-bar-name ${s.leader === selectedLeader ? 'c-purple' : ''}">${s.leader === selectedLeader ? '● ' : ''}${s.leader}</span>
        <span class="compare-bar-val" style="color:${barColors[i]}">${pct(s.overall)}</span>
      </div>
      <div class="compare-bar-bg">
        <div class="compare-bar-fill" style="width:${(s.overall/maxOverall)*100}%;background:${s.leader===selectedLeader?'#7c3aed':barColors[i]}"></div>
      </div>
    </div>
  `).join('');

  // Leader cards with category breakdown
  document.getElementById('compare-grid').innerHTML = scores.map(s => `
    <div class="compare-leader-card ${s.leader===selectedLeader?'active':''}">
      <div class="compare-leader-name" style="${s.leader===selectedLeader?'color:#c4b5fd':''}">${s.leader}
        <span style="float:right;font-size:14px;font-weight:900">${pct(s.overall)}</span>
      </div>
      ${CAT_ORDER.map(cat => {
        const style = CAT_STYLE[cat];
        const d = s.cats[cat];
        const perc = d.wt > 0 ? (d.ach / d.wt) : 0;
        return `<div class="compare-cat-row">
          <div class="compare-cat-dot" style="background:${style.color}"></div>
          <div class="compare-cat-name">${cat}</div>
          <div class="compare-cat-bar-bg">
            <div class="compare-cat-bar-fill" style="width:${Math.min(perc*100,100)}%;background:${style.color}"></div>
          </div>
          <div class="compare-cat-val" style="color:${style.color}">${pct(d.ach)}</div>
        </div>`;
      }).join('')}
    </div>
  `).join('');
}

// ── START ────────────────────────────────────────────────
init();
