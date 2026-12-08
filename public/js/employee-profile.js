(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  if (!view || !title || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'employee-profile-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading employee-profile-heading">
      <div>
        <h3>Employee Profile</h3>
        <p id="employee-profile-name" class="muted"></p>
      </div>
      <span id="employee-profile-status" class="status hidden"></span>
      <button type="button" class="btn btn-primary hidden" id="employee-profile-manage">Manage Job History</button>
      <button type="button" class="btn btn-outline" id="employee-profile-refresh">Refresh</button>
      <button type="button" class="btn btn-outline" id="employee-profile-close">Close</button>
    </div>
    <div class="message" id="employee-profile-message" role="status"></div>
    <div id="employee-profile-content" class="hidden">
      <h4 class="employee-profile-subheading">Employee information</h4>
      <dl class="employee-profile-details" id="employee-profile-details"></dl>
      <h4 class="employee-profile-subheading">Job Timeline</h4>
      <p id="employee-profile-timeline-note" class="muted"></p>
      <ol id="employee-profile-timeline" class="employee-timeline hidden" aria-label="Job history, newest first"></ol>
    </div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const inHr = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Human Resources' && getModulePermission('Human Resources').can_view;
  const message = (text, type = '') => showMessage($('employee-profile-message'), text, type);
  const eventLabels = {
    initial_assignment: 'Initial assignment',
    job_department_change: 'Job and department change',
    transfer: 'Department transfer',
    job_change: 'Job change',
    salary_adjustment: 'Salary adjustment',
    assignment: 'Assignment recorded'
  };
  const statusLabels = {
    historical: 'Past assignment', scheduled: 'Scheduled', current: 'Current assignment',
    last_assignment: 'Last assignment', after_separation: 'After separation'
  };
  let selected = null;
  let profile = null;
  let requestSequence = 0;

  function clearContent() {
    profile = null;
    $('employee-profile-content').classList.add('hidden');
    $('employee-profile-details').replaceChildren();
    $('employee-profile-timeline').replaceChildren();
    $('employee-profile-timeline').classList.add('hidden');
    $('employee-profile-timeline-note').textContent = '';
    $('employee-profile-manage').classList.add('hidden');
    $('employee-profile-status').classList.add('hidden');
  }
  function close() {
    requestSequence++;
    selected = null;
    clearContent();
    $('employee-profile-name').textContent = '';
    message('');
    panel.classList.add('hidden');
  }
  function appendField(label, value) {
    const field = document.createElement('div');
    field.className = 'employee-profile-field';
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value ?? '—';
    field.append(term, detail);
    $('employee-profile-details').append(field);
  }
  function codeAndName(code, name) {
    return code && name ? code + ' — ' + name : name || code || 'Unassigned';
  }
  function appendTimeline(record) {
    const item = document.createElement('li');
    item.className = 'employee-timeline-item';
    if (Object.prototype.hasOwnProperty.call(statusLabels, record.timeline_status)) {
      item.classList.add(record.timeline_status);
    }
    const date = document.createElement('time');
    date.dateTime = record.effdate;
    date.className = 'muted';
    date.textContent = record.effdate;
    const summary = document.createElement('div');
    summary.className = 'employee-timeline-summary';
    const heading = document.createElement('strong');
    heading.textContent = eventLabels[record.event_type] || 'Assignment';
    const status = document.createElement('span');
    status.className = 'status ' + (
      ['current', 'last_assignment'].includes(record.timeline_status) ? 'active' :
        record.timeline_status === 'scheduled' ? 'pending' :
          record.timeline_status === 'after_separation' ? 'blocked' : ''
    );
    status.textContent = statusLabels[record.timeline_status] || 'Assignment';
    summary.append(heading, status);
    const values = document.createElement('div');
    values.className = 'employee-timeline-values';
    const salary = record.salary == null ? '—' : Number(record.salary).toLocaleString('en-PH', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
    for (const value of [
      'Job: ' + codeAndName(record.jobcode, record.jobdesc),
      'Department: ' + codeAndName(record.deptcode, record.deptname),
      'Salary: ' + salary
    ]) {
      const detail = document.createElement('span');
      detail.textContent = value;
      values.append(detail);
    }
    item.append(date, summary, values);
    $('employee-profile-timeline').append(item);
  }
  function render(data) {
    profile = data.employee;
    const name = [profile.firstname, profile.lastname].filter(Boolean).join(' ') || 'Unnamed employee';
    $('employee-profile-name').textContent = profile.empno + ' — ' + name;
    const status = $('employee-profile-status');
    status.textContent = profile.status === 'separated' ? 'Separated' : 'Active';
    status.className = 'status ' + (profile.status === 'separated' ? 'blocked' : 'active');
    $('employee-profile-details').replaceChildren();
    for (const [label, value] of [
      ['Employee number', profile.empno], ['First name', profile.firstname], ['Last name', profile.lastname],
      ['Gender', profile.gender === 'M' ? 'Male' : profile.gender === 'F' ? 'Female' : 'Not specified'],
      ['Birth date', profile.birthdate], ['Hire date', profile.hiredate], ['Separation date', profile.sepdate],
      [profile.status === 'separated' ? 'Last job' : 'Current job', codeAndName(profile.jobcode, profile.jobdesc)],
      [profile.status === 'separated' ? 'Last department' : 'Current department', codeAndName(profile.deptcode, profile.deptname)]
    ]) appendField(label, value);
    const timeline = $('employee-profile-timeline');
    timeline.replaceChildren();
    const canView = data.can_view_job_history === true;
    if (!canView) {
      $('employee-profile-timeline-note').textContent = 'Job history and salary information are restricted.';
      timeline.classList.add('hidden');
      document.dispatchEvent(new CustomEvent('cyberhub:job-history-restricted'));
    } else if (!Array.isArray(data.job_history) || !data.job_history.length) {
      $('employee-profile-timeline-note').textContent = 'No job history has been recorded.';
      timeline.classList.add('hidden');
    } else {
      $('employee-profile-timeline-note').textContent = 'Effective-dated assignments, newest first.';
      data.job_history.forEach(appendTimeline);
      timeline.classList.remove('hidden');
    }
    const rights = getModulePermission('Human Resources');
    const hasLocalRight = rights.can_view_job_history === true;
    $('employee-profile-manage').textContent = rights.can_create || rights.can_edit || rights.can_delete
      ? 'Manage Job History' : 'View Job History';
    $('employee-profile-manage').classList.toggle('hidden', !canView || !hasLocalRight);
    $('employee-profile-content').classList.remove('hidden');
  }
  async function load() {
    if (!selected || !inHr()) return;
    const request = ++requestSequence;
    clearContent();
    message('Loading employee profile...');
    try {
      const data = await apiRequest('/api/employees/' + encodeURIComponent(selected) + '/profile');
      if (request !== requestSequence || !selected || !inHr()) return;
      render(data);
      message('');
    } catch (error) {
      if (request === requestSequence && selected && inHr()) message(error.message, 'error');
    }
  }
  function open(employee) {
    if (!inHr() || !employee || employee.is_deleted || employee.status === 'deleted') return;
    close();
    selected = employee.empno;
    panel.classList.remove('hidden');
    panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    load();
  }
  $('employee-profile-close').addEventListener('click', close);
  $('employee-profile-refresh').addEventListener('click', load);
  $('employee-profile-manage').addEventListener('click', () => {
    if (!profile || !inHr() || $('employee-profile-manage').classList.contains('hidden')) return;
    document.dispatchEvent(new CustomEvent('cyberhub:job-history-open', { detail: profile }));
  });
  document.addEventListener('cyberhub:employee-profile-open', event => open(event.detail));
  // A denied history request invalidates any salary-bearing profile already on screen.
  document.addEventListener('cyberhub:job-history-access-denied', () => { if (selected && inHr()) load(); });
  document.addEventListener('cyberhub:job-history-changed', () => { if (selected && inHr()) load(); });
  document.addEventListener('cyberhub:employee-profile-changed', event => {
    if (selected === event.detail?.empno && inHr()) load();
  });
  document.addEventListener('cyberhub:employee-status-changed', event => {
    if (selected === event.detail?.empno && inHr()) {
      if (event.detail.action === 'delete') close();
      else load();
    }
  });
  const observer = new MutationObserver(() => { if (selected && !inHr()) close(); });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
})();
