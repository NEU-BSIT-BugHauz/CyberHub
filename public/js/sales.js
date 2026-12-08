(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  const placeholder = view?.querySelector('.module-placeholder')?.closest('.panel');
  if (!view || !title || !dashboard || !placeholder) return;

  const panel = document.createElement('section');
  panel.id = 'sales-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Sales</h3><p class="muted">Search transactions and create a new sale header.</p></div>
      <button type="button" class="btn btn-outline" id="sale-balances-open">Balances</button>
      <button type="button" class="btn btn-primary hidden" id="sale-add">New Sale</button>
    </div>
    <div class="message" id="sale-message" role="status"></div>
    <form id="sale-search-form" class="form-grid">
      <div class="form-field"><label for="sale-search">Search sales</label>
      <input id="sale-search" type="search" maxlength="150" placeholder="Transaction, customer, employee or date"></div>
      <div class="form-field hidden" id="sale-status-field"><label for="sale-status">Status</label>
      <select id="sale-status"><option value="active">Active</option><option value="deleted">Deleted</option></select></div>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Search</button>
      <button type="button" class="btn btn-outline" id="sale-search-reset">Reset</button></div>
    </form>
    <form id="sale-editor" class="form-grid hidden">
      <div class="form-field"><label for="sale-number">Transaction number</label>
      <input id="sale-number" value="Assigned on save" readonly></div>
      <div class="form-field"><label for="sale-date">Sale date</label>
      <input id="sale-date" type="date" required></div>
      <div class="form-field"><label for="sale-customer">Customer</label>
      <select id="sale-customer" required><option value="">Select a customer</option></select></div>
      <div class="form-field"><label for="sale-payterm">Customer payment terms</label>
      <input id="sale-payterm" readonly placeholder="Select a customer"></div>
      <div class="form-field"><label for="sale-employee">Recorded by</label>
      <input id="sale-employee" readonly></div>
      <div class="form-actions"><button type="submit" class="btn btn-primary" id="sale-save" disabled>Save Sale</button>
      <button type="button" class="btn btn-outline" id="sale-cancel">Cancel</button></div>
    </form>
    <div class="table-wrapper">
      <table><thead><tr><th>Transaction No.</th><th>Sale Date</th><th>Customer</th><th>Payment Terms</th><th>Employee</th><th>Status</th><th>Stamp</th><th>Actions</th></tr></thead>
      <tbody id="sale-rows"></tbody></table>
    </div>
    <p id="sale-count" class="muted" aria-live="polite"></p>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const rights = () => getModulePermission('Sales');
  const active = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Sales' && rights().can_view;
  const message = (value, type = '') => showMessage($('sale-message'), value, type);
  let visible = false;
  let listRequest = 0;
  let editorRequest = 0;
  let customers = new Map();
  let busy = false;
  let lifecycleBusy = false;

  function rowMessage(value) {
    $('sale-rows').replaceChildren();
    const cell = $('sale-rows').insertRow().insertCell();
    cell.colSpan = 8;
    cell.textContent = value;
  }

  function localDate() {
    const date = new Date();
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function closeEditor() {
    editorRequest++;
    customers.clear();
    $('sale-editor').reset();
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Select a customer';
    $('sale-customer').replaceChildren(empty);
    $('sale-save').disabled = true;
    $('sale-editor').classList.add('hidden');
  }

  async function openEditor() {
    if (!active() || !rights().can_create || busy) return;
    closeEditor();
    const request = editorRequest;
    $('sale-date').value = localDate();
    $('sale-employee').value = [currentUser?.empno, currentUser?.full_name].filter(Boolean).join(' — ');
    $('sale-editor').classList.remove('hidden');
    $('sale-customer').disabled = true;
    message('Loading customers...');
    try {
      const data = await apiRequest('/api/sales/customer-options');
      if (!active() || request !== editorRequest) return;
      for (const customer of data.customers) {
        customers.set(customer.custno, customer);
        const option = document.createElement('option');
        option.value = customer.custno;
        option.textContent = customer.custno + ' — ' + customer.custname;
        $('sale-customer').append(option);
      }
      message(customers.size ? '' : 'No active customers are available.');
      $('sale-save').disabled = !customers.size;
      $('sale-customer').disabled = false;
    } catch (error) {
      if (!active() || request !== editorRequest) return;
      message(error.message, 'error');
      if (error.status === 401 || error.status === 403) closeEditor();
    }
  }

  async function load() {
    if (!active()) return false;
    const request = ++listRequest;
    const status = rights().can_delete ? $('sale-status').value : 'active';
    rowMessage('Loading sales...');
    $('sale-count').textContent = '';
    try {
      const data = await apiRequest('/api/sales?' + new URLSearchParams({ search: $('sale-search').value.trim(), status }));
      if (!active() || request !== listRequest) return false;
      $('sale-rows').replaceChildren();
      if (!data.sales.length) rowMessage('No sales found.');
      for (const sale of data.sales) {
        const row = $('sale-rows').insertRow();
        for (const value of [
          sale.transno, sale.salesdate,
          [sale.custno, sale.custname].filter(Boolean).join(' — '),
          sale.payterm,
          [sale.empno, sale.employee_name].filter(Boolean).join(' — '),
          sale.is_deleted ? 'Deleted' : 'Active', sale.stamp
        ]) row.insertCell().textContent = value || '—';
        const actions = row.insertCell();
        const addAction = (label, handler) => {
          const action = document.createElement('button');
          action.type = 'button'; action.className = 'btn btn-outline'; action.textContent = label;
          action.addEventListener('click', handler); actions.append(action, ' ');
        };
        if (!sale.is_deleted) addAction('Sale Details', () => {
          document.dispatchEvent(new CustomEvent('cyberhub:sale-details-open', { detail: sale }));
        });
        if (rights().can_delete) addAction(sale.is_deleted ? 'Restore' : 'Delete', () => changeStatus(sale));
        if (!actions.children.length) actions.textContent = '—';
      }
      $('sale-count').textContent = data.sales.length + ' transaction(s)';
      return true;
    } catch (error) {
      if (!active() || request !== listRequest) return false;
      rowMessage('Unable to load sales.');
      message(error.message, 'error');
      if (error.status === 401 || error.status === 403) closeEditor();
      return false;
    }
  }

  async function changeStatus(sale) {
    if (!active() || !rights().can_delete || lifecycleBusy || busy) return;
    const restore = !!sale.is_deleted;
    if (!window.confirm((restore ? 'Restore' : 'Delete') + ' sale ' + sale.transno + '?' +
        (restore ? '' : ' Active items or payments prevent deletion.'))) return;
    lifecycleBusy = true;
    const url = '/api/sales/' + encodeURIComponent(sale.transno) + (restore ? '/restore' : '');
    try {
      await apiRequest(url, { method: restore ? 'PATCH' : 'DELETE' });
      if (!restore) document.dispatchEvent(new CustomEvent('cyberhub:sale-deleted', { detail: { transno: sale.transno } }));
      document.dispatchEvent(new CustomEvent('cyberhub:sales-changed'));
      if (active() && await load()) message(restore ? 'Sale restored.' : 'Sale deleted.', 'success');
    } catch (error) {
      if (active()) message(error.message, 'error');
    } finally { lifecycleBusy = false; }
  }
  $('sale-status').addEventListener('change', () => { closeEditor(); message(''); load(); });
  $('sale-add').addEventListener('click', openEditor);
  $('sale-cancel').addEventListener('click', () => { if (!busy) closeEditor(); });
  $('sale-customer').addEventListener('change', () => {
    $('sale-payterm').value = customers.get($('sale-customer').value)?.payterm || '';
  });
  $('sale-search-form').addEventListener('submit', event => {
    event.preventDefault(); message(''); load();
  });
  $('sale-search-reset').addEventListener('click', () => {
    $('sale-search-form').reset(); message(''); load();
  });
  $('sale-editor').addEventListener('submit', async event => {
    event.preventDefault();
    if (!active() || !rights().can_create || busy || !customers.has($('sale-customer').value)) return;
    const request = editorRequest;
    busy = true;
    $('sale-save').disabled = true;
    $('sale-cancel').disabled = true;
    const payload = { custno: $('sale-customer').value, salesdate: $('sale-date').value };
    message('Saving sale...');
    try {
      const data = await apiRequest('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
      if (!active() || request !== editorRequest) return;
      closeEditor();
      $('sale-search-form').reset();
      if (await load()) {
        message('Sale ' + data.sale.transno + ' created.', 'success');
        document.dispatchEvent(new CustomEvent('cyberhub:sales-changed'));
        document.dispatchEvent(new CustomEvent('cyberhub:sale-details-open', { detail: data.sale }));
      }
    } catch (error) {
      if (!active() || request !== editorRequest) return;
      message(error.message, 'error');
      if (error.status === 401 || error.status === 403) closeEditor();
    } finally {
      busy = false;
      $('sale-cancel').disabled = false;
      if (request === editorRequest && active()) $('sale-save').disabled = !customers.size;
    }
  });

  function update() {
    const show = active();
    panel.classList.toggle('hidden', !show);
    if (show) placeholder.classList.add('hidden');
    else if (visible && !['Human Resources', 'Product', 'Customer'].includes(title.textContent.trim())) {
      placeholder.classList.remove('hidden');
    }
    $('sale-add').classList.toggle('hidden', !rights().can_create);
    $('sale-status-field').classList.toggle('hidden', !rights().can_delete);
    if (show && !visible) {
      visible = true;
      message('');
      load();
    } else if (!show && visible) {
      visible = false;
      listRequest++;
      closeEditor();
      $('sale-rows').replaceChildren();
      $('sale-count').textContent = '';
      $('sale-search-form').reset();
      message('');
    }
  }
  const observer = new MutationObserver(update);
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
  update();
})();
