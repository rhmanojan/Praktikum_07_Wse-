# Praktikum 07 - Backend, Frontend, dan GraphQL

Studi kasus katalog perpustakaan. Hanya untuk lingkungan lokal.

1. Node.js 24.x LTS dan OpenSSL. `npm init -y`; `npm install express@5 graphql@16 --save-exact`.
2. `npm pkg set scripts.start="node --env-file=.env server.cjs" scripts.docs="node scripts/generate-openapi.cjs" scripts.testapi="node --env-file=.env tests/test-api.cjs"`.
3. `copy .env.example .env` dan ubah dua password contoh (minimal 12 karakter).
4. Jalankan `openssl req -x509 -newkey rsa:2048 -sha256 -days 7 -nodes -keyout certs/localhost.key -out certs/localhost.crt -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"`.
5. `npm run docs` lalu `npm start`.
6. Frontend: `https://localhost:3543/`. REST: `/api/buku`. GraphQL: POST `/graphql`.
7. Terminal kedua: `set NODE_EXTRA_CA_CERTS=%CD%\certs\localhost.crt`, lalu `npm run testapi`.
8. Spesifikasi REST `https://localhost:3543/openapi.json`; schema GraphQL `https://localhost:3543/graphql-schema`.

Browser memerlukan kepercayaan sertifikat localhost dengan metode yang disetujui lab; jangan matikan validasi TLS global. Token hanya di memori tab browser, tidak tersimpan otomatis. Akun: `admin` dan `pembaca`, password dari `.env`.

Batas: data/sesi in-memory, sertifikat self-signed, rate limit satu proses, tidak ada database, tidak ada CSRF karena token via Authorization, tidak untuk publikasi internet tanpa hardening.
