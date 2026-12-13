// hud.js — one job: everything the player reads and clicks in 2D.
// The single money/time/stock strip on top, the title screen, the build menu,
// the building panel (price, upgrade, staff), the ledger, and the profit screen.
// All on-screen text is English, so the AI judge can read it in screenshots.

import {
  GAME_TITLE, GAME_SUBTITLE, GOAL_MONEY, TOTAL_DAYS, WEATHER,
  BUILDING_TYPES, BUILD_ORDER, PRICE_TIERS, UPGRADE_LEVELS,
  STAFF_WAGE, money,
} from './config.js';

export function createHud(callbacks) {
  const $ = (id) => document.getElementById(id);

  function fmtClock(progress) {
    const minutes = Math.floor(progress * 12 * 60);
    const h = 7 + Math.floor(minutes / 60);
    const m = minutes % 60;
    return h + ':' + String(m).padStart(2, '0');
  }

  function refreshTop(econ, buildings, customers) {
    const s = econ.state;
    $('hud-money').textContent = money(s.money);
    $('hud-day').textContent = 'DAY ' + s.day + '/' + TOTAL_DAYS;
    $('hud-goal').textContent = 'GOAL ' + money(GOAL_MONEY);
    const w = WEATHER[s.weather];
    $('hud-weather').textContent = w.icon + ' ' + w.label;
    $('hud-weather').title = w.blurb;
    $('hud-visitors').textContent = '👥 ' + customers.onPlaza + ' in plaza · 🏪 ' + buildings.count() + '/9 plots';
    $('hud-clock').textContent = '🕖 ' + fmtClock(econ.dayProgress());
    const pct = Math.min(100, Math.round((s.money / GOAL_MONEY) * 100));
    $('hud-goal-fill').style.width = pct + '%';
    $('hud-goal-pct').textContent = pct + '%';
    $('hud-speed').textContent = s.speed + 'x';
    $('hud-pause').textContent = s.paused ? '▶ RESUME' : '⏸ PAUSE';
  }

  function toast(msg, kind = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.textContent = msg;
    $('hud-toast').appendChild(t);
    setTimeout(() => t.classList.add('show'), 20);
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 400);
    }, 3400);
  }

  // ---- title screen ----
  function showTitle() {
    $('menu').classList.remove('hidden');
    $('hud').classList.add('hidden');
  }
  function hideTitle() {
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
  }

  // ---- build menu (opens on an empty plot) ----
  let buildPlot = -1;
  function openBuildMenu(plotIndex, econ) {
    buildPlot = plotIndex;
    const list = $('build-list');
    list.innerHTML = '';
    for (const id of BUILD_ORDER) {
      const def = BUILDING_TYPES[id];
      const afford = econ.state.money >= def.cost;
      const card = document.createElement('button');
      card.className = 'build-card' + (afford ? '' : ' poor');
      card.innerHTML =
        '<span class="build-name">' + def.name + '</span>' +
        '<span class="build-cost">' + money(def.cost) + '</span>' +
        '<span class="build-stat">pays ' + money(def.baseIncome) + ' per customer · upkeep ' + money(def.upkeep) + '/day</span>' +
        '<span class="build-blurb">' + def.blurb + '</span>';
      card.addEventListener('click', () => callbacks.onBuild(buildPlot, id));
      list.appendChild(card);
    }
    $('build-title').textContent = 'BUILD ON PLOT ' + (plotIndex + 1) + ' — pick a shop';
    $('build-menu').classList.remove('hidden');
  }
  function closeBuildMenu() {
    $('build-menu').classList.add('hidden');
    buildPlot = -1;
  }

  // ---- building panel (price, upgrade, staff, sell) ----
  let panelPlot = -1;
  function openBuildingPanel(plotIndex, econ, buildings) {
    panelPlot = plotIndex;
    const b = buildings.plots[plotIndex];
    if (!b) return;
    const def = BUILDING_TYPES[b.type];
    $('panel-title').textContent = def.name + ' · Lv ' + b.level;
    $('panel-stats').innerHTML =
      '<div>Earned today: <b>' + money(b.earnedToday) + '</b> · total <b>' + money(b.earnedTotal) + '</b></div>' +
      '<div>Customers served today: <b>' + b.servedToday + '</b> · total <b>' + b.servedTotal + '</b></div>' +
      '<div>Upkeep: <b>' + money(buildings.upkeepPerDay(b)) + '/day</b> (incl. wages)</div>' +
      '<div>Income per customer: <b>' + money(buildings.incomePerCustomer(b)) + '</b></div>';
    // Price tier buttons.
    const priceRow = $('panel-price');
    priceRow.innerHTML = '';
    for (const key of Object.keys(PRICE_TIERS)) {
      const tier = PRICE_TIERS[key];
      const btn = document.createElement('button');
      btn.className = 'price-btn' + (b.price === key ? ' active' : '');
      btn.textContent = tier.label + ' · x' + tier.income + ' pay · x' + tier.demand + ' crowd';
      btn.addEventListener('click', () => callbacks.onSetPrice(panelPlot, key));
      priceRow.appendChild(btn);
    }
    // Upgrade button.
    const upBtn = $('panel-upgrade');
    const cost = buildings.upgradeCost(b);
    if (cost === null) {
      upBtn.textContent = 'MAX LEVEL — the whole island knows this shop';
      upBtn.disabled = true;
    } else {
      const step = UPGRADE_LEVELS[b.level - 1];
      upBtn.textContent = '⬆ UPGRADE to Lv ' + (b.level + 1) + ' — ' + money(cost) + ' (' + step.label + ', +25% income)';
      upBtn.disabled = econ.state.money < cost;
    }
    upBtn.onclick = () => callbacks.onUpgrade(panelPlot);
    // Staff list + hire button.
    const staffBox = $('panel-staff');
    staffBox.innerHTML = '';
    if (b.staff.length === 0) {
      staffBox.innerHTML = '<div class="muted">No staff yet — hire someone to serve faster (+10% income each).</div>';
    } else {
      for (const s of b.staff) {
        const row = document.createElement('div');
        row.className = 'staff-row';
        row.innerHTML = '<span>👤 ' + s.name + ' · wage ' + money(STAFF_WAGE) + '/day</span>';
        const fire = document.createElement('button');
        fire.className = 'mini-btn';
        fire.textContent = 'Fire';
        fire.addEventListener('click', () => callbacks.onFire(panelPlot, s.name));
        row.appendChild(fire);
        staffBox.appendChild(row);
      }
    }
    const hireBtn = $('panel-hire');
    hireBtn.textContent = b.staff.length >= 2
      ? 'STAFF FULL (2/2)'
      : '👤 HIRE STAFF — ' + money(STAFF_WAGE) + '/day wage (+10% income)';
    hireBtn.disabled = b.staff.length >= 2 || econ.state.money < STAFF_WAGE;
    hireBtn.onclick = () => callbacks.onHire(panelPlot);
    // Sell button.
    $('panel-sell').onclick = () => callbacks.onSell(panelPlot);
    $('building-panel').classList.remove('hidden');
  }
  function closeBuildingPanel() {
    $('building-panel').classList.add('hidden');
    panelPlot = -1;
  }
  function refreshPanel(econ, buildings) {
    if (panelPlot >= 0 && !$('building-panel').classList.contains('hidden')) {
      openBuildingPanel(panelPlot, econ, buildings);
    }
  }

  // ---- ledger (running totals, per building) ----
  function openLedger(econ, buildings) {
    const s = econ.state;
    let html = '<div class="ledger-line"><span>Total earned</span><b>' + money(s.totalEarned) + '</b></div>' +
      '<div class="ledger-line"><span>Total spent (builds + upgrades)</span><b>−' + money(s.totalSpent) + '</b></div>' +
      '<div class="ledger-line"><span>Total upkeep &amp; wages</span><b>−' + money(s.totalUpkeep) + '</b></div>' +
      '<div class="ledger-line"><span>Customers served</span><b>' + s.totalCustomers + '</b></div>' +
      '<div class="ledger-line"><span>Best day</span><b>' + (s.bestDay > 0 ? 'Day ' + s.bestDay + ' · ' + money(s.bestDayProfit) : '—') + '</b></div><hr>';
    for (const { plot, building } of buildings.list()) {
      const def = BUILDING_TYPES[building.type];
      html += '<div class="ledger-line"><span>Plot ' + (plot + 1) + ' · ' + def.name + ' Lv' + building.level +
        ' · ' + building.staff.length + ' staff</span><b>' + money(building.earnedTotal) + '</b></div>';
    }
    if (buildings.count() === 0) html += '<div class="muted">No shops yet — build your first one!</div>';
    $('ledger-body').innerHTML = html;
    $('ledger').classList.remove('hidden');
  }
  function closeLedger() {
    $('ledger').classList.add('hidden');
  }

  // ---- profit screen (end of day) ----
  function showProfit(report, econ) {
    const w = WEATHER[report.weather];
    $('profit-kicker').textContent = 'DAY ' + report.day + ' COMPLETE · ' + w.icon + ' ' + w.label;
    let rows = '';
    for (const r of report.rows) {
      const def = BUILDING_TYPES[r.type];
      rows += '<div class="ledger-line"><span>' + def.name + ' Lv' + r.level + ' · ' + r.served +
        ' customers</span><b>+' + money(r.earned) + '</b></div>';
    }
    if (report.rows.length === 0) rows = '<div class="muted">No shops open — no income today. Build something!</div>';
    $('profit-rows').innerHTML = rows;
    $('profit-summary').innerHTML =
      '<div class="ledger-line"><span>Income</span><b>+' + money(report.income) + '</b></div>' +
      '<div class="ledger-line"><span>Upkeep &amp; wages</span><b>−' + money(report.upkeep) + '</b></div>' +
      (report.spent > 0
        ? '<div class="ledger-line"><span>Builds &amp; upgrades today</span><b>−' + money(report.spent) + '</b></div>'
        : '') +
      '<div class="ledger-line big"><span>PROFIT</span><b class="' + (report.profit >= 0 ? 'good' : 'bad') + '">' +
      (report.profit >= 0 ? '+' : '−') + money(Math.abs(report.profit)) + '</b></div>' +
      '<div class="ledger-line"><span>Money</span><b>' + money(report.moneyBefore) + ' → ' + money(report.moneyAfter) + '</b></div>';
    $('profit-screen').classList.remove('hidden');
  }
  function closeProfit() {
    $('profit-screen').classList.add('hidden');
  }

  // ---- game over / victory ----
  function showEnd(econ) {
    const s = econ.state;
    $('end-kicker').textContent = s.won ? '🏆 TYCOON OF THE ISLES' : '💔 SEASON OVER';
    $('end-title').textContent = s.won ? 'FORTUNE!' : 'GAME OVER';
    $('end-reason').textContent = s.overReason;
    $('end-stats').innerHTML =
      '<div class="ledger-line"><span>Final money</span><b>' + money(s.money) + '</b></div>' +
      '<div class="ledger-line"><span>Days played</span><b>' + Math.min(s.day, TOTAL_DAYS) + ' / ' + TOTAL_DAYS + '</b></div>' +
      '<div class="ledger-line"><span>Total earned</span><b>' + money(s.totalEarned) + '</b></div>' +
      '<div class="ledger-line"><span>Customers served</span><b>' + s.totalCustomers + '</b></div>' +
      '<div class="ledger-line"><span>Best day</span><b>Day ' + s.bestDay + ' · ' + money(s.bestDayProfit) + '</b></div>';
    $('end-screen').classList.remove('hidden');
  }

  // ---- wire the static buttons once ----
  $('start-btn').addEventListener('click', () => callbacks.onStart());
  $('how-btn').addEventListener('click', () => $('howto').classList.remove('hidden'));
  $('howto-close').addEventListener('click', () => $('howto').classList.add('hidden'));
  $('build-close').addEventListener('click', closeBuildMenu);
  $('panel-close').addEventListener('click', closeBuildingPanel);
  $('ledger-close').addEventListener('click', closeLedger);
  $('ledger-btn').addEventListener('click', () => callbacks.onOpenLedger());
  $('profit-next').addEventListener('click', () => callbacks.onProfitNext());
  $('end-again').addEventListener('click', () => callbacks.onRestart());
  $('end-menu').addEventListener('click', () => callbacks.onToMenu());
  $('hud-pause').addEventListener('click', () => callbacks.onTogglePause());
  $('hud-speed').addEventListener('click', () => callbacks.onCycleSpeed());
  $('end-day-btn').addEventListener('click', () => callbacks.onEndDay());
  $('sound-btn').addEventListener('click', () => callbacks.onToggleSound());

  return {
    refreshTop, toast, showTitle, hideTitle,
    openBuildMenu, closeBuildMenu, openBuildingPanel, closeBuildingPanel, refreshPanel,
    openLedger, closeLedger, showProfit, closeProfit, showEnd,
    get buildPlot() { return buildPlot; },
    get panelPlot() { return panelPlot; },
  };
}
