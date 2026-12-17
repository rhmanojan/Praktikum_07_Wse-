const { buildSchema, graphql, parse, visit, GraphQLError } = require('graphql');
const books = require('./books.cjs');
const { HttpError } = require('./errors.cjs');
const schemaText = `
  type Buku { id: ID!, judul: String!, tersedia: Boolean! }
  input BukuInput { judul: String!, tersedia: Boolean! }
  type Query { buku(q: String): [Buku!]!, detailBuku(id: ID!): Buku }
  type Mutation {
    tambahBuku(input: BukuInput!): Buku!
    ubahBuku(id: ID!, input: BukuInput!): Buku!
    hapusBuku(id: ID!): Boolean!
  }
`;
const schema = buildSchema(schemaText);
function asGraphError(error) {
  if (error instanceof GraphQLError) return error;
  if (error instanceof HttpError)
    return new GraphQLError(error.message, { extensions: { code: error.code } });
  return new GraphQLError('Kesalahan internal.', { extensions: { code: 'INTERNAL_ERROR' } });
}
function resolveSafe(action) {
  try { return action(); } catch (err) { throw asGraphError(err); }
}
function onlyAdmin(context) {
  if (context.user.role !== 'admin')
    throw new GraphQLError('Hanya admin dapat mengubah katalog.',
      { extensions: { code: 'FORBIDDEN' } });
}
const root = {
  buku: ({ q }) => resolveSafe(() => books.list(q ?? '')),
  detailBuku: ({ id }) => resolveSafe(() => {
    try { return books.detail(id); }
    catch (err) { if (err.code === 'BOOK_NOT_FOUND') return null; throw err; }
  }),
  tambahBuku: ({ input }, context) => resolveSafe(() => {
    onlyAdmin(context); return books.create(input);
  }),
  ubahBuku: ({ id, input }, context) => resolveSafe(() => {
    onlyAdmin(context); return books.update(id, input);
  }),
  hapusBuku: ({ id }, context) => resolveSafe(() => {
    onlyAdmin(context); return books.remove(id);
  })
};
async function handler(req, res) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
    typeof body.query !== 'string' || body.query.length > 2000 ||
    (body.variables !== undefined &&
      (!body.variables || typeof body.variables !== 'object' || Array.isArray(body.variables))))
    throw new HttpError(400, 'INVALID_GRAPHQL_REQUEST', 'Body GraphQL tidak valid.');
  let ast;
  try { ast = parse(body.query); }
  catch (err) {
    return res.status(400).json({ errors: [{ message: 'Sintaks GraphQL salah.' }] });
  }
  let fields = 0, maxDepth = 0, depth = 0;
  visit(ast, {
    Field: { enter() { fields++; depth++; maxDepth = Math.max(maxDepth, depth); },
      leave() { depth--; } }
  });
  if (fields > 25 || maxDepth > 5)
    throw new HttpError(400, 'QUERY_TOO_COMPLEX', 'Query melampaui batas kelas.');
  const result = await graphql({ schema, source: body.query, rootValue: root,
    variableValues: body.variables, operationName: body.operationName,
    contextValue: { user: req.user } });
  if (result.errors) result.errors = result.errors.map(e => ({
    message: e.extensions?.code === 'INTERNAL_ERROR' ? 'Kesalahan internal.' : e.message,
    locations: e.locations, path: e.path,
    extensions: { code: e.extensions?.code || 'GRAPHQL_ERROR' }
  }));
  // Untuk application/json contoh kelas: request validation error => 400,
  // resolver/execution error => 200 dengan errors[].
  const isRequestError = result.errors?.length && result.errors.every(e => !e.path);
  res.status(isRequestError ? 400 : 200).json(result);
}
module.exports = { handler, schemaText };
