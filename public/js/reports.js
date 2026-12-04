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
  const salespeopleColumns = [
    ['Rank','rank'], ['Employee No.','empno'], ['Employee','employee_name'],
    ['Transactions','transaction_count'], ['Sales Amount','total_amount']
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
    },
    'top-customers': {
      title: 'Top Customers', placeholder: 'Customer number or name', ranked: true,
      columns: [['Rank','rank'], ['Customer No.','custno'], ['Customer','custname'],
        ['Transactions','transaction_count'], ['Sales Amount','total_amount']]
    },
    'top-products': {
      title: 'Top Products', placeholder: 'Product code or description', ranked: true,
      columns: [['Rank','rank'], ['Product Code','prodcode'], ['Description','description'],
        ['Unit','unit'], ['Quantity Sold','quantity_sold'], ['Transactions','transaction_count'], ['Sales Amount','total_amount']]
    },
    'top-sales': {
      title: 'Top Sales', placeholder: 'Transaction, customer or employee', ranked: true,
      columns: [['Rank','rank'], ['Transaction No.','transno'], ['Sale Date','salesdate'],
        ['Customer',row => assignment(row.custno,row.custname)], ['Sales Employee',row => assignment(row.empno,row.employee_name)],
        ['Line Items','item_count'], ['Sales Amount','total_amount']]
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
      <div class="form-field hidden" id="report-from-field"><label for="report-from">From date (optional)</label>
        <input id="report-from" type="date"></div>
      <div class="form-field hidden" id="report-to-field"><label for="report-to">To date (optional)</label>
        <input id="report-to" type="date"></div>
      <div class="form-field hidden" id="report-limit-field"><label for="report-limit">Top results</label>
        <input id="report-limit" type="number" min="1" max="100" step="1" value="10"></div>
      <div class="form-field hidden" id="report-rank-by-field"><label for="report-rank-by">Rank products by</label>
        <select id="report-rank-by"><option value="quantity">Quantity sold</option><option value="amount">Sales amount</option></select></div>
      <div class="form-field hidden" id="report-group-field"><label for="report-group">Group sales by</label>
        <select id="report-group"><option value="transaction">Transaction</option><option value="employee">Sales employee</option></select></div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" id="report-generate">Generate Report</button>
        <button type="button" class="btn btn-outline" id="report-reset">Reset</button>
      </div>
    </form>
    <section id="report-result" class="hidden" aria-live="polite">
      <h3 id="report-result-title"></h3>
      <div class="report-metadata muted">
        <span id="report-generated"></span><span id="report-count"></span><span id="report-search-label"></span>
        <span id="report-filter-label"></span>
      </div>
      <p id="report-warning" class="muted"></p>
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
    for (const id of ['report-result-title', 'report-generated', 'report-count', 'report-search-label', 'report-filter-label', 'report-warning']) $(id).textContent = '';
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
    updateFilters();
  }
  function updateFilters() {
    const key = $('report-type').value;
    const ranked = reports[key]?.ranked === true;
    for (const id of ['report-from','report-to','report-limit']) {
      $(id + '-field').classList.toggle('hidden', !ranked);
      $(id).disabled = !ranked;
    }
    $('report-rank-by-field').classList.toggle('hidden', key !== 'top-products');
    $('report-rank-by').disabled = key !== 'top-products';
    $('report-group-field').classList.toggle('hidden', key !== 'top-sales');
    $('report-group').disabled = key !== 'top-sales';
    $('report-search').placeholder = key === 'top-sales' && $('report-group').value === 'employee'
      ? 'Employee number or name' : reports[key]?.placeholder || '';
  }
  function readFilters(key) {
    if (!reports[key]?.ranked) return {};
    const filters = {
      from: $('report-from').value, to: $('report-to').value, limit: $('report-limit').value
    };
    if (key === 'top-products') filters.rank_by = $('report-rank-by').value;
    if (key === 'top-sales') filters.group = $('report-group').value;
    return filters;
  }
  function resetFilters() {
    $('report-from').value = '';
    $('report-to').value = '';
    $('report-limit').value = '10';
    $('report-rank-by').value = 'quantity';
    $('report-group').value = 'transaction';
    updateFilters();
  }
  function formatGenerated(date) {
    return new Date(date).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });
  }
  function render(data, key, search, filters) {
    const definition = reports[key];
    const columns = key === 'top-sales' && filters.group === 'employee' ? salespeopleColumns : definition.columns;
    if (definition.ranked) {
      const description = ['Top ' + filters.limit, 'From: ' + (filters.from || 'Any date'), 'To: ' + (filters.to || 'Any date')];
      if (key === 'top-products') description.push(filters.rank_by === 'quantity' ? 'Ranked by quantity sold' : 'Ranked by sales amount');
      else if (key === 'top-sales') description.push(filters.group === 'employee' ? 'By sales employee' : 'By transaction');
      else description.push('Ranked by sales amount');
      $('report-filter-label').textContent = description.join(' · ');
      if (data.excluded_incomplete_count > 0) {
        $('report-warning').textContent = data.excluded_incomplete_count + ' transaction(s) with missing or invalid line values excluded within the selected dates.';
      }
    }
    $('report-result-title').textContent = definition.title;
    $('report-generated').textContent = 'Generated: ' + formatGenerated(data.generated_at);
    $('report-count').textContent = data.rows.length + ' record(s)';
    $('report-search-label').textContent = search ? 'Search: ' + search : 'All matching records';
    $('report-head').replaceChildren();
    const heading = $('report-head').insertRow();
    for (const [label] of columns) {
      const th = document.createElement('th');
      th.textContent = label;
      th.scope = 'col';
      heading.append(th);
    }
    $('report-rows').replaceChildren();
    if (data.rows.length === 0) {
      const td = $('report-rows').insertRow().insertCell();
      td.colSpan = columns.length;
      td.textContent = 'No records found.';
    }
    for (const record of data.rows) {
      const row = $('report-rows').insertRow();
      for (const [, field] of columns) {
        const value = typeof field === 'function' ? field(record) : record[field];
        row.insertCell().textContent = value ?? '—';
      }
    }
    rendered = { key, search, filters };
    $('report-result').classList.remove('hidden');
    $('report-print').disabled = printing;
  }
  async function load(key = $('report-type').value, search = $('report-search').value.trim(), filters = readFilters(key)) {
    if (!active() || !allowed(key)) return false;
    clear();
    const request = sequence;
    if (filters.from && filters.to && filters.from > filters.to) {
      message('Start date cannot be after end date.', 'error');
      return false;
    }
    message('Generating report...');
    try {
      const data = await apiRequest('/api/reports/' + encodeURIComponent(key) + '?' + new URLSearchParams({ search, ...filters }));
      if (!active() || request !== sequence || !allowed(key)) return false;
      render(data, key, search, filters);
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
    resetFilters();
    message('');
  });
  $('report-search').addEventListener('input', () => { clear(); message(''); });
  for (const id of ['report-from','report-to','report-limit','report-rank-by','report-group']) {
    $(id).addEventListener('input', () => { clear(); updateFilters(); message(''); });
    $(id).addEventListener('change', () => { clear(); updateFilters(); message(''); });
  }
  $('report-reset').addEventListener('click', () => {
    if (printing) return;
    $('report-search').value = '';
    resetFilters();
    clear();
    message('');
    load();
  });
  $('report-print').addEventListener('click', async () => {
    if (printing || !active() || !rendered || !allowed(rendered.key)) return;
    const { key, search, filters } = rendered;
    printing = true;
    $('report-print').disabled = true;
    try {
      // Reauthorize and refresh from the server before printing, particularly
      // for salary-bearing history reports whose permission may be revoked.
      if (!await load(key, search, filters) || !active() || !rendered || !allowed(key)) return;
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
