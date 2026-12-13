// Screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world for a fixed number of turns,
// steered by a simple autopilot (BFS toward the goal, attack what stands
// adjacent), so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function adjacentEnemy(world) {
  const s = world.state;
  const p = s.player;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const e = world.enemyAt(p.x + dx, p.y + dy);
    if (e) return { dx, dy, e };
  }
  return null;
}

function nearestEnemy(world) {
  const s = world.state;
  const p = s.player;
  let best = null;
  let bestDist = Infinity;
  for (const e of world.current().enemies) {
    const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return best ? { e: best, dist: bestDist } : null;
}

function stepToward(world, tx, ty) {
  const p = world.state.player;
  const path = world.findPath(p.x, p.y, tx, ty);
  if (path.length === 0) return { wait: true };
  const [nx, ny] = path[0];
  return { dx: nx - p.x, dy: ny - p.y };
}

function nearestItem(world) {
  const s = world.state;
  const p = s.player;
  let best = null;
  let bestDist = Infinity;
  for (const it of world.current().items) {
    const d = Math.abs(it.x - p.x) + Math.abs(it.y - p.y);
    if (d < bestDist) { bestDist = d; best = it; }
  }
  return best ? { it: best, dist: bestDist } : null;
}

// The goal tile, or the nearest item worth a detour: gear is never
// skipped — the rope, torch, cloak and key are what open the next region,
// and the dagger is what keeps a fight to one hit — while a herb is only
// taken when it lies near the route, since crossing a whole region for
// one herb costs more health in fights than the herb is worth.
function goalWithItem(world, tx, ty) {
  const p = world.state.player;
  let bestGear = null;
  let bestGearDist = Infinity;
  for (const it of world.current().items) {
    if (it.kind === 'herbs') continue;
    const d = Math.abs(it.x - p.x) + Math.abs(it.y - p.y);
    if (d < bestGearDist) { bestGearDist = d; bestGear = it; }
  }
  if (bestGear) return { x: bestGear.x, y: bestGear.y, key: `item:${bestGear.x},${bestGear.y}` };
  const path = world.findPath(p.x, p.y, tx, ty);
  let bestHerb = null;
  let bestHerbDist = Infinity;
  if (path.length > 0) {
    for (const it of world.current().items) {
      if (it.kind !== 'herbs') continue;
      let d = Infinity;
      for (const [px, py] of path) d = Math.min(d, Math.abs(it.x - px) + Math.abs(it.y - py));
      if (d <= 3 && d < bestHerbDist) { bestHerbDist = d; bestHerb = it; }
    }
  }
  if (bestHerb) return { x: bestHerb.x, y: bestHerb.y, key: `item:${bestHerb.x},${bestHerb.y}` };
  return { x: tx, y: ty, key: `goal:${tx},${ty}` };
}

// One autopilot turn. mem carries the stall detector across turns: the
// pilot runs for its goal and only fights when the goal stops getting
// closer — wandering foes that sit in doorways and gaps used to make the
// pilot flip-flop around them forever, and hunting everything in sight
// used to bleed it out before the quest. mode: 'fight' (hunt the nearest
// foe, then the stairs), 'quest' (finish the quest, then head back one
// region), 'reckless' (charge every foe, never heal, never work the quest).
function pilotTurn(world, mode, mem) {
  const s = world.state;
  const p = s.player;
  const region = world.current();
  const foe = adjacentEnemy(world);
  if (foe) return { dx: foe.dx, dy: foe.dy };
  // Heal before hunting: a run that never uses its herbs bleeds out
  // across nine regions of counterattacks.
  if (s.player.hp <= 12 && s.herbs > 0 && mode !== 'reckless') return { herbs: true };
  // Loop detection: a pilot that keeps revisiting the same tile is being
  // mirrored by a foe in a corridor — break the loop by hunting it. The
  // one exception is standing next to the quest tile itself, where the
  // quest action fires next and a hunt would step away from it.
  const nearQuest = region.questTile
    && Math.abs(p.x - region.questTile.x) + Math.abs(p.y - region.questTile.y) <= 1;
  mem.positions.push(`${p.x},${p.y}`);
  if (mem.positions.length > 8) mem.positions.shift();
  const repeats = mem.positions.filter((pos) => pos === `${p.x},${p.y}`).length;
  if (repeats >= 3 && !(mode === 'quest' && s.region === s.questTarget && !s.questDone && nearQuest)) {
    mem.positions = [];
    const near = nearestEnemy(world);
    if (near) return stepToward(world, near.e.x, near.e.y);
  }

  // Pick the goal for this mode.
  let goal = null;
  let goalKey = '';
  let questAction = false;
  if (mode === 'quest' && s.questDone) {
    if (s.region === 0) return { wait: true };
    const g = goalWithItem(world, region.up.x, region.up.y);
    goal = { x: g.x, y: g.y };
    goalKey = g.key;
  } else if (mode === 'quest' && s.region === s.questTarget) {
    if (s.quest === 'beast') {
      const near = nearestEnemy(world);
      if (near) { goal = { x: near.e.x, y: near.e.y }; goalKey = `foe:${near.e.x},${near.e.y}`; }
      else return { wait: true };
    } else {
      const q = region.questTile;
      if (q && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) <= 1) questAction = true;
      else if (q) { const g = goalWithItem(world, q.x, q.y); goal = { x: g.x, y: g.y }; goalKey = g.key; }
    }
  } else if (mode === 'quest') {
    const g = goalWithItem(world, region.down.x, region.down.y);
    goal = { x: g.x, y: g.y };
    goalKey = g.key;
  } else if (mode === 'reckless') {
    // A hurried player: stand and let the foe come — chasing a bat that
    // moves twice as fast only runs the run in circles. When nothing is
    // close, push deeper, where the next foe waits.
    const near = nearestEnemy(world);
    if (near && near.dist <= 6) return { wait: true };
    if (near) { goal = { x: near.e.x, y: near.e.y }; goalKey = `foe:${near.e.x},${near.e.y}`; }
    else { goal = { x: region.down.x, y: region.down.y }; goalKey = 'down'; }
  } else if (mode === 'fight') {
    const near = nearestEnemy(world);
    if (near) { goal = { x: near.e.x, y: near.e.y }; goalKey = `foe:${near.e.x},${near.e.y}`; }
    else { goal = { x: region.down.x, y: region.down.y }; goalKey = 'down'; }
  }
  if (questAction) return { quest: true };
  if (!goal) return { wait: true };

  const path = world.findPath(p.x, p.y, goal.x, goal.y);
  if (path.length === 0) {
    // The goal is cut off — something stands in the way. Fight it.
    const near = nearestEnemy(world);
    if (near) return stepToward(world, near.e.x, near.e.y);
    return { wait: true };
  }
  // Stall detection: four turns without getting closer to the same goal
  // means a foe is mirroring the pilot in a corridor — go kill it.
  if (goalKey === mem.key) {
    if (path.length >= mem.dist) mem.stall += 1;
    else mem.stall = 0;
  } else {
    mem.key = goalKey;
    mem.stall = 0;
  }
  mem.dist = path.length;
  if (mem.stall >= 4) {
    mem.stall = 0;
    const near = nearestEnemy(world);
    if (near) return stepToward(world, near.e.x, near.e.y);
  }
  const [nx, ny] = path[0];
  return { dx: nx - p.x, dy: ny - p.y };
}

export function stageShot(name, world) {
  world.reset();
  const mem = { key: '', dist: Infinity, stall: 0, positions: [] };
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < 80 && !world.state.over; i += 1) {
      world.step(pilotTurn(world, 'fight', mem));
      const foe = adjacentEnemy(world);
      if (world.state.kills >= 1 && foe) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'return') {
    for (let i = 0; i < 3000 && !world.state.over; i += 1) {
      const before = world.state.region;
      world.step(pilotTurn(world, 'quest', mem));
      if (world.state.questDone && world.state.region < before) break;
      if (world.state.questDone && world.state.region === 0) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  // 'end': a hurried player who charges every foe and never heals.
  for (let i = 0; i < 600 && !world.state.over; i += 1) {
    world.step(pilotTurn(world, 'reckless', mem));
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
}
