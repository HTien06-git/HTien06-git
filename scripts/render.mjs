import fs from 'node:fs/promises';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { TECH_ICONS, LINK_ICONS } from './icons.mjs';
import { textToPixelCells } from './pixelFont.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data.json');
const DARK_DIR = path.join(ROOT, 'assets', 'dark');
const LIGHT_DIR = path.join(ROOT, 'assets', 'light');
const README_PATH = path.join(ROOT, 'README.md');

const THEMES = {
  dark: {
    name: 'dark',
    bg: '#0D1117',
    panel: '#111726',
    border: '#263056',
    text: '#E6EDF3',
    muted: '#8B949E',
    accent: '#4D6BFF',
    cyan: '#7CC4FF',
    empty: '#111726',
    scale: ['#121A3A', '#192978', '#1A1AFF', '#4D6BFF', '#7CC4FF'],
    langColors: ['#7CC4FF', '#4D6BFF', '#38BDF8', '#1A1AFF', '#818CF8', '#192978'],
    badgeBg: '#121A3A',
    badgeBorder: '#263056',
    badgeText: '#7CC4FF',
  },
  light: {
    name: 'light',
    bg: '#FFFFFF',
    panel: '#F6F8FA',
    border: '#D0D7DE',
    text: '#1F2328',
    muted: '#656D76',
    accent: '#1A1AFF',
    cyan: '#0E0EA8',
    empty: '#EFF2F7',
    scale: ['#E6EBFF', '#B3C2FF', '#6680FF', '#1A1AFF', '#0E0EA8'],
    langColors: ['#0E0EA8', '#1A1AFF', '#2563EB', '#0284C7', '#4F46E5', '#6680FF'],
    badgeBg: '#EEF2FF',
    badgeBorder: '#C7D2FE',
    badgeText: '#1A1AFF',
  },
};

const LANG_DOT_COLORS = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Python: '#3572A5',
  Rust: '#DEA584',
  'C++': '#F34B7D',
  Code: '#4D6BFF',
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapText(text, maxChars) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function svgShell(width, height, theme, styles, body, title = '') {
  const mono = `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`;
  const sans = `-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <style>
    .mono { font-family: ${mono}; }
    .sans { font-family: ${sans}; }
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; transition: none !important; opacity: 1 !important; }
    }
    ${styles}
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="10" fill="${theme.bg}" stroke="${theme.border}" />
  ${body}
</svg>
`;
}

function terminalTopBar(width, theme, cmdText, rightLabel = '') {
  return `
  <g>
    <path d="M 1 10 Q 1 1 10 1 L ${width - 10} 1 Q ${width - 1} 1 ${width - 1} 10 L ${width - 1} 36 L 1 36 Z" fill="${theme.panel}" />
    <line x1="1" y1="36" x2="${width - 1}" y2="36" stroke="${theme.border}" stroke-width="1" />
    <rect x="16" y="13" width="10" height="10" rx="2" fill="${theme.scale[1]}" />
    <rect x="32" y="13" width="10" height="10" rx="2" fill="${theme.scale[3]}" />
    <rect x="48" y="13" width="10" height="10" rx="2" fill="${theme.scale[4]}" />
    <text x="72" y="23" class="mono" font-size="13" font-weight="600" fill="${theme.text}">${esc(cmdText)}</text>
    ${rightLabel ? `<text x="${width - 18}" y="23" text-anchor="end" class="mono" font-size="12" fill="${theme.muted}">${esc(rightLabel)}</text>` : ''}
  </g>`;
}

async function buildPortraitGrid(avatarPath, gridSize = 24) {
  const buf = await fs.readFile(avatarPath);
  const decoded = jpeg.decode(buf, { useTArray: true });
  const { width, height, data } = decoded;

  // Focus on upper-center square (head + shoulders)
  const cropSize = Math.floor(Math.min(width, height * 0.72));
  const startX = Math.floor((width - cropSize) / 2);
  const startY = Math.floor(height * 0.03);

  const cells = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const x0 = startX + Math.floor((c / gridSize) * cropSize);
      const x1 = startX + Math.floor(((c + 1) / gridSize) * cropSize);
      const y0 = startY + Math.floor((r / gridSize) * cropSize);
      const y1 = startY + Math.floor(((r + 1) / gridSize) * cropSize);

      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * width + x) * 4;
          const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
          sum += lum;
          count++;
        }
      }
      const avg = count > 0 ? sum / count : 255;
      cells.push({ r, c, lum: avg });
    }
  }
  return { gridSize, cells };
}

function renderHeader(config, portrait, theme) {
  const W = 1280;
  const H = 276;
  const grid = portrait.gridSize;
  const cellSize = 7;
  const gap = 2;
  const originX = 32;
  const originY = 50;

  // Portrait mosaic squares
  let mosaicSvg = '';
  for (const { r, c, lum } of portrait.cells) {
    const x = originX + c * (cellSize + gap);
    const y = originY + r * (cellSize + gap);
    const isBg = lum >= 236;
    let color;
    let opacity = 1;

    if (theme.name === 'dark') {
      if (isBg) {
        color = theme.scale[0];
        opacity = 0.28;
      } else if (lum < 72) {
        color = theme.scale[1]; // dark hair/eyes
      } else if (lum < 135) {
        color = theme.scale[2];
      } else if (lum < 195) {
        color = theme.scale[3]; // skin midtone
      } else {
        color = theme.scale[4]; // skin highlight / shirt
      }
    } else {
      if (isBg) {
        color = theme.scale[0];
        opacity = 0.4;
      } else if (lum < 72) {
        color = theme.scale[4]; // dark hair/eyes
      } else if (lum < 135) {
        color = theme.scale[3];
      } else if (lum < 195) {
        color = theme.scale[2];
      } else {
        color = theme.scale[1];
      }
    }

    const waveBucket = (r + c) % 12;
    const cls = isBg ? 'px-bg' : `px-shimmer s-${waveBucket}`;
    mosaicSvg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.5" fill="${color}" fill-opacity="${opacity}" class="${cls}" />\n`;
  }

  // Pixel block title: HOANG TIEN
  const { cells: titleCells, totalCols } = textToPixelCells(config.displayName);
  const tCell = 8;
  const tGap = 2;
  const titleX = 290;
  const titleY = 66;

  let titleSvg = '';
  for (const { row, col } of titleCells) {
    const x = titleX + col * (tCell + tGap);
    const y = titleY + row * (tCell + tGap);
    const bucket = (col + row) % 12;
    const fill = col % 5 === 0 ? theme.scale[4] : theme.accent;
    titleSvg += `<rect x="${x}" y="${y}" width="${tCell}" height="${tCell}" rx="2" fill="${fill}" class="title-shimmer s-${bucket}" />\n`;
  }

  const nameRightEdge = titleX + totalCols * (tCell + tGap);
  const tagY = titleY + 7 * (tCell + tGap) + 28;

  const badgeSvg = `
    <rect x="${nameRightEdge + 24}" y="${titleY + 4}" width="156" height="26" rx="5" fill="${theme.badgeBg}" stroke="${theme.badgeBorder}" />
    <rect x="${nameRightEdge + 34}" y="${titleY + 13}" width="8" height="8" rx="1.5" fill="${theme.scale[4]}" class="pulse-dot" />
    <text x="${nameRightEdge + 50}" y="${titleY + 21}" class="mono" font-size="12" font-weight="600" fill="${theme.badgeText}">ONLINE · VHU</text>
  `;

  const styles = `
    @keyframes shimmerWave {
      0%, 100% { filter: brightness(1); transform: scale(1); }
      15% { filter: brightness(1.35); }
      30%, 92% { filter: brightness(1); }
    }
    @keyframes revealIn {
      0% { opacity: 0; }
      12%, 94% { opacity: 1; }
      100% { opacity: 0.92; }
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
    .px-shimmer { animation: shimmerWave 10s infinite ease-in-out; }
    .title-shimmer { animation: shimmerWave 10s infinite ease-in-out; }
    .pulse-dot { animation: pulseDot 2.4s infinite ease-in-out; }
    ${Array.from({ length: 12 }, (_, i) => `.s-${i} { animation-delay: ${(i * 0.14).toFixed(2)}s; }`).join('\n    ')}
  `;

  const frameSize = grid * (cellSize + gap) - gap + 12;
  const body = `
    ${terminalTopBar(W, theme, `~/${config.username}`, `${config.fullName} · ${theme.name.toUpperCase()}`)}
    <rect x="${originX - 6}" y="${originY - 6}" width="${frameSize}" height="${frameSize}" rx="6" fill="none" stroke="${theme.border}" stroke-dasharray="4 3" />
    ${mosaicSvg}
    ${titleSvg}
    ${nameRightEdge + 185 < W ? badgeSvg : ''}
    <text x="${titleX}" y="${tagY}" class="sans" font-size="16" font-weight="600" fill="${theme.text}">${esc(config.tagline[0] || '')}</text>
    <text x="${titleX}" y="${tagY + 26}" class="mono" font-size="13.5" fill="${theme.muted}">${esc(config.tagline[1] || '')}</text>
  `;

  return svgShell(W, H, theme, styles, body, `${config.displayName} Header`);
}

function renderAbout(config, theme) {
  const W = 1280;
  const rowH = 44;
  const startY = 58;
  const commits = config.about.slice(0, 4);
  const H = startY + commits.length * rowH + 16;

  const lineX = 42;
  const yFirst = startY + 14;
  const yLast = startY + (commits.length - 1) * rowH + 14;

  let rowsSvg = `<line x1="${lineX}" y1="${yFirst}" x2="${lineX}" y2="${yLast}" stroke="${theme.border}" stroke-width="2.5" />\n`;

  commits.forEach((c, idx) => {
    const cy = startY + idx * rowH + 14;
    const nodeColor = idx === 0 ? theme.scale[4] : theme.scale[3];
    const badgeColor = idx === 0 ? theme.accent : theme.badgeBg;
    const badgeText = idx === 0 ? '#FFFFFF' : theme.badgeText;
    const branchLabel = c.branch || c.tag;
    const badgeW = Math.max(66, branchLabel.length * 7.8 + 18);
    const msgX = 136 + badgeW + 14;

    rowsSvg += `
    <g class="commit-row c-${idx}">
      <circle cx="${lineX}" cy="${cy}" r="6" fill="${nodeColor}" stroke="${theme.bg}" stroke-width="2" />
      <text x="64" y="${cy + 4}" class="mono" font-size="12.5" font-weight="600" fill="${theme.cyan}">${esc(c.hash)}</text>
      <rect x="136" y="${cy - 11}" width="${badgeW}" height="22" rx="4" fill="${badgeColor}" stroke="${theme.badgeBorder}" />
      <text x="${136 + badgeW / 2}" y="${cy + 4}" text-anchor="middle" class="mono" font-size="11.5" font-weight="600" fill="${badgeText}">${esc(branchLabel)}</text>
      <text x="${msgX}" y="${cy + 4}" class="sans" font-size="13.5" fill="${theme.text}">${esc(c.message)}</text>
    </g>`;
  });

  const styles = `
    @keyframes fadeSlide {
      0% { opacity: 0; transform: translateX(-6px); }
      14%, 94% { opacity: 1; transform: translateX(0); }
      100% { opacity: 0.9; }
    }
    .commit-row { animation: fadeSlide 10s infinite ease-out; }
    ${commits.map((_, i) => `.c-${i} { animation-delay: ${(i * 0.2).toFixed(2)}s; }`).join('\n    ')}
  `;

  const body = `
    ${terminalTopBar(W, theme, 'git log --graph --oneline -n 4', 'branch: main')}
    ${rowsSvg}
  `;

  return svgShell(W, H, theme, styles, body, 'Git Log About');
}

function renderStack(config, theme) {
  const W = 1280;
  const H = 264;
  const cols = 8;
  const tileW = 138;
  const tileH = 88;
  const gapX = 16;
  const gapY = 16;
  const startX = Math.floor((W - (cols * tileW + (cols - 1) * gapX)) / 2);
  const startY = 54;

  let tilesSvg = '';
  config.techStack.slice(0, 16).forEach((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (tileW + gapX);
    const y = startY + r * (tileH + gapY);
    const icon = TECH_ICONS[item.icon] || TECH_ICONS.github;
    const iconColor = idx % 2 === 0 ? theme.scale[4] : theme.accent;

    const pathsSvg = icon.paths
      .map((p) => `<path d="${p.d}" fill="${iconColor}" />`)
      .join('');

    tilesSvg += `
    <g class="stack-tile st-${idx}">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="8" fill="${theme.panel}" stroke="${theme.border}" />
      <rect x="${x + 8}" y="${y + 8}" width="6" height="6" rx="1" fill="${theme.scale[3]}" />
      <svg x="${x + tileW / 2 - 15}" y="${y + 16}" width="30" height="30" viewBox="${icon.viewBox}">
        ${pathsSvg}
      </svg>
      <text x="${x + tileW / 2}" y="${y + 69}" text-anchor="middle" class="mono" font-size="12.5" font-weight="600" fill="${theme.text}">${esc(item.name)}</text>
    </g>`;
  });

  const styles = `
    @keyframes tilePop {
      0% { opacity: 0; }
      15%, 94% { opacity: 1; }
      100% { opacity: 0.9; }
    }
    .stack-tile { animation: tilePop 10s infinite ease-in-out; }
    ${Array.from({ length: 16 }, (_, i) => `.st-${i} { animation-delay: ${(i * 0.08).toFixed(2)}s; }`).join('\n    ')}
  `;

  const body = `
    ${terminalTopBar(W, theme, 'ls stack/', `${config.techStack.length} tools`)}
    ${tilesSvg}
  `;

  return svgShell(W, H, theme, styles, body, 'Tech Stack');
}

function renderStats(data, theme) {
  const W = 630;
  const H = 290;
  const items = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Followers', value: data.stats.followers },
  ];

  const maxVal = Math.max(1, ...items.map((i) => i.value));
  const maxBlocks = 10;
  const blockW = 46;
  const blockH = 12;
  const blockGap = 4;
  const baseY = 236;
  const colSpacing = 110;
  const startX = 68;

  let colsSvg = '';
  items.forEach((item, cIdx) => {
    const filled = Math.max(1, Math.round((item.value / maxVal) * maxBlocks));
    const cx = startX + cIdx * colSpacing;

    for (let b = 0; b < maxBlocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const isFilled = b < filled;
      const colorIdx = Math.min(4, Math.floor((b / maxBlocks) * 5));
      const fill = isFilled ? theme.scale[colorIdx] : theme.empty;
      const cls = isFilled ? `bar-sq b-${cIdx}-${b}` : '';
      colsSvg += `<rect x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="2.5" fill="${fill}" class="${cls}" />\n`;
    }

    const topY = baseY - filled * (blockH + blockGap) - 8;
    colsSvg += `<text x="${cx + blockW / 2}" y="${topY}" text-anchor="middle" class="mono" font-size="13" font-weight="700" fill="${theme.cyan}">${item.value}</text>`;
    colsSvg += `<text x="${cx + blockW / 2}" y="${baseY + 20}" text-anchor="middle" class="mono" font-size="12" fill="${theme.muted}">${esc(item.label)}</text>`;
  });

  const styles = `
    @keyframes sqUp {
      0% { opacity: 0.15; }
      18%, 94% { opacity: 1; }
      100% { opacity: 0.85; }
    }
    .bar-sq { animation: sqUp 10s infinite ease-out; }
    ${items.map((_, c) => Array.from({ length: maxBlocks }, (__, b) => `.b-${c}-${b} { animation-delay: ${((c * 0.12 + b * 0.05)).toFixed(2)}s; }`).join('\n    ')).join('\n    ')}
  `;

  const note = data.isSampleData ? 'preview mode' : 'live github';
  const body = `
    ${terminalTopBar(W, theme, 'git stats --summary', note)}
    ${colsSvg}
  `;

  return svgShell(W, H, theme, styles, body, 'Git Stats');
}

function renderLanguages(data, theme) {
  const W = 630;
  const H = 290;
  const langs = data.languages.slice(0, 6);

  // Build 32x6 horizontal pixel matrix proportional to language %
  const cols = 32;
  const rows = 5;
  const totalCells = cols * rows;
  const sq = 11;
  const gap = 3;
  const matX = 28;
  const matY = 60;

  const cellLangIdx = [];
  langs.forEach((lang, idx) => {
    const count = Math.max(1, Math.round((lang.percent / 100) * totalCells));
    for (let k = 0; k < count && cellLangIdx.length < totalCells; k++) {
      cellLangIdx.push(idx);
    }
  });
  while (cellLangIdx.length < totalCells) {
    cellLangIdx.push(langs.length - 1);
  }

  let matrixSvg = '';
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const idx = c * rows + r;
      const lIdx = cellLangIdx[idx];
      const color = theme.langColors[lIdx % theme.langColors.length];
      const x = matX + c * (sq + gap);
      const y = matY + r * (sq + gap);
      matrixSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2" fill="${color}" class="lang-sq l-${c % 10}" />\n`;
    }
  }

  // Legend & horizontal pixel bars below
  let legendSvg = '';
  const legStartY = 154;
  langs.forEach((lang, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const lx = 28 + col * 296;
    const ly = legStartY + row * 40;
    const color = theme.langColors[idx % theme.langColors.length];

    // Mini 10-square bar
    const miniCount = Math.max(1, Math.round((lang.percent / 100) * 10));
    let miniBar = '';
    for (let m = 0; m < 10; m++) {
      miniBar += `<rect x="${lx + m * 10}" y="${ly + 16}" width="7" height="7" rx="1.5" fill="${m < miniCount ? color : theme.empty}" />`;
    }

    legendSvg += `
      <rect x="${lx}" y="${ly - 2}" width="10" height="10" rx="2" fill="${color}" />
      <text x="${lx + 18}" y="${ly + 7}" class="mono" font-size="12.5" font-weight="600" fill="${theme.text}">${esc(lang.name)}</text>
      <text x="${lx + 266}" y="${ly + 7}" text-anchor="end" class="mono" font-size="12.5" font-weight="700" fill="${theme.cyan}">${lang.percent}%</text>
      ${miniBar}
    `;
  });

  const styles = `
    @keyframes langIn {
      0% { opacity: 0.15; }
      18%, 94% { opacity: 1; }
      100% { opacity: 0.9; }
    }
    .lang-sq { animation: langIn 10s infinite ease-in-out; }
    ${Array.from({ length: 10 }, (_, i) => `.l-${i} { animation-delay: ${(i * 0.09).toFixed(2)}s; }`).join('\n    ')}
  `;

  const body = `
    ${terminalTopBar(W, theme, 'cloc --languages', `${langs.length} languages`)}
    ${matrixSvg}
    ${legendSvg}
  `;

  return svgShell(W, H, theme, styles, body, 'Languages');
}

function renderContributions(data, theme) {
  const W = 1280;
  const H = 294;
  const weeks = data.calendar.weeks.slice(-52);
  const sq = 17;
  const gap = 5;
  const gridX = 56;
  const gridY = 66;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let monthLabels = '';
  let lastMonth = -1;

  let cellsSvg = '';
  weeks.forEach((week, wIdx) => {
    if (week.length > 0) {
      const m = Number(week[0].date.slice(5, 7)) - 1;
      if (m !== lastMonth) {
        lastMonth = m;
        const mx = gridX + wIdx * (sq + gap);
        monthLabels += `<text x="${mx}" y="${gridY - 10}" class="mono" font-size="11" fill="${theme.muted}">${monthNames[m]}</text>`;
      }
    }

    week.forEach((day, dIdx) => {
      const x = gridX + wIdx * (sq + gap);
      const y = gridY + dIdx * (sq + gap);
      const fill = day.level === 0 ? theme.empty : theme.scale[Math.min(4, day.level)];
      const delayIdx = wIdx % 13;
      cellsSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${fill}" class="hm-sq h-${delayIdx}" />\n`;
    });
  });

  // Day-of-week labels
  const dayLabels = `
    <text x="44" y="${gridY + 1 * (sq + gap) + 12}" text-anchor="end" class="mono" font-size="10.5" fill="${theme.muted}">Mon</text>
    <text x="44" y="${gridY + 3 * (sq + gap) + 12}" text-anchor="end" class="mono" font-size="10.5" fill="${theme.muted}">Wed</text>
    <text x="44" y="${gridY + 5 * (sq + gap) + 12}" text-anchor="end" class="mono" font-size="10.5" fill="${theme.muted}">Fri</text>
  `;

  // Bottom summary stats (left)
  const botY = 248;
  const cal = data.calendar;
  const summarySvg = `
    <rect x="56" y="${botY - 18}" width="10" height="10" rx="2" fill="${theme.scale[4]}" />
    <text x="74" y="${botY - 9}" class="mono" font-size="13" fill="${theme.muted}">Total:</text>
    <text x="128" y="${botY - 9}" class="mono" font-size="13.5" font-weight="700" fill="${theme.text}">${cal.totalContributions} commits</text>

    <rect x="256" y="${botY - 18}" width="10" height="10" rx="2" fill="${theme.scale[3]}" />
    <text x="274" y="${botY - 9}" class="mono" font-size="13" fill="${theme.muted}">Current Streak:</text>
    <text x="398" y="${botY - 9}" class="mono" font-size="13.5" font-weight="700" fill="${theme.cyan}">${cal.currentStreak}d</text>

    <rect x="462" y="${botY - 18}" width="10" height="10" rx="2" fill="${theme.scale[2]}" />
    <text x="480" y="${botY - 9}" class="mono" font-size="13" fill="${theme.muted}">Longest Streak:</text>
    <text x="606" y="${botY - 9}" class="mono" font-size="13.5" font-weight="700" fill="${theme.text}">${cal.longestStreak}d</text>
  `;

  // Mini breakdown (right): Best weekday + 12-month pixel sparkline
  const months = cal.months.slice(-12);
  const maxM = Math.max(1, ...months.map((m) => m.count));
  let miniChartSvg = `<text x="900" y="${botY - 9}" class="mono" font-size="12" fill="${theme.muted}">Peak day: <tspan fill="${theme.cyan}" font-weight="700">${esc(cal.bestWeekday)}</tspan></text>`;
  const sparkX = 1044;
  months.forEach((m, i) => {
    const blocks = Math.max(1, Math.round((m.count / maxM) * 4));
    for (let b = 0; b < 4; b++) {
      const bx = sparkX + i * 16;
      const by = botY - 8 - b * 7;
      const fill = b < blocks ? theme.scale[Math.min(4, b + 1)] : theme.empty;
      miniChartSvg += `<rect x="${bx}" y="${by}" width="11" height="5" rx="1" fill="${fill}" />`;
    }
  });

  // Scale legend
  let legendScale = `<text x="1126" y="${botY + 18}" class="mono" font-size="10.5" fill="${theme.muted}">Less</text>`;
  for (let i = 0; i < 5; i++) {
    const fill = i === 0 ? theme.empty : theme.scale[i];
    legendScale += `<rect x="${1160 + i * 16}" y="${botY + 8}" width="11" height="11" rx="2" fill="${fill}" />`;
  }
  legendScale += `<text x="1244" y="${botY + 18}" class="mono" font-size="10.5" fill="${theme.muted}">More</text>`;

  const styles = `
    @keyframes hmIn {
      0% { opacity: 0.2; }
      18%, 94% { opacity: 1; }
      100% { opacity: 0.9; }
    }
    .hm-sq { animation: hmIn 10s infinite ease-in-out; }
    ${Array.from({ length: 13 }, (_, i) => `.h-${i} { animation-delay: ${(i * 0.08).toFixed(2)}s; }`).join('\n    ')}
  `;

  const body = `
    ${terminalTopBar(W, theme, 'git log --since="1 year ago"', '52 weeks')}
    ${monthLabels}
    ${dayLabels}
    ${cellsSvg}
    ${summarySvg}
    ${miniChartSvg}
    ${legendScale}
  `;

  return svgShell(W, H, theme, styles, body, 'Contribution Heatmap');
}

function renderProjectsHeader(projectsCount, theme) {
  const W = 1280;
  const H = 48;
  const body = `
    ${terminalTopBar(W, theme, 'ls projects/', `${projectsCount} repositories · click any card to open`)}
  `;
  return svgShell(W, H, theme, '', body, 'Projects Header');
}

function renderProjectCard(project, width, theme) {
  const W = width;
  const isWide = W > 800;
  const H = isWide ? 148 : 176;
  const maxDescChars = isWide ? 115 : 58;
  const descLines = wrapText(project.description, maxDescChars).slice(0, 2);
  const langColor = LANG_DOT_COLORS[project.language] || theme.accent;

  let tagsSvg = '';
  let tagX = 24;
  const tagY = H - 38;
  (project.tags || []).slice(0, 3).forEach((t) => {
    const tw = Math.max(54, t.length * 7.5 + 20);
    tagsSvg += `
      <rect x="${tagX}" y="${tagY}" width="${tw}" height="22" rx="5" fill="${theme.badgeBg}" stroke="${theme.badgeBorder}" />
      <text x="${tagX + tw / 2}" y="${tagY + 15}" text-anchor="middle" class="mono" font-size="11" font-weight="600" fill="${theme.badgeText}">${esc(t)}</text>
    `;
    tagX += tw + 8;
  });

  const statsText =
    project.stars !== null && project.stars !== undefined
      ? `★ ${project.stars}  ⑂ ${project.forks ?? 0}`
      : '↗ Live';

  const body = `
    <rect x="16" y="18" width="8" height="8" rx="1.5" fill="${theme.scale[3]}" class="proj-sq" />
    <rect x="26" y="18" width="8" height="8" rx="1.5" fill="${theme.scale[4]}" class="proj-sq" />
    <text x="44" y="27" class="mono" font-size="16" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>
    <text x="${W - 22}" y="27" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${theme.cyan}">${esc(statsText)}</text>

    <line x1="20" y1="42" x2="${W - 20}" y2="42" stroke="${theme.border}" stroke-width="1" />

    ${descLines.map((line, i) => `<text x="24" y="${68 + i * 22}" class="sans" font-size="13.5" fill="${theme.muted}">${esc(line)}</text>`).join('\n    ')}

    ${tagsSvg}

    <circle cx="${W - 96}" cy="${tagY + 11}" r="5" fill="${langColor}" />
    <text x="${W - 85}" y="${tagY + 15}" class="mono" font-size="11.5" fill="${theme.muted}">${esc(project.language || 'Code')}</text>
  `;

  const styles = `
    @keyframes pulseSq {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.45; }
    }
    .proj-sq { animation: pulseSq 4s infinite ease-in-out; }
  `;

  return svgShell(W, H, theme, styles, body, project.name);
}

function renderLinkButton(link, theme) {
  const W = 308;
  const H = 68;
  const iconPath = LINK_ICONS[link.id] || LINK_ICONS.github;

  const body = `
    <rect x="14" y="16" width="36" height="36" rx="7" fill="${theme.badgeBg}" stroke="${theme.badgeBorder}" />
    <svg x="21" y="23" width="22" height="22" viewBox="0 0 24 24">
      <path d="${iconPath}" fill="${theme.accent}" />
    </svg>
    <text x="62" y="31" class="mono" font-size="14" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>
    <text x="62" y="49" class="mono" font-size="11.5" fill="${theme.muted}">${esc(link.sublabel)}</text>
    <rect x="${W - 26}" y="29" width="8" height="8" rx="1.5" fill="${theme.scale[4]}" />
  `;

  return svgShell(W, H, theme, '', body, link.label);
}

function renderFooter(theme) {
  const W = 1280;
  const H = 114;
  const totalSq = 48;
  const sq = 16;
  const gap = 5;
  const startX = 28;
  const y = 56;

  // Gradient from #192978 to #7CC4FF in dark, #6680FF to #0E0EA8 in light
  const palette = theme.scale;
  let barSvg = '';
  for (let i = 0; i < totalSq; i++) {
    const x = startX + i * (sq + gap);
    const colorIdx = Math.min(4, Math.max(1, Math.floor((i / totalSq) * 4) + 1));
    barSvg += `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${palette[colorIdx]}" class="prog-sq p-${i}" />\n`;
  }

  const textX = startX + totalSq * (sq + gap) + 14;

  const styles = `
    @keyframes progFill {
      0% { opacity: 0.12; }
      18%, 94% { opacity: 1; }
      100% { opacity: 0.85; }
    }
    @keyframes cursorBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    .prog-sq { animation: progFill 10s infinite ease-out; }
    .cursor { animation: cursorBlink 1.1s infinite; }
    ${Array.from({ length: totalSq }, (_, i) => `.p-${i} { animation-delay: ${(i * 0.035).toFixed(3)}s; }`).join('\n    ')}
  `;

  const body = `
    ${terminalTopBar(W, theme, 'git push origin main', 'status: 0')}
    ${barSvg}
    <text x="${textX}" y="${y + 13}" class="mono" font-size="13.5" font-weight="600" fill="${theme.cyan}">Everything up-to-date</text>
    <rect x="${textX + 186}" y="${y + 1}" width="8" height="14" rx="1.5" fill="${theme.accent}" class="cursor" />
  `;

  return svgShell(W, H, theme, styles, body, 'Footer');
}

function buildPicture(fileName, alt, widthPct = '100%') {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/dark/${fileName}">
  <source media="(prefers-color-scheme: light)" srcset="./assets/light/${fileName}">
  <img alt="${esc(alt)}" src="./assets/dark/${fileName}" width="${widthPct}">
</picture>`;
}

function buildReadme(config, data) {
  const projectCards = data.projects;
  const rows = [];
  for (let i = 0; i < projectCards.length; i += 2) {
    const a = projectCards[i];
    const b = projectCards[i + 1];
    if (b) {
      rows.push(`<p align="center">
  <a href="${a.url}">
    ${buildPicture(`project-${a.id}.svg`, a.name, '49%')}
  </a>
  <a href="${b.url}">
    ${buildPicture(`project-${b.id}.svg`, b.name, '49%')}
  </a>
</p>`);
    } else {
      rows.push(`<p align="center">
  <a href="${a.url}">
    ${buildPicture(`project-${a.id}.svg`, a.name, '100%')}
  </a>
</p>`);
    }
  }

  const linksRow = data.links
    .map(
      (l) => `  <a href="${l.url}">
    ${buildPicture(`link-${l.id}.svg`, l.label, '24%')}
  </a>`
    )
    .join('\n');

  return `<div align="center">

${buildPicture('header.svg', `${config.displayName} — ${config.fullName}`, '100%')}

${buildPicture('about.svg', 'git log --graph', '100%')}

${buildPicture('stack.svg', 'ls stack/', '100%')}

<p align="center">
  ${buildPicture('stats.svg', 'git stats', '49%')}
  ${buildPicture('languages.svg', 'cloc --languages', '49%')}
</p>

${buildPicture('contributions.svg', 'git log --since="1 year ago"', '100%')}

${buildPicture('projects-header.svg', 'ls projects/', '100%')}

${rows.join('\n\n')}

<p align="center">
${linksRow}
</p>

${buildPicture('footer.svg', 'git push origin main', '100%')}

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
  const avatarAbs = path.join(ROOT, config.avatarPath);
  const portrait = await buildPortraitGrid(avatarAbs, 24);

  await fs.mkdir(DARK_DIR, { recursive: true });
  await fs.mkdir(LIGHT_DIR, { recursive: true });

  for (const [mode, theme] of Object.entries(THEMES)) {
    const outDir = mode === 'dark' ? DARK_DIR : LIGHT_DIR;
    const files = new Map();

    files.set('header.svg', renderHeader(config, portrait, theme));
    files.set('about.svg', renderAbout(config, theme));
    files.set('stack.svg', renderStack(config, theme));
    files.set('stats.svg', renderStats(data, theme));
    files.set('languages.svg', renderLanguages(data, theme));
    files.set('contributions.svg', renderContributions(data, theme));
    files.set('projects-header.svg', renderProjectsHeader(data.projects.length, theme));

    data.projects.forEach((p, idx) => {
      const isLastOdd = idx === data.projects.length - 1 && data.projects.length % 2 === 1;
      const w = isLastOdd ? 1280 : 630;
      files.set(`project-${p.id}.svg`, renderProjectCard(p, w, theme));
    });

    data.links.forEach((l) => {
      files.set(`link-${l.id}.svg`, renderLinkButton(l, theme));
    });

    files.set('footer.svg', renderFooter(theme));

    for (const [name, content] of files.entries()) {
      await fs.writeFile(path.join(outDir, name), content, 'utf8');
    }
    console.log(`[render] Generated ${files.size} SVGs in assets/${mode}/`);
  }

  const readme = buildReadme(config, data);
  await fs.writeFile(README_PATH, readme, 'utf8');
  console.log(`[render] Generated ${README_PATH}`);
}

main().catch((err) => {
  console.error('[render] Fatal error:', err);
  process.exit(1);
});
