import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import LandingPage from '../src/landing/LandingPage.tsx';

const file = path.resolve(process.cwd(), 'dist/landing.html');
if (!fs.existsSync(file)) {
  console.error('Không tìm thấy dist/landing.html. Chạy vite build trước.');
  process.exit(1);
}

const source = fs.readFileSync(file, 'utf-8');
const marker = '<div id="landing-root"></div>';
if (!source.includes(marker)) {
  console.error('Không tìm thấy marker <div id="landing-root"></div> trong dist/landing.html.');
  process.exit(1);
}

const rendered = renderToString(createElement(LandingPage));
const output = source.replace(marker, `<div id="landing-root">${rendered}</div>`);
fs.writeFileSync(file, output, 'utf-8');

console.log(`Prerendered landing: ${rendered.length.toLocaleString('vi-VN')} ký tự HTML.`);
