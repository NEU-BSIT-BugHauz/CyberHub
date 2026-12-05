(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  if (!view || !title || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'payments-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Transaction Payments</h3><p class="muted" id="payment-heading"></p></div>
      <button type="button" id="payment-add" class="btn btn-primary hidden" disabled>Record Payment</button>
      <button type="button" id="payment-refresh" class="btn btn-outline">Refresh</button>
      <button type="button" id="payment-close" class="btn btn-outline">Close</button>
    </div>
    <div class="permission-summary" id="payment-summary">
      <div class="permission-summary-item"><span>Sale total</span><strong id="payment-sale-total">—</strong></div>
      <div class="permission-summary-item"><span>Total paid</span><strong id="payment-paid-total">—</strong></div>
      <div class="permission-summary-item"><span>Outstanding balance</span><strong id="payment-balance">—</strong></div>
    </div>
    <div id="payment-message" class="message" role="status"></div>
    <p class="muted" id="payment-note"></p>
    <form id="payment-editor" class="form-grid hidden">
      <div class="form-field"><label for="payment-or">Receipt number</label>
      <input id="payment-or" value="Assigned on save" readonly></div>
      <div class="form-field"><label for="payment-date">Payment date</label>
      <input type="date" id="payment-date" required></div>
      <div class="form-field"><label for="payment-amount">Amount received</label>
      <input type="number" id="payment-amount" min="0.01" max="99999999.99" step="0.01" required></div>
      <div class="form-actions"><button type="submit" id="payment-save" class="btn btn-primary">Save Payment</button>
      <button type="button" id="payment-cancel" class="btn btn-outline">Cancel</button></div>
    </form>
    <div class="table-wrapper"><table>
      <thead><tr><th>Receipt No.</th><th>Payment Date</th><th>Amount</th></tr></thead>
      <tbody id="payment-rows"></tbody>
    </table></div>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const rights = () => getModulePermission('Sales');
  const active = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Sales' && rights().can_view;
  const message = (text, type = '') => showMessage($('payment-message'), text, type);
  let selected = null;
  let state = null;
  let generation = 0;
  let requestSequence = 0;
  let busy = false;
  const endpoint = () => '/api/sales/' + encodeURIComponent(selected.transno) + '/payments';

  function cents(value) {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value ?? ''));
    return match ? BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0')) : null;
  }
  const payable = () => selected && state && state.item_count > 0 && selected.salesdate &&
    cents(state.balance) !== null && cents(state.balance) > 0n;
  const localDate = () => {
    const date = new Date();
    return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
  };
  function hideEditor() {
    $('payment-editor').reset();
    $('payment-editor').classList.add('hidden');
  }
  function clearState() {
    state = null;
    $('payment-sale-total').textContent = '—';
    $('payment-paid-total').textContent = '—';
    $('payment-balance').textContent = '—';
    $('payment-note').textContent = '';
    $('payment-add').disabled = true;
    $('payment-rows').replaceChildren();
    hideEditor();
  }
  function close() {
    generation++;
    requestSequence++;
    selected = null;
    clearState();
    $('payment-heading').textContent = '';
    message('');
    panel.classList.add('hidden');
  }
  function rowMessage(text) {
    $('payment-rows').replaceChildren();
    const cell = $('payment-rows').insertRow().insertCell();
    cell.colSpan = 3;
    cell.textContent = text;
  }
  function render(data) {
    state = data;
    $('payment-sale-total').textContent = data.total_amount ?? 'Unavailable';
    $('payment-paid-total').textContent = data.total_paid ?? 'Unavailable';
    $('payment-balance').textContent = data.balance ?? 'Unavailable';
    $('payment-add').disabled = !payable();
    $('payment-add').classList.toggle('hidden', !rights().can_create);
    $('payment-note').textContent = data.balance == null
      ? 'Correct missing sale prices or invalid legacy payments before recording a payment.'
      : !data.item_count || data.total_amount === '0.00' ? 'Add priced items before recording a payment.'
        : data.balance.startsWith('-') ? 'Recorded payments exceed the sale total. Review the existing records.'
          : cents(data.balance) === 0n ? 'This transaction is fully paid.' : '';
    if (!selected.salesdate) $('payment-note').textContent = 'The sale date is missing; new payments cannot be recorded.';
    $('payment-rows').replaceChildren();
    if (!data.payments.length) rowMessage('No payments recorded.');
    for (const payment of data.payments) {
      const row = $('payment-rows').insertRow();
      for (const value of [payment.orno, payment.paydate, payment.amount]) {
        row.insertCell().textContent = value ?? 'Unavailable';
      }
    }
  }
  async function load() {
    if (!selected || !active()) return false;
    const request = ++requestSequence;
    clearState();
    rowMessage('Loading payments...');
    try {
      const data = await apiRequest(endpoint());
      if (!selected || request !== requestSequence || !active()) return false;
      selected.salesdate = data.sale.salesdate;
      render(data);
      return true;
    } catch (error) {
      if (!selected || request !== requestSequence || !active()) return false;
      rowMessage('Unable to load payments.');
      message(error.message, 'error');
      return false;
    }
  }
  async function open(sale) {
    if (busy || !active() || !sale?.transno || sale.is_deleted) return;
    close();
    selected = { ...sale };
    $('payment-heading').textContent = [sale.transno, sale.custname || sale.custno].filter(Boolean).join(' — ');
    $('payment-add').classList.toggle('hidden', !rights().can_create);
    panel.classList.remove('hidden');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    await load();
  }
  $('payment-add').addEventListener('click', () => {
    if (!active() || busy || !rights().can_create || !payable()) return;
    hideEditor();
    const date = localDate();
    $('payment-date').min = selected.salesdate;
    $('payment-date').value = date < selected.salesdate ? selected.salesdate : date;
    $('payment-amount').max = cents(state.balance) > 9999999999n ? '99999999.99' : state.balance;
    $('payment-editor').classList.remove('hidden');
    $('payment-amount').focus();
  });
  $('payment-editor').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !active() || !rights().can_create || !payable() ||
        $('payment-editor').classList.contains('hidden')) return;
    const amount = $('payment-amount').value;
    if (cents(amount) === null || cents(amount) <= 0n || cents(amount) > cents(state.balance)) {
      message('Enter a positive amount no greater than the outstanding balance.', 'error');
      return;
    }
    const current = generation;
    busy = true;
    $('payment-save').disabled = true;
    $('payment-cancel').disabled = true;
    message('Recording payment...');
    try {
      const result = await apiRequest(endpoint(), {
        method: 'POST', body: JSON.stringify({ paydate: $('payment-date').value, amount })
      });
      document.dispatchEvent(new CustomEvent('cyberhub:sales-changed'));
      if (current === generation && selected && active()) {
        hideEditor();
        render(result);
        message('Payment recorded. Receipt ' + result.payment.orno + '.', 'success');
      }
    } catch (error) {
      if (current === generation && selected && active()) {
        // Another payment or edit may have changed the balance. Refresh.
        if (error.status === 409 || error.status === 403 || error.status === 401) await load();
        message(error.message, 'error');
      }
    } finally {
      busy = false;
      $('payment-save').disabled = false;
      $('payment-cancel').disabled = false;
    }
  });
  $('payment-cancel').addEventListener('click', () => { if (!busy) hideEditor(); });
  $('payment-refresh').addEventListener('click', () => { if (!busy) { message(''); load(); } });
  $('payment-close').addEventListener('click', close);
  document.addEventListener('cyberhub:sale-payments-open', event => open(event.detail));
  document.addEventListener('cyberhub:sale-details-closed', close);
  document.addEventListener('cyberhub:sale-details-changed', event => {
    if (selected?.transno === event.detail?.transno && active() && !busy) load();
  });
  const observer = new MutationObserver(() => { if (selected && !active()) close(); });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
})();
