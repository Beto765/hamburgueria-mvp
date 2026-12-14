// Conexão com o banco MySQL usando um pool de conexões
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'hamburgueria',
  password: process.env.DB_PASSWORD || 'hamburgueria123',
  database: process.env.DB_NAME || 'hamburgueria',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
  dateStrings: true
});

module.exports = pool;
