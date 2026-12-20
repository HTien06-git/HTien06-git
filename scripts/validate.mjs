import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIRS = [path.join(ROOT, 'assets', 'dark'), path.join(ROOT, 'assets', 'light')];

function validateSvgBasic(content, filePath) {
  const errors = [];
  if (!content.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    errors.push('Missing XML declaration');
  }
  if (!content.includes('<svg ') || !content.trim().endsWith('</svg>')) {
    errors.push('Missing <svg> root or closing </svg>');
  }
  if (/<script\b/i.test(content)) {
    errors.push('Forbidden <script> tag found');
  }
  if (/@import\b/i.test(content)) {
    errors.push('Forbidden @import found');
  }
  if (/\bhttps?:\/\/[^\s"'<>]+/i.test(content.replace('http://www.w3.org/2000/svg', ''))) {
    errors.push('External URL found inside SVG');
  }
  // Check tag balance for common tags
  for (const tag of ['svg', 'g', 'style']) {
    const opens = (content.match(new RegExp(`<${tag}(?:\\s|>)`, 'g')) || []).length;
    const closes = (content.match(new RegExp(`</${tag}>`, 'g')) || []).length;
    if (opens !== closes) {
      errors.push(`Unbalanced <${tag}> tags (${opens} open vs ${closes} close)`);
    }
  }
  if (errors.length) {
    throw new Error(`${filePath}: ${errors.join('; ')}`);
  }
}

async function main() {
  let count = 0;
  for (const dir of DIRS) {
    const entries = await fs.readdir(dir);
    for (const name of entries) {
      if (!name.endsWith('.svg')) continue;
      const full = path.join(dir, name);
      const content = await fs.readFile(full, 'utf8');
      validateSvgBasic(content, full);
      count++;
    }
  }
  console.log(`[validate] All ${count} SVG files passed validation.`);
}

main().catch((err) => {
  console.error('[validate] Validation failed:', err.message);
  process.exit(1);
});
