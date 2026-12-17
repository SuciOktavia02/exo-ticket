const { spawn, execSync } = require('child_process');
const autocannon = require('autocannon');
const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const rows = ['shard,endpoint,req/detik,rata-rata (ms),p99 (ms),gagal'];
  for (const n of [1, 2, 3]) {
    const env = { ...process.env, SHARDS: String(n), PORT: '3001' }; // web utama tetap di 3000
    execSync('node seed.js', { env, stdio: 'inherit' });
    const srv = spawn('node', ['server.js'], { env, stdio: 'inherit' });
    await wait(2000);
    for (const p of ['/customers/7', '/customers', '/products']) {
      const r = await autocannon({ url: 'http://localhost:3001' + p, connections: 20, duration: 15 });
      rows.push([n, p, r.requests.average, r.latency.average, r.latency.p99, r.errors + r.non2xx].join(','));
      console.log(rows.at(-1));
    }
    srv.kill();
    await wait(1000);
  }
  fs.writeFileSync('hasil-benchmark.csv', rows.join('\n'));
  execSync('node seed.js', { stdio: 'inherit' });
  console.log('\n' + rows.join('\n'));
})();
