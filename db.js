const mysql = require('mysql2/promise');
const N = Number(process.env.SHARDS || 3);
const shards = Array.from({ length: N }, (_, i) => mysql.createPool({
  host: '127.0.0.1', port: 3321 + i, user: 'root', password: 'secret',
  database: 'tiket', connectTimeout: 2000, connectionLimit: 10
}));
const shardOf = id => id % N;
module.exports = { N, shards, shardOf };
