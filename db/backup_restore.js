// db/backup_restore.js
// S3-DBA-06: PostgreSQL database backup and restore utility
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

function getConnectionArgs() {
  if (process.env.DATABASE_URL) {
    return ['--dbname=' + process.env.DATABASE_URL];
  }
  const args = [];
  if (process.env.DB_HOST) args.push('-h', process.env.DB_HOST);
  if (process.env.DB_PORT) args.push('-p', String(process.env.DB_PORT));
  if (process.env.DB_USER) args.push('-U', process.env.DB_USER);
  if (process.env.DB_NAME) args.push('-d', process.env.DB_NAME);
  return args;
}

function getEnv() {
  const env = { ...process.env };
  if (process.env.DB_PASSWORD && !env.PGPASSWORD) {
    env.PGPASSWORD = process.env.DB_PASSWORD;
  }
  return env;
}

function backup(customFilename) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = customFilename || `cyberhub_backup_${timestamp}.dump`;
  const outPath = path.isAbsolute(filename) ? filename : path.join(backupDir, filename);

  const args = [
    ...getConnectionArgs(),
    '-F', 'c',
    '--no-owner',
    '--no-acl',
    '-f', outPath
  ];

  console.log(`Creating database backup at: ${outPath}`);
  const result = spawnSync('pg_dump', args, { stdio: 'inherit', env: getEnv() });
  if (result.error) {
    console.error('Failed to execute pg_dump. Ensure PostgreSQL client tools are in PATH.', result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status);
  }
  console.log('Backup completed successfully.');
}

function restore(targetFile) {
  if (!targetFile) {
    console.error('Usage: node db/backup_restore.js restore <path-to-backup.dump>');
    process.exit(1);
  }
  const inPath = path.isAbsolute(targetFile) ? targetFile : path.join(backupDir, targetFile);
  if (!fs.existsSync(inPath)) {
    console.error(`Backup file not found: ${inPath}`);
    process.exit(1);
  }

  const args = [
    ...getConnectionArgs(),
    '--clean',
    '--if-exists',
    '--no-owner',
    '--no-acl',
    inPath
  ];

  console.log(`Restoring database from: ${inPath}`);
  const result = spawnSync('pg_restore', args, { stdio: 'inherit', env: getEnv() });
  if (result.error) {
    console.error('Failed to execute pg_restore. Ensure PostgreSQL client tools are in PATH.', result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status);
  }
  console.log('Restore completed successfully.');
}

const [command, fileArg] = process.argv.slice(2);
if (command === 'backup') {
  backup(fileArg);
} else if (command === 'restore') {
  restore(fileArg);
} else {
  console.log('Usage:');
  console.log('  node db/backup_restore.js backup [optional-filename.dump]');
  console.log('  node db/backup_restore.js restore <filename.dump>');
  process.exit(1);
}
