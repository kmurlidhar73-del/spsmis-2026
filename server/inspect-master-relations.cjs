require("dotenv").config();
const { Client } = require("pg");

async function main() {
  const client = new Client();
  try {
    await client.connect();

    const result = await client.query(`
      SELECT
        conrelid::regclass AS table_name,
        conname AS constraint_name,
        confrelid::regclass AS references_table,
        pg_get_constraintdef(oid) AS relationship
      FROM pg_constraint
      WHERE contype = 'f'
        AND conrelid IN (
          'public.locations'::regclass,
          'public.panchayats'::regclass,
          'public.villages'::regclass
        )
      ORDER BY conrelid::regclass::text, conname;
    `);

    console.table(result.rows);
  } catch (error) {
    console.error("Inspection failed:", error.message);
  } finally {
    await client.end();
  }
}

main();
