/* app.js - Client Expense Tracker Frontend Controller */

(function () {
  'use strict';

  // --- STATE MANAGEMENT ---
  let state = {
    clients: [],
    categories: [],
    chartData: {},
    webhookSettings: {},
    currentCurrency: 'Rs',
    activeTab: 'dashboard',
    searchQuery: '',
    tableSort: { key: 'name', desc: false },
    currentPage: 1,
    itemsPerPage: 8,
    visibleColumns: {
      name: true,
      totalExpenses: true,
      paidExpenses: true,
      unpaidExpenses: true,
      unbilledExpenses: true,
      transactions: true,
      lastExpense: true
    }
  };

  // Static currency definitions with non-serializable format functions
  const CURRENCY_FORMATS = {
    Rs: { symbol: "₹", rate: 1.0, format: (val) => `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
    USD: { symbol: "$", rate: 0.012, format: (val) => `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
    AED: { symbol: "AED", rate: 0.044, format: (val) => `AED ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
    Euro: { symbol: "€", rate: 0.011, format: (val) => `€${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
    Rub: { symbol: "₽", rate: 1.10, format: (val) => `${val.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽` }
  };

  // Chart References
  let lineChartInstance = null;
  let donutChartInstance = null;

  // LocalStorage keys
  const STORAGE_KEY = 'EXPENSE_TRACKER_STATE_V1';

  // --- UTILITY: CURRENCY CONVERSION & FORMATTING ---
  function getCurrencyConfig() {
    return CURRENCY_FORMATS[state.currentCurrency];
  }

  function convertValue(baseValueInRs) {
    const config = getCurrencyConfig();
    return baseValueInRs * config.rate;
  }

  function formatCurrency(baseValueInRs) {
    const config = getCurrencyConfig();
    const converted = convertValue(baseValueInRs);
    return config.format(converted);
  }

  // --- TOAST NOTIFICATIONS ---
  function showToast(title, desc, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-circle-xmark';
    if (type === 'warning') iconClass = 'fa-solid fa-circle-exclamation';

    toast.innerHTML = `
      <span class="toast-icon"><i class="${iconClass}"></i></span>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-desc">${desc}</div>
      </div>
    `;
    container.appendChild(toast);
    
    // Animate in
    setTimeout(() => toast.classList.add('active'), 50);

    // Auto remove
    setTimeout(() => {
      toast.classList.remove('active');
      setTimeout(() => toast.remove(), 400);
    }, 4500);
  }

  // --- WEBHOOK SIMULATION DISPATCH ---
  function dispatchWebhookEvent(eventType, data) {
    const settings = state.webhookSettings;
    if (!settings.enabled) {
      console.log(`Webhook disabled. Skipping event: ${eventType}`);
      return;
    }

    if (!settings.events[eventType]) {
      console.log(`Not subscribed to event: ${eventType}. Skipping.`);
      return;
    }

    const payload = {
      id: `evt_${Math.random().toString(36).substring(2, 11)}`,
      event: eventType,
      timestamp: new Date().toISOString(),
      webhook_secret: settings.secret,
      data: data
    };

    // Simulate standard webhook POST request flow
    console.log(`Webhook POST to ${settings.url}`, payload);

    const logEntry = {
      id: `whlog_${Date.now()}`,
      event: eventType,
      timestamp: new Date().toISOString(),
      status: 200,
      statusText: "OK",
      payload: payload
    };

    // Append to logs
    state.webhookSettings.logs.unshift(logEntry);
    saveState();
    
    // Update logs UI if active
    if (state.activeTab === 'settings') {
      renderWebhookLogs();
    }

    // Trigger visual toast
    showToast(
      "Webhook Triggered", 
      `Dispatched ${eventType} event successfully to ${settings.url.substring(0, 30)}...`, 
      "success"
    );
  }

  // --- DATA LOADING & PERSISTENCE ---
  function loadState() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        state = JSON.parse(stored);
        // Ensure defaults if fields are missing in migration
        if (!state.activeTab) state.activeTab = 'dashboard';
        if (!state.searchQuery) state.searchQuery = '';
        if (!state.tableSort) state.tableSort = { key: 'name', desc: false };
        if (!state.currentPage) state.currentPage = 1;
        if (!state.itemsPerPage) state.itemsPerPage = 8;
        if (!state.visibleColumns) {
          state.visibleColumns = {
            name: true,
            totalExpenses: true,
            paidExpenses: true,
            unpaidExpenses: true,
            unbilledExpenses: true,
            transactions: true,
            lastExpense: true
          };
        }
      } catch (e) {
        console.error("Error reading stored state, loading default mock data.", e);
        initializeDefaultState();
      }
    } else {
      initializeDefaultState();
    }
  }

  function initializeDefaultState() {
    const mock = window.ExpenseTrackerData;
    state.clients = mock.clients;
    state.categories = mock.categories;
    state.chartData = mock.chartData;
    state.webhookSettings = mock.webhookSettings;
    saveState();
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // --- UI RENDERERS ---

  // Update KPI displays in top bar and dashboard cards
  function renderKPIs() {
    // Math checks
    let totalExps = 0;
    let unpaidExps = 0;
    let unbilledExps = 0;
    let clientCount = state.clients.length;

    state.clients.forEach(c => {
      totalExps += c.totalExpenses;
      unpaidExps += c.unpaidExpenses;
      unbilledExps += c.unbilledExpenses;
    });

    const avgExpPerClient = clientCount > 0 ? Math.round(totalExps / clientCount) : 0;

    // Set text contents formatted
    // Match screenshot totals if base data remains unchanged (₹12,45,680 is standard total)
    document.getElementById('kpi-total-expenses').textContent = formatCurrency(totalExps);
    document.getElementById('kpi-total-clients').textContent = clientCount.toString();
    document.getElementById('kpi-avg-expense').textContent = formatCurrency(avgExpPerClient);
    document.getElementById('kpi-unbilled').textContent = formatCurrency(unbilledExps);
    
    // Display updates
    document.getElementById('currency-select').value = state.currentCurrency;
  }

  // Draw Charts
  function renderCharts(filter = 'daily') {
    // 1. Line Chart rendering
    const lineCtx = document.getElementById('expensesLineChart').getContext('2d');
    const chartContext = state.chartData[filter];
    const convertedData = chartContext.data.map(v => convertValue(v));
    const symbol = getCurrencyConfig().symbol;

    if (lineChartInstance) {
      lineChartInstance.destroy();
    }

    // Create Gradient for Line Fill
    const gradient = lineCtx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.45)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.00)');

    lineChartInstance = new Chart(lineCtx, {
      type: 'line',
      data: {
        labels: chartContext.labels,
        datasets: [{
          label: `Expenses (${state.currentCurrency})`,
          data: convertedData,
          borderColor: '#3b82f6',
          borderWidth: 3,
          pointBackgroundColor: '#3b82f6',
          pointHoverRadius: 6,
          pointHoverBackgroundColor: '#ffffff',
          pointHoverBorderColor: '#3b82f6',
          pointHoverBorderWidth: 3,
          tension: 0.4, // Smooth waves matching screenshot
          fill: true,
          backgroundColor: gradient
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              label: function (context) {
                return `Expenses: ${symbol} ${context.parsed.y.toLocaleString()}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#64748b', font: { family: 'Plus Jakarta Sans', size: 11 } }
          },
          y: {
            grid: { color: '#f1f5f9' },
            ticks: { 
              color: '#64748b', 
              font: { family: 'Plus Jakarta Sans', size: 11 },
              callback: function(value) {
                return symbol + value.toLocaleString();
              }
            }
          }
        }
      }
    });

    // 2. Donut Chart rendering
    const donutCtx = document.getElementById('categoriesDonutChart').getContext('2d');
    const donutData = state.categories.map(c => convertValue(c.value));
    const donutLabels = state.categories.map(c => c.name);
    const donutColors = state.categories.map(c => c.color);

    if (donutChartInstance) {
      donutChartInstance.destroy();
    }

    donutChartInstance = new Chart(donutCtx, {
      type: 'doughnut',
      data: {
        labels: donutLabels,
        datasets: [{
          data: donutData,
          backgroundColor: donutColors,
          borderWidth: 4,
          borderColor: '#ffffff',
          hoverOffset: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (context) {
                return ` ${context.label}: ${symbol} ${context.parsed.toLocaleString()}`;
              }
            }
          }
        }
      }
    });

    // Donut Legend building
    const legendContainer = document.getElementById('donut-legend');
    legendContainer.innerHTML = '';

    const totalD = state.categories.reduce((acc, c) => acc + c.value, 0);

    state.categories.forEach(cat => {
      const percentage = totalD > 0 ? ((cat.value / totalD) * 100).toFixed(1) : '0.0';
      const li = document.createElement('li');
      li.className = 'donut-legend-item';
      li.innerHTML = `
        <span class="donut-legend-label">
          <span class="donut-legend-dot" style="background-color: ${cat.color}"></span>
          <span>${cat.name}</span>
        </span>
        <div class="donut-legend-values">
          <span class="donut-legend-value">${formatCurrency(cat.value)}</span>
          <span class="donut-legend-pct">(${percentage}%)</span>
        </div>
      `;
      legendContainer.appendChild(li);
    });
  }

  // Clients Table Rendering
  function renderClientsTable() {
    const tbody = document.getElementById('clients-table-body');
    tbody.innerHTML = '';

    // Filter by search query
    let filtered = state.clients.filter(c => 
      c.name.toLowerCase().includes(state.searchQuery.toLowerCase())
    );

    // Apply Sorting
    const sortKey = state.tableSort.key;
    const isDesc = state.tableSort.desc;
    filtered.sort((a, b) => {
      let valA = a[sortKey];
      let valB = b[sortKey];

      if (typeof valA === 'string') {
        return isDesc ? valB.localeCompare(valA) : valA.localeCompare(valB);
      } else {
        return isDesc ? valB - valA : valA - valB;
      }
    });

    // Pagination checks
    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / state.itemsPerPage);
    if (state.currentPage > totalPages && totalPages > 0) {
      state.currentPage = totalPages;
    }

    const startIndex = (state.currentPage - 1) * state.itemsPerPage;
    const endIndex = Math.min(startIndex + state.itemsPerPage, totalItems);
    const paginated = filtered.slice(startIndex, endIndex);

    // Update Pagination Summary Label
    const summaryLabel = document.getElementById('pagination-summary');
    if (totalItems > 0) {
      summaryLabel.textContent = `Showing ${startIndex + 1} to ${endIndex} of ${totalItems} clients`;
    } else {
      summaryLabel.textContent = `Showing 0 to 0 of 0 clients`;
    }

    // Build Table Rows
    if (paginated.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 32px 0;">No clients found matching "${state.searchQuery}"</td></tr>`;
      renderPaginationButtons(totalPages);
      return;
    }

    paginated.forEach(c => {
      const tr = document.createElement('tr');
      
      const initials = c.name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

      // Render columns conditionally based on column customizer state
      tr.innerHTML = `
        ${state.visibleColumns.name ? `
          <td>
            <div class="client-name-cell">
              <span class="client-initials">${initials}</span>
              <span>${c.name}</span>
            </div>
          </td>
        ` : ''}
        ${state.visibleColumns.totalExpenses ? `<td><strong>${formatCurrency(c.totalExpenses)}</strong></td>` : ''}
        ${state.visibleColumns.paidExpenses ? `<td><span class="badge badge-paid">${formatCurrency(c.paidExpenses)}</span></td>` : ''}
        ${state.visibleColumns.unpaidExpenses ? `<td><span class="badge badge-unpaid">${formatCurrency(c.unpaidExpenses)}</span></td>` : ''}
        ${state.visibleColumns.unbilledExpenses ? `<td><span class="badge badge-unbilled">${formatCurrency(c.unbilledExpenses)}</span></td>` : ''}
        ${state.visibleColumns.transactions ? `<td>${c.transactions}</td>` : ''}
        ${state.visibleColumns.lastExpense ? `<td>${formatDate(c.lastExpense)}</td>` : ''}
        <td>
          <button class="action-dot-btn" title="Actions" onclick="alert('Action options for ${c.name}: Edit Details, View Ledger, Delete Client.')">
            <i class="fa-solid fa-ellipsis-vertical"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    renderPaginationButtons(totalPages);
    renderHeaderSortIndicators();
  }

  function renderPaginationButtons(totalPages) {
    const container = document.getElementById('pagination-buttons');
    container.innerHTML = '';

    if (totalPages <= 1) return;

    // Previous Button
    const prevBtn = document.createElement('button');
    prevBtn.className = 'pagination-btn';
    prevBtn.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
    prevBtn.disabled = state.currentPage === 1;
    prevBtn.addEventListener('click', () => {
      state.currentPage--;
      renderClientsTable();
    });
    container.appendChild(prevBtn);

    // Number Buttons
    for (let i = 1; i <= totalPages; i++) {
      const numBtn = document.createElement('button');
      numBtn.className = `pagination-btn ${state.currentPage === i ? 'active' : ''}`;
      numBtn.textContent = i;
      numBtn.addEventListener('click', () => {
        state.currentPage = i;
        renderClientsTable();
      });
      container.appendChild(numBtn);
    }

    // Next Button
    const nextBtn = document.createElement('button');
    nextBtn.className = 'pagination-btn';
    nextBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
    nextBtn.disabled = state.currentPage === totalPages;
    nextBtn.addEventListener('click', () => {
      state.currentPage++;
      renderClientsTable();
    });
    container.appendChild(nextBtn);
  }

  function renderHeaderSortIndicators() {
    const headers = document.querySelectorAll('#clients-table th[data-sort-key]');
    headers.forEach(th => {
      const key = th.getAttribute('data-sort-key');
      const icon = th.querySelector('i');
      if (state.tableSort.key === key) {
        if (state.tableSort.desc) {
          icon.className = 'fa-solid fa-sort-down';
          icon.style.color = 'var(--text-main)';
        } else {
          icon.className = 'fa-solid fa-sort-up';
          icon.style.color = 'var(--text-main)';
        }
      } else {
        icon.className = 'fa-solid fa-sort';
        icon.style.color = 'var(--text-light)';
      }
    });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // Render Webhook Settings Controls & Log List
  function renderWebhookSettingsPage() {
    const settings = state.webhookSettings;
    
    document.getElementById('wh-toggle-status').checked = settings.enabled;
    document.getElementById('wh-url').value = settings.url;
    document.getElementById('wh-secret').value = settings.secret;
    
    // Checks
    document.querySelectorAll('.event-sub-check').forEach(chk => {
      const ev = chk.getAttribute('data-event');
      chk.checked = !!settings.events[ev];
    });

    renderWebhookLogs();
  }

  function renderWebhookLogs() {
    const listContainer = document.getElementById('wh-delivery-log-list');
    listContainer.innerHTML = '';

    const logs = state.webhookSettings.logs;

    if (logs.length === 0) {
      listContainer.innerHTML = `<div style="text-align: center; font-size: 13px; color: var(--text-muted); padding: 24px; border: 1px dashed #e2e8f0; border-radius: var(--radius-md);">No deliveries recorded yet. Trigger events to view logs.</div>`;
      return;
    }

    logs.forEach(log => {
      const item = document.createElement('div');
      item.className = 'wh-log-item';
      
      const statusClass = log.status === 200 ? 'wh-log-status-200' : 'wh-log-status-500';
      const arrowIcon = 'fa-solid fa-chevron-down';

      item.innerHTML = `
        <div class="wh-log-item-header">
          <div class="wh-log-meta-left">
            <span class="wh-log-status-pill ${statusClass}">${log.status} ${log.statusText}</span>
            <span class="wh-log-event-name">${log.event}</span>
            <span class="wh-log-time">${new Date(log.timestamp).toLocaleTimeString()}</span>
          </div>
          <div>
            <i class="${arrowIcon}" style="font-size: 12px; color: var(--text-muted);"></i>
          </div>
        </div>
        <div class="wh-log-item-body">${JSON.stringify(log.payload, null, 2)}</div>
      `;

      // Header click collapse toggle
      item.querySelector('.wh-log-item-header').addEventListener('click', () => {
        item.classList.toggle('active');
        const icon = item.querySelector('.wh-log-item-header i');
        if (item.classList.contains('active')) {
          icon.className = 'fa-solid fa-chevron-up';
        } else {
          icon.className = 'fa-solid fa-chevron-down';
        }
      });

      listContainer.appendChild(item);
    });
  }

  // Populate Add Expense Client selector
  function populateModalSelectors() {
    const select = document.getElementById('expense-client-select');
    select.innerHTML = '<option value="" disabled selected>-- Select a Client --</option>';
    
    // Sort clients alphabetically for easier selection
    const sorted = [...state.clients].sort((a, b) => a.name.localeCompare(b.name));
    sorted.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      select.appendChild(opt);
    });
  }

  // Column checkboxes rendering
  function renderColumnCustomizerCheckboxes() {
    const container = document.getElementById('column-checkboxes');
    container.innerHTML = '';

    const cols = [
      { key: 'name', label: 'Client Name' },
      { key: 'totalExpenses', label: 'Total Expenses' },
      { key: 'paidExpenses', label: 'Paid Expenses' },
      { key: 'unpaidExpenses', label: 'Unpaid Expenses' },
      { key: 'unbilledExpenses', label: 'Unbilled Expenses' },
      { key: 'transactions', label: 'Transactions' },
      { key: 'lastExpense', label: 'Last Expense' }
    ];

    cols.forEach(col => {
      const label = document.createElement('label');
      label.className = 'column-checkbox-item';
      label.innerHTML = `
        <input type="checkbox" data-col="${col.key}" ${state.visibleColumns[col.key] ? 'checked' : ''}>
        <span>${col.label}</span>
      `;

      label.querySelector('input').addEventListener('change', (e) => {
        const key = e.target.getAttribute('data-col');
        state.visibleColumns[key] = e.target.checked;
        saveState();
        renderClientsTable();
        // Hide/show actual header elements to keep alignment clean
        updateTableHeaderVisibility();
      });

      container.appendChild(label);
    });
  }

  function updateTableHeaderVisibility() {
    const table = document.getElementById('clients-table');
    const headers = table.querySelectorAll('thead th');
    
    // Map columns index matching visible state
    const colsList = ['name', 'totalExpenses', 'paidExpenses', 'unpaidExpenses', 'unbilledExpenses', 'transactions', 'lastExpense'];
    
    colsList.forEach((colKey, index) => {
      const visible = state.visibleColumns[colKey];
      if (headers[index]) {
        headers[index].style.display = visible ? '' : 'none';
      }
    });
  }

  // --- ACTIONS & OPERATION LOGIC ---

  function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
  }

  function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
  }

  // Create Client trigger
  function handleAddClient() {
    const name = document.getElementById('client-name-input').value.trim();
    const initialUnbilled = parseFloat(document.getElementById('client-unbilled-input').value) || 0;
    const initialPaid = parseFloat(document.getElementById('client-paid-input').value) || 0;

    if (!name) {
      showToast("Validation Error", "Client name is required.", "error");
      return;
    }

    // Check duplicate
    if (state.clients.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      showToast("Duplicate Client", "A client with this name already exists.", "warning");
      return;
    }

    const total = initialUnbilled + initialPaid;

    const newClient = {
      id: `c_${Date.now()}`,
      name: name,
      totalExpenses: total,
      paidExpenses: initialPaid,
      unpaidExpenses: 0,
      unbilledExpenses: initialUnbilled,
      transactions: total > 0 ? 1 : 0,
      lastExpense: total > 0 ? new Date().toISOString().split('T')[0] : null
    };

    state.clients.push(newClient);
    saveState();

    // Trigger webhook dispatch
    dispatchWebhookEvent('client.added', {
      id: newClient.id,
      name: newClient.name,
      totalExpenses: newClient.totalExpenses,
      paidExpenses: newClient.paidExpenses,
      unbilledExpenses: newClient.unbilledExpenses,
      transactions: newClient.transactions
    });

    // Reset Form
    document.getElementById('add-client-form').reset();
    closeModal('add-client-modal');
    
    // UI Update
    renderKPIs();
    renderClientsTable();
    populateModalSelectors();
    
    showToast("Success", `Client "${name}" created successfully.`, "success");
  }

  // Log Expense trigger
  function handleLogExpense() {
    const clientId = document.getElementById('expense-client-select').value;
    const amount = parseFloat(document.getElementById('expense-amount-input').value);
    const category = document.getElementById('expense-category-select').value;
    const type = document.getElementById('expense-type-select').value; // 'unbilled', 'unpaid', 'paid'
    const desc = document.getElementById('expense-desc-input').value.trim();

    if (!clientId) {
      showToast("Validation Error", "Please select a client.", "error");
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      showToast("Validation Error", "Please enter a valid expense amount.", "error");
      return;
    }
    if (!desc) {
      showToast("Validation Error", "Please enter an expense description.", "error");
      return;
    }

    const client = state.clients.find(c => c.id === clientId);
    if (!client) {
      showToast("System Error", "Selected client not found.", "error");
      return;
    }

    // Mutate client totals
    client.transactions++;
    client.lastExpense = new Date().toISOString().split('T')[0];

    if (type === 'paid') {
      client.paidExpenses += amount;
      client.totalExpenses += amount;
    } else if (type === 'unpaid') {
      client.unpaidExpenses += amount;
      client.totalExpenses += amount;
    } else if (type === 'unbilled') {
      client.unbilledExpenses += amount;
      // unbilled is added to client.totalExpenses in our design (matches initial mock sum checks)
      client.totalExpenses += amount;
    }

    // Mutate Category distribution details
    const catObject = state.categories.find(cat => cat.name === category);
    if (catObject) {
      catObject.value += amount;
    } else {
      state.categories.push({ name: category, value: amount, color: "#6b7280" });
    }

    // Adjust Line Chart May value slightly to show trend updates
    // Append to May 31 daily value
    state.chartData.daily.data[state.chartData.daily.data.length - 1] += amount;

    saveState();

    // Trigger webhook dispatch
    dispatchWebhookEvent('expense.created', {
      clientId: client.id,
      clientName: client.name,
      amount: amount,
      category: category,
      type: type,
      description: desc,
      timestamp: new Date().toISOString()
    });

    // Reset Form
    document.getElementById('log-expense-form').reset();
    closeModal('log-expense-modal');

    // UI Update
    renderKPIs();
    renderCharts(getActiveChartFilter());
    renderClientsTable();

    showToast("Logged Expense", `Recorded expense of ${formatCurrency(amount)} for ${client.name}`, "success");
  }

  // Helper to read current line chart toggle filter
  function getActiveChartFilter() {
    const activePill = document.querySelector('.filter-pill.active');
    return activePill ? activePill.getAttribute('data-chart-filter') : 'daily';
  }

  // Regenerate Webhook Secrets
  function handleRegenWebhookSecret() {
    const chars = 'abcdef0123456789';
    let newSecret = 'whsec_';
    for (let i = 0; i < 32; i++) {
      newSecret += chars[Math.floor(Math.random() * chars.length)];
    }
    document.getElementById('wh-secret').value = newSecret;
    state.webhookSettings.secret = newSecret;
    saveState();
    showToast("Secret Regenerated", "Secret key updated successfully.", "info");
  }

  // Webhook Test trigger
  function handleSendWebhookTest() {
    const testPayload = {
      event: "webhook.test",
      timestamp: new Date().toISOString(),
      triggered_by: "Admin Manual Action",
      test_message: "Hello from your serverless expense tracker webhook test service!"
    };

    dispatchWebhookEvent("webhook.test", testPayload);
  }

  // Save webhook configs form
  function handleSaveWebhookConfigs() {
    const url = document.getElementById('wh-url').value.trim();
    const enabled = document.getElementById('wh-toggle-status').checked;

    if (!url) {
      showToast("Configuration Error", "Webhook Payload URL is required.", "error");
      return;
    }

    state.webhookSettings.url = url;
    state.webhookSettings.enabled = enabled;
    
    // Save subscriptions
    document.querySelectorAll('.event-sub-check').forEach(chk => {
      const ev = chk.getAttribute('data-event');
      state.webhookSettings.events[ev] = chk.checked;
    });

    saveState();
    showToast("Settings Saved", "Webhook parameters written to state.", "success");
  }

  // Clear deliveries console list
  function handleClearWebhookLogs() {
    state.webhookSettings.logs = [];
    saveState();
    renderWebhookLogs();
    showToast("Console Cleared", "Webhook dispatch logs removed.", "info");
  }

  // CSV and JSON Exports
  function exportTableData(format = 'csv') {
    const headers = ['Client Name', 'Total Expenses', 'Paid Expenses', 'Unpaid Expenses', 'Unbilled Expenses', 'Transactions', 'Last Expense'];
    const dataRows = state.clients.map(c => [
      c.name,
      c.totalExpenses,
      c.paidExpenses,
      c.unpaidExpenses,
      c.unbilledExpenses,
      c.transactions,
      c.lastExpense || 'N/A'
    ]);

    if (format === 'csv') {
      let csvContent = "data:text/csv;charset=utf-8," 
        + [headers.join(','), ...dataRows.map(e => e.map(val => `"${val}"`).join(","))].join("\n");
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `client_expenses_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("Export Successful", "CSV downloaded.", "success");
    } else if (format === 'json') {
      const jsonContent = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.clients, null, 2));
      const link = document.createElement("a");
      link.setAttribute("href", jsonContent);
      link.setAttribute("download", `client_expenses_report_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("Export Successful", "JSON configuration exported.", "success");
    }
  }

  // --- ATTACH EVENT LISTENERS ---
  function setupEventListeners() {
    
    // Sidebar Page Tab switches
    document.querySelectorAll('.menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const targetTab = e.currentTarget.getAttribute('data-target');
        
        // Settings / Dashboard toggle
        if (targetTab === 'dashboard' || targetTab === 'settings') {
          // Switch tabs UI
          document.querySelectorAll('.menu-item').forEach(mi => mi.classList.remove('active'));
          e.currentTarget.classList.add('active');
          
          document.querySelectorAll('.tab-content').forEach(view => view.classList.remove('active'));
          document.getElementById(`${targetTab}-view`).classList.add('active');
          
          state.activeTab = targetTab;
          saveState();
          
          if (targetTab === 'dashboard') {
            // Re-render dashboard graphics & tables to align
            setTimeout(() => {
              renderKPIs();
              renderCharts(getActiveChartFilter());
              renderClientsTable();
            }, 50);
          } else if (targetTab === 'settings') {
            renderWebhookSettingsPage();
          }
        } else {
          // Visual stub alert for other sidebar navigation pages
          alert(`This is a high-fidelity dashboard. The "${targetTab.toUpperCase()}" page is structured serverless-ready. In this demo, view features inside "Dashboard" or "Settings".`);
        }
      });
    });

    // Currency Switcher
    document.getElementById('currency-select').addEventListener('change', (e) => {
      state.currentCurrency = e.target.value;
      saveState();
      
      // Update displays
      renderKPIs();
      renderCharts(getActiveChartFilter());
      renderClientsTable();
      showToast("Currency Updated", `Switched pricing display to ${state.currentCurrency}`, "info");
    });

    // Global and table search filters
    const tableSearch = document.getElementById('table-search-input');
    tableSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.currentPage = 1; // Reset to page 1
      renderClientsTable();
    });

    // Global Header search input mimics table search for visual connection
    const headerSearch = document.getElementById('global-search-input');
    headerSearch.addEventListener('input', (e) => {
      tableSearch.value = e.target.value;
      state.searchQuery = e.target.value;
      state.currentPage = 1;
      renderClientsTable();
    });

    // Line Chart Filter Pills
    document.querySelectorAll('.filter-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
        e.target.classList.add('active');
        const filter = e.target.getAttribute('data-chart-filter');
        renderCharts(filter);
      });
    });

    // Table Header Sorting handlers
    const headers = document.querySelectorAll('#clients-table th[data-sort-key]');
    headers.forEach(th => {
      th.addEventListener('click', () => {
        const key = th.getAttribute('data-sort-key');
        if (state.tableSort.key === key) {
          state.tableSort.desc = !state.tableSort.desc;
        } else {
          state.tableSort.key = key;
          state.tableSort.desc = false;
        }
        state.currentPage = 1;
        saveState();
        renderClientsTable();
      });
    });

    // Modals Controls Opening triggers
    document.getElementById('open-add-client-btn').addEventListener('click', () => openModal('add-client-modal'));
    document.getElementById('open-log-expense-btn').addEventListener('click', () => openModal('log-expense-modal'));

    // Modal Closing triggers
    document.querySelectorAll('.modal-close-trigger').forEach(trigger => {
      trigger.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-overlay');
        if (modal) closeModal(modal.id);
      });
    });

    // Modals Submission triggers
    document.getElementById('save-client-btn').addEventListener('click', handleAddClient);
    document.getElementById('save-expense-btn').addEventListener('click', handleLogExpense);

    // Dropdowns toggling (Export and columns)
    setupDropdownControls('export-dropdown-btn', 'export-dropdown-wrapper');
    setupDropdownControls('columns-dropdown-btn', 'columns-dropdown-wrapper');

    // Export items click triggers
    document.getElementById('export-csv-btn').addEventListener('click', () => {
      exportTableData('csv');
      document.getElementById('export-dropdown-wrapper').classList.remove('active');
    });
    document.getElementById('export-json-btn').addEventListener('click', () => {
      exportTableData('json');
      document.getElementById('export-dropdown-wrapper').classList.remove('active');
    });

    // Webhooks Actions Form
    document.getElementById('wh-regen-secret-btn').addEventListener('click', handleRegenWebhookSecret);
    document.getElementById('wh-send-test-btn').addEventListener('click', handleSendWebhookTest);
    document.getElementById('wh-save-settings-btn').addEventListener('click', handleSaveWebhookConfigs);
    document.getElementById('wh-clear-logs-btn').addEventListener('click', handleClearWebhookLogs);

    // Dummy Notification bell click trigger
    document.getElementById('notification-bell-btn').addEventListener('click', () => {
      showToast("System Notifications", "All serverless integrations running correctly. No error payloads.", "info");
      document.querySelector('.notification-badge').style.display = 'none';
    });
  }

  // Handle dropdown open and click-outside closure
  function setupDropdownControls(btnId, wrapperId) {
    const btn = document.getElementById(btnId);
    const wrapper = document.getElementById(wrapperId);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      // Close other dropdowns first
      document.querySelectorAll('.dropdown-wrapper').forEach(w => {
        if (w.id !== wrapperId) w.classList.remove('active');
      });
      wrapper.classList.toggle('active');
    });

    document.addEventListener('click', (e) => {
      if (!wrapper.contains(e.target)) {
        wrapper.classList.remove('active');
      }
    });
  }

  // --- INITIALIZATION ON DOCUMENT LOAD ---
  function init() {
    loadState();
    setupEventListeners();
    
    // Render views based on active state tab
    if (state.activeTab === 'dashboard') {
      renderKPIs();
      renderCharts('daily');
      renderClientsTable();
    } else {
      // Set active sidebar item class matching settings
      document.querySelectorAll('.menu-item').forEach(mi => {
        mi.classList.toggle('active', mi.getAttribute('data-target') === 'settings');
      });
      document.querySelectorAll('.tab-content').forEach(view => {
        view.classList.toggle('active', view.id === 'settings-view');
      });
      renderWebhookSettingsPage();
    }

    populateModalSelectors();
    renderColumnCustomizerCheckboxes();
    updateTableHeaderVisibility();

    // Show initial greetings toast
    setTimeout(() => {
      showToast(
        "Welcome Back", 
        `Loaded client dashboard. Base values represented in local currencies.`,
        "info"
      );
    }, 1000);
  }

  // Trigger init on DOM loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
