(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const view = $('audit-log-view'), dashboard = $('dashboard-view');
  if (!view || !dashboard) return;
  const active = () => !view.classList.contains('hidden') && !dashboard.classList.contains('hidden') &&
    isAuthenticated() && isSuperadmin();
  const message = (text, type = '') => showMessage($('audit-message'), text, type);
  const detailMessage = (text, type = '') => showMessage($('audit-detail-message'), text, type);
  let visible = false, request = 0, detailRequest = 0, page = 1;
  let filters = {};
  const dateFormatter = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'medium'
  });
  function date(value) {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : dateFormatter.format(parsed);
  }
  function actor(log) {
    return log.changed_by != null
      ? [log.actor_name, 'User #' + log.changed_by].filter(Boolean).join(' — ')
      : (log.actor_name || 'Database / system');
  }
  function rowMessage(bodyId, colspan, text) {
    $(bodyId).replaceChildren();
    const cell = $(bodyId).insertRow().insertCell();
    cell.colSpan = colspan;
    cell.textContent = text;
  }
  function closeDetail() {
    detailRequest++;
    $('audit-detail').classList.add('hidden');
    $('audit-detail-heading').textContent = '';
    $('audit-detail-rows').replaceChildren();
    detailMessage('');
  }
  function clear() {
    request++;
    closeDetail();
    $('audit-rows').replaceChildren();
    $('audit-page').textContent = '';
    $('audit-previous').disabled = true;
    $('audit-next').disabled = true;
    message('');
  }
  function snapshotValue(snapshot, key) {
    if (!snapshot || !Object.hasOwn(snapshot, key)) return '—';
    if (snapshot[key] === null) return '(null)';
    return String(snapshot[key]);
  }
  async function showDetail(id) {
    if (!active()) return;
    closeDetail();
    const generation = ++detailRequest;
    $('audit-detail').classList.remove('hidden');
    $('audit-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    rowMessage('audit-detail-rows', 4, 'Loading change details...');
    try {
      const { log } = await apiRequest('/api/audit-logs/' + encodeURIComponent(id));
      if (!active() || generation !== detailRequest) return;
      $('audit-detail-heading').textContent = [
        'Log #' + log.id, log.table_name, log.record_id, log.event || log.action,
        date(log.changed_at), actor(log), log.db_user ? 'DB: ' + log.db_user : ''
      ].filter(Boolean).join(' · ');
      const before = log.old_data || {}, after = log.new_data || {};
      const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
      $('audit-detail-rows').replaceChildren();
      if (!keys.length) rowMessage('audit-detail-rows', 4, 'No displayable snapshot fields.');
      for (const key of keys) {
        const row = $('audit-detail-rows').insertRow();
        const changed = Object.hasOwn(before, key) !== Object.hasOwn(after, key) || before[key] !== after[key];
        for (const value of [key, snapshotValue(before, key), snapshotValue(after, key), changed ? 'Changed' : '—']) {
          row.insertCell().textContent = value;
        }
      }
    } catch (error) {
      if (!active() || generation !== detailRequest) return;
      if ([401, 403].includes(error.status)) { clear(); message(error.message, 'error'); return; }
      rowMessage('audit-detail-rows', 4, 'Unable to load details.');
      detailMessage(error.message, 'error');
    }
  }
  async function load() {
    if (!active()) return;
    const generation = ++request;
    closeDetail(); message('');
    $('audit-previous').disabled = true; $('audit-next').disabled = true;
    $('audit-page').textContent = '';
    rowMessage('audit-rows', 7, 'Loading audit logs...');
    try {
      const data = await apiRequest('/api/audit-logs?' + new URLSearchParams({ ...filters, page: String(page) }));
      if (!active() || generation !== request) return;
      $('audit-rows').replaceChildren();
      if (!data.logs.length) rowMessage('audit-rows', 7, 'No audit logs found.');
      for (const log of data.logs) {
        const row = $('audit-rows').insertRow();
        for (const value of [log.id, date(log.changed_at), log.table_name, log.record_id,
          (!log.event || log.event === log.action) ? log.action : log.event + ' (' + log.action + ')', actor(log)]) {
          row.insertCell().textContent = value ?? '—';
        }
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'btn btn-outline'; button.textContent = 'View changes';
        button.addEventListener('click', () => showDetail(log.id));
        row.insertCell().append(button);
      }
      $('audit-page').textContent = 'Page ' + data.page + ' · ' + data.logs.length + ' log(s)';
      $('audit-previous').disabled = data.page <= 1;
      $('audit-next').disabled = !data.has_more || data.page >= 10000;
    } catch (error) {
      if (!active() || generation !== request) return;
      rowMessage('audit-rows', 7, 'Unable to load audit logs.');
      message(error.message, 'error');
      $('audit-previous').disabled = page <= 1 || [401, 403].includes(error.status);
    }
  }
  $('audit-filters').addEventListener('submit', event => {
    event.preventDefault();
    filters = { search: $('audit-search').value.trim(), table: $('audit-table').value.trim(),
      action: $('audit-action').value, from: $('audit-from').value, to: $('audit-to').value };
    page = 1; load();
  });
  $('audit-reset').addEventListener('click', () => { $('audit-filters').reset(); filters = {}; page = 1; load(); });
  $('audit-refresh').addEventListener('click', () => { page = 1; load(); });
  $('audit-previous').addEventListener('click', () => { if (page > 1) { page--; load(); } });
  $('audit-next').addEventListener('click', () => { if (!$('audit-next').disabled) { page++; load(); } });
  $('audit-detail-close').addEventListener('click', closeDetail);
  function update() {
    if (active() && !visible) { visible = true; page = 1; filters = {}; $('audit-filters').reset(); load(); }
    else if (!active() && visible) { visible = false; clear(); $('audit-filters').reset(); }
  }
  const observer = new MutationObserver(update);
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  update();
})();
