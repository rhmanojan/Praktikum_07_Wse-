const fs = require('node:fs');
const book = { type: 'object', required: ['id', 'judul', 'tersedia'], properties: {
  id: { type: 'integer' }, judul: { type: 'string' }, tersedia: { type: 'boolean' }
} };
const input = { type: 'object', additionalProperties: false,
  required: ['judul', 'tersedia'], properties: {
    judul: { type: 'string', minLength: 1, maxLength: 120 },
    tersedia: { type: 'boolean' }
  }
};
const err = { description: 'Respons kesalahan terstruktur (success: false).' };
const auth = [{ bearerAuth: [] }];
const params = [{ name: 'id', in: 'path', required: true,
  schema: { type: 'integer', minimum: 1 } }];
const reqBody = { required: true, content: { 'application/json': { schema: input } } };
const doc = {
  openapi: '3.1.0',
  info: { title: 'Katalog Kampus REST - Praktikum 07', version: '1.0.0',
    description: 'REST dan frontend satu origin. GraphQL didokumentasikan di /graphql-schema dan README.' },
  servers: [{ url: 'https://localhost:3543' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
    schemas: { Buku: book, BukuInput: input } },
  paths: {
    '/health': { get: { summary: 'Status server', responses: { '200': { description: 'Sehat' } } } },
    '/auth/login': { post: { summary: 'Login username/password',
      requestBody: { required: true, content: { 'application/json': { schema: {
        type: 'object', required: ['username','password'], properties: {
          username: {type:'string'}, password: {type:'string',format:'password'} }
      } } } }, responses: { '200': { description: 'Bearer token' }, '401': err, '429': err } } },
    '/auth/logout': { post: { summary: 'Logout', security: auth,
      responses: { '204': { description: 'Sesi berakhir' }, '401': err } } },
    '/api/buku': {
      get: { summary: 'Daftar buku reader/admin', security: auth,
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string', maxLength: 80 } }],
        responses: { '200': { description: 'Daftar buku' }, '400': err, '401': err } },
      post: { summary: 'Tambah buku admin', security: auth, requestBody: reqBody,
        responses: { '201': { description: 'Buku ditambah + Location' }, '400': err,
          '401': err, '403': err, '415': err } }
    },
    '/api/buku/{id}': {
      get: { summary: 'Detail buku', security: auth, parameters: params,
        responses: { '200': { description: 'Detail buku' }, '400': err, '401': err, '404': err } },
      put: { summary: 'Ubah buku admin', security: auth, parameters: params, requestBody: reqBody,
        responses: { '200': { description: 'Diperbarui' }, '400': err, '401': err,
          '403': err, '404': err } },
      delete: { summary: 'Hapus buku admin', security: auth, parameters: params,
        responses: { '204': { description: 'Dihapus' }, '401': err, '403': err, '404': err } }
    }
  }
};
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/openapi.json', JSON.stringify(doc, null, 2) + '\n');
console.log('OK: docs/openapi.json');
