(() => {
  'use strict';
  const view = document.getElementById('module-view');
  const title = document.getElementById('module-title');
  const dashboard = document.getElementById('dashboard-view');
  if (!view || !title || !dashboard) return;

  const panel = document.createElement('section');
  panel.id = 'sale-details-panel';
  panel.className = 'panel hidden';
  panel.innerHTML = `
    <div class="panel-heading">
      <div><h3>Sale Details</h3><p id="sale-details-heading" class="muted"></p></div>
      <button type="button" id="sale-detail-add" class="btn btn-primary hidden">Add Product</button>
      <button type="button" id="sale-detail-payments" class="btn btn-outline" disabled>Payments</button>
      <button type="button" id="sale-detail-refresh" class="btn btn-outline">Refresh</button>
      <button type="button" id="sale-detail-close" class="btn btn-outline">Close</button>
    </div>
    <div id="sale-detail-message" class="message" role="status"></div>
    <div class="form-field hidden" id="sale-detail-status-field"><label for="sale-detail-status">Item status</label>
      <select id="sale-detail-status"><option value="active">Active</option><option value="deleted">Deleted</option></select></div>
    <form id="sale-detail-editor" class="form-grid hidden">
      <div class="form-field"><label for="sale-detail-product">Product</label>
      <select id="sale-detail-product" required><option value="">Select product</option></select></div>
      <div class="form-field"><label for="sale-detail-quantity">Quantity</label>
      <input id="sale-detail-quantity" type="number" min="0.01" max="99999999.99" step="0.01" required></div>
      <div class="form-field"><label for="sale-detail-price">Unit Price</label>
      <input id="sale-detail-price" readonly placeholder="Effective on sale date"></div>
      <div class="form-field"><label for="sale-detail-line-total">Subtotal</label>
      <input id="sale-detail-line-total" readonly></div>
      <div class="form-actions"><button type="submit" id="sale-detail-save" class="btn btn-primary" disabled>Save Item</button>
      <button type="button" id="sale-detail-cancel" class="btn btn-outline">Cancel</button></div>
    </form>
    <div class="table-wrapper"><table>
      <thead><tr><th>Product</th><th>Unit</th><th>Quantity</th><th>Unit Price</th><th>Subtotal</th><th>Status</th><th>Stamp</th><th>Actions</th></tr></thead>
      <tbody id="sale-detail-rows"></tbody>
    </table></div>
    <p class="muted" id="sale-detail-total" aria-live="polite"></p>`;
  view.append(panel);
  const $ = id => document.getElementById(id);
  const rights = () => getModulePermission('Sales');
  const active = () => !dashboard.classList.contains('hidden') && !view.classList.contains('hidden') &&
    title.textContent.trim() === 'Sales' && rights().can_view;
  const message = (text, type = '') => showMessage($('sale-detail-message'), text, type);
  let selected = null;
  let editing = null;
  let products = new Map();
  let generation = 0;
  let editorGeneration = 0;
  let listRequest = 0;
  let busy = false;

  function endpoint() { return '/api/sales/' + encodeURIComponent(selected.transno) + '/details'; }
  function hideEditor() {
    editorGeneration++;
    editing = null;
    products.clear();
    $('sale-detail-editor').reset();
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Select product';
    $('sale-detail-product').replaceChildren(option);
    $('sale-detail-save').disabled = true;
    $('sale-detail-editor').classList.add('hidden');
  }
  function close() {
    generation++;
    listRequest++;
    selected = null;
    $('sale-detail-status').value = 'active';
    document.dispatchEvent(new CustomEvent('cyberhub:sale-details-closed'));
    hideEditor();
    $('sale-detail-rows').replaceChildren();
    $('sale-detail-total').textContent = '';
    $('sale-details-heading').textContent = '';
    message('');
    panel.classList.add('hidden');
  }
  function rowMessage(text) {
    $('sale-detail-rows').replaceChildren();
    const cell = $('sale-detail-rows').insertRow().insertCell();
    cell.colSpan = 8;
    cell.textContent = text;
  }
  function addAction(cell, text, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-outline';
    button.textContent = text;
    button.addEventListener('click', handler);
    cell.append(button, ' ');
  }
  function render(data) {
    $('sale-detail-rows').replaceChildren();
    if (!data.details.length) rowMessage($('sale-detail-status').value === 'deleted' ? 'No deleted items.' : 'No products have been added.');
    for (const item of data.details) {
      const row = $('sale-detail-rows').insertRow();
      for (const value of [
        [item.prodcode, item.description].filter(Boolean).join(' — '), item.unit,
        item.quantity, item.unitprice, item.line_total, item.is_deleted ? 'Deleted' : 'Active', item.stamp || '—'
      ]) row.insertCell().textContent = value ?? 'Unavailable';
      const actions = row.insertCell();
      if (item.is_deleted) {
        if (rights().can_delete) addAction(actions, 'Restore', () => changeStatus(item, true));
      } else {
        if (rights().can_edit) addAction(actions, 'Edit', () => openEditor(item));
        if (rights().can_delete) addAction(actions, 'Delete', () => changeStatus(item, false));
      }
      if (!actions.children.length) actions.textContent = '—';
    }
    $('sale-detail-total').textContent = $('sale-detail-status').value === 'deleted'
      ? 'Deleted items are excluded from the transaction total.'
      : data.total_amount == null
      ? 'Transaction total unavailable: one or more items have a missing price or quantity.'
      : 'Transaction total: ' + data.total_amount;
  }
  async function load() {
    if (!selected || !active()) return false;
    const request = ++listRequest;
    rowMessage('Loading sale details...');
    $('sale-detail-total').textContent = '';
    $('sale-detail-add').disabled = true;
    $('sale-detail-payments').disabled = true;
    try {
      const status = rights().can_delete ? $('sale-detail-status').value : 'active';
      const data = await apiRequest(endpoint() + '?' + new URLSearchParams({ status }));
      if (!selected || !active() || request !== listRequest) return false;
      render(data);
      $('sale-detail-add').disabled = status === 'deleted';
      $('sale-detail-payments').disabled = status === 'deleted';
      return true;
    } catch (error) {
      if (!selected || !active() || request !== listRequest) return false;
      rowMessage('Unable to load sale details.');
      hideEditor();
      message(error.message, 'error');
      return false;
    }
  }
  async function open(sale) {
    if (!active() || busy || !sale?.transno || sale.is_deleted) return;
    close();
    selected = sale;
    $('sale-details-heading').textContent = [sale.transno, sale.salesdate, sale.custname || sale.custno].filter(Boolean).join(' — ');
    $('sale-detail-add').classList.toggle('hidden', !rights().can_create);
    $('sale-detail-status-field').classList.toggle('hidden', !rights().can_delete);
    panel.classList.remove('hidden');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    await load();
  }
  // Multiply in cents (rounded half-up), mirroring PostgreSQL ROUND for positives.
  function cents(value) {
    const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value ?? ''));
    if (!match) return null;
    return BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0'));
  }
  function priceForSelection() {
    const code = $('sale-detail-product').value;
    if (editing?.prodcode === code && editing.unitprice != null) return editing.unitprice;
    return products.get(code)?.unitprice;
  }
  function preview() {
    const price = priceForSelection();
    const quantity = cents($('sale-detail-quantity').value);
    const unit = cents(price);
    $('sale-detail-price').value = price ?? '';
    if (quantity !== null && quantity > 0n && unit !== null && unit > 0n) {
      const total = (quantity * unit + 50n) / 100n;
      $('sale-detail-line-total').value = (total / 100n).toString() + '.' + (total % 100n).toString().padStart(2, '0');
      $('sale-detail-save').disabled = busy;
    } else {
      $('sale-detail-line-total').value = '';
      $('sale-detail-save').disabled = true;
    }
  }
  async function openEditor(item = null) {
    if (!selected || !active() || busy || $('sale-detail-status').value === 'deleted' || !(item ? rights().can_edit : rights().can_create)) return;
    hideEditor();
    const request = editorGeneration;
    editing = item;
    $('sale-detail-editor').classList.remove('hidden');
    $('sale-detail-product').disabled = true;
    $('sale-detail-quantity').value = item?.quantity ?? '';
    message('Loading products and prices...');
    try {
      const data = await apiRequest(endpoint() + '/products');
      if (!active() || !selected || request !== editorGeneration) return;
      for (const product of data.products) {
        products.set(product.prodcode, product);
        const option = document.createElement('option');
        option.value = product.prodcode;
        const unavailable = product.unitprice == null && !(item?.prodcode === product.prodcode && item.unitprice != null);
        option.disabled = unavailable;
        option.textContent = product.prodcode + ' — ' + (product.description || '') + (unavailable ? ' (No effective price)' : '');
        $('sale-detail-product').append(option);
      }
      $('sale-detail-product').disabled = false;
      $('sale-detail-product').value = item?.prodcode || '';
      preview();
      message(products.size ? '' : 'No active products available.');
    } catch (error) {
      if (!active() || !selected || request !== editorGeneration) return;
      hideEditor();
      message(error.message, 'error');
    }
  }

  $('sale-detail-status').addEventListener('change', () => { hideEditor(); message(''); load(); });
  $('sale-detail-product').addEventListener('change', preview);
  $('sale-detail-quantity').addEventListener('input', preview);
  $('sale-detail-add').addEventListener('click', () => openEditor());
  $('sale-detail-cancel').addEventListener('click', () => { if (!busy) hideEditor(); });
  $('sale-detail-refresh').addEventListener('click', () => { if (!busy) { hideEditor(); message(''); load(); } });
  $('sale-detail-close').addEventListener('click', close);
  $('sale-detail-payments').addEventListener('click', () => {
    if (!selected || !active()) return;
    document.dispatchEvent(new CustomEvent('cyberhub:sale-payments-open', { detail: selected }));
  });
  $('sale-detail-editor').addEventListener('submit', async event => {
    event.preventDefault();
    if (!selected || !active() || busy || $('sale-detail-save').disabled ||
        !(editing ? rights().can_edit : rights().can_create)) return;
    const current = generation;
    const previous = editing;
    const transno = selected.transno;
    const url = endpoint() + (previous ? '/' + encodeURIComponent(previous.prodcode) : '');
    const body = { prodcode: $('sale-detail-product').value, quantity: $('sale-detail-quantity').value };
    busy = true;
    $('sale-detail-save').disabled = true;
    $('sale-detail-cancel').disabled = true;
    message('Saving item...');
    try {
      await apiRequest(url, { method: previous ? 'PUT' : 'POST', body: JSON.stringify(body) });
      if (current === generation && selected && active()) {
        hideEditor();
        if (await load()) message(previous ? 'Item updated.' : 'Item added.', 'success');
      }
      document.dispatchEvent(new CustomEvent('cyberhub:sale-details-changed', { detail: { transno } }));
    } catch (error) {
      if (current === generation && selected && active()) {
        if (error.status === 401 || error.status === 403) hideEditor();
        message(error.message, 'error');
      }
    } finally {
      busy = false;
      $('sale-detail-cancel').disabled = false;
      if (current === generation && selected && active() && !$('sale-detail-editor').classList.contains('hidden')) preview();
    }
  });
  async function changeStatus(item, restore) {
    if (!selected || !active() || !rights().can_delete || busy ||
        !window.confirm((restore ? 'Restore ' : 'Remove ') + item.prodcode + (restore ? ' to this sale?' : ' from this sale?'))) return;
    const current = generation;
    const transno = selected.transno;
    busy = true;
    try {
      await apiRequest(endpoint() + '/' + encodeURIComponent(item.prodcode) + (restore ? '/restore' : ''), { method: restore ? 'PATCH' : 'DELETE' });
      if (current === generation && selected && active()) {
        hideEditor();
        if (await load()) message(restore ? 'Item restored.' : 'Item removed.', 'success');
      }
      document.dispatchEvent(new CustomEvent('cyberhub:sale-details-changed', { detail: { transno } }));
    } catch (error) {
      if (current === generation && selected && active()) message(error.message, 'error');
    } finally { busy = false; }
  }
  document.addEventListener('cyberhub:sale-deleted', event => { if (selected?.transno === event.detail?.transno) close(); });
  document.addEventListener('cyberhub:sale-details-open', event => open(event.detail));
  const observer = new MutationObserver(() => { if (selected && !active()) close(); });
  observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(title, { childList: true, characterData: true, subtree: true });
})();
