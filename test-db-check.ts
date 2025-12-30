import { pool } from "./server/db";

async function run() {
  try {
    const result = await pool.query(
      "SELECT id, employee_id, type, at FROM punches ORDER BY id DESC LIMIT 10"
    );
    console.table(result.rows);
  } catch (err) {
    console.error("DB ERROR:", err);
  } finally {
    pool.end();
  }
}

run();
