'use strict';

// Only expose known, scalar business fields. This also protects legacy audit
// snapshots created before audit_user() removed password and reset hashes.
const LIFECYCLE = ['is_deleted', 'stamp', 'deleted_at', 'deleted_by'];
const FIELDS = Object.freeze({
  users: ['id', 'empno', 'full_name', 'email', 'role', 'status', 'must_set_password', 'created_at', 'updated_at'],
  user_rights: ['id', 'user_id', 'module_name', 'can_view', 'can_create', 'can_edit', 'can_delete', 'can_view_job_history', 'updated_at'],
  employee: ['empno', 'firstname', 'lastname', 'gender', 'hiredate', 'sepdate', ...LIFECYCLE],
  department: ['deptcode', 'deptname', ...LIFECYCLE],
  job: ['jobcode', 'jobdesc', ...LIFECYCLE],
  jobhistory: ['empno', 'effdate', 'deptcode', 'jobcode', 'salary', ...LIFECYCLE],
  customer: ['custno', 'custname', 'address', 'payterm', ...LIFECYCLE],
  product: ['prodcode', 'description', 'unit', ...LIFECYCLE],
  pricehist: ['prodcode', 'effdate', 'unitprice', ...LIFECYCLE],
  price_history: ['prodcode', 'effdate', 'unitprice', ...LIFECYCLE],
  sales: ['transno', 'salesdate', 'custno', 'empno', ...LIFECYCLE],
  salesdetail: ['transno', 'prodcode', 'quantity', 'unitprice', 'price_effdate', ...LIFECYCLE],
  payment: ['orno', 'transno', 'paydate', 'amount', ...LIFECYCLE],
  customer_accounts: ['id', 'custno', 'email', 'phone', 'status', 'created_at', 'updated_at', ...LIFECYCLE]
});
const TABLES = Object.keys(FIELDS);
const ACTIONS = ['INSERT', 'UPDATE', 'DELETE'];

function safeSnapshot(table, data) {
  if (data == null) return null;
  if (!Object.hasOwn(FIELDS, table) || typeof data !== 'object' || Array.isArray(data)) return {};
  const snapshot = {};
  for (const key of FIELDS[table]) {
    if (!Object.hasOwn(data, key)) continue;
    const value = data[key];
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) snapshot[key] = value;
  }
  return snapshot;
}
function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === value;
}
function positiveInt(value, max) {
  return typeof value === 'string' && /^[1-9]\d{0,5}$/.test(value) && Number(value) <= max;
}
function validateFilters(query) {
  const { search = '', table = '', action = '', from = '', to = '', page = '1', limit = '25' } = query;
  if (typeof search !== 'string' || search.trim().length > 150) return { error: 'Search must be 150 characters or fewer.' };
  if (typeof table !== 'string' || (table !== '' && !/^[A-Za-z0-9_]{1,100}$/.test(table))) return { error: 'Invalid table name.' };
  if (action !== '' && !ACTIONS.includes(action)) return { error: 'Invalid audit action.' };
  if ((from !== '' && !validDate(from)) || (to !== '' && !validDate(to)) || (from && to && from > to)) {
    return { error: 'Enter a valid date range.' };
  }
  if (!positiveInt(page, 10000) || !positiveInt(limit, 100)) return { error: 'Invalid page or page size.' };
  return { filters: { search: search.trim(), table, action, from: from || null, to: to || null, page: Number(page), limit: Number(limit) } };
}
function validId(id) {
  return typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
}

// Original HopeDB uses audit_id, record_key, old_values/new_values,
// action_by/action_at and ADD/EDIT/RESTORE. Migration 011 uses id,
// record_id, old_data/new_data, changed_by/db_user/changed_at and
// INSERT/UPDATE/DELETE. A legacy DB may also have the newer optional columns.
// Detect the installed layout, then use only known, constant identifiers.
async function auditSource(client) {
  const result = await client.query(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'audit_log'`
  );
  const columns = new Set(result.rows.map(row => row.column_name));
  const legacy = columns.has('audit_id');
  if (!legacy && !columns.has('id')) throw new Error('Audit log schema not available.');
  const id = legacy ? 'a.audit_id' : 'a.id';
  const combine = (modern, old, fallback) => {
    const expressions = [modern, old].filter(name => columns.has(name)).map(name => 'a.' + name);
    return expressions.length === 2 ? `COALESCE(${expressions.join(', ')})` : expressions[0] || fallback;
  };
  const record = combine('record_id', 'record_key', 'NULL::text');
  const before = combine('old_data', 'old_values', 'NULL::jsonb');
  const after = combine('new_data', 'new_values', 'NULL::jsonb');
  const timestamp = combine('changed_at', 'action_at', 'NULL::timestamptz');
  const changedBy = columns.has('changed_by') ? 'a.changed_by' : 'NULL::bigint';
  const legacyActor = columns.has('action_by') ? 'a.action_by' : 'NULL::text';
  const actor = `COALESCE(u.full_name, ${legacyActor})`;
  const databaseUser = columns.has('db_user') ? 'a.db_user' : 'NULL::text';
  const recordId = `CASE WHEN a.table_name = ANY($1::text[]) THEN ${record} END`;
  const event = `CASE WHEN a.action IN ('UPDATE', 'EDIT', 'DELETE')
          AND ${before}->>'is_deleted' = 'false' AND ${after}->>'is_deleted' = 'true' THEN 'Soft delete'
        WHEN a.action = 'RESTORE' OR (a.action IN ('UPDATE', 'EDIT')
          AND ${before}->>'is_deleted' = 'true' AND ${after}->>'is_deleted' = 'false') THEN 'Restore'
        WHEN a.action = 'ADD' THEN 'Insert'
        WHEN a.action = 'EDIT' THEN 'Update'
        ELSE a.action END`;
  const metadata = `${id}::text AS id, a.table_name, ${recordId} AS record_id,
    a.action, ${changedBy}::text AS changed_by, ${actor} AS actor_name,
    ${databaseUser} AS db_user, ${timestamp} AS changed_at, ${event} AS event`;
  return { id, recordId, before, after, timestamp, changedBy, actor, databaseUser, metadata,
    modern: !legacy && columns.has('changed_at') && columns.has('changed_by'),
    from: `FROM public.audit_log a LEFT JOIN users u ON u.id = ${changedBy}` };
}

async function listAuditLogs(client, filters) {
  const { search, table, action, from, to, page, limit } = filters;
  const source = await auditSource(client);
  const actions = action === 'INSERT' ? ['INSERT', 'ADD'] : action === 'UPDATE' ? ['UPDATE', 'EDIT', 'RESTORE'] : action === 'DELETE' ? ['DELETE'] : [];
  // Keep legacy action aliases and redaction, while using the DBA's filter
  // function for the modern audit schema.
  const listSource = source.modern
    ? `FROM public.fn_query_audit_logs(NULL::bigint, NULL::text, NULLIF($3::text, ''),
        $5::date::timestamp AT TIME ZONE 'Asia/Manila',
        ($6::date + 1)::timestamp AT TIME ZONE 'Asia/Manila') a
        LEFT JOIN users u ON u.id = a.changed_by`
    : source.from;
  const result = await client.query(
    `SELECT ${source.metadata}
     ${listSource}
     WHERE ($2 = '' OR a.table_name ILIKE '%' || $2 || '%'
       OR (${source.recordId}) ILIKE '%' || $2 || '%'
       OR ${source.id}::text = $2 OR ${source.changedBy}::text = $2 OR ${source.actor} ILIKE '%' || $2 || '%'
       OR ${source.databaseUser} ILIKE '%' || $2 || '%')
       AND ($3 = '' OR a.table_name = $3)
       AND (cardinality($4::text[]) = 0 OR a.action = ANY($4::text[]))
       AND ($5::date IS NULL OR ${source.timestamp} >= ($5::date::timestamp AT TIME ZONE 'Asia/Manila'))
       AND ($6::date IS NULL OR ${source.timestamp} < (($6::date + 1)::timestamp AT TIME ZONE 'Asia/Manila'))
     ORDER BY ${source.timestamp} DESC NULLS LAST, ${source.id} DESC
     LIMIT $7 OFFSET $8`,
    [TABLES, search, table, actions, from, to, limit + 1, (page - 1) * limit]
  );
  return { logs: result.rows.slice(0, limit), page, limit, has_more: result.rows.length > limit };
}
async function getAuditLog(client, id) {
  const source = await auditSource(client);
  // Convert numeric JSONB fields to exact strings before pg's JSON parser
  // can round large integers. Arrays/objects are withheld by safeSnapshot.
  const exact = expression => `CASE WHEN jsonb_typeof(${expression}) = 'object' THEN
    COALESCE((SELECT jsonb_object_agg(key, CASE WHEN jsonb_typeof(value) = 'number'
      THEN to_jsonb(value #>> '{}') ELSE value END)
      FROM jsonb_each(${expression})), '{}'::jsonb) ELSE NULL END`;
  const result = await client.query(
    `SELECT ${source.metadata}, ${exact(source.before)} AS old_data, ${exact(source.after)} AS new_data
     ${source.from}
     WHERE ${source.id} = $2::bigint`,
    [TABLES, id]
  );
  const row = result.rows[0];
  if (!row) return null;
  const { old_data, new_data, ...metadata } = row;
  return { ...metadata, old_data: safeSnapshot(row.table_name, old_data),
    new_data: safeSnapshot(row.table_name, new_data) };
}
module.exports = { validateFilters, validId, listAuditLogs, getAuditLog, safeSnapshot };
