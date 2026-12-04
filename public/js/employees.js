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
    <div class="table-wrapper">
      <table>
        <thead>
          <tr><th>Employee no.</th><th>Name</th><th>Gender</th><th>Department</th><th>Job</th><th>Hire date</th><th>Separation date</th><th>Status</th></tr>
        </thead>
        <tbody id="employee-rows"></tbody>
      </table>
    </div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  let visible = false;
  let requestSequence = 0;
  let filterSequence = 0;

  function rowMessage(text) {
    const row = $('employee-rows').insertRow();
    const cell = row.insertCell();
    cell.colSpan = 8;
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
      status.textContent = employee.status === 'active' ? 'Active' : 'Separated';
      row.insertCell().append(status);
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
      if (!visible || request !== requestSequence) return;
      renderEmployees(data.employees);
    } catch (error) {
      if (!visible || request !== requestSequence) return;
      $('employee-rows').replaceChildren();
      rowMessage('Unable to load employees.');
      showMessage($('employee-message'), error.message, 'error');
    }
  }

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
    if (active && !visible) {
      visible = true;
      showMessage($('employee-message'), '');
      loadFilters();
      loadEmployees();
    } else if (!active && visible) {
      visible = false;
      requestSequence++;
      filterSequence++;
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
