const { HttpError, parseId, validateBook } = require('./errors.cjs');
let books = [
  { id: 1, judul: 'Dasar Pemrograman Kotlin', tersedia: true },
  { id: 2, judul: 'Dasar Web Service', tersedia: false }
];
let nextId = 3;
function detail(id) {
  const book = books.find(b => b.id === parseId(id));
  if (!book) throw new HttpError(404, 'BOOK_NOT_FOUND', 'Buku tidak ditemukan.');
  return book;
}
module.exports = {
  list(q = '') {
    if (typeof q !== 'string' || q.length > 80)
      throw new HttpError(400, 'INVALID_QUERY', 'q maksimal 80 karakter.');
    return books.filter(b => b.judul.toLowerCase().includes(q.trim().toLowerCase()));
  },
  detail,
  create(body) {
    const item = { id: nextId++, ...validateBook(body) };
    books.push(item); return item;
  },
  update(id, body) {
    const book = detail(id), data = validateBook(body);
    Object.assign(book, data); return book;
  },
  remove(id) {
    detail(id); books = books.filter(b => b.id !== parseId(id)); return true;
  }
};
