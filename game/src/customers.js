// customers.js — one job: the little tourists. Spawn at the dock, walk to a
// shop with room, queue at the till, pay (a coin flies), then stroll out.
// Reports every payment back so the economy and the ledger can count it.

import { CUSTOMER_WALK_SPEED, CUSTOMER_PAY_TIME } from './config.js';
import { plotPosition } from './world.js';

export function createCustomers(world, rng) {
  let spawnQueue = 0; // customers still owed to the plaza today
  let spawnTimer = 0;

  // Pick a building for this customer: weighted by demand, only shops with a
  // free slot at the till (capacity counts customers on site + queued).
  function pickBuilding(buildings) {
    const open = buildings.list();
    if (open.length === 0) return null;
    const weighted = [];
    for (const { plot, building } of open) {
      const onSite = world.customers.filter(
        (c) => c.plotIndex === plot && c.state !== 'leaving',
      ).length;
      const cap = Math.max(2, Math.round(buildings.dailyCapacity(building) / 2));
      if (onSite >= cap) continue;
      const w = buildings.demandFactor(building);
      weighted.push({ plot, building, w });
    }
    if (weighted.length === 0) return null;
    let total = 0;
    for (const w of weighted) total += w.w;
    let roll = rng.next() * total;
    for (const w of weighted) {
      roll -= w.w;
      if (roll <= 0) return w;
    }
    return weighted[weighted.length - 1];
  }

  function update(dt, buildings, onPaid) {
    // Trickle today's visitors in over the day.
    if (spawnQueue > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = 0.7 + rng.next() * 0.8;
        spawnQueue -= 1;
        const pick = pickBuilding(buildings);
        const c = world.spawnCustomer();
        if (pick) {
          c.plotIndex = pick.plot;
          c.state = 'to-shop';
          const p = plotPosition(pick.plot);
          c.target = { x: p.x + rng.range(-2.2, 2.2), z: p.z + rng.range(-1.6, 2.4) };
        } else {
          c.state = 'wander';
          c.target = { x: rng.range(-10, 10), z: rng.range(-9, 9) };
        }
      }
    }

    for (const c of world.customers.slice()) {
      c.bob += dt * 6;
      const g = c.group;
      if (c.state === 'to-shop' || c.state === 'wander' || c.state === 'leaving') {
        const t = c.target;
        if (!t) { world.removeCustomer(c); continue; }
        const dx = t.x - g.position.x;
        const dz = t.z - g.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          if (c.state === 'to-shop') {
            c.state = 'paying';
            c.payTimer = CUSTOMER_PAY_TIME;
          } else if (c.state === 'wander') {
            c.state = 'leaving';
            c.target = { x: g.position.x + rng.range(-4, 4), z: 15.5 };
          } else {
            world.removeCustomer(c);
          }
          continue;
        }
        const step = Math.min(dist, CUSTOMER_WALK_SPEED * dt);
        g.position.x += (dx / dist) * step;
        g.position.z += (dz / dist) * step;
        g.rotation.y = Math.atan2(dx, dz);
        g.position.y = Math.abs(Math.sin(c.bob)) * 0.12; // happy little bounce
      } else if (c.state === 'paying') {
        c.payTimer -= dt;
        g.position.y = Math.abs(Math.sin(c.bob)) * 0.06;
        if (c.payTimer <= 0) {
          const b = buildings.plots[c.plotIndex];
          if (b) onPaid(c.plotIndex, b);
          c.state = 'leaving';
          c.target = { x: g.position.x + rng.range(-4, 4), z: 15.5 };
        }
      }
    }
  }

  return {
    update,
    planDay(visitorCount) {
      spawnQueue = visitorCount;
      spawnTimer = 0.2;
    },
    addToQueue(n) {
      spawnQueue += n;
    },
    get pending() {
      return spawnQueue;
    },
    get onPlaza() {
      return world.customers.length;
    },
    clearAll() {
      for (const c of world.customers.slice()) world.removeCustomer(c);
      spawnQueue = 0;
    },
  };
}
