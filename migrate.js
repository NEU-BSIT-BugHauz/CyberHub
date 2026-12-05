
const fs = require('fs');
const path = require('path');
const { pool } = require('./config/db');

async function runMigrations() {
  const client = await pool.connect();

  try {
    // Create migration tracking table if it does not exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Migration files are located in db/migrations/
    const migrationsDir = path.join(__dirname, 'db', 'migrations');

    if (!fs.existsSync(migrationsDir)) {
      throw new Error(
        'Migration directory not found: ' + migrationsDir
      );
    }

    // Read and sort SQL migration files
    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No SQL migration files found.');
      return;
    }

    // Check previously applied migrations
    const { rows } = await client.query(
      'SELECT filename FROM schema_migrations'
    );

    const appliedSet = new Set(
      rows.map((row) => row.filename)
    );

    // Execute pending migrations
    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`Skipping already applied: ${file}`);
        continue;
      }

      console.log(`Running migration: ${file}...`);

      const filePath = path.join(migrationsDir, file);
      let sql = fs.readFileSync(filePath, 'utf8');

      // Convert JavaScript-style comments into SQL comments
      sql = sql.replace(/^\s*\/\//gm, '--');

      await client.query('BEGIN');

      try {
        await client.query(sql);

        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file]
        );

        await client.query('COMMIT');

        console.log(`Successfully applied: ${file}`);

      } catch (err) {
        await client.query('ROLLBACK');

        console.error(
          `Failed on ${file}:`,
          err.message
        );

        throw err;
      }
    }

    console.log('All migrations are up to date.');

  } finally {
    client.release();
  }
}

// Start migration process
runMigrations()
  .catch((err) => {
    console.error(
      'Migration runner stopped:',
      err.message
    );

    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
