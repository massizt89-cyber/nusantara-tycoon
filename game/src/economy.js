// economy.js — one job: the money. Days, weather, visitors, the end-of-day
// ledger, the fortune goal, and bankruptcy. It never touches the DOM or the 3D
// scene; it hands numbers to hud.js and main.js.

import {
  START_MONEY, GOAL_MONEY, TOTAL_DAYS, WEATHER, FESTIVAL_DAYS,
  BASE_VISITORS_PER_DAY, VISITORS_PER_BUILDING, DAY_SECONDS,
} from './config.js';
import { makeSeeded } from './random.js';

export function createEconomy(seed) {
  const rng = makeSeeded(seed ^ 0xe00);
  const state = {
    money: START_MONEY,
    day: 1,
    dayTime: 0, // seconds elapsed inside the current day
    speed: 1, // 1x, 2x, 4x
    paused: false,
    weather: 'sunny',
    weatherBlurb: WEATHER.sunny.blurb,
    totalEarned: 0,
    totalSpent: 0,
    totalUpkeep: 0,
    totalWages: 0,
    totalCustomers: 0,
    visitorsPlanned: 0,
    spentToday: 0,
    moneyAtDayStart: START_MONEY,
    bestDayProfit: -Infinity,
    bestDay: 0,
    ledger: [], // one row per finished day
    lastDayReport: null,
    over: false,
    won: false,
    overReason: '',
  };

  function weatherFor(day) {
    if (FESTIVAL_DAYS.has(day)) return 'festival';
    // Rainy roughly one day in four, never two festival days in a row.
    return rng.next() < 0.25 ? 'rainy' : 'sunny';
  }

  function visitorsToday(buildings) {
    const open = buildings.count();
    if (open === 0) return 0;
    const base = BASE_VISITORS_PER_DAY + VISITORS_PER_BUILDING * open;
    const demand = WEATHER[state.weather].demand;
    return Math.round(base * demand * rng.range(0.85, 1.15));
  }

  // A shop built mid-day brings its own crowd: top the day's visitor plan up
  // to what the plaza deserves now (startDay plans 0 when the plaza is empty).
  function topUpVisitors(buildings, customers) {
    const want = visitorsToday(buildings);
    const add = want - state.visitorsPlanned;
    if (add > 0) {
      state.visitorsPlanned = want;
      customers.addToQueue(add);
    }
  }

  function startDay(buildings, customers) {
    state.weather = weatherFor(state.day);
    state.weatherBlurb = WEATHER[state.weather].blurb;
    state.dayTime = 0;
    state.moneyAtDayStart = state.money;
    state.spentToday = 0;
    state.visitorsPlanned = 0;
    buildings.resetDay();
    const planned = visitorsToday(buildings);
    state.visitorsPlanned = planned;
    customers.planDay(planned);
  }

  function endDay(buildings) {
    const rows = [];
    let income = 0;
    let upkeep = 0;
    for (const { plot, building } of buildings.list()) {
      const up = buildings.upkeepPerDay(building);
      upkeep += up;
      income += building.earnedToday;
      rows.push({
        plot, type: building.type, level: building.level,
        earned: Math.round(building.earnedToday), served: building.servedToday,
        upkeep: Math.round(up),
      });
    }
    const moneyBefore = state.moneyAtDayStart;
    // Income was already banked live as each customer paid (see onCustomerPaid
    // in main.js); the day-end only settles upkeep and wages, never double-adds.
    state.money -= upkeep;
    state.totalUpkeep += upkeep;
    const profit = income - upkeep;
    if (profit > state.bestDayProfit) {
      state.bestDayProfit = profit;
      state.bestDay = state.day;
    }
    const report = {
      day: state.day, weather: state.weather, rows,
      income: Math.round(income), upkeep: Math.round(upkeep),
      spent: Math.round(state.spentToday),
      profit: Math.round(profit), moneyBefore: Math.round(moneyBefore),
      moneyAfter: Math.round(state.money), customers: state.totalCustomers,
    };
    state.ledger.push(report);
    state.lastDayReport = report;

    // Bankruptcy: the day's bills pushed the till below zero.
    if (state.money < 0) {
      state.money = 0;
      state.over = true;
      state.won = false;
      state.overReason = 'Bankrupt! The bills were bigger than the till on Day ' + state.day + '.';
      return report;
    }
    // Fortune: the goal is reached.
    if (state.money >= GOAL_MONEY) {
      state.over = true;
      state.won = true;
      state.overReason = 'FORTUNE! $' + GOAL_MONEY.toLocaleString('en-US') +
        ' reached on Day ' + state.day + '. You are the Tycoon of the Isles!';
      return report;
    }
    // Out of days: the 30-day season is over.
    if (state.day >= TOTAL_DAYS) {
      state.over = true;
      state.won = state.money >= GOAL_MONEY;
      state.overReason = state.won
        ? 'FORTUNE! The 30-day season ends with $' + Math.round(state.money).toLocaleString('en-US') + '.'
        : 'Season over. $' + Math.round(state.money).toLocaleString('en-US') +
          ' after 30 days — short of the $' + GOAL_MONEY.toLocaleString('en-US') + ' fortune.';
      return report;
    }
    state.day += 1;
    return report;
  }

  function tick(dt, buildings, customers) {
    if (state.paused || state.over) return null;
    state.dayTime += dt * state.speed;
    if (state.dayTime >= DAY_SECONDS) {
      const report = endDay(buildings);
      if (!state.over) startDay(buildings, customers);
      return report;
    }
    return null;
  }

  function earn(amount) {
    state.money += amount;
    state.totalEarned += amount;
  }

  function spend(amount) {
    state.money -= amount;
    state.totalSpent += amount;
    state.spentToday += amount;
  }

  function dayProgress() {
    return Math.min(1, state.dayTime / DAY_SECONDS);
  }

  return {
    state, startDay, endDay, tick, earn, spend, dayProgress, visitorsToday, topUpVisitors,
    setSpeed(s) {
      state.speed = s;
    },
    setPaused(p) {
      state.paused = p;
    },
  };
}
