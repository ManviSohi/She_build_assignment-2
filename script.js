// State Management & LocalStorage Keys
const STORAGE_KEY = 'student_wallet_transactions';
const THEME_KEY = 'student_wallet_theme';

let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let usdExchangeRate = 0.012; // Fallback rate (INR to USD)

// DOM Elements
const form = document.getElementById('transaction-form');
const descInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const typeInput = document.getElementById('type');
const categoryInput = document.getElementById('category');
const dateInput = document.getElementById('date');

const descError = document.getElementById('desc-error');
const amountError = document.getElementById('amount-error');
const dateError = document.getElementById('date-error');

const totalBalanceEl = document.getElementById('total-balance');
const convertedBalanceEl = document.getElementById('converted-balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');

const transactionListEl = document.getElementById('transaction-list');
const emptyStateEl = document.getElementById('empty-state');
const filterSelect = document.getElementById('filter-type');
const categoryChartEl = document.getElementById('category-chart');

const themeToggleBtn = document.getElementById('theme-toggle');
const exportCsvBtn = document.getElementById('export-csv-btn');

// Set default date to today
dateInput.valueAsDate = new Date();

// Fetch Live Exchange Rate (INR -> USD) using async/await
const fetchExchangeRate = async () => {
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/INR');
    if (!response.ok) throw new Error('Network response failed');
    const data = await response.json();
    if (data?.rates?.USD) {
      usdExchangeRate = data.rates.USD;
      updateSummary();
    }
  } catch (error) {
    console.warn('Using fallback USD exchange rate:', error.message);
  }
};

// Save transactions to localStorage
const saveTransactions = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
};

// Format currency in INR
const formatCurrency = (num) => {
  return `₹${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

// Validate Form Inputs
const validateForm = () => {
  let isValid = true;

  // Reset errors
  descError.textContent = '';
  amountError.textContent = '';
  dateError.textContent = '';

  const description = descInput.value.trim();
  const amount = parseFloat(amountInput.value);
  const date = dateInput.value;

  if (!description) {
    descError.textContent = 'Please enter a transaction description.';
    isValid = false;
  }

  if (isNaN(amount) || amount <= 0) {
    amountError.textContent = 'Amount must be a positive number greater than 0.';
    isValid = false;
  }

  if (!date) {
    dateError.textContent = 'Please select a valid date.';
    isValid = false;
  }

  return isValid;
};

// Update Summary Cards (Income, Expense, Balance & USD Conversion)
const updateSummary = () => {
  const income = transactions
    .filter(({ type }) => type === 'income')
    .reduce((sum, { amount }) => sum + amount, 0);

  const expense = transactions
    .filter(({ type }) => type === 'expense')
    .reduce((sum, { amount }) => sum + amount, 0);

  const balance = income - expense;
  const usdBalance = (balance * usdExchangeRate).toFixed(2);

  totalIncomeEl.textContent = `+${formatCurrency(income)}`;
  totalExpenseEl.textContent = `-${formatCurrency(expense)}`;
  totalBalanceEl.textContent = `${balance < 0 ? '-' : ''}${formatCurrency(balance)}`;
  convertedBalanceEl.textContent = `≈ $${usdBalance} USD (Live Rate)`;
};

// Render Category-Wise Expense Breakdown Chart
const renderCategoryChart = () => {
  const expenses = transactions.filter(({ type }) => type === 'expense');
  const totalExpense = expenses.reduce((sum, { amount }) => sum + amount, 0);

  if (expenses.length === 0) {
    categoryChartEl.innerHTML = `<p class="subtitle">Add expenses to view category breakdown.</p>`;
    return;
  }

  // Group expenses by category
  const categoryTotals = expenses.reduce((acc, { category, amount }) => {
    acc[category] = (acc[category] || 0) + amount;
    return acc;
  }, {});

  categoryChartEl.innerHTML = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => {
      const percentage = Math.round((amount / totalExpense) * 100);
      return `
        <div class="chart-row">
          <div class="chart-label">
            <span>${category}</span>
            <span>${formatCurrency(amount)} (${percentage}%)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${percentage}%"></div>
          </div>
        </div>
      `;
    })
    .join('');
};

// Render Transaction List
const renderTransactions = () => {
  const filterValue = filterSelect.value;
  const filteredTransactions = transactions.filter(({ type }) =>
    filterValue === 'all' ? true : type === filterValue
  );

  transactionListEl.innerHTML = '';

  if (filteredTransactions.length === 0) {
    emptyStateEl.style.display = 'block';
    return;
  }

  emptyStateEl.style.display = 'none';

  filteredTransactions.forEach(({ id, description, amount, type, category, date }) => {
    const li = document.createElement('li');
    li.className = `transaction-item ${type}`;

    const sign = type === 'income' ? '+' : '-';
    const amountClass = type === 'income' ? 'text-income' : 'text-expense';

    li.innerHTML = `
      <div class="tx-info">
        <h4>${description}</h4>
        <p class="tx-meta">${category} • ${date}</p>
      </div>
      <div class="tx-actions">
        <span class="tx-amount ${amountClass}">${sign}${formatCurrency(amount)}</span>
        <button class="delete-btn" data-id="${id}" aria-label="Delete ${description}">Delete</button>
      </div>
    `;

    transactionListEl.appendChild(li);
  });
};

// Refresh Entire UI
const updateUI = () => {
  updateSummary();
  renderTransactions();
  renderCategoryChart();
};

// Handle Form Submit
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validateForm()) return;

  const newTransaction = {
    id: Date.now().toString(),
    description: descInput.value.trim(),
    amount: parseFloat(amountInput.value),
    type: typeInput.value,
    category: categoryInput.value,
    date: dateInput.value
  };

  transactions = [newTransaction, ...transactions];
  saveTransactions();
  updateUI();

  // Reset form fields
  descInput.value = '';
  amountInput.value = '';
  dateInput.valueAsDate = new Date();
});

// Handle Delete via Event Delegation
transactionListEl.addEventListener('click', (e) => {
  if (e.target.classList.contains('delete-btn')) {
    const { id } = e.target.dataset;
    transactions = transactions.filter((tx) => tx.id !== id);
    saveTransactions();
    updateUI();
  }
});

// Handle Filter Change
filterSelect.addEventListener('change', renderTransactions);

// Export Transactions to CSV
exportCsvBtn.addEventListener('click', () => {
  if (transactions.length === 0) {
    alert('No transactions available to export.');
    return;
  }

  const headers = ['ID', 'Description', 'Amount', 'Type', 'Category', 'Date'];
  const rows = transactions.map(({ id, description, amount, type, category, date }) => [
    id,
    `"${description.replace(/"/g, '""')}"`,
    amount,
    type,
    category,
    date
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});

// Theme Toggle (Light / Dark Mode)
const applyTheme = (theme) => {
  document.documentElement.setAttribute('data-theme', theme);
  themeToggleBtn.textContent = theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
  localStorage.setItem(THEME_KEY, theme);
};

themeToggleBtn.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});

// Initialize App
const init = () => {
  const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(savedTheme);
  updateUI();
  fetchExchangeRate();
};

init();