const { N, shards, shardOf } = require('./db');
const first = ['Ayu','Bima','Citra','Dewi','Eka','Fajar','Nadia','Salsa','Hana','Rani'];
const last = ['Lestari','Pratama','Wijaya','Putri','Saputra','Maharani'];
const cities = ['Sukabumi','Bandung','Jakarta','Surabaya','Medan'];
const places = [['Jakarta','Indonesia Arena','2027-03-13'],['Bandung','Stadion GBLA','2027-03-20'],['Surabaya','Stadion Gelora Bung Tomo','2027-03-27']];
const cats = [['VIP',3500000],['CAT 1',2500000],['CAT 2',1750000]];
(async () => {
  for (const db of shards) for (const t of ['orders','stock','concerts','customers']) await db.query(`DELETE FROM ${t}`);
  for (let i = 1; i <= 300; i++)
    await shards[shardOf(i)].query('INSERT INTO customers VALUES (?,?,?,?)',
      [i, `${first[i % 10]} ${last[i % 6]}`, cities[i % 5], 10000000]);
  let id = 1;
  for (const [city, venue, date] of places) for (const [cat, price] of cats) {
    for (const db of shards) await db.query('INSERT INTO concerts VALUES (?,?,?,?,?,?)', [id, city, venue, date, cat, price]);
    await shards[shardOf(id)].query('INSERT INTO stock (concert_id,available) VALUES (?,?)', [id, 100]);
    id++;
  }
  console.log(`Data awal terisi di ${N} shard`);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
