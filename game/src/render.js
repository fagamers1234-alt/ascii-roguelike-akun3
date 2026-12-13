// Paints the pass: the ASCII map, the side panel (seed, region, quest,
// clue, gear), the message log, and the title / paused / game-over screens.
import { VIEW, CELL, MAP_COLS, MAP_ROWS, MAP_X, MAP_Y, PANEL_X, LOG_X, LOG_Y, PLAYER_MAX_HP, SIGHT_DARK, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  '#': PALETTE.wall,
  '.': PALETTE.floor,
  '"': PALETTE.grass,
  T: PALETTE.pine,
  '~': PALETTE.water,
  '+': PALETTE.shrine,
  '<': PALETTE.stairs,
  '>': PALETTE.stairs,
  S: PALETTE.shrine,
  '!': PALETTE.relic,
  C: '#d98cff',
};

function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars) {
      lines.push(line.trim());
      line = word;
    } else {
      line = `${line} ${word}`;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function cell(ch, x, y, color, bg) {
    const px = MAP_X + x * CELL;
    const py = MAP_Y + y * CELL;
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(px, py, CELL, CELL);
    }
    ctx.fillStyle = color;
    ctx.font = `bold ${CELL - 2}px "DejaVu Sans Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, px + CELL / 2, py + CELL / 2 + 1);
  }

  function drawMap(state) {
    const region = state.regions[state.region];
    const dark = region.dark && !state.gear.includes('torch');
    const p = state.player;
    for (let y = 0; y < MAP_ROWS; y += 1) {
      for (let x = 0; x < MAP_COLS; x += 1) {
        const t = region.tiles[y][x];
        const dist = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (dark && dist > SIGHT_DARK) {
          cell(' ', x, y, PALETTE.backdrop, PALETTE.backdrop);
          continue;
        }
        const bg = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
        if (t === '#') cell('#', x, y, TILE_COLORS['#'], '#141a24');
        else if (t === '~') cell('~', x, y, TILE_COLORS['~'], PALETTE.chasm);
        else cell(t, x, y, TILE_COLORS[t] ?? PALETTE.text, bg);
      }
    }
    // Quest marker.
    const q = region.questTile;
    if (q && (q.glyph === '!' || q.glyph === 'C' || q.glyph === 'S')) {
      const dist = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      if (!dark || dist <= SIGHT_DARK) {
        cell(q.glyph, q.x, q.y, q.glyph === '!' ? PALETTE.relic : q.glyph === 'C' ? '#d98cff' : PALETTE.shrine, '#3a2f14');
      }
    }
    // Items.
    for (const it of region.items) {
      const dist = Math.abs(it.x - p.x) + Math.abs(it.y - p.y);
      if (dark && dist > SIGHT_DARK) continue;
      cell(it.glyph, it.x, it.y, PALETTE.item, '#12222e');
    }
    // Enemies.
    for (const e of region.enemies) {
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (dark && dist > SIGHT_DARK) continue;
      cell(e.glyph, e.x, e.y, e.kind === 'beast' ? PALETTE.beast : PALETTE.enemy, '#2e1414');
    }
    // The adventurer.
    cell('@', p.x, p.y, PALETTE.player, '#3a2f00');
  }

  function drawPanel(state) {
    const x = PANEL_X;
    const w = VIEW.width - PANEL_X - 16;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, MAP_Y, w, VIEW.height - MAP_Y - 16);
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.strokeRect(x, MAP_Y, w, VIEW.height - MAP_Y - 16);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let y = MAP_Y + 12;
    const title = (text, size, color) => {
      ctx.fillStyle = color;
      ctx.font = `bold ${size}px "DejaVu Sans Mono", monospace`;
      ctx.fillText(text, x + 12, y);
      y += size + 6;
    };
    const line = (text, size = 14, color = PALETTE.text) => {
      ctx.fillStyle = color;
      ctx.font = `${size}px "DejaVu Sans Mono", monospace`;
      ctx.fillText(text, x + 12, y);
      y += size + 5;
    };
    title('WHEN THE MOUNTAIN CALLS', 15, PALETTE.title);
    line(`Seed ${state.seed}`, 13, PALETTE.muted);
    y += 4;
    line(`Region ${state.region + 1} / 9`, 15, PALETTE.text);
    line(state.regions[state.region].name, 13, PALETTE.muted);
    y += 6;
    title('QUEST', 13, PALETTE.quest);
    for (const l of wrapText(state.questLabel, 30)) line(l, 13);
    line(state.questDone ? 'DONE — return to region 1' : 'Not yet done', 13, state.questDone ? PALETTE.good : PALETTE.bad);
    y += 6;
    title('CLUE', 13, PALETTE.quest);
    for (const l of wrapText(state.clue, 30)) line(l, 13, PALETTE.text);
    y += 6;
    title('GEAR', 13, PALETTE.quest);
    if (state.gear.length === 0) line('(none yet)', 13, PALETTE.muted);
    for (const g of state.gear) line(`- ${g}`, 13);
    line(`Herbs: ${state.herbs} (H to use)`, 13);
    y += 6;
    title('STATUS', 13, PALETTE.quest);
    const hp = state.player.hp;
    const barW = w - 24;
    ctx.fillStyle = '#2a1414';
    ctx.fillRect(x + 12, y, barW, 14);
    ctx.fillStyle = hp > 10 ? PALETTE.good : hp > 5 ? PALETTE.title : PALETTE.bad;
    ctx.fillRect(x + 12, y, Math.max(0, (hp / PLAYER_MAX_HP) * barW), 14);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '12px "DejaVu Sans Mono", monospace';
    ctx.fillText(`HP ${hp}/${PLAYER_MAX_HP}`, x + 16, y + 2);
    y += 22;
    line(`Turns ${state.turns}   Foes ${state.kills}`, 13);
  }

  function drawLog(state) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let y = LOG_Y;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px "DejaVu Sans Mono", monospace';
    ctx.fillText('Move: arrows / WASD / HJKL   Wait: .   Use herbs: H   Quest: U   Pause: P', LOG_X, y);
    y += 22;
    ctx.fillStyle = PALETTE.log;
    ctx.font = '14px "DejaVu Sans Mono", monospace';
    for (const msg of state.log.slice(-6)) {
      ctx.fillText(msg, LOG_X, y);
      y += 19;
    }
    y += 6;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '12px "DejaVu Sans Mono", monospace';
    ctx.fillText('An original ASCII roguelike by Akun 3 — no external art, all glyphs drawn in code. Credits: make.fun', LOG_X, y);
  }

  function overlay(title, lines, color) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = 'bold 44px "DejaVu Sans Mono", monospace';
    ctx.fillText(title, VIEW.width / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '17px "DejaVu Sans Mono", monospace';
    // Long lines (the run's outcome) wrap at word boundaries so nothing
    // is ever clipped off the sides of the frame.
    const maxWidth = VIEW.width - 120;
    const wrapped = [];
    for (const l of lines) {
      if (ctx.measureText(l).width <= maxWidth || l === '') { wrapped.push(l); continue; }
      const words = l.split(' ');
      let cur = '';
      for (const w of words) {
        const next = cur === '' ? w : `${cur} ${w}`;
        if (ctx.measureText(next).width > maxWidth && cur !== '') { wrapped.push(cur); cur = w; }
        else cur = next;
      }
      wrapped.push(cur);
    }
    let y = 260;
    for (const l of wrapped) {
      ctx.fillText(l, VIEW.width / 2, y);
      y += 30;
    }
  }

  function draw(state, screen, best) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      drawMap(state);
      drawPanel(state);
      drawLog(state);
      overlay('WHEN THE MOUNTAIN CALLS', [
        'An original ASCII roguelike in nine seeded regions.',
        `Seed ${state.seed} — Quest: ${state.questLabel}.`,
        state.clue,
        '',
        'Move with arrows / WASD / HJKL — one keypress, one turn.',
        'Bump a foe to fight it. Gear opens the way: rope, torch, cloak, key.',
        'Finish the quest, then come back down to the trailhead.',
        '',
        'Press ENTER to begin.',
      ], PALETTE.title);
      return;
    }
    drawMap(state);
    drawPanel(state);
    drawLog(state);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P to keep climbing.'], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      overlay(state.won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', [
        state.outcome,
        '',
        `Turns ${state.turns} — Foes beaten ${state.kills} — HP ${state.player.hp}/${PLAYER_MAX_HP}`,
        '',
        'Press ENTER to try another seed.',
      ], state.won ? PALETTE.good : PALETTE.bad);
    }
  }

  return { draw };
}
