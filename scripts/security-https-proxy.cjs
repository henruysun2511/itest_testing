'use strict';
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const certDir = path.join(root, 'fixtures/security-https/.local');
const pfx = fs.readFileSync(path.join(certDir, 'server.pfx'));
const passphrase = fs.readFileSync(path.join(certDir, 'server.pass'), 'utf8').trim();
const targets = new Map([[3443, 'http://127.0.0.1:3001'], [3444, 'http://127.0.0.1:3000']]);

for (const [port, target] of targets) {
  const server = https.createServer({ pfx, passphrase }, (req, res) => {
    const upstreamUrl = new URL(req.url || '/', target);
    const headers = { ...req.headers, host: new URL(target).host, 'x-forwarded-proto': 'https' };
    const upstream = http.request(upstreamUrl, { method: req.method, headers }, response => {
      const responseHeaders = { ...response.headers };
      delete responseHeaders['x-powered-by'];
      Object.assign(responseHeaders, {
        'strict-transport-security': 'max-age=31536000; includeSubDomains',
        'content-security-policy': port === 3443
          ? "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; img-src 'self' data: blob: https:; font-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' http://localhost:3000 ws://localhost:3001 http://localhost:8000 https:; form-action 'self'"
          : "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
        'x-content-type-options': 'nosniff',
        'x-frame-options': port === 3443 ? 'SAMEORIGIN' : 'DENY',
        'referrer-policy': 'strict-origin-when-cross-origin',
      });
      if (responseHeaders['set-cookie']) {
        responseHeaders['set-cookie'] = responseHeaders['set-cookie'].map(cookie =>
          /;\s*secure(?:;|$)/i.test(cookie) ? cookie : `${cookie}; Secure`
        );
      }
      res.writeHead(response.statusCode || 502, responseHeaders);
      response.pipe(res);
    });
    upstream.on('error', error => {
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end('Local security proxy upstream error: ' + error.message);
    });
    req.pipe(upstream);
  });
  server.listen(port, '0.0.0.0', () => process.stdout.write(`HTTPS proxy :${port} -> ${target}\n`));
  server.on('error', error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
