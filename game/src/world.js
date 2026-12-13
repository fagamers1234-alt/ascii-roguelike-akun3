// The mountain pass: nine seeded regions, one @ adventurer, one quest per
// seed. A program in a new repository writes the game; this file holds the
// whole ruleset: generation, movement, combat, gear gating, the true clue,
// the changed pass on the way back, and death ending the run.
import { MAP_COLS, MAP_ROWS, PLAYER_MAX_HP, PLAYER_ATK, DAGGER_BONUS, HERB_HEAL, SIGHT_DARK, QUESTS, QUEST_LABEL, REGION_NAMES, ITEMS, ENEMIES } from './config.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_QUEST = 8;
export const EVENT_REGION = 16;

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function isWall(t) { return t === '#'; }
function isChasm(t) { return t === '~'; }
function isDoor(t) { return t === '+'; }

export function createWorld(random) {
  const seed = random.seed;
  const quest = QUESTS[random.int(0, 2)];
  const questTarget = quest === 'relic' ? 7 : quest === 'curse' ? 5 : 6;
  const clue =
    quest === 'relic'
      ? 'The Sun Relic glints behind the sealed door of the vault, region 8.'
      : quest === 'curse'
        ? 'The Stone Curse waits at the old shrine, region 6. Break it there.'
        : 'The Pale Beast nests in the den, region 7. Drive it out.';

  const state = {
    seed,
    quest,
    questLabel: QUEST_LABEL[quest],
    questTarget,
    clue,
    region: 0,
    player: { x: 3, y: 10, hp: PLAYER_MAX_HP },
    gear: [],
    herbs: 0,
    turns: 0,
    kills: 0,
    questDone: false,
    over: false,
    won: false,
    outcome: '',
    log: [],
    regions: [],
  };

  function log(msg) {
    state.log.push(msg);
    if (state.log.length > 6) state.log.shift();
  }

  function hasGear(name) { return state.gear.includes(name); }
  function attack() { return PLAYER_ATK + (hasGear('dagger') ? DAGGER_BONUS : 0); }

  // ---- region generation ----
  // Generation always draws from a fresh RNG off the seed, so reset()
  // rebuilds exactly the same pass every time.
  let gen = createRandom(seed);
  let playRng = createRandom((seed ^ 0x9e3779b9) >>> 0);
  function genRegion(index) {
    const rng = gen;
    const tiles = [];
    for (let y = 0; y < MAP_ROWS; y += 1) {
      const row = [];
      for (let x = 0; x < MAP_COLS; x += 1) {
        if (x === 0 || y === 0 || x === MAP_COLS - 1 || y === MAP_ROWS - 1) row.push('#');
        else row.push('.');
      }
      tiles.push(row);
    }
    const region = {
      index, name: REGION_NAMES[index], tiles,
      enemies: [], items: [], visits: 0, changed: false,
      dark: index === 3, cold: index === 4,
      up: { x: 2, y: 10 }, down: { x: MAP_COLS - 3, y: 10 },
      questTile: null,
    };

    // Interior wall runs with a one-tile doorway: corridors make fights tactical.
    const walls = 2 + rng.int(0, 1);
    for (let w = 0; w < walls; w += 1) {
      const vertical = rng.chance(0.5);
      const gap = rng.int(4, MAP_ROWS - 5);
      const gapX = rng.int(6, MAP_COLS - 7);
      if (vertical) {
        const x = rng.int(10, MAP_COLS - 11);
        for (let y = 2; y < MAP_ROWS - 2; y += 1) {
          if (y !== gap) tiles[y][x] = '#';
        }
      } else {
        const y = rng.int(4, MAP_ROWS - 5);
        for (let x = 3; x < MAP_COLS - 3; x += 1) {
          if (x !== gapX) tiles[y][x] = '#';
        }
      }
    }

    // Decorative, walkable ground.
    const deco = index === 1 ? 'T' : index === 0 ? '"' : '.';
    for (let i = 0; i < 26; i += 1) {
      const x = rng.int(2, MAP_COLS - 3);
      const y = rng.int(2, MAP_ROWS - 3);
      if (tiles[y][x] === '.') tiles[y][x] = deco;
    }
    // Pines block movement in the pinewood; grass never does.
    if (index === 1) {
      for (let i = 0; i < 14; i += 1) {
        const x = rng.int(3, MAP_COLS - 4);
        const y = rng.int(3, MAP_ROWS - 4);
        if (tiles[y][x] === '.') tiles[y][x] = 'T';
      }
    }

    // Stairs: '<' west, '>' east. Region 8 (summit) has no down stair.
    tiles[region.up.y][region.up.x] = '<';
    if (index < 8) tiles[region.down.y][region.down.x] = '>';

    // River crossing: a chasm band with one narrow bridge, guarded.
    if (index === 2) {
      const bandY = rng.int(8, 12);
      for (let x = 2; x < MAP_COLS - 2; x += 1) tiles[bandY][x] = '~';
      const bridgeX = rng.int(18, 26);
      tiles[bandY][bridgeX] = '.';
      tiles[bandY][bridgeX + 1] = '.';
    }

    // Quest target tiles.
    if (index === 7) {
      // Sealed vault: the relic sits behind a sealed door in a small chamber.
      const cx = MAP_COLS - 8;
      const cy = 5;
      for (let y = 3; y <= 7; y += 1) { tiles[y][cx - 3] = '#'; tiles[y][cx + 2] = '#'; }
      for (let x = cx - 3; x <= cx + 2; x += 1) { tiles[3][x] = '#'; tiles[7][x] = '#'; }
      tiles[5][cx - 3] = '+';
      tiles[cy][cx] = '!';
      region.questTile = { x: cx, y: cy, glyph: '!' };
    }
    if (index === 5) {
      const sx = 22;
      const sy = 5;
      tiles[sy][sx] = 'S';
      region.questTile = { x: sx, y: sy, glyph: 'S' };
      if (quest === 'curse') tiles[sy][sx] = 'C';
    }
    if (index === 6) {
      region.questTile = { x: 30, y: 10, glyph: 'B' };
    }

    // Gear, placed before the region that needs it.
    const gearSpots = { 0: ['rope'], 1: ['torch', 'dagger'], 2: ['herbs'], 3: ['cloak'], 5: ['key', 'herbs'] };
    for (const name of gearSpots[index] ?? []) {
      const spot = freeSpot(region, rng);
      if (spot) region.items.push({ ...spot, kind: name, glyph: ITEMS[name].glyph });
    }
    // Herbs in the summit too.
    if (index === 8) {
      const spot = freeSpot(region, rng);
      if (spot) region.items.push({ ...spot, kind: 'herbs', glyph: 'h' });
    }

    // Enemies: more, and tougher, deeper in the pass.
    const count = index === 0 ? 1 : index === 8 ? 1 : index === 7 ? 2 : 2 + rng.int(0, 2);
    for (let i = 0; i < count; i += 1) {
      const spot = freeSpot(region, rng, 8);
      if (!spot) continue;
      let kind = 'wolf';
      if (index === 3) kind = rng.chance(0.5) ? 'bat' : 'wolf';
      else if (index === 4 || index === 7) kind = 'sprite';
      else if (index === 6 && i === 0 && quest === 'beast') kind = 'beast';
      else if (index >= 5 && rng.chance(0.3)) kind = 'sprite';
      const def = ENEMIES[kind];
      region.enemies.push({ x: spot.x, y: spot.y, kind, glyph: def.glyph, name: def.name, hp: def.hp, atk: def.atk, speed: def.speed });
    }
    return region;
  }

  function freeSpot(region, rng, minDistFromStairs = 5) {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = rng.int(2, MAP_COLS - 3);
      const y = rng.int(2, MAP_ROWS - 3);
      const t = region.tiles[y][x];
      if (t !== '.' && t !== '"') continue;
      const dUp = Math.abs(x - region.up.x) + Math.abs(y - region.up.y);
      const dDown = Math.abs(x - region.down.x) + Math.abs(y - region.down.y);
      if (dUp < minDistFromStairs || dDown < minDistFromStairs) continue;
      if (region.items.some((it) => it.x === x && it.y === y)) continue;
      if (region.enemies.some((e) => e.x === x && e.y === y)) continue;
      return { x, y };
    }
    return null;
  }

  function current() { return state.regions[state.region]; }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_COLS || y >= MAP_ROWS) return '#';
    return current().tiles[y][x];
  }

  function enemyAt(x, y) {
    return current().enemies.find((e) => e.x === x && e.y === y) ?? null;
  }

  function itemAt(x, y) {
    return current().items.find((it) => it.x === x && it.y === y) ?? null;
  }

  function blocksMove(x, y) {
    const t = tileAt(x, y);
    if (isWall(t)) return true;
    if (t === 'T') return true;
    if (isChasm(t) && !hasGear('rope')) return true;
    if (isDoor(t) && !hasGear('key')) return true;
    return false;
  }

  function lineOfSight(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 1; i < steps; i += 1) {
      const x = Math.round(x0 + (dx * i) / steps);
      const y = Math.round(y0 + (dy * i) / steps);
      if (isWall(tileAt(x, y))) return false;
    }
    return true;
  }

  // Breadth-first path on walkable tiles; returns a list of [x, y] steps.
  function findPath(x0, y0, x1, y1) {
    const key = (x, y) => `${x},${y}`;
    const prev = new Map([[key(x0, y0), null]]);
    const queue = [[x0, y0]];
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      if (x === x1 && y === y1) {
        const path = [];
        let cur = key(x, y);
        while (cur !== null) {
          const [px, py] = cur.split(',').map(Number);
          path.unshift([px, py]);
          cur = prev.get(cur);
        }
        return path.slice(1);
      }
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        // Stairs are never a through-route: stepping on one changes
        // region at once, so a path may only end on them, never pass over.
        const t = tileAt(nx, ny);
        if ((t === '<' || t === '>') && !(nx === x1 && ny === y1)) continue;
        if (blocksMove(nx, ny) && !(nx === x1 && ny === y1)) continue;
        if (enemyAt(nx, ny) && !(nx === x1 && ny === y1)) continue;
        const k = key(nx, ny);
        if (prev.has(k)) continue;
        prev.set(k, key(x, y));
        queue.push([nx, ny]);
      }
    }
    return [];
  }

  // Nearest walkable tile to (x, y), preferring the inward direction:
  // nobody ever spawns on a stair tile or inside a wall.
  function nearWalkable(x, y, inward = [1, 0]) {
    for (let r = 0; r <= 3; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          const nx = x + inward[0] * r + dx;
          const ny = y + inward[1] * r + dy;
          const t = tileAt(nx, ny);
          if (!blocksMove(nx, ny) && t !== '<' && t !== '>' && !enemyAt(nx, ny)) return { x: nx, y: ny };
        }
      }
    }
    return { x, y };
  }

  function enterRegion(index, fromDown) {
    state.region = index;
    const region = current();
    region.visits += 1;
    // Step in beside the stairs, never on them: standing on a stair tile
    // would leave the next move with nowhere to go but back over it.
    const at = fromDown ? region.down : region.up;
    const inward = fromDown ? [-1, 0] : [1, 0];
    const placed = nearWalkable(at.x, at.y, inward);
    state.player.x = placed.x;
    state.player.y = placed.y;
    if (region.visits > 1 && !region.changed) {
      region.changed = true;
      // The pass has changed: rockfall blocks the old trail, a new foe
      // moves in, and a shortcut cracks open elsewhere.
      const rng = playRng;
      let placed = 0;
      for (let tries = 0; tries < 60 && placed < 4; tries += 1) {
        const x = rng.int(4, MAP_COLS - 5);
        const y = rng.int(3, MAP_ROWS - 4);
        if (region.tiles[y][x] === '.' && !(x === state.player.x && y === state.player.y)) {
          region.tiles[y][x] = '#';
          placed += 1;
        }
      }
      const spot = freeSpot(region, rng, 4);
      if (spot) {
        const def = ENEMIES.wolf;
        region.enemies.push({ x: spot.x, y: spot.y, kind: 'wolf', glyph: 'w', name: 'Mountain Wolf', hp: def.hp, atk: def.atk, speed: 1 });
      }
      for (let tries = 0; tries < 40; tries += 1) {
        const x = rng.int(3, MAP_COLS - 4);
        const y = rng.int(3, MAP_ROWS - 4);
        if (region.tiles[y][x] === '#') { region.tiles[y][x] = '.'; break; }
      }
      log(`Region ${index + 1}: the pass has changed — rockfall blocks the old trail.`);
    }
    log(`Region ${index + 1} — ${region.name}.`);
    return EVENT_REGION;
  }

  function pickup() {
    const it = itemAt(state.player.x, state.player.y);
    if (!it) return 0;
    current().items = current().items.filter((i) => i !== it);
    if (it.kind === 'herbs') {
      state.herbs += 1;
      log(`Picked up Herbs (${state.herbs} carried). Press H to heal.`);
    } else {
      state.gear.push(it.kind);
      log(`Picked up ${ITEMS[it.kind].name} — ${ITEMS[it.kind].desc}.`);
    }
    return EVENT_PICKUP;
  }

  function die(reason) {
    state.over = true;
    state.won = false;
    state.outcome = `${reason} — the mountain keeps its silence. Quest: ${state.questLabel}. Reached region ${state.region + 1} in ${state.turns} turns.`;
    log('You died. The run is over.');
  }

  function win() {
    state.over = true;
    state.won = true;
    state.outcome = `Quest complete: ${state.questLabel}. You came down the pass alive — ${state.turns} turns, ${state.kills} foes beaten, ${state.player.hp} HP left.`;
    log('You made it down the mountain. The run is won.');
  }

  function questAction() {
    const region = current();
    const p = state.player;
    const q = region.questTile;
    const near = q && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) <= 1;
    if (state.region === state.questTarget && near && !state.questDone) {
      if (state.quest === 'relic') {
        state.questDone = true;
        log('You lift the Sun Relic. Now get back down to the trailhead!');
        return EVENT_QUEST;
      }
      if (state.quest === 'curse') {
        state.questDone = true;
        log('You break the Stone Curse. The shrine goes quiet. Head back down!');
        return EVENT_QUEST;
      }
    }
    return 0;
  }

  function enemyTurn() {
    const p = state.player;
    for (const e of [...current().enemies]) {
      if (state.over) break;
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (dist === 1) {
        p.hp -= e.atk;
        log(`${e.name} hits you for ${e.atk}. HP ${Math.max(0, p.hp)}/${PLAYER_MAX_HP}.`);
        if (p.hp <= 0) { die(`Slain by a ${e.name.toLowerCase()} in region ${state.region + 1}`); return; }
        continue;
      }
      for (let s = 0; s < e.speed; s += 1) {
        const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
        if (d <= 1) break;
        let moved = false;
        if (d <= 6 && lineOfSight(e.x, e.y, p.x, p.y)) {
          const options = DIRS.map(([dx, dy]) => [e.x + dx, e.y + dy])
            .filter(([nx, ny]) => !blocksMove(nx, ny) && !enemyAt(nx, ny) && !(nx === p.x && ny === p.y))
            .sort((a, b) => (Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y)) - (Math.abs(b[0] - p.x) + Math.abs(b[1] - p.y)));
          if (options.length > 0) { [e.x, e.y] = options[0]; moved = true; }
        }
        if (!moved && playRng.chance(0.5)) {
          const [dx, dy] = DIRS[playRng.int(0, 3)];
          const nx = e.x + dx;
          const ny = e.y + dy;
          if (!blocksMove(nx, ny) && !enemyAt(nx, ny) && !(nx === p.x && ny === p.y)) { e.x = nx; e.y = ny; }
        }
      }
      if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1) {
        p.hp -= e.atk;
        log(`${e.name} hits you for ${e.atk}. HP ${Math.max(0, p.hp)}/${PLAYER_MAX_HP}.`);
        if (p.hp <= 0) { die(`Slain by a ${e.name.toLowerCase()} in region ${state.region + 1}`); return; }
      }
    }
  }

  function useHerbs() {
    if (state.herbs <= 0) { log('No herbs to use.'); return 0; }
    if (state.player.hp >= PLAYER_MAX_HP) { log('Already at full health.'); return 0; }
    state.herbs -= 1;
    state.player.hp = Math.min(PLAYER_MAX_HP, state.player.hp + HERB_HEAL);
    log(`Used Herbs. HP ${state.player.hp}/${PLAYER_MAX_HP}.`);
    return 0;
  }

  // One keyboard turn. action: { dx, dy } | { wait: true } | { herbs: true } | { quest: true }
  function step(action) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    if (action.herbs) {
      useHerbs();
    } else if (action.quest) {
      events |= questAction();
    } else {
      const dx = action.dx ?? 0;
      const dy = action.dy ?? 0;
      const nx = p.x + dx;
      const ny = p.y + dy;
      const foe = dx !== 0 || dy !== 0 ? enemyAt(nx, ny) : null;
      if (foe) {
        // Bump to attack: the ordinary encounter's real choice is whether
        // to stand and fight here, where the gear you carry decides it.
        let dmg = attack();
        if (current().dark && !hasGear('torch')) dmg = Math.max(1, dmg - 1);
        foe.hp -= dmg;
        log(`You hit the ${foe.name} for ${dmg}.`);
        if (foe.hp <= 0) {
          current().enemies = current().enemies.filter((e) => e !== foe);
          state.kills += 1;
          log(`The ${foe.name} falls. (${state.kills} beaten)`);
          if (foe.kind === 'beast' && state.quest === 'beast') {
            state.questDone = true;
            events |= EVENT_QUEST;
            log('The Pale Beast is driven out. Head back down to the trailhead!');
          } else if (playRng.chance(0.25)) {
            current().items.push({ x: foe.x, y: foe.y, kind: 'herbs', glyph: 'h' });
            log('It drops Herbs.');
          }
        } else {
          // A living foe does not strike back at once — it answers on its
          // own turn, so a fight costs the hits it lands while it still
          // stands, and a clean kill costs nothing.
          log(`The ${foe.name} reels — ${foe.hp} HP left.`);
        }
      } else if (dx !== 0 || dy !== 0) {
        const t = tileAt(nx, ny);
        if (t === '>') {
          state.turns += 1;
          if (state.region < 8) return enterRegion(state.region + 1, false) | events;
          log('The summit. Nothing beyond but sky — turn back.');
          return events;
        }
        if (t === '<') {
          state.turns += 1;
          if (state.region === 0) {
            if (state.questDone) { win(); return events | EVENT_OVER; }
            log('The trailhead. The mountain still calls — finish the quest first.');
            return events;
          }
          return enterRegion(state.region - 1, true) | events;
        }
        if (blocksMove(nx, ny)) {
          if (isChasm(t)) log('A chasm. You need a Rope to cross.');
          else if (isDoor(t)) log('A sealed door. You need the Iron Key.');
          else log('Blocked.');
        } else {
          p.x = nx;
          p.y = ny;
          events |= pickup();
        }
      }
    }
    state.turns += 1;
    // The cold peak bites without a cloak.
    if (current().cold && !hasGear('cloak') && state.turns % 5 === 0) {
      p.hp -= 1;
      log(`The cold bites. HP ${Math.max(0, p.hp)}/${PLAYER_MAX_HP}.`);
      if (p.hp <= 0) { die('Frozen on the Cold Peak'); return events | EVENT_OVER; }
    }
    enemyTurn();
    if (state.over) return events | EVENT_OVER;
    return events;
  }

  function reset() {
    gen = createRandom(seed);
    playRng = createRandom((seed ^ 0x9e3779b9) >>> 0);
    state.regions = [];
    for (let i = 0; i < 9; i += 1) state.regions.push(genRegion(i));
    state.region = 0;
    state.player.hp = PLAYER_MAX_HP;
    const spawn = nearWalkable(3, 10);
    state.player.x = spawn.x;
    state.player.y = spawn.y;
    state.gear = [];
    state.herbs = 0;
    state.turns = 0;
    state.kills = 0;
    state.questDone = false;
    state.over = false;
    state.won = false;
    state.outcome = '';
    state.log = [];
    state.regions[0].visits = 1;
    log(`Seed ${seed}. Quest: ${state.questLabel}.`);
    log(`Clue: ${state.clue}`);
    log('Reach the quest, then come back down to the trailhead.');
  }

  reset();

  return {
    state,
    reset,
    step,
    findPath,
    tileAt,
    enemyAt,
    itemAt,
    current,
    hasGear,
    log,
  };
}
