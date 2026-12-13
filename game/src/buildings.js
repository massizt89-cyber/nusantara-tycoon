// buildings.js — one job: the state of every building on the plaza.
// Build, upgrade, price, hire staff, sell. Pure logic; world.js draws it.

import {
  BUILDING_TYPES, UPGRADE_LEVELS, PRICE_TIERS,
  STAFF_WAGE, STAFF_INCOME_BONUS, MAX_STAFF_PER_BUILDING,
  STAFF_NAMES, SELL_REFUND,
} from './config.js';
import { makeSeeded } from './random.js';

export function createBuildings(seed) {
  const rng = makeSeeded(seed ^ 0x51ab);
  const plots = new Array(9).fill(null); // plotIndex -> building or null
  const usedStaffNames = new Set();

  function nextStaffName() {
    const free = STAFF_NAMES.filter((n) => !usedStaffNames.has(n));
    const pool = free.length > 0 ? free : STAFF_NAMES;
    const name = pool[Math.floor(rng.next() * pool.length)];
    usedStaffNames.add(name);
    return name;
  }

  function build(plotIndex, typeId) {
    const def = BUILDING_TYPES[typeId];
    if (!def) return { ok: false, reason: 'unknown building' };
    if (plotIndex < 0 || plotIndex > 8) return { ok: false, reason: 'bad plot' };
    if (plots[plotIndex]) return { ok: false, reason: 'plot occupied' };
    const b = {
      type: typeId, level: 1, price: 'normal', staff: [],
      earnedToday: 0, earnedTotal: 0, servedToday: 0, servedTotal: 0,
      builtDay: 0,
    };
    plots[plotIndex] = b;
    return { ok: true, building: b, cost: def.cost };
  }

  function upgradeCost(b) {
    const def = BUILDING_TYPES[b.type];
    const step = UPGRADE_LEVELS[b.level - 1];
    if (!step) return null;
    return Math.round(def.cost * step.costFactor);
  }

  function upgrade(b) {
    const step = UPGRADE_LEVELS[b.level - 1];
    if (!step) return { ok: false, reason: 'already max level' };
    const def = BUILDING_TYPES[b.type];
    b.level += 1;
    return { ok: true, cost: Math.round(def.cost * step.costFactor), level: b.level };
  }

  function incomePerCustomer(b) {
    const def = BUILDING_TYPES[b.type];
    const tier = PRICE_TIERS[b.price];
    let income = def.baseIncome * tier.income;
    income *= 1 + (b.level - 1) * 0.25;
    income *= 1 + b.staff.length * STAFF_INCOME_BONUS;
    return income;
  }

  function demandFactor(b) {
    const def = BUILDING_TYPES[b.type];
    const tier = PRICE_TIERS[b.price];
    let d = tier.demand;
    d *= 1 + (b.level - 1) * 0.25; // nicer shops pull more people
    d *= 1 + b.staff.length * 0.2; // staffed shops serve faster, word spreads
    return d;
  }

  // How many paying customers one building can serve in a day, before weather.
  function dailyCapacity(b) {
    const def = BUILDING_TYPES[b.type];
    return def.capacity * (1 + (b.level - 1) * 0.5) * (1 + b.staff.length * 0.5);
  }

  function hire(b) {
    if (b.staff.length >= MAX_STAFF_PER_BUILDING) return { ok: false, reason: 'staff full' };
    const name = nextStaffName();
    b.staff.push({ name, hiredDay: 0 });
    return { ok: true, name };
  }

  function fire(b, name) {
    const i = b.staff.findIndex((s) => s.name === name);
    if (i < 0) return { ok: false, reason: 'no such staff' };
    b.staff.splice(i, 1);
    usedStaffNames.delete(name);
    return { ok: true };
  }

  function sell(plotIndex) {
    const b = plots[plotIndex];
    if (!b) return { ok: false, reason: 'empty plot' };
    const def = BUILDING_TYPES[b.type];
    let invested = def.cost;
    for (let lv = 2; lv <= b.level; lv++) invested += Math.round(def.cost * UPGRADE_LEVELS[lv - 2].costFactor);
    const refund = Math.round(invested * SELL_REFUND);
    for (const s of b.staff) usedStaffNames.delete(s.name);
    plots[plotIndex] = null;
    return { ok: true, refund, type: b.type };
  }

  function upkeepPerDay(b) {
    const def = BUILDING_TYPES[b.type];
    return def.upkeep * b.level + b.staff.length * STAFF_WAGE;
  }

  function list() {
    const out = [];
    for (let i = 0; i < 9; i++) {
      if (plots[i]) out.push({ plot: i, building: plots[i] });
    }
    return out;
  }

  function count() {
    return list().length;
  }

  function resetDay() {
    for (const b of plots) if (b) { b.earnedToday = 0; b.servedToday = 0; }
  }

  return {
    plots, build, upgrade, upgradeCost, incomePerCustomer, demandFactor,
    dailyCapacity, hire, fire, sell, upkeepPerDay, list, count, resetDay,
  };
}
