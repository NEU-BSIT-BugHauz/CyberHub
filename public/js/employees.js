(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  if (!view || !title || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'employee-list-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div>
        <h3>Employee Records</h3>
        <p class="muted">Search and filter employee information and current assignments.</p>
      </div>
      <span class="muted" id="employee-count" aria-live="polite"></span>
      <button type="button" class="btn btn-primary hidden" id="employee-add">Add Employee</button>
    </div>
    <div class="message" id="employee-message" role="status"></div>
    <form id="employee-search-form" class="form-grid">
      <div class="form-field">
        <label for="employee-search">Search employees</label>
        <input type="search" id="employee-search" maxlength="100" placeholder="Employee number or name" autocomplete="off">
      </div>
      <div class="form-field">
        <label for="employee-department">Department</label>
        <select id="employee-department"><option value="">All departments</option></select>
      </div>
      <div class="form-field">
        <label for="employee-job">Job</label>
        <select id="employee-job"><option value="">All jobs</option></select>
      </div>
      <div class="form-field">
        <label for="employee-status">Employment status</label>
        <select id="employee-status">
          <option value="">All employment statuses</option>
          <option value="active">Active</option>
          <option value="separated">Separated</option>
          <option value="deleted" id="employee-deleted-option" hidden disabled>Deleted</option>
        </select>
      </div>
      <div class="form-field">
        <label for="employee-gender">Gender</label>
        <select id="employee-gender">
          <option value="">All genders</option>
          <option value="M">Male</option>
          <option value="F">Female</option>
        </select>
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" type="submit">Search</button>
        <button class="btn btn-outline" id="employee-reset" type="button">Reset / Refresh</button>
      </div>
    </form>
    <form id="employee-editor" class="form-grid hidden">
      <div class="form-field">
        <label for="employee-number">Employee number</label>
        <input id="employee-number" required maxlength="5" minlength="5" pattern="[A-Za-z0-9]{5}" autocomplete="off" placeholder="EMP01">
      </div>
      <div class="form-field">
        <label for="employee-firstname">First name</label>
        <input id="employee-firstname" required maxlength="15" autocomplete="given-name">
      </div>
      <div class="form-field">
        <label for="employee-lastname">Last name</label>
        <input id="employee-lastname" required maxlength="15" autocomplete="family-name">
      </div>
      <div class="form-field">
        <label for="employee-edit-gender">Gender</label>
        <select id="employee-edit-gender"><option value="">Not specified</option><option value="M">Male</option><option value="F">Female</option></select>
      </div>
      <div class="form-field">
        <label for="employee-birthdate">Birth date</label>
        <input id="employee-birthdate" type="date">
      </div>
      <div class="form-field">
        <label for="employee-hiredate">Hire date</label>
        <input id="employee-hiredate" type="date">
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" id="employee-save" type="submit">Save Employee</button>
        <button class="btn btn-outline" id="employee-cancel" type="button">Cancel</button>
      </div>
    </form>
    <form id="employee-separation-editor" class="form-grid hidden">
      <div class="form-field">
        <label for="employee-separation-date">Separation date</label>
        <input id="employee-separation-date" type="date" required>
        <p class="muted" id="employee-separation-label"></p>
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" type="submit" id="employee-separation-save">Save Separation Date</button>
        <button class="btn btn-outline hidden" type="button" id="employee-separation-clear">Clear Separation Date</button>
        <button class="btn btn-outline" type="button" id="employee-separation-cancel">Cancel</button>
      </div>
    </form>
    <div class="table-wrapper">
      <table>
        <thead>
          <tr><th>Employee no.</th><th>Name</th><th>Gender</th><th>Department</th><th>Job</th><th>Hire date</th><th>Separation date</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody id="employee-rows"></tbody>
      </table>
    </div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  let visible = false;
  let requestSequence = 0;
  let filterSequence = 0;
  let editorSequence = 0;
  let editingNumber = null;
  let saving = false;
  let statusSaving = false;
  let lifecycleSequence = 0;
  let separationRecord = null;

  const rights = () => getModulePermission('Human Resources');

  function closeEditor() {
    editorSequence++;
    editingNumber = null;
    $('employee-editor').reset();
    $('employee-editor').classList.add('hidden');
    $('employee-number').readOnly = false;
  }

  function fillEditor(employee = null) {
    editingNumber = employee?.empno ?? null;
    $('employee-editor').reset();
    $('employee-number').value = editingNumber ?? '';
    $('employee-number').readOnly = Boolean(editingNumber);
    $('employee-firstname').value = employee?.firstname ?? '';
    $('employee-lastname').value = employee?.lastname ?? '';
    $('employee-edit-gender').value = employee?.gender ?? '';
    $('employee-birthdate').value = employee?.birthdate ?? '';
    $('employee-hiredate').value = employee?.hiredate ?? '';
    $('employee-birthdate').max = new Date().toISOString().slice(0, 10);
    $('employee-editor').classList.remove('hidden');
    $(editingNumber ? 'employee-firstname' : 'employee-number').focus();
  }

  async function openEditor(empno = null) {
    if (!visible || saving || statusSaving || !(empno ? rights().can_edit : rights().can_create)) return;
    closeSeparationEditor();
    closeEditor();
    showMessage($('employee-message'), '');
    const request = editorSequence;
    if (!empno) return fillEditor();
    try {
      const data = await apiRequest('/api/employees/' + encodeURIComponent(empno) + '/edit');
      if (visible && request === editorSequence) fillEditor(data.employee);
    } catch (error) {
      if (visible && request === editorSequence) showMessage($('employee-message'), error.message, 'error');
    }
  }


  function closeSeparationEditor() {
    separationRecord = null;
    $('employee-separation-editor').reset();
    $('employee-separation-editor').classList.add('hidden');
    $('employee-separation-clear').classList.add('hidden');
  }

  function openSeparationEditor(employee) {
    if (!visible || saving || statusSaving || !rights().can_edit || employee.empno === currentUser?.empno) return;
    closeEditor();
    closeSeparationEditor();
    separationRecord = employee;
    const date = $('employee-separation-date');
    date.min = employee.hiredate || '';
    date.max = new Date().toISOString().slice(0, 10);
    date.value = employee.sepdate || '';
    $('employee-separation-label').textContent =
      'Employee ' + employee.empno + ' — setting this date ends employee login access immediately.';
    $('employee-separation-clear').classList.toggle('hidden', !employee.sepdate);
    $('employee-separation-editor').classList.remove('hidden');
    date.focus();
  }

  async function changeStatus(employee, action, sepdate = null) {
    if (!visible || saving || statusSaving ||
        !(action === 'separation' ? rights().can_edit : rights().can_delete)) return;
    if (action !== 'restore' && employee.empno === currentUser?.empno) return;
    const prompt = action === 'delete'
      ? 'Soft-delete employee ' + employee.empno + '? Their login access will end, but their records will be preserved.'
      : action === 'restore'
        ? 'Restore employee ' + employee.empno + '? Their existing separation date and account status will be preserved.'
        : sepdate === null
          ? 'Clear separation date for ' + employee.empno + '? An otherwise active user account may regain login access.'
          : 'Set separation date for ' + employee.empno + ' and end their login access?';
    if (!window.confirm(prompt)) return;
    statusSaving = true;
    const buttons = Array.from($('employee-separation-editor').querySelectorAll('button'));
    buttons.forEach(button => { button.disabled = true; });
    showMessage($('employee-message'), '');
    const request = ++lifecycleSequence;
    const endpoint = '/api/employees/' + encodeURIComponent(employee.empno);
    try {
      await apiRequest(action === 'delete' ? endpoint : endpoint + '/' + action, {
        method: action === 'delete' ? 'DELETE' : 'PATCH',
        ...(action === 'separation' ? { body: JSON.stringify({ sepdate }) } : {})
      });
      if (visible && request === lifecycleSequence) {
        document.dispatchEvent(new CustomEvent('cyberhub:employee-status-changed', {
          detail: { empno: employee.empno, action }
        }));
        closeEditor();
        closeSeparationEditor();
        if (await loadEmployees()) {
          showMessage($('employee-message'),
            action === 'delete' ? 'Employee soft-deleted.' :
              action === 'restore' ? 'Employee restored.' :
                sepdate === null ? 'Separation date cleared.' : 'Separation date saved.',
            'success');
        }
      }
    } catch (error) {
      if (visible && request === lifecycleSequence) showMessage($('employee-message'), error.message, 'error');
    } finally {
      statusSaving = false;
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  function addAction(cell, label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-outline';
    button.textContent = label;
    button.addEventListener('click', action);
    cell.append(button, ' ');
  }

  function rowMessage(text) {
    const row = $('employee-rows').insertRow();
    const cell = row.insertCell();
    cell.colSpan = 9;
    cell.textContent = text;
  }

  function setOptions(select, rows, codeKey, labelKey) {
    const selected = select.value;
    // Retain the original "All" option, and add names via textContent.
    select.replaceChildren(select.options[0]);
    for (const record of rows) {
      const option = document.createElement('option');
      option.value = record[codeKey];
      option.textContent = record[codeKey] + (record[labelKey] ? ' — ' + record[labelKey] : '');
      select.append(option);
    }
    if (Array.from(select.options).some(option => option.value === selected)) select.value = selected;
  }

  async function loadFilters() {
    const request = ++filterSequence;
    try {
      const [departmentData, jobData] = await Promise.all([
        apiRequest('/api/departments'), apiRequest('/api/jobs')
      ]);
      if (!visible || request !== filterSequence) return;
      setOptions($('employee-department'), departmentData.departments, 'deptcode', 'deptname');
      setOptions($('employee-job'), jobData.jobs, 'jobcode', 'jobdesc');
    } catch (error) {
      if (visible && request === filterSequence) {
        showMessage($('employee-message'), 'Unable to load filters: ' + error.message, 'error');
      }
    }
  }

  function renderEmployees(employees) {
    $('employee-rows').replaceChildren();
    $('employee-count').textContent = employees.length + (employees.length === 1 ? ' employee' : ' employees');
    if (!employees.length) return rowMessage('No employees found.');
    for (const employee of employees) {
      const row = $('employee-rows').insertRow();
      const values = [
        employee.empno,
        [employee.firstname, employee.lastname].filter(Boolean).join(' ') || '—',
        employee.gender === 'M' ? 'Male' : employee.gender === 'F' ? 'Female' : '—',
        employee.deptname || employee.deptcode || 'Unassigned',
        employee.jobdesc || employee.jobcode || 'Unassigned',
        employee.hiredate || '—',
        employee.sepdate || '—'
      ];
      for (const value of values) row.insertCell().textContent = value;
      const status = document.createElement('span');
      status.className = 'status ' + (employee.status === 'active' ? 'active' : 'blocked');
      status.textContent = employee.status === 'deleted' ? 'Deleted' : employee.status === 'active' ? 'Active' : 'Separated';
      row.insertCell().append(status);
      const actions = row.insertCell();
      const self = employee.empno === currentUser?.empno;
      if (employee.is_deleted || employee.status === 'deleted') {
        if (rights().can_delete) addAction(actions, 'Restore', () => changeStatus(employee, 'restore'));
      } else {
        addAction(actions, 'View Profile', () => {
          document.dispatchEvent(new CustomEvent('cyberhub:employee-profile-open', { detail: employee }));
        });
        if (rights().can_edit) {
          addAction(actions, 'Edit', () => openEditor(employee.empno));
          if (!self) addAction(actions, 'Separation Date', () => openSeparationEditor(employee));
        }
        if (rights().can_delete && !self) addAction(actions, 'Delete', () => changeStatus(employee, 'delete'));
        if (rights().can_view && rights().can_view_job_history) addAction(actions, 'Job History', () => {
          document.dispatchEvent(new CustomEvent('cyberhub:job-history-open', { detail: employee }));
        });
      }
      if (!actions.childElementCount) actions.textContent = '—';
    }
  }

  async function loadEmployees() {
    const request = ++requestSequence;
    $('employee-rows').replaceChildren();
    $('employee-count').textContent = '';
    rowMessage('Loading employees...');
    try {
      const params = new URLSearchParams({
        search: $('employee-search').value.trim(),
        department: $('employee-department').value,
        job: $('employee-job').value,
        status: $('employee-status').value,
        gender: $('employee-gender').value
      });
      const data = await apiRequest('/api/employees?' + params);
      if (!visible || request !== requestSequence) return false;
      renderEmployees(data.employees);
      return true;
    } catch (error) {
      if (!visible || request !== requestSequence) return;
      $('employee-rows').replaceChildren();
      rowMessage('Unable to load employees.');
      showMessage($('employee-message'), error.message, 'error');
      return false;
    }
  }

  $('employee-add').addEventListener('click', () => openEditor());
  $('employee-cancel').addEventListener('click', () => { if (!saving) closeEditor(); });
  $('employee-editor').addEventListener('submit', async event => {
    event.preventDefault();
    if (!visible || saving || statusSaving || !(editingNumber ? rights().can_edit : rights().can_create)) return;
    saving = true;
    $('employee-save').disabled = true;
    $('employee-cancel').disabled = true;
    const code = editingNumber;
    const request = editorSequence;
    const payload = {
      empno: code || $('employee-number').value.trim().toUpperCase(),
      firstname: $('employee-firstname').value.trim(),
      lastname: $('employee-lastname').value.trim(),
      gender: $('employee-edit-gender').value || null,
      birthdate: $('employee-birthdate').value || null,
      hiredate: $('employee-hiredate').value || null
    };
    try {
      await apiRequest(code ? '/api/employees/' + encodeURIComponent(code) : '/api/employees', {
        method: code ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      if (visible && request === editorSequence) {
        if (code) document.dispatchEvent(new CustomEvent('cyberhub:employee-profile-changed', {
          detail: { empno: code }
        }));
        closeEditor();
        if (!code) $('employee-search-form').reset();
        if (await loadEmployees()) {
          showMessage($('employee-message'), code ? 'Employee updated.' : 'Employee created.', 'success');
        }
      }
    } catch (error) {
      if (visible && request === editorSequence) showMessage($('employee-message'), error.message, 'error');
    } finally {
      saving = false;
      $('employee-save').disabled = false;
      $('employee-cancel').disabled = false;
    }
  });

  $('employee-separation-cancel').addEventListener('click', () => { if (!statusSaving) closeSeparationEditor(); });
  $('employee-separation-clear').addEventListener('click', () => {
    if (separationRecord) changeStatus(separationRecord, 'separation', null);
  });
  $('employee-separation-editor').addEventListener('submit', event => {
    event.preventDefault();
    if (separationRecord) changeStatus(separationRecord, 'separation', $('employee-separation-date').value);
  });

  document.addEventListener('cyberhub:job-history-changed', () => {
    if (visible) loadEmployees();
  });
  $('employee-search-form').addEventListener('submit', event => {
    event.preventDefault();
    showMessage($('employee-message'), '');
    loadEmployees();
  });
  $('employee-reset').addEventListener('click', () => {
    $('employee-search-form').reset();
    showMessage($('employee-message'), '');
    loadFilters();
    loadEmployees();
  });

  function update() {
    const active = !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
      title.textContent.trim() === 'Human Resources' && getModulePermission('Human Resources').can_view;
    panel.classList.toggle('hidden', !active);
    $('employee-add').classList.toggle('hidden', !rights().can_create);
    $('employee-deleted-option').disabled = !rights().can_delete;
    $('employee-deleted-option').hidden = !rights().can_delete;
    if (!rights().can_delete && $('employee-status').value === 'deleted') $('employee-status').value = '';
    if (active && !visible) {
      visible = true;
      showMessage($('employee-message'), '');
      loadFilters();
      loadEmployees();
    } else if (!active && visible) {
      visible = false;
      requestSequence++;
      filterSequence++;
      lifecycleSequence++;
      closeEditor();
      closeSeparationEditor();
      $('employee-rows').replaceChildren();
      $('employee-count').textContent = '';
      $('employee-search-form').reset();
      setOptions($('employee-department'), [], 'deptcode', 'deptname');
      setOptions($('employee-job'), [], 'jobcode', 'jobdesc');
      showMessage($('employee-message'), '');
    }
  }
  const observer = new MutationObserver(update);
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
  update();
})();
