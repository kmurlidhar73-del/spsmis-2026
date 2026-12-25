require("dotenv").config();
const { Client } = require("pg");

async function main() {
  const client = new Client();
  try {
    await client.connect();
    const result = await client.query(`
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        AND table_type = 'BASE TABLE'
      ORDER BY table_schema, table_name;
    `);
    console.table(result.rows);
  } catch (error) {
    console.error("Database inspection failed:", error.message);
  } finally {
    await client.end();
  }
}

main();
