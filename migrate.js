
const fs = require('fs');
const path = require('path');
const { pool } = require('./config/db');

async function runMigrations() {
  let client;

  try {
    client = await pool.connect();

    // Create migration tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Locate migration files
    const migrationsDir = path.join(__dirname, 'db', 'migrations');

    if (!fs.existsSync(migrationsDir)) {
      throw new Error('Migration directory not found: ' + migrationsDir);
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      throw new Error('No SQL migration files found.');
    }

    // Check migration history
    const { rows } = await client.query(
      'SELECT filename FROM schema_migrations'
    );

    const appliedSet = new Set(
      rows.map((row) => row.filename)
    );

    // Stop if existing tables have no recorded migration history
    if (appliedSet.size === 0) {
      const result = await client.query(`
        SELECT COUNT(*)::int AS table_count
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name <> 'schema_migrations';
      `);

      if (result.rows[0].table_count > 0) {
        throw new Error(
          'Existing database tables detected with no migration history. ' +
          'Manual review is required before applying migrations.'
        );
      }
    }

    // Apply pending migrations
    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`Skipping already applied: ${file}`);
        continue;
      }

      console.log(`Running migration: ${file}`);

      const filePath = path.join(migrationsDir, file);
      let sql = fs.readFileSync(filePath, 'utf8');

      sql = sql.replace(/^\s*\/\//gm, '--');

      await client.query('BEGIN');

      try {
        await client.query(sql);

        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file]
        );

        await client.query('COMMIT');

        appliedSet.add(file);
        console.log(`Successfully applied: ${file}`);

      } catch (error) {
        await client.query('ROLLBACK');
        console.error(`Failed on ${file}:`, error.message);
        throw error;
      }
    }

    console.log('All migrations are up to date.');

  } catch (error) {
    console.error('Migration runner stopped:', error.message);
    process.exitCode = 1;

  } finally {
    if (client) {
      client.release();
    }

    await pool.end();
  }
}

runMigrations();
