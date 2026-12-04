(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  const placeholder = view?.querySelector('.module-placeholder')?.closest('.panel');
  if (!view || !title || !dashboard || !placeholder) return;

  const name = row => [row.firstname, row.lastname].filter(Boolean).join(' ');
  const assignment = (code, label) => [code, label].filter(Boolean).join(' — ') || 'Unassigned';
  const employees = [
    ['Employee No.', 'empno'], ['Name', name], ['Gender', row => row.gender === 'M' ? 'Male' : row.gender === 'F' ? 'Female' : '—'],
    ['Job', row => assignment(row.jobcode, row.jobdesc)], ['Department', row => assignment(row.deptcode, row.deptname)],
    ['Hire Date', 'hiredate'], ['Separation Date', 'sepdate'], ['Status', row => row.status === 'separated' ? 'Separated' : 'Active']
  ];
  const reports = {
    'product-master-list': {
      title: 'Product Master List', placeholder: 'Product code or description',
      columns: [['Product Code','prodcode'], ['Description','description'], ['Unit','unit'],
        ['Current Price','current_price'], ['Price Effective Date','price_effdate']]
    },
    'active-employees': { title: 'Active Employees', placeholder: 'Employee number or name', columns: employees },
    'all-employees': { title: 'All Employees', placeholder: 'Employee number or name', columns: employees },
    'employee-job-history': {
      title: 'Employee Job History', placeholder: 'Employee number or name', sensitive: true,
      columns: [['Employee No.','empno'], ['Name',name], ['Effective Date','effdate'],
        ['Job', row => assignment(row.jobcode,row.jobdesc)], ['Department',row => assignment(row.deptcode,row.deptname)], ['Salary','salary']]
    }
  };

  const panel = document.createElement('section');
  panel.id = 'reports-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Reports</h3><p class="muted">Generate a report, then print it or choose Save as PDF.</p></div>
      <button type="button" id="report-print" class="btn btn-outline" disabled>Print / Save as PDF</button>
    </div>
    <div id="report-message" class="message" role="status"></div>
    <form id="report-form" class="form-grid report-search-controls">
      <div class="form-field"><label for="report-type">Report</label><select id="report-type" required></select></div>
      <div class="form-field"><label for="report-search">Search (optional)</label>
        <input id="report-search" type="search" maxlength="150"></div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" id="report-generate">Generate Report</button>
        <button type="button" class="btn btn-outline" id="report-reset">Reset</button>
      </div>
    </form>
    <section id="report-result" class="hidden" aria-live="polite">
      <h3 id="report-result-title"></h3>
      <div class="report-metadata muted">
        <span id="report-generated"></span><span id="report-count"></span><span id="report-search-label"></span>
      </div>
      <div class="table-wrapper"><table><thead id="report-head"></thead><tbody id="report-rows"></tbody></table></div>
    </section>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const active = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Reports' && getModulePermission('Reports').can_view;
  const allowed = key => {
    if (!reports[key]?.sensitive) return Object.hasOwn(reports, key);
    const hr = getModulePermission('Human Resources');
    return hr.can_view && hr.can_view_job_history === true;
  };
  const message = (text, type = '') => showMessage($('report-message'), text, type);
  let visible = false;
  let sequence = 0;
  let rendered = null;
  let printing = false;

  function clear() {
    sequence++;
    rendered = null;
    $('report-result').classList.add('hidden');
    for (const id of ['report-result-title', 'report-generated', 'report-count', 'report-search-label']) $(id).textContent = '';
    $('report-head').replaceChildren();
    $('report-rows').replaceChildren();
    $('report-print').disabled = true;
  }
  function cleanupPrint() {
    document.getElementById('report-print-output')?.remove();
    document.body.classList.remove('printing-report');
  }
  function fillOptions() {
    $('report-type').replaceChildren();
    for (const [key, definition] of Object.entries(reports)) {
      if (!allowed(key)) continue;
      const option = document.createElement('option');
      option.value = key;
      option.textContent = definition.title;
      $('report-type').append(option);
    }
    $('report-search').placeholder = reports[$('report-type').value]?.placeholder || '';
  }
  function formatGenerated(date) {
    return new Date(date).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });
  }
  function render(data, key, search) {
    const definition = reports[key];
    $('report-result-title').textContent = definition.title;
    $('report-generated').textContent = 'Generated: ' + formatGenerated(data.generated_at);
    $('report-count').textContent = data.rows.length + ' record(s)';
    $('report-search-label').textContent = search ? 'Search: ' + search : 'All matching records';
    $('report-head').replaceChildren();
    const heading = $('report-head').insertRow();
    for (const [label] of definition.columns) {
      const th = document.createElement('th');
      th.textContent = label;
      th.scope = 'col';
      heading.append(th);
    }
    $('report-rows').replaceChildren();
    if (data.rows.length === 0) {
      const td = $('report-rows').insertRow().insertCell();
      td.colSpan = definition.columns.length;
      td.textContent = 'No records found.';
    }
    for (const record of data.rows) {
      const row = $('report-rows').insertRow();
      for (const [, field] of definition.columns) {
        const value = typeof field === 'function' ? field(record) : record[field];
        row.insertCell().textContent = value ?? '—';
      }
    }
    rendered = { key, search };
    $('report-result').classList.remove('hidden');
    $('report-print').disabled = printing;
  }
  async function load(key = $('report-type').value, search = $('report-search').value.trim()) {
    if (!active() || !allowed(key)) return false;
    clear();
    const request = sequence;
    message('Generating report...');
    try {
      const data = await apiRequest('/api/reports/' + encodeURIComponent(key) + '?' + new URLSearchParams({ search }));
      if (!active() || request !== sequence || !allowed(key)) return false;
      render(data, key, search);
      message('');
      return true;
    } catch (error) {
      if (!active() || request !== sequence) return false;
      clear();
      message(error.message, 'error');
      return false;
    }
  }

  $('report-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!printing) load();
  });
  $('report-type').addEventListener('change', () => {
    clear();
    $('report-search').value = '';
    $('report-search').placeholder = reports[$('report-type').value]?.placeholder || '';
    message('');
  });
  $('report-search').addEventListener('input', () => { clear(); message(''); });
  $('report-reset').addEventListener('click', () => {
    if (printing) return;
    $('report-search').value = '';
    clear();
    message('');
    load();
  });
  $('report-print').addEventListener('click', async () => {
    if (printing || !active() || !rendered || !allowed(rendered.key)) return;
    const { key, search } = rendered;
    printing = true;
    $('report-print').disabled = true;
    try {
      // Reauthorize and refresh from the server before printing, particularly
      // for salary-bearing history reports whose permission may be revoked.
      if (!await load(key, search) || !active() || !rendered || !allowed(key)) return;
      cleanupPrint();
      const output = document.createElement('section');
      output.id = 'report-print-output';
      const label = document.createElement('h2');
      label.textContent = 'CyberHub Management Portal';
      const content = $('report-result').cloneNode(true);
      content.removeAttribute('id');
      content.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      output.append(label, content);
      document.body.append(output);
      document.body.classList.add('printing-report');
      window.print();
    } catch (error) { if (active()) message(error.message, 'error'); }
    finally {
      cleanupPrint();
      printing = false;
      $('report-print').disabled = !rendered;
    }
  });
  window.addEventListener('afterprint', cleanupPrint);

  function update() {
    const show = active();
    panel.classList.toggle('hidden', !show);
    if (show) placeholder.classList.add('hidden');
    else if (visible && !['Human Resources','Customer','Product','Sales'].includes(title.textContent.trim())) {
      placeholder.classList.remove('hidden');
    }
    if (show && !visible) {
      visible = true;
      fillOptions();
      message('');
      load();
    } else if (!show && visible) {
      visible = false;
      cleanupPrint();
      clear();
      $('report-form').reset();
      $('report-type').replaceChildren();
      message('');
    }
  }
  const observer = new MutationObserver(update);
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
  update();
})();
