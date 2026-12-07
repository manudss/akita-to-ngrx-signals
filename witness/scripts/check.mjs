// Serves the production build and checks, in a real browser, that the scoped packages work with the
// latest @angular/core and @ngrx/signals once minified (state source detection without dev symbols).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const root = path.resolve('dist/witness/browser');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.ico': 'image/x-icon' };
const server = http
  .createServer((req, res) => {
    let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(root, 'index.html');
    res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  })
  .listen(0);
const port = server.address().port;
const chrome = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const browser = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox'], headless: 'new' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0' });
const result = await page.evaluate(() => window.__witness);
await browser.close();
server.close();
console.log(JSON.stringify(result, null, 2));
const failed = !result || result.passed !== result.total || result.mode !== 'production' || errors.length;
if (failed) {
  console.error('Witness FAILED', errors);
  process.exit(1);
}
console.log(`Witness OK: ${result.passed}/${result.total} checks (${result.mode})`);
