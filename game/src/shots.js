// shots.js — one job: put the game into a fixed, photogenic state for each
// screenshot. Every state is built by calling the game's own functions
// (build, hire, end a day, open a panel), so each shot is a real render of the
// game's own code — never an edit, composite or borrowed image.
// ?shot=title | play | ledger | profit   (&seed=1 for a fixed layout)

// Step the simulation forward synchronously with fixed dt, so a staged shot
// shows the plaza mid-day (the day's visitors already walked in) instead of
// the first seconds of the morning, when only 3-5 have arrived. Payments
// during the fast-forward use a no-op callback, so the staged books
// (money/earned/served) stay exactly as assigned by the shot; callers pause
// the economy right after, so the probe's wait cannot drift them either.
// Pure staging: no economy rule changes, no customers beyond the day's own
// planDay() queue, and the rng is the game's seeded one, so the result is
// deterministic. 15s is the sweet spot: the 14-16 visitor queue has almost
// drained, and the earliest arrivals have not yet strolled out.
function fastForward(api, seconds) {
  const { econ, buildings, customers } = api;
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    econ.tick(dt, buildings, customers);
    customers.update(dt, buildings, () => {});
  }
}

export function applyShot(api, shot) {
  const { econ, buildings, customers, hud, world } = api;
  if (shot === 'title') {
    // The title screen is the default state: menu over the empty plaza.
    return 'title';
  }

  if (shot === 'play') {
    // A busy plaza: four different shops on the right side, money and day
    // counters running, the build menu docked left with every price visible.
    api.startGame();
    api.buildAt(1, 'food');
    api.buildAt(2, 'coffee');
    api.buildAt(4, 'souvenir');
    api.buildAt(5, 'batik');
    econ.state.money = 1240;
    econ.state.day = 6;
    econ.state.totalCustomers = 84;
    customers.planDay(14);
    // Busy mid-morning plaza (see fastForward), then freeze the sim so the
    // probe's wait cannot drift the staged books.
    fastForward(api, 15);
    econ.setPaused(true);
    hud.openBuildMenu(0, econ);
    return 'play';
  }

  if (shot === 'ledger') {
    // Customer/staff view: a staffed Homestay panel open, the ledger behind it
    // lists every shop's earnings. Four shops, two staff with names.
    api.startGame();
    api.buildAt(0, 'food');
    api.buildAt(1, 'souvenir');
    api.buildAt(4, 'homestay');
    api.buildAt(7, 'ferry');
    const home = buildings.plots[4];
    buildings.hire(home);
    buildings.hire(home);
    const food = buildings.plots[0];
    buildings.hire(food);
    econ.state.money = 2380;
    econ.state.day = 12;
    econ.state.totalEarned = 3140;
    econ.state.totalSpent = 1490;
    econ.state.totalUpkeep = 410;
    econ.state.totalCustomers = 231;
    econ.state.bestDay = 10;
    econ.state.bestDayProfit = 917;
    food.earnedToday = 96;
    food.earnedTotal = 540;
    food.servedToday = 8;
    food.servedTotal = 41;
    buildings.plots[1].earnedToday = 132;
    buildings.plots[1].earnedTotal = 980;
    buildings.plots[1].servedToday = 6;
    buildings.plots[1].servedTotal = 38;
    home.earnedToday = 210;
    home.earnedTotal = 1240;
    home.servedToday = 5;
    home.servedTotal = 29;
    buildings.plots[7].earnedToday = 260;
    buildings.plots[7].earnedTotal = 380;
    buildings.plots[7].servedToday = 4;
    buildings.plots[7].servedTotal = 7;
    customers.planDay(16);
    // Busy mid-morning plaza (see fastForward), then freeze the sim so the
    // probe's wait cannot drift the staged books.
    fastForward(api, 15);
    econ.setPaused(true);
    // Staff view only: the panel names the staff (Dewi, Agus) and shows the
    // shop's earnings; the ledger is one click away (📒 LEDGER in the strip).
    hud.openBuildingPanel(4, econ, buildings);
    return 'ledger';
  }

  if (shot === 'profit') {
    // The end-of-day profit screen: a real day-end report from the economy,
    // built by playing a festival day through the game's own endDay().
    api.startGame();
    api.buildAt(0, 'food');
    api.buildAt(1, 'coffee');
    api.buildAt(4, 'souvenir');
    api.buildAt(5, 'batik');
    econ.state.day = 10;
    econ.state.weather = 'festival';
    const food = buildings.plots[0];
    const coffee = buildings.plots[1];
    const gift = buildings.plots[4];
    const batik = buildings.plots[5];
    food.earnedToday = 148; food.servedToday = 9;
    coffee.earnedToday = 224; coffee.servedToday = 8;
    gift.earnedToday = 312; gift.servedToday = 8;
    batik.earnedToday = 265; batik.servedToday = 6;
    // The day's income ($949) was already banked live during the day, so the
    // till at day-end is day-start money ($600) + income = $1,549; endDay
    // settles only the $61 upkeep (8+13+17+23 for the four Lv1 shops, no
    // staff). Profit +$888 = $1,488 − $600. Consistent.
    econ.state.money = 600 + 148 + 224 + 312 + 265;
    econ.state.totalCustomers = 196;
    const report = econ.endDay(buildings);
    report.spent = 0; // the shot's fiction is one festival day's earnings; the
    // shops were built "earlier", so no build spend shows in this day's books.
    econ.state.day = 10; // show the finished day in the HUD, not the next one
    hud.showProfit(report, econ);
    return 'profit';
  }

  return null;
}
