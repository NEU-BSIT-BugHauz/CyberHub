(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const view = $('module-view'), title = $('module-title'), dashboard = $('dashboard-view');
  const trigger = $('sale-balances-open');
  if (!view || !title || !dashboard || !trigger) return;
  const panel = document.createElement('section');
  panel.id = 'sale-balances-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Sales Balances</h3><p class="muted">Recorded sale amounts, payments and remaining balances.</p></div>
      <button type="button" class="btn btn-outline" id="balances-refresh">Refresh</button>
      <button type="button" class="btn btn-outline" id="balances-close">Close</button>
    </div>
    <div id="balances-message" class="message" role="status"></div>
    <form id="balances-filter" class="form-grid">
      <div class="form-field"><label for="balances-group">View by</label>
      <select id="balances-group"><option value="transactions">Transaction</option><option value="customers">Customer</option></select></div>
      <div class="form-field"><label for="balances-search">Search</label>
      <input type="search" maxlength="150" id="balances-search" placeholder="Transaction or customer"></div>
      <div class="form-field" id="balances-status-field"><label for="balances-status">Status</label>
      <select id="balances-status"><option value="all">All statuses</option><option value="unbilled">Unbilled</option>
      <option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option>
      <option value="overpaid">Overpaid</option><option value="unavailable">Unavailable</option></select></div>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Search</button>
      <button type="button" class="btn btn-outline" id="balances-reset">Reset</button></div>
    </form>
    <p id="balances-customer" class="muted"></p>
    <button type="button" class="btn btn-outline hidden" id="balances-clear-customer">Clear customer filter</button>
    <p id="balances-note" class="muted"></p>
    <div class="table-wrapper"><table><thead><tr id="balances-columns"></tr></thead><tbody id="balances-rows"></tbody></table></div>
    <p class="muted" aria-live="polite" id="balances-count"></p>`;
  view.append(panel);
  const active = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Sales' && getModulePermission('Sales').can_view;
  let open = false, request = 0, customer = null;
  let applied = { search: '', status: 'all' };
  const transactionColumns = ['Transaction', 'Sale Date', 'Customer', 'Sale Total (₱)', 'Paid (₱)', 'Balance (₱)', 'Status', 'Actions'];
  const customerColumns = ['Customer', 'Transactions', 'Sale Total (₱)', 'Paid (₱)', 'Outstanding (₱)', 'Credit (₱)', 'Net Balance (₱)', 'Incomplete', 'Actions'];
  const labels = { unbilled: 'Unbilled', unpaid: 'Unpaid', partial: 'Partially paid', paid: 'Paid', overpaid: 'Overpaid', unavailable: 'Unavailable' };
  const money = value => value == null ? 'Unavailable' : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const message = (value, type = '') => showMessage($('balances-message'), value, type);
  const byCustomer = () => $('balances-group').value === 'customers';
  function columns() {
    $('balances-columns').replaceChildren();
    for (const label of byCustomer() ? customerColumns : transactionColumns) {
      const th = document.createElement('th'); th.textContent = label; th.scope = 'col';
      $('balances-columns').append(th);
    }
    $('balances-status-field').classList.toggle('hidden', byCustomer());
    $('balances-search').placeholder = byCustomer() ? 'Customer number or name' : 'Transaction or customer';
    $('balances-customer').textContent = customer ? 'Customer: ' + customer.custno + ' — ' + customer.custname : '';
    $('balances-clear-customer').classList.toggle('hidden', !customer);
    $('balances-note').textContent = byCustomer()
      ? 'Outstanding sums positive balances; credit sums overpayments separately. Net balance = outstanding minus credit. Incomplete transactions make affected totals unavailable.'
      : 'Balance = sale total minus payments. Negative balances indicate overpayment. Unbilled transactions have no charge; unavailable amounts need review.';
  }
  function empty(text) {
    $('balances-rows').replaceChildren();
    const cell = $('balances-rows').insertRow().insertCell();
    cell.colSpan = byCustomer() ? customerColumns.length : transactionColumns.length;
    cell.textContent = text;
  }
  function selectCustomer(row) {
    customer = row;
    $('balances-group').value = 'transactions';
    $('balances-search').value = '';
    $('balances-status').value = 'all';
    applied = { search: '', status: 'all' };
    load();
  }
  async function load() {
    if (!open || !active()) return;
    const generation = ++request;
    const group = byCustomer() ? 'customers' : 'transactions';
    columns(); message(''); empty('Loading balances...'); $('balances-count').textContent = '';
    const params = new URLSearchParams({ search: applied.search });
    if (group === 'transactions') {
      params.set('status', applied.status);
      if (customer) params.set('custno', customer.custno);
    }
    try {
      const data = await apiRequest('/api/sales/balances/' + group + '?' + params);
      if (!open || !active() || generation !== request) return;
      $('balances-rows').replaceChildren();
      if (!data.rows.length) empty('No balances found.');
      for (const row of data.rows) {
        const tr = $('balances-rows').insertRow();
        const name = [row.custno, row.custname].filter(Boolean).join(' — ');
        const cells = group === 'customers'
          ? [name + (row.customer_inactive ? ' (Inactive)' : ''), row.transaction_count, money(row.total_amount), money(row.total_paid),
             money(row.outstanding), money(row.credit), money(row.balance), row.incomplete_count]
          : [row.transno, row.salesdate || '—', name, money(row.total_amount), money(row.total_paid), money(row.balance), labels[row.status] || 'Unavailable'];
        for (const value of cells) tr.insertCell().textContent = value;
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'btn btn-outline';
        button.textContent = group === 'customers' ? 'View Transactions' : 'Sale Details';
        button.addEventListener('click', () => {
          if (!active() || !open) return;
          if (group === 'customers') selectCustomer(row);
          else document.dispatchEvent(new CustomEvent('cyberhub:sale-details-open', { detail: row }));
        });
        tr.insertCell().append(button);
      }
      $('balances-count').textContent = data.rows.length + (group === 'customers' ? ' customer(s)' : ' transaction(s)');
    } catch (error) {
      if (!open || !active() || generation !== request) return;
      empty('Unable to load balances.'); message(error.message, 'error');
    }
  }
  function reset() {
    $('balances-filter').reset(); customer = null; applied = { search: '', status: 'all' };
  }
  function close() {
    open = false; request++; reset();
    panel.classList.add('hidden'); $('balances-rows').replaceChildren();
    $('balances-count').textContent = ''; $('balances-customer').textContent = ''; message('');
  }
  trigger.addEventListener('click', () => { if (active()) { open = true; panel.classList.remove('hidden'); load(); panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  $('balances-close').addEventListener('click', close);
  $('balances-refresh').addEventListener('click', load);
  $('balances-filter').addEventListener('submit', event => {
    event.preventDefault(); applied = { search: $('balances-search').value.trim(), status: $('balances-status').value }; load();
  });
  $('balances-group').addEventListener('change', () => {
    customer = null; $('balances-status').value = 'all'; $('balances-search').value = '';
    applied = { search: '', status: 'all' }; load();
  });
  $('balances-reset').addEventListener('click', () => {
    $('balances-search').value = ''; $('balances-status').value = 'all'; customer = null;
    applied = { search: '', status: 'all' }; load();
  });
  $('balances-clear-customer').addEventListener('click', () => { customer = null; load(); });
  for (const event of ['cyberhub:sales-changed', 'cyberhub:sale-details-changed']) document.addEventListener(event, load);
  const observer = new MutationObserver(() => { if (open && !active()) close(); });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
})();
