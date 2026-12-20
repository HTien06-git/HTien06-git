import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PORT || 4321);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};

function buildPreviewHtml(data) {
  const projectRows = [];
  for (let i = 0; i < data.projects.length; i += 2) {
    const a = data.projects[i];
    const b = data.projects[i + 1];
    if (b) {
      projectRows.push((mode) => `
        <div class="row-2">
          <a href="${a.url}" target="_blank" rel="noopener"><img src="/assets/${mode}/project-${a.id}.svg" alt="${a.name}"></a>
          <a href="${b.url}" target="_blank" rel="noopener"><img src="/assets/${mode}/project-${b.id}.svg" alt="${b.name}"></a>
        </div>`);
    } else {
      projectRows.push((mode) => `
        <div class="row-1">
          <a href="${a.url}" target="_blank" rel="noopener"><img src="/assets/${mode}/project-${a.id}.svg" alt="${a.name}"></a>
        </div>`);
    }
  }

  const renderColumn = (mode) => `
    <section class="readme-col ${mode}">
      <div class="col-header">
        <span class="badge">${mode === 'dark' ? '🌙 Dark Mode (GitHub #0D1117)' : '☀️ Light Mode (GitHub #FFFFFF)'}</span>
        <span class="meta">Width: 896px (GitHub README container)</span>
      </div>
      <div class="readme-box">
        <img src="/assets/${mode}/header.svg" alt="Header">
        <img src="/assets/${mode}/about.svg" alt="About">
        <img src="/assets/${mode}/stack.svg" alt="Tech Stack">
        <div class="row-2">
          <img src="/assets/${mode}/stats.svg" alt="Stats">
          <img src="/assets/${mode}/languages.svg" alt="Languages">
        </div>
        <img src="/assets/${mode}/contributions.svg" alt="Contributions">
        <img src="/assets/${mode}/projects-header.svg" alt="Projects Header">
        ${projectRows.map((fn) => fn(mode)).join('\n')}
        <div class="row-4">
          ${data.links.map((l) => `<a href="${l.url}" target="_blank" rel="noopener"><img src="/assets/${mode}/link-${l.id}.svg" alt="${l.label}"></a>`).join('')}
        </div>
        <img src="/assets/${mode}/footer.svg" alt="Footer">
      </div>
    </section>
  `;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GitHub Profile README Preview — ${data.username}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: #080b12;
      color: #e6edf3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    }
    .top-bar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 18px;
      background: #111726;
      border: 1px solid #263056;
      border-radius: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
    }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
      align-items: start;
    }
    @media (max-width: 1320px) {
      .grid { grid-template-columns: 1fr; }
    }
    .readme-col {
      border-radius: 12px;
      padding: 16px;
      border: 1px solid #263056;
    }
    .readme-col.dark { background: #0D1117; color: #E6EDF3; }
    .readme-col.light { background: #FFFFFF; color: #1F2328; border-color: #D0D7DE; }
    .col-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
      font-size: 13px;
      font-weight: 600;
    }
    .meta { opacity: 0.7; font-size: 12px; font-family: ui-monospace, monospace; }
    .readme-box {
      max-width: 896px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .readme-box img {
      display: block;
      width: 100%;
      height: auto;
    }
    .row-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .row-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    a { display: block; text-decoration: none; }
    a:hover img { filter: brightness(1.06); }
  </style>
</head>
<body>
  <div class="top-bar">
    <div><strong>~/HTien06-git</strong> · GitHub Profile README Dual Preview (Dark &amp; Light)</div>
    <div>Data source: <strong>${data.dataSource}</strong></div>
  </div>
  <div class="grid">
    ${renderColumn('dark')}
    ${renderColumn('light')}
  </div>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/' || reqPath === '/index.html') {
      const data = JSON.parse(await fs.readFile(path.join(ROOT, 'profile', 'data.json'), 'utf8'));
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(buildPreviewHtml(data));
      return;
    }
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    const absPath = path.join(ROOT, safePath);
    if (!absPath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    const content = await fs.readFile(absPath);
    const ext = path.extname(absPath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[preview] Listening at http://127.0.0.1:${PORT}`);
});
