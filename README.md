# Tiket Konser EXO (simulasi)
Aplikasi web database terdistribusi: 3 shard MySQL, Express, Saga. Data konser fiktif.

Buka 3 CMD, semuanya di folder exo-ticket.

## CMD 1 - web (biarkan terbuka)
    docker compose up -d
    docker compose ps        # tunggu sampai healthy
    npm install
    npm run seed
    npm start                # http://localhost:3000

## CMD 2 - tes angka
    curl http://localhost:3000/health
    curl http://localhost:3000/customers/7
    curl http://localhost:3000/customers
    curl http://localhost:3000/stats
    npm run bench            # paling akhir; web boleh tetap jalan, tapi jangan dipakai dulu
    type hasil-benchmark.csv

## CMD 3 - tes kegagalan node
    docker compose stop shard2
    docker compose start shard2

## Desain data
- customers, orders: fragmentasi horizontal, id pelanggan % N (pesanan satu lokasi dengan pembeli)
- stock: fragmentasi horizontal, id tiket % N
- concerts: replikasi penuh
