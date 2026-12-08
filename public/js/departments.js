(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  const placeholder = view?.querySelector('.module-placeholder')?.closest('.panel');
  if (!view || !title || !placeholder || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'department-list-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Departments</h3><p class="muted">Manage human resources departments.</p></div>
      <button type="button" class="btn btn-primary hidden" id="department-add">Add Department</button>
    </div>
    <div id="department-message" class="message" role="status"></div>
    <form id="department-search-form" class="form-grid">
      <div class="form-field"><label for="department-search">Search departments</label>
      <input id="department-search" type="search" maxlength="20" placeholder="Department code or name"></div>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Search</button>
      <button class="btn btn-outline" id="department-reset" type="button">Reset</button></div>
    </form>
    <form id="department-editor" class="form-grid hidden">
      <div class="form-field"><label for="department-code">Department code</label>
      <input id="department-code" required maxlength="3" pattern="[A-Za-z0-9]{1,3}" autocomplete="off"></div>
      <div class="form-field"><label for="department-name">Department name</label>
      <input id="department-name" required maxlength="20" autocomplete="off"></div>
      <div class="form-actions"><button class="btn btn-primary" type="submit" id="department-save">Save Department</button>
      <button class="btn btn-outline" id="department-cancel" type="button">Cancel</button></div>
    </form>
    <div class="table-wrapper">
      <table><thead><tr><th>Code</th><th>Name</th><th>Actions</th></tr></thead>
      <tbody id="department-rows"></tbody></table>
    </div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const rights = () => getModulePermission('Human Resources');
  const message = (text, type = '') => showMessage($('department-message'), text, type);
  let visible = false;
  let editing = null;
  let version = 0;
  let busy = false;

  function rowMessage(text) {
    const row = $('department-rows').insertRow();
    const cell = row.insertCell();
    cell.colSpan = 3;
    cell.textContent = text;
  }
  function hideEditor() {
    editing = null;
    $('department-editor').reset();
    $('department-code').readOnly = false;
    $('department-editor').classList.add('hidden');
  }
  function openEditor(record = null) {
    if (busy || !(record ? rights().can_edit : rights().can_create)) return;
    editing = record?.deptcode ?? null;
    $('department-code').value = editing ?? '';
    $('department-code').readOnly = Boolean(editing);
    $('department-name').value = record?.deptname ?? '';
    $('department-editor').classList.remove('hidden');
    $(editing ? 'department-name' : 'department-code').focus();
  }
  async function load() {
    const request = ++version;
    $('department-rows').replaceChildren();
    rowMessage('Loading departments...');
    try {
      const query = new URLSearchParams({ search: $('department-search').value.trim() });
      const { departments } = await apiRequest('/api/departments?' + query);
      if (request !== version || !visible) return false;
      $('department-rows').replaceChildren();
      if (!departments.length) rowMessage('No departments found.');
      for (const record of departments) {
        const row = $('department-rows').insertRow();
        row.insertCell().textContent = record.deptcode;
        row.insertCell().textContent = record.deptname ?? '';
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
      $('department-rows').replaceChildren();
      rowMessage('Unable to load departments.');
      message(error.message, 'error');
      return false;
    }
  }
  async function remove(record) {
    if (busy || !rights().can_delete || !confirm('Delete department ' + record.deptcode + '? This cannot be undone.')) return;
    busy = true;
    try {
      await apiRequest('/api/departments/' + encodeURIComponent(record.deptcode), { method: 'DELETE' });
      if (visible && await load()) message('Department deleted.', 'success');
    } catch (error) { if (visible) message(error.message, 'error'); }
    finally { busy = false; }
  }
  $('department-add').addEventListener('click', () => openEditor());
  $('department-cancel').addEventListener('click', hideEditor);
  $('department-search-form').addEventListener('submit', event => {
    event.preventDefault(); message(''); load();
  });
  $('department-reset').addEventListener('click', () => {
    $('department-search-form').reset(); message(''); load();
  });
  $('department-editor').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !(editing ? rights().can_edit : rights().can_create)) return;
    busy = true;
    $('department-save').disabled = true;
    const code = editing;
    try {
      await apiRequest(code ? '/api/departments/' + encodeURIComponent(code) : '/api/departments', {
        method: code ? 'PUT' : 'POST',
        body: JSON.stringify({
          deptcode: code || $('department-code').value.trim().toUpperCase(),
          deptname: $('department-name').value.trim()
        })
      });
      if (visible) {
        hideEditor();
        if (await load()) message(code ? 'Department updated.' : 'Department created.', 'success');
      }
    } catch (error) { if (visible) message(error.message, 'error'); }
    finally { busy = false; $('department-save').disabled = false; }
  });

  function update() {
    const active = !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
      title.textContent.trim() === 'Human Resources' && rights().can_view;
    panel.classList.toggle('hidden', !active);
    if (active) placeholder.classList.add('hidden');
    else if (visible && !['Customer', 'Product'].includes(title.textContent.trim())) {
      placeholder.classList.remove('hidden');
    }
    $('department-add').classList.toggle('hidden', !rights().can_create);
    if (active && !visible) {
      visible = true;
      message('');
      load();
    } else if (!active && visible) {
      visible = false;
      version++;
      $('department-rows').replaceChildren();
      $('department-search-form').reset();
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
