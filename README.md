# EXO Ticket (simulasi)

Aplikasi web pemesanan tiket konser dengan database terdistribusi: 3 shard MySQL, Node.js + Express, transaksi Saga.
Proyek akademik, seluruh jadwal, harga, dan transaksi adalah data contoh.

## Kebutuhan
- Node.js (LTS)
- Docker Desktop (status Engine running)

## Cara menjalankan (Windows PowerShell, di folder proyek)

### Terminal 1: web (biarkan terbuka)
    docker compose up -d
    docker compose ps
    npm install
    npm run seed
    npm start

Jalankan `npm run seed` setelah ketiga shard healthy. Web: http://localhost:3000

### Terminal 2: tes query
    curl.exe http://localhost:3000/health
    curl.exe http://localhost:3000/customers/7
    curl.exe http://localhost:3000/customers
    curl.exe http://localhost:3000/stats

### Terminal 3: tes kegagalan node
    docker compose stop shard2
    docker compose start shard2

### Benchmark 1, 2, dan 3 shard
    npm run bench
    type hasil-benchmark.csv

Jangan memakai web selama benchmark karena data diisi ulang.

### Menghentikan
Tekan Ctrl + C di terminal 1, lalu `docker compose down`.

## Desain data
| Tabel | Strategi |
| --- | --- |
| customers, orders | Fragmentasi horizontal, id pelanggan % 3 |
| stock | Fragmentasi horizontal, id tiket % 3 |
| concerts | Replikasi penuh |

## Alur Saga
1. T1: potong saldo dan catat pesanan PENDING
2. T2: kurangi stok di shard tiket
3. T3: pesanan BERHASIL
4. C1: jika T2 gagal, saldo dikembalikan dan pesanan DIBATALKAN