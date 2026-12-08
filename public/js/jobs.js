(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  if (!view || !title || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'job-list-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Jobs</h3><p class="muted">Manage job titles and descriptions.</p></div>
      <button type="button" class="btn btn-primary hidden" id="job-add">Add Job</button>
    </div>
    <div id="job-message" class="message" role="status"></div>
    <form id="job-search-form" class="form-grid">
      <div class="form-field"><label for="job-search">Search jobs</label>
      <input id="job-search" type="search" maxlength="20" placeholder="Job code or description"></div>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Search</button>
      <button class="btn btn-outline" id="job-reset" type="button">Reset</button></div>
    </form>
    <form id="job-editor" class="form-grid hidden">
      <div class="form-field"><label for="job-code">Job code</label>
      <input id="job-code" required maxlength="4" pattern="[A-Za-z0-9]{1,4}" autocomplete="off"></div>
      <div class="form-field"><label for="job-name">Job description</label>
      <input id="job-name" required maxlength="20" autocomplete="off"></div>
      <div class="form-actions"><button class="btn btn-primary" type="submit" id="job-save">Save Job</button>
      <button class="btn btn-outline" id="job-cancel" type="button">Cancel</button></div>
    </form>
    <div class="table-wrapper">
      <table><thead><tr><th>Code</th><th>Description</th><th>Actions</th></tr></thead>
      <tbody id="job-rows"></tbody></table>
    </div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const rights = () => getModulePermission('Human Resources');
  const message = (text, type = '') => showMessage($('job-message'), text, type);
  let visible = false;
  let editing = null;
  let version = 0;
  let busy = false;

  function rowMessage(text) {
    const row = $('job-rows').insertRow();
    const cell = row.insertCell();
    cell.colSpan = 3;
    cell.textContent = text;
  }
  function hideEditor() {
    editing = null;
    $('job-editor').reset();
    $('job-code').readOnly = false;
    $('job-editor').classList.add('hidden');
  }
  function openEditor(record = null) {
    if (busy || !(record ? rights().can_edit : rights().can_create)) return;
    editing = record?.jobcode ?? null;
    $('job-code').value = editing ?? '';
    $('job-code').readOnly = Boolean(editing);
    $('job-name').value = record?.jobdesc ?? '';
    $('job-editor').classList.remove('hidden');
    $(editing ? 'job-name' : 'job-code').focus();
  }
  async function load() {
    const request = ++version;
    $('job-rows').replaceChildren();
    rowMessage('Loading jobs...');
    try {
      const query = new URLSearchParams({ search: $('job-search').value.trim() });
      const { jobs } = await apiRequest('/api/jobs?' + query);
      if (request !== version || !visible) return false;
      $('job-rows').replaceChildren();
      if (!jobs.length) rowMessage('No jobs found.');
      for (const record of jobs) {
        const row = $('job-rows').insertRow();
        row.insertCell().textContent = record.jobcode;
        row.insertCell().textContent = record.jobdesc ?? '';
        const actions = row.insertCell();
        for (const [allowed, label, handler] of [
          [rights().can_edit, 'Edit', () => openEditor(record)],
          [rights().can_delete, 'Delete', () => remove(record)]
        ]) {
          if (!allowed) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn btn-outline';
          button.textContent = label;
          button.addEventListener('click', handler);
          actions.append(button, ' ');
        }
        if (!actions.childElementCount) actions.textContent = '—';
      }
      return true;
    } catch (error) {
      if (request !== version || !visible) return false;
      $('job-rows').replaceChildren();
      rowMessage('Unable to load jobs.');
      message(error.message, 'error');
      return false;
    }
  }
  async function remove(record) {
    if (busy || !rights().can_delete || !confirm('Delete job ' + record.jobcode + '? This cannot be undone.')) return;
    busy = true;
    try {
      await apiRequest('/api/jobs/' + encodeURIComponent(record.jobcode), { method: 'DELETE' });
      if (visible && await load()) message('Job deleted.', 'success');
    } catch (error) { if (visible) message(error.message, 'error'); }
    finally { busy = false; }
  }
  $('job-add').addEventListener('click', () => openEditor());
  $('job-cancel').addEventListener('click', hideEditor);
  $('job-search-form').addEventListener('submit', event => {
    event.preventDefault(); message(''); load();
  });
  $('job-reset').addEventListener('click', () => {
    $('job-search-form').reset(); message(''); load();
  });
  $('job-editor').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !(editing ? rights().can_edit : rights().can_create)) return;
    busy = true;
    $('job-save').disabled = true;
    const code = editing;
    try {
      await apiRequest(code ? '/api/jobs/' + encodeURIComponent(code) : '/api/jobs', {
        method: code ? 'PUT' : 'POST',
        body: JSON.stringify({
          jobcode: code || $('job-code').value.trim().toUpperCase(),
          jobdesc: $('job-name').value.trim()
        })
      });
      if (visible) {
        hideEditor();
        if (await load()) message(code ? 'Job updated.' : 'Job created.', 'success');
      }
    } catch (error) { if (visible) message(error.message, 'error'); }
    finally { busy = false; $('job-save').disabled = false; }
  });

  function update() {
    const active = !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
      title.textContent.trim() === 'Human Resources' && rights().can_view;
    panel.classList.toggle('hidden', !active);
    $('job-add').classList.toggle('hidden', !rights().can_create);
    if (active && !visible) {
      visible = true;
      message('');
      load();
    } else if (!active && visible) {
      visible = false;
      version++;
      $('job-rows').replaceChildren();
      $('job-search-form').reset();
      hideEditor();
      message('');
    }
  }
  const observer = new MutationObserver(update);
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
  update();
})();
