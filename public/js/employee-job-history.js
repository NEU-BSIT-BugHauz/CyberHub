(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  if (!view || !title || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'employee-job-history-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Employee Job History</h3><p class="muted" id="job-history-employee"></p></div>
      <button type="button" class="btn btn-primary hidden" id="job-history-add">Add Assignment</button>
      <button type="button" class="btn btn-outline" id="job-history-refresh">Refresh</button>
      <button type="button" class="btn btn-outline" id="job-history-close">Close</button>
    </div>
    <div class="message" id="job-history-message" role="status"></div>
    <p class="muted">Record promotions, transfers or salary changes by selecting the new job, department, salary and effective date.</p>
    <div class="form-field"><label for="job-history-status">Record status</label>
      <select id="job-history-status"><option value="active">Active</option><option value="deleted">Deleted</option></select></div>
    <form id="job-history-editor" class="form-grid hidden">
      <div class="form-field">
        <label for="job-history-effective-date">Effective date</label>
        <input type="date" required id="job-history-effective-date">
      </div>
      <div class="form-field">
        <label for="job-history-job">Job</label>
        <select id="job-history-job" required><option value="">Select job</option></select>
      </div>
      <div class="form-field">
        <label for="job-history-department">Department</label>
        <select id="job-history-department" required><option value="">Select department</option></select>
      </div>
      <div class="form-field">
        <label for="job-history-salary">Salary</label>
        <input type="number" id="job-history-salary" min="0" max="99999999.99" step="0.01" required>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" id="job-history-save">Save Assignment</button>
        <button type="button" class="btn btn-outline" id="job-history-cancel">Cancel</button>
      </div>
    </form>
    <div class="table-wrapper">
      <table>
        <thead><tr><th>Effective date</th><th>Job</th><th>Department</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="job-history-rows"></tbody>
      </table>
    </div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const rights = () => getModulePermission('Human Resources');
  const allowed = () => rights().can_view && rights().can_view_job_history === true;
  const inHr = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Human Resources' && allowed();
  const message = (value, type = '') => showMessage($('job-history-message'), value, type);
  let selected = null;
  let editing = null;
  let generation = 0;
  let requestSequence = 0;
  let ready = false;
  let busy = false;

  function baseUrl() {
    return '/api/employees/' + encodeURIComponent(selected.empno) + '/job-history';
  }
  function rowMessage(text) {
    $('job-history-rows').replaceChildren();
    const cell = $('job-history-rows').insertRow().insertCell();
    cell.colSpan = 6;
    cell.textContent = text;
  }
  function options(id, rows, code, description) {
    const select = $(id);
    const empty = select.options[0];
    select.replaceChildren(empty);
    for (const item of rows) {
      const option = document.createElement('option');
      option.value = item[code];
      option.textContent = item[code] + (item[description] ? ' — ' + item[description] : '');
      select.append(option);
    }
  }
  function hideEditor() {
    editing = null;
    $('job-history-editor').reset();
    $('job-history-editor').classList.add('hidden');
  }
  function close() {
    generation++;
    requestSequence++;
    selected = null;
    ready = false;
    hideEditor();
    options('job-history-job', [], 'jobcode', 'jobdesc');
    options('job-history-department', [], 'deptcode', 'deptname');
    $('job-history-rows').replaceChildren();
    $('job-history-status').value = 'active';
    $('job-history-employee').textContent = '';
    message('');
    panel.classList.add('hidden');
  }
  function handleAccessDenied(error) {
    if (error.status !== 401 && error.status !== 403) return false;
    close();
    panel.classList.remove('hidden');
    message('Job history access was denied. Refresh your permissions or sign in again.', 'error');
    document.dispatchEvent(new CustomEvent('cyberhub:job-history-access-denied'));
    return true;
  }
  function openEditor(record = null) {
    if (!selected || !inHr() || busy || !ready || !(record ? rights().can_edit : rights().can_create)) return;
    hideEditor();
    editing = record;
    const effDate = $('job-history-effective-date');
    effDate.min = selected.hiredate || '';
    effDate.max = selected.sepdate || '';
    effDate.value = record?.effdate || '';
    $('job-history-job').value = record?.jobcode || '';
    $('job-history-department').value = record?.deptcode || '';
    $('job-history-salary').value = record?.salary ?? '';
    $('job-history-editor').classList.remove('hidden');
    effDate.focus();
  }
  function addAction(cell, label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-outline';
    button.textContent = label;
    button.addEventListener('click', action);
    cell.append(button, ' ');
  }
  function render(history) {
    $('job-history-rows').replaceChildren();
    if (!history.length) return rowMessage('No job history records yet.');
    for (const record of history) {
      const row = $('job-history-rows').insertRow();
      const salary = record.salary == null ? '—' : Number(record.salary).toLocaleString('en-PH', {
        minimumFractionDigits: 2, maximumFractionDigits: 2
      });
      for (const value of [
        record.effdate,
        record.jobdesc || record.jobcode,
        record.deptname || record.deptcode || 'Unassigned',
        salary
      ]) row.insertCell().textContent = value;
      row.insertCell().textContent = record.is_deleted ? 'Deleted' : 'Active';
      const actions = row.insertCell();
      if (record.is_deleted) {
        if (rights().can_delete) addAction(actions, 'Restore', () => restore(record));
      } else {
        if (rights().can_edit) addAction(actions, 'Edit', () => openEditor(record));
        if (rights().can_delete) addAction(actions, 'Delete', () => remove(record));
      }
      if (!actions.childElementCount) actions.textContent = '—';
    }
  }
  async function load(includeOptions = false) {
    if (!selected || !inHr()) return false;
    const current = generation;
    const request = ++requestSequence;
    ready = false;
    $('job-history-add').disabled = true;
    rowMessage('Loading job history...');
    try {
      const responses = await Promise.all([
        apiRequest(baseUrl() + '?' + new URLSearchParams({ status: $('job-history-status').value })),
        ...(includeOptions ? [apiRequest('/api/jobs'), apiRequest('/api/departments')] : [])
      ]);
      if (!selected || current !== generation || request !== requestSequence || !inHr()) return false;
      if (includeOptions) {
        options('job-history-job', responses[1].jobs, 'jobcode', 'jobdesc');
        options('job-history-department', responses[2].departments, 'deptcode', 'deptname');
      }
      render(responses[0].history);
      ready = true;
      $('job-history-add').disabled = false;
      return true;
    } catch (error) {
      if (!selected || current !== generation || request !== requestSequence || !inHr()) return false;
      if (handleAccessDenied(error)) return false;
      rowMessage('Unable to load job history.');
      message(error.message, 'error');
      return false;
    }
  }
  async function open(employee) {
    if (busy || !inHr() || !employee || employee.is_deleted || employee.status === 'deleted') return;
    close();
    selected = employee;
    $('job-history-employee').textContent =
      employee.empno + ' — ' + [employee.firstname, employee.lastname].filter(Boolean).join(' ');
    $('job-history-add').classList.toggle('hidden', !rights().can_create);
    panel.classList.remove('hidden');
    panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    await load(true);
  }
  function eventKey(record) {
    return '/' + encodeURIComponent(record.jobcode) + '/' + encodeURIComponent(record.effdate);
  }
  async function save(event) {
    event.preventDefault();
    if (!selected || !inHr() || busy || !ready || !(editing ? rights().can_edit : rights().can_create)) return;
    const current = generation;
    const update = Boolean(editing);
    const endpoint = baseUrl() + (editing ? eventKey(editing) : '');
    const payload = {
      jobcode: $('job-history-job').value,
      deptcode: $('job-history-department').value,
      effdate: $('job-history-effective-date').value,
      salary: $('job-history-salary').value
    };
    busy = true;
    $('job-history-save').disabled = true;
    $('job-history-cancel').disabled = true;
    message('');
    try {
      await apiRequest(endpoint, { method: update ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      if (current === generation && selected && inHr()) {
        hideEditor();
        if (await load(true)) message(update ? 'Assignment updated.' : 'Assignment added.', 'success');
      }
      document.dispatchEvent(new CustomEvent('cyberhub:job-history-changed'));
    } catch (error) {
      if (current === generation && selected && inHr() && !handleAccessDenied(error)) message(error.message, 'error');
    } finally {
      busy = false;
      $('job-history-save').disabled = false;
      $('job-history-cancel').disabled = false;
    }
  }
  async function remove(record) {
    if (!selected || !inHr() || busy || !ready || !rights().can_delete || record.is_deleted) return;
    if (!window.confirm('Move the job history assignment effective ' + record.effdate + ' to Deleted? It can be restored later.')) return;
    const current = generation;
    busy = true;
    message('');
    try {
      await apiRequest(baseUrl() + eventKey(record), { method: 'DELETE' });
      if (current === generation && selected && inHr()) {
        hideEditor();
        if (await load(true)) message('Assignment moved to Deleted.', 'success');
      }
      document.dispatchEvent(new CustomEvent('cyberhub:job-history-changed'));
    } catch (error) {
      if (current === generation && selected && inHr() && !handleAccessDenied(error)) message(error.message, 'error');
    } finally { busy = false; }
  }
  async function restore(record) {
    if (!selected || !inHr() || busy || !ready || !rights().can_delete || !record.is_deleted) return;
    if (!window.confirm('Restore the job history assignment effective ' + record.effdate + '?')) return;
    const current = generation;
    busy = true;
    message('');
    try {
      await apiRequest(baseUrl() + eventKey(record) + '/restore', { method: 'PATCH' });
      if (current === generation && selected && inHr()) {
        hideEditor();
        if (await load(true)) message('Assignment restored.', 'success');
      }
      document.dispatchEvent(new CustomEvent('cyberhub:job-history-changed'));
    } catch (error) {
      if (current === generation && selected && inHr() && !handleAccessDenied(error)) message(error.message, 'error');
    } finally { busy = false; }
  }
  const statusFilter = $('job-history-status');
  statusFilter.querySelector('option[value="deleted"]').hidden = !rights().can_delete;
  statusFilter.addEventListener('change', () => {
    if (busy || !selected) return;
    hideEditor();
    message('');
    load(false);
  });
  $('job-history-add').addEventListener('click', () => openEditor());
  $('job-history-refresh').addEventListener('click', () => {
    if (busy) return;
    hideEditor();
    message('');
    load(true);
  });
  $('job-history-close').addEventListener('click', close);
  $('job-history-cancel').addEventListener('click', () => { if (!busy) hideEditor(); });
  $('job-history-editor').addEventListener('submit', save);
  document.addEventListener('cyberhub:job-history-open', event => open(event.detail));
  document.addEventListener('cyberhub:employee-status-changed', event => {
    if (selected?.empno === event.detail?.empno) close();
  });
  document.addEventListener('cyberhub:job-history-restricted', () => { if (selected) close(); });
  const observer = new MutationObserver(() => { if (!panel.classList.contains('hidden') && !inHr()) close(); });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
})();
