(function(){
  const STORAGE_KEY = 'electronics-inventory-products';
  let products = [];
  let currentEditInternalId = null;
  let currentDeleteInternalId = null;
  let searchTerm = '';

  // ---------- Storage helpers (browser localStorage, works fully offline) ----------
  async function loadProducts(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      products = raw ? JSON.parse(raw) : [];
    }catch(e){
      products = [];
    }
  }
  async function persist(){
    try{
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    }catch(e){
      showToast('Could not save changes. Please try again.', true);
    }
  }

  // ---------- Utilities ----------
  function uid(){
    return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,9);
  }
  function escapeHtml(str){
    const d = document.createElement('div');
    d.textContent = str == null ? '' : String(str);
    return d.innerHTML;
  }
  function statusOf(expiryDateStr){
    const today = new Date(); today.setHours(0,0,0,0);
    const exp = new Date(expiryDateStr + 'T00:00:00');
    const days = Math.round((exp - today) / 86400000);
    if(days < 0) return 'expired';
    if(days <= 30) return 'expiring';
    return 'fresh';
  }
  function statusLabel(s){
    return s === 'expired' ? 'Expired' : s === 'expiring' ? 'Expiring soon' : 'Fresh';
  }
  function formatDate(str){
    const d = new Date(str + 'T00:00:00');
    return d.toLocaleDateString(undefined, {year:'numeric', month:'short', day:'numeric'});
  }
  let toastTimer = null;
  function showToast(msg, isError){
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast' + (isError ? ' error' : ''); }, 2600);
  }
  function isDuplicateId(productId, excludeInternalId){
    const norm = productId.trim().toLowerCase();
    return products.some(p => p.product_id.trim().toLowerCase() === norm && p.internal_id !== excludeInternalId);
  }

  // ---------- Tabs ----------
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-' + btn.dataset.tab).classList.add('active');
      if(btn.dataset.tab === 'list') renderList();
    });
  });

  // ---------- Render list ----------
  function updateStats(){
    let expiring = 0, expired = 0;
    products.forEach(p => {
      const s = statusOf(p.expiry_date);
      if(s === 'expiring') expiring++;
      if(s === 'expired') expired++;
    });
    document.getElementById('stat-total').textContent = products.length;
    document.getElementById('stat-expiring').textContent = expiring;
    document.getElementById('stat-expired').textContent = expired;
  }

  function renderList(){
    updateStats();
    const listEl = document.getElementById('product-list');
    const emptyEl = document.getElementById('empty-state');
    const term = searchTerm.trim().toLowerCase();

    let visible = products;
    if(term){
      visible = products.filter(p =>
        p.product_name.toLowerCase().includes(term) ||
        p.product_id.toLowerCase().includes(term) ||
        p.country_of_origin.toLowerCase().includes(term)
      );
    }

    // sort: expired first, then expiring, then fresh, then by name
    const order = {expired:0, expiring:1, fresh:2};
    visible = [...visible].sort((a,b) => {
      const sa = statusOf(a.expiry_date), sb = statusOf(b.expiry_date);
      if(order[sa] !== order[sb]) return order[sa]-order[sb];
      return a.product_name.localeCompare(b.product_name);
    });

    if(products.length === 0){
      listEl.innerHTML = '';
      emptyEl.style.display = 'block';
      document.getElementById('empty-title').textContent = 'No products yet';
      document.getElementById('empty-sub').textContent = 'Add your first electronic product to start the ledger.';
      return;
    }
    if(visible.length === 0){
      listEl.innerHTML = '';
      emptyEl.style.display = 'block';
      document.getElementById('empty-title').textContent = 'No matches';
      document.getElementById('empty-sub').textContent = 'Try a different search term.';
      return;
    }
    emptyEl.style.display = 'none';

    listEl.innerHTML = visible.map(p => {
      const s = statusOf(p.expiry_date);
      return `
        <div class="card status-${s}" data-internal-id="${escapeHtml(p.internal_id)}">
          <div class="card-main">
            <div class="card-title-row">
              <span class="product-name">${escapeHtml(p.product_name)}</span>
              <span class="id-pill">${escapeHtml(p.product_id)}</span>
              <span class="status-chip status-${s}">${statusLabel(s)}</span>
            </div>
            <div class="card-meta">
              <span>Qty <b>${escapeHtml(p.quantity)}</b></span>
              <span>Expires <b>${formatDate(p.expiry_date)}</b></span>
              <span>Origin <b>${escapeHtml(p.country_of_origin)}</b></span>
            </div>
          </div>
          <div class="card-actions">
            <button class="icon-btn edit" data-action="edit" data-internal-id="${escapeHtml(p.internal_id)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
              Edit
            </button>
            <button class="icon-btn del" data-action="delete" data-internal-id="${escapeHtml(p.internal_id)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
              Delete
            </button>
          </div>
        </div>`;
    }).join('');
  }

  document.getElementById('product-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if(!btn) return;
    const id = btn.dataset.internalId;
    if(btn.dataset.action === 'edit') openEditModal(id);
    if(btn.dataset.action === 'delete') openDeleteModal(id);
  });

  document.getElementById('search-input').addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderList();
  });

  // ---------- Field validation helpers ----------
  function setFieldError(fieldEl, hasError){
    fieldEl.classList.toggle('has-error', hasError);
  }
  function validateForm(prefix, excludeInternalId){
    let valid = true;
    const name = document.getElementById(prefix + '-product_name').value.trim();
    const pid = document.getElementById(prefix + '-product_id').value.trim();
    const qty = document.getElementById(prefix + '-quantity').value;
    const expiry = document.getElementById(prefix + '-expiry_date').value;
    const country = document.getElementById(prefix + '-country_of_origin').value.trim();

    setFieldError(document.getElementById(prefix + '-field-name'), !name);
    if(!name) valid = false;

    const idInvalid = !pid || isDuplicateId(pid, excludeInternalId);
    setFieldError(document.getElementById(prefix + '-field-id'), idInvalid);
    if(idInvalid) valid = false;

    const qtyInvalid = qty === '' || isNaN(qty) || Number(qty) < 0;
    setFieldError(document.getElementById(prefix + '-field-qty'), qtyInvalid);
    if(qtyInvalid) valid = false;

    setFieldError(document.getElementById(prefix + '-field-expiry'), !expiry);
    if(!expiry) valid = false;

    setFieldError(document.getElementById(prefix + '-field-country'), !country);
    if(!country) valid = false;

    return valid ? {product_name:name, product_id:pid, quantity:Number(qty), expiry_date:expiry, country_of_origin:country} : null;
  }

  // ---------- Add form ----------
  const addForm = document.getElementById('add-form');
  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = validateForm('add', null);
    if(!data) return;
    products.push({internal_id: uid(), ...data});
    await persist();
    addForm.reset();
    ['add-field-name','add-field-id','add-field-qty','add-field-expiry','add-field-country'].forEach(id => setFieldError(document.getElementById(id), false));
    showToast(`"${data.product_name}" added to inventory.`);
    tabBtns.forEach(b => b.classList.remove('active'));
    document.getElementById('tab-btn-list').classList.add('active');
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view-list').classList.add('active');
    renderList();
  });
  document.getElementById('add-clear-btn').addEventListener('click', () => {
    addForm.reset();
    ['add-field-name','add-field-id','add-field-qty','add-field-expiry','add-field-country'].forEach(id => setFieldError(document.getElementById(id), false));
  });

  // ---------- Edit modal ----------
  function openEditModal(internalId){
    const p = products.find(x => x.internal_id === internalId);
    if(!p) return;
    currentEditInternalId = internalId;
    document.getElementById('edit-internal-id').value = internalId;
    document.getElementById('edit-product_name').value = p.product_name;
    document.getElementById('edit-product_id').value = p.product_id;
    document.getElementById('edit-quantity').value = p.quantity;
    document.getElementById('edit-expiry_date').value = p.expiry_date;
    document.getElementById('edit-country_of_origin').value = p.country_of_origin;
    ['edit-field-name','edit-field-id','edit-field-qty','edit-field-expiry','edit-field-country'].forEach(id => setFieldError(document.getElementById(id), false));
    document.getElementById('edit-overlay').classList.add('active');
  }
  function closeEditModal(){
    document.getElementById('edit-overlay').classList.remove('active');
    currentEditInternalId = null;
  }
  document.getElementById('edit-discard-btn').addEventListener('click', closeEditModal);
  document.getElementById('edit-save-btn').addEventListener('click', async () => {
    const data = validateForm('edit', currentEditInternalId);
    if(!data) return;
    const idx = products.findIndex(p => p.internal_id === currentEditInternalId);
    if(idx === -1) return;
    products[idx] = {internal_id: currentEditInternalId, ...data};
    await persist();
    showToast(`"${data.product_name}" updated.`);
    closeEditModal();
    renderList();
  });
  document.getElementById('edit-overlay').addEventListener('click', (e) => {
    if(e.target.id === 'edit-overlay') closeEditModal();
  });

  // ---------- Delete modal ----------
  function openDeleteModal(internalId){
    const p = products.find(x => x.internal_id === internalId);
    if(!p) return;
    currentDeleteInternalId = internalId;
    document.getElementById('delete-name').textContent = p.product_name;
    document.getElementById('delete-id').textContent = p.product_id;
    document.getElementById('delete-overlay').classList.add('active');
  }
  function closeDeleteModal(){
    document.getElementById('delete-overlay').classList.remove('active');
    currentDeleteInternalId = null;
  }
  document.getElementById('delete-cancel-btn').addEventListener('click', closeDeleteModal);
  document.getElementById('delete-confirm-btn').addEventListener('click', async () => {
    const p = products.find(x => x.internal_id === currentDeleteInternalId);
    products = products.filter(x => x.internal_id !== currentDeleteInternalId);
    await persist();
    showToast(p ? `"${p.product_name}" deleted.` : 'Product deleted.');
    closeDeleteModal();
    renderList();
  });
  document.getElementById('delete-overlay').addEventListener('click', (e) => {
    if(e.target.id === 'delete-overlay') closeDeleteModal();
  });

  // Escape key closes modals
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Escape'){
      closeEditModal();
      closeDeleteModal();
    }
  });

  // ---------- Init ----------
  (async function init(){
    await loadProducts();
    renderList();
  })();
})();
