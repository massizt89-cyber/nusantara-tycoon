// main.js — one job: wire the modules together and run the game loop.
// State machine: title -> playing -> profit screen -> playing ... -> end.
// Exposes window.__game so a headless probe can play it and read its numbers.

import * as THREE from 'three';
import {
  START_MONEY, GOAL_MONEY, TOTAL_DAYS, BUILDING_TYPES, BUILD_ORDER,
  PRICE_TIERS, WEATHER, money,
} from './config.js';
import { makeSeeded } from './random.js';
import { createWorld } from './world.js';
import { createBuildings } from './buildings.js';
import { createCustomers } from './customers.js';
import { createEconomy } from './economy.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push('rejection: ' + String(e.reason)));

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || String((Math.random() * 1e9) | 0));
const shotName = params.get('shot') || '';
const rng = makeSeeded(seed);

const canvas = document.getElementById('scene');
const world = createWorld(canvas, seed);
const buildings = createBuildings(seed);
const customers = createCustomers(world, rng);
const econ = createEconomy(seed);
const audio = createAudio();
world.updateCamera();
world.resize();

let screen = 'title'; // title | playing | profit | end
let selectedEmptyPlot = -1;

const hud = createHud({
  onStart() {
    audio.unlock();
    audio.fanfare();
    startGame();
  },
  onBuild(plot, typeId) {
    buildAt(plot, typeId);
  },
  onSetPrice(plot, tier) {
    const b = buildings.plots[plot];
    if (!b) return;
    b.price = tier;
    audio.click();
    hud.refreshPanel(econ, buildings);
    hud.toast(BUILDING_TYPES[b.type].name + ' price set to ' + PRICE_TIERS[tier].label + '.');
  },
  onUpgrade(plot) {
    const b = buildings.plots[plot];
    if (!b) return;
    const cost = buildings.upgradeCost(b);
    if (cost === null) return;
    if (econ.state.money < cost) {
      audio.denied();
      hud.toast('Not enough money for that upgrade.', 'bad');
      return;
    }
    const res = buildings.upgrade(b);
    econ.spend(res.cost);
    world.upgradeBuildingVisual(plot, res.level);
    audio.build();
    hud.toast(BUILDING_TYPES[b.type].name + ' upgraded to Lv ' + res.level + '!', 'good');
    hud.refreshPanel(econ, buildings);
  },
  onHire(plot) {
    const b = buildings.plots[plot];
    if (!b) return;
    const res = buildings.hire(b);
    if (!res.ok) {
      audio.denied();
      hud.toast(res.reason, 'bad');
      return;
    }
    audio.click();
    hud.toast(res.name + ' joined ' + BUILDING_TYPES[b.type].name + ' as staff!', 'good');
    hud.refreshPanel(econ, buildings);
  },
  onFire(plot, name) {
    const b = buildings.plots[plot];
    if (!b) return;
    buildings.fire(b, name);
    audio.click();
    hud.toast(name + ' left the ' + BUILDING_TYPES[b.type].name + '.', 'bad');
    hud.refreshPanel(econ, buildings);
  },
  onSell(plot) {
    const res = buildings.sell(plot);
    if (!res.ok) return;
    world.removeBuilding(plot);
    econ.earn(res.refund);
    audio.click();
    hud.toast('Sold the ' + BUILDING_TYPES[res.type].name + ' for ' + money(res.refund) + ' (50% refund).');
    hud.closeBuildingPanel();
  },
  onOpenLedger() {
    hud.openLedger(econ, buildings);
  },
  onProfitNext() {
    hud.closeProfit();
    if (econ.state.over) {
      screen = 'end';
      audio.dayEnd();
      if (!econ.state.won) audio.bankrupt();
      hud.showEnd(econ);
      return;
    }
    screen = 'playing';
    econ.setPaused(false);
    econ.startDay(buildings, customers);
    const w = WEATHER[econ.state.weather];
    hud.toast('Day ' + econ.state.day + ' — ' + w.icon + ' ' + w.label + '. ' + w.blurb, w.label === 'FESTIVAL' ? 'good' : '');
    if (econ.state.weather === 'festival') audio.fanfare();
    world.setWeatherVisual(econ.state.weather);
  },
  onTogglePause() {
    if (screen !== 'playing') return;
    econ.setPaused(!econ.state.paused);
  },
  onCycleSpeed() {
    const next = econ.state.speed === 1 ? 2 : econ.state.speed === 2 ? 4 : 1;
    econ.setSpeed(next);
  },
  onEndDay() {
    if (screen !== 'playing') return;
    finishDayNow();
  },
  onToggleSound() {
    const muted = audio.toggleMute();
    document.getElementById('sound-btn').textContent = muted ? '🔇 SOUND OFF' : '🔊 SOUND ON';
  },
  onRestart() {
    location.reload();
  },
  onToMenu() {
    location.reload();
  },
  onEscape() {
    hud.closeBuildMenu();
    hud.closeBuildingPanel();
    hud.closeLedger();
  },
  onEnter() {
    if (screen === 'title') {
      audio.unlock();
      startGame();
    }
  },
});

createInput(canvas, world, {
  onPlotClick(plot) {
    if (screen !== 'playing') return;
    audio.click();
    if (buildings.plots[plot]) {
      hud.closeBuildMenu();
      hud.openBuildingPanel(plot, econ, buildings);
    } else {
      selectedEmptyPlot = plot;
      hud.closeBuildingPanel();
      hud.openBuildMenu(plot, econ);
    }
  },
  onBuildKey(i) {
    if (screen !== 'playing') return;
    const plot = hud.buildPlot >= 0 ? hud.buildPlot : selectedEmptyPlot;
    if (plot < 0) return;
    const typeId = BUILD_ORDER[i];
    if (typeId) buildAt(plot, typeId);
  },
  onTogglePause() {
    if (screen === 'playing') econ.setPaused(!econ.state.paused);
  },
  onEndDay() {
    if (screen === 'playing') finishDayNow();
  },
  onOpenLedger() {
    if (screen === 'playing') hud.openLedger(econ, buildings);
  },
  onToggleSound() {
    const muted = audio.toggleMute();
    document.getElementById('sound-btn').textContent = muted ? '🔇 SOUND OFF' : '🔊 SOUND ON';
  },
  onEscape() {
    hud.closeBuildMenu();
    hud.closeBuildingPanel();
    hud.closeLedger();
  },
  onEnter() {
    if (screen === 'title') startGame();
  },
});

function buildAt(plot, typeId) {
  const def = BUILDING_TYPES[typeId];
  if (!def) return { ok: false, reason: 'unknown building' };
  if (buildings.plots[plot]) return { ok: false, reason: 'plot occupied' };
  if (econ.state.money < def.cost) {
    audio.denied();
    hud.toast('Not enough money for the ' + def.name + ' (' + money(def.cost) + ').', 'bad');
    return { ok: false, reason: 'not enough money' };
  }
  const res = buildings.build(plot, typeId);
  if (!res.ok) return res;
  res.building.builtDay = econ.state.day;
  econ.spend(def.cost);
  world.placeBuilding(plot, typeId, 1);
  econ.topUpVisitors(buildings, customers); // new shop, new crowd today
  audio.build();
  hud.toast(def.name + ' built on Plot ' + (plot + 1) + '!', 'good');
  hud.closeBuildMenu();
  return { ok: true };
}

function startGame() {
  if (screen !== 'title') return;
  screen = 'playing';
  hud.hideTitle();
  econ.startDay(buildings, customers);
  world.setWeatherVisual(econ.state.weather);
  const w = WEATHER[econ.state.weather];
  hud.toast('Day 1 — ' + w.icon + ' ' + w.label + '. Build your first shop!', 'good');
  hud.refreshTop(econ, buildings, customers);
}

function finishDayNow() {
  if (screen !== 'playing') return;
  const report = econ.endDay(buildings);
  handleDayEnd(report);
}

function handleDayEnd(report) {
  screen = 'profit';
  econ.setPaused(true);
  customers.clearAll();
  audio.dayEnd();
  hud.showProfit(report, econ);
  hud.refreshTop(econ, buildings, customers);
}

// A customer just paid at a till: the coin flies, the till fills, the ledger grows.
function onCustomerPaid(plotIndex, building) {
  const income = buildings.incomePerCustomer(building);
  building.earnedToday += income;
  building.earnedTotal += income;
  building.servedToday += 1;
  building.servedTotal += 1;
  econ.earn(income);
  econ.state.totalCustomers += 1;
  const pos = new THREE.Vector3();
  const mesh = world.buildingMeshes.get(plotIndex);
  if (mesh) pos.copy(mesh.position);
  world.spawnCoin(pos);
  audio.coin();
}

// ---- game loop ----
let last = performance.now();
let hudTimer = 0;
function loop(now) {
  // No physics to explode, so a generous clamp: headless swiftshader runs at
  // ~2fps, and the day clock must still track real time there.
  const dt = Math.min(0.5, (now - last) / 1000);
  last = now;
  if (screen === 'playing' && !econ.state.paused) {
    const report = econ.tick(dt, buildings, customers);
    customers.update(dt, buildings, onCustomerPaid);
    if (report) handleDayEnd(report);
  } else if (screen === 'playing' && econ.state.paused) {
    // Paused: the plaza freezes, the camera still orbits.
  }
  world.updateCoins(dt);
  world.render();
  hudTimer += dt;
  if (hudTimer > 0.15 && screen !== 'title') {
    hudTimer = 0;
    hud.refreshTop(econ, buildings, customers);
  }
  requestAnimationFrame(loop);
}

window.addEventListener('resize', () => world.resize());

// Probe / automation handle: the game's own state, read-only except the verbs.
window.__game = {
  get state() { return screen; },
  get money() { return Math.round(econ.state.money); },
  get day() { return econ.state.day; },
  get dayTime() { return Math.round(econ.state.dayTime * 10) / 10; },
  get weather() { return econ.state.weather; },
  get buildings() { return buildings.count(); },
  get customersServed() { return econ.state.totalCustomers; },
  get onPlaza() { return customers.onPlaza; },
  get over() { return econ.state.over; },
  get won() { return econ.state.won; },
  get lastReport() { return econ.state.lastDayReport; },
  start: startGame,
  buildAt,
  endDayNow: finishDayNow,
  // Screen position of a plot's centre (probe helper: click exactly on a shop).
  plotScreen(plot) {
    const p = world.buildingMeshes.get(plot);
    const v = new THREE.Vector3(p ? p.position.x : 0, 1, p ? p.position.z : 0);
    if (!p) {
      const pp = { x: [-9, 0, 9][plot % 3], z: [-8, 0, 8][Math.floor(plot / 3)] };
      v.set(pp.x, 1, pp.z);
    }
    v.project(world.camera);
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 800;
    return { x: Math.round((v.x + 1) / 2 * w), y: Math.round((-v.y + 1) / 2 * h) };
  },
  setSpeed(s) { econ.setSpeed(s); },
  setPaused(p) { econ.setPaused(p); },
};

hud.showTitle();
if (shotName) {
  // Deterministic screenshot state: build it through the game's own API,
  // then let the loop render a few frames before the probe screenshots.
  const api = {
    econ, buildings, customers, hud, world,
    startGame,
    buildAt: (plot, typeId) => {
      const def = BUILDING_TYPES[typeId];
      if (econ.state.money < def.cost) econ.state.money = def.cost + 500;
      return buildAt(plot, typeId);
    },
  };
  // The title shot needs no start; the others start the game first.
  setTimeout(() => {
    try {
      applyShot(api, shotName);
      if (shotName === 'profit') {
        // The profit screen freezes the sim (as the real day-end does); the
        // shot's endDay() alone does not change the screen state.
        screen = 'profit';
        econ.setPaused(true);
      }
    } catch (e) {
      window.__errors.push('shot: ' + String(e.message || e));
    }
  }, 400);
}
requestAnimationFrame(loop);
