const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const app = require('./app.cjs');
const cert = path.join(__dirname, 'certs', 'localhost.crt');
const key = path.join(__dirname, 'certs', 'localhost.key');
if (!fs.existsSync(cert) || !fs.existsSync(key)) {
  throw new Error('Sertifikat localhost belum dibuat. Ikuti Langkah 3.');
}
const port = Number(process.env.PORT || 3543);
https.createServer({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }, app)
  .listen(port, '127.0.0.1', () => {
    console.log(`Frontend + API: https://localhost:${port}`);
    console.log('REST /api/buku | GraphQL POST /graphql | OpenAPI /openapi.json');
  });
