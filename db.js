const mysql = require('mysql2/promise');

const databaseName = process.env.DB_NAME || 'retail_store';
const databaseOptions = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
};

async function createDatabase() {
  const connection = await mysql.createConnection(databaseOptions);
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\``);
  await connection.end();
}

async function createPool() {
  await createDatabase();
  return mysql.createPool({
    ...databaseOptions,
    database: databaseName,
    waitForConnections: true,
    connectionLimit: 10,
  });
}

module.exports = { createPool };
