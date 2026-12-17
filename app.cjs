const express = require('express');
const path = require('node:path');
const books = require('./src/books.cjs');
const auth = require('./src/auth.cjs');
const { handler: graphqlHandler } = require('./src/graphql.cjs');
const { HttpError, parseId } = require('./src/errors.cjs');
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '10kb' }));
function jsonOnly(req, res, next) {
  if (!req.is('application/json'))
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Gunakan application/json.');
  next();
}
app.use('/', express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.post('/auth/login', jsonOnly, auth.login);
app.post('/auth/logout', auth.requireAuth, auth.logout);
const router = express.Router();
router.use(auth.requireAuth);
router.get('/', (req, res) => res.json({ success: true, data: books.list(req.query.q) }));
router.get('/:id', (req, res) => res.json({ success: true, data: books.detail(parseId(req.params.id)) }));
router.post('/', auth.adminOnly, jsonOnly, (req, res) => {
  const item = books.create(req.body);
  res.location(`/api/buku/${item.id}`).status(201).json({ success: true, data: item });
});
router.put('/:id', auth.adminOnly, jsonOnly, (req, res) =>
  res.json({ success: true, data: books.update(parseId(req.params.id), req.body) }));
router.delete('/:id', auth.adminOnly, (req, res) => {
  books.remove(parseId(req.params.id)); res.status(204).end();
});
app.use('/api/buku', router);
app.post('/graphql', auth.requireAuth, jsonOnly, graphqlHandler);
app.get('/openapi.json', (req, res) => res.sendFile(path.join(__dirname, 'docs', 'openapi.json')));
app.get('/graphql-schema', (req, res) => {
  res.type('text/plain').send(require('./src/graphql.cjs').schemaText);
});
app.use((req, res) => res.status(404).json({ success: false, error: {
  code: 'ROUTE_NOT_FOUND', message: 'Rute tidak ditemukan.'
} }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  let status = 500, code = 'INTERNAL_ERROR', message = 'Kesalahan internal.';
  if (err instanceof HttpError) ({ status, code, message } = err);
  else if (err.type === 'entity.parse.failed') {
    status = 400; code = 'INVALID_JSON'; message = 'JSON tidak valid.';
  } else if (err.status === 413) {
    status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Body terlalu besar.';
  }
  if (status === 500) console.error('Kesalahan internal:', err.name);
  res.status(status).json({ success: false, error: { code, message } });
});
module.exports = app;
