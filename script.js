// Personal Budget Tracker Application
class BudgetTracker {
  constructor() {
    this.transactions = [];
    this.categories = {
      income: ['salary', 'freelance', 'investment', 'other_income'],
      expense: ['food', 'transport', 'shopping', 'entertainment', 'housing', 'utilities', 'healthcare', 'education', 'other_expense']
    };
    this.currentTransactionId = null;
    this.chart = null;
    this.currency = 'UZS'; // Uzbek Som
    
    this.initializeElements();
    this.loadFromLocalStorage();
    this.setupEventListeners();
    this.renderTransactions();
    this.updateSummary();
    this.updateCategoryFilter();
    this.renderChart();
    this.updateMonthlySummary();
    this.checkOverspending();
  }

  initializeElements() {
    // DOM Elements
    this.elements = {
      // Form elements
      transactionForm: document.getElementById('transaction-form'),
      descriptionInput: document.getElementById('description'),
      amountInput: document.getElementById('amount'),
      typeInput: document.getElementById('type'),
      categoryInput: document.getElementById('category'),
      dateInput: document.getElementById('date'),
      modalTitle: document.getElementById('modal-title'),
      
      // UI elements
      addTransactionBtn: document.getElementById('add-transaction-btn'),
      transactionModal: document.getElementById('transaction-modal'),
      closeModal: document.querySelector('.close'),
      transactionsList: document.getElementById('transactions-list'),
      filterCategory: document.getElementById('filter-category'),
      sortTransactions: document.getElementById('sort-transactions'),
      exportData: document.getElementById('export-data'),
      importData: document.getElementById('import-data'),
      importFile: document.getElementById('import-file'),
      themeSwitch: document.getElementById('theme-switch')
    };

    // Set today's date as default
    const today = new Date().toISOString().split('T')[0];
    this.elements.dateInput.value = today;
  }

  setupEventListeners() {
    // Add transaction button
    this.elements.addTransactionBtn.addEventListener('click', () => {
      this.openModal();
    });

    // Close modal
    this.elements.closeModal.addEventListener('click', () => {
      this.closeModal();
    });

    // Close modal when clicking outside
    window.addEventListener('click', (e) => {
      if (e.target === this.elements.transactionModal) {
        this.closeModal();
      }
    });

    // Form submission
    this.elements.transactionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveTransaction();
    });

    // Filter transactions
    this.elements.filterCategory.addEventListener('change', () => {
      this.renderTransactions();
    });

    // Sort transactions
    this.elements.sortTransactions.addEventListener('change', () => {
      this.renderTransactions();
    });

    // Export data
    this.elements.exportData.addEventListener('click', () => {
      this.exportData();
    });

    // Import data
    this.elements.importData.addEventListener('click', () => {
      this.elements.importFile.click();
    });

    this.elements.importFile.addEventListener('change', (e) => {
      this.importData(e.target.files[0]);
    });

    // Theme switch
    this.elements.themeSwitch.addEventListener('change', () => {
      this.toggleTheme();
    });

    // Type change to update categories
    this.elements.typeInput.addEventListener('change', () => {
      this.updateCategories();
    });
  }

  openModal(transaction = null) {
    this.currentTransactionId = transaction ? transaction.id : null;
    
    if (transaction) {
      // Edit mode
      this.elements.modalTitle.textContent = 'Tranzaksiyani Tahrirlash';
      this.elements.descriptionInput.value = transaction.description;
      this.elements.amountInput.value = Math.abs(transaction.amount);
      this.elements.typeInput.value = transaction.amount > 0 ? 'income' : 'expense';
      this.elements.categoryInput.value = transaction.category;
      this.elements.dateInput.value = transaction.date;
    } else {
      // Add mode
      this.elements.modalTitle.textContent = 'Yangi Tranzaksiya Qo\'shish';
      this.elements.transactionForm.reset();
      this.elements.dateInput.value = new Date().toISOString().split('T')[0];
    }
    
    this.updateCategories();
    this.elements.transactionModal.style.display = 'flex';
  }

  closeModal() {
    this.elements.transactionModal.style.display = 'none';
    this.elements.transactionForm.reset();
    this.currentTransactionId = null;
  }

  saveTransaction() {
    const description = this.elements.descriptionInput.value.trim();
    const amount = parseFloat(this.elements.amountInput.value);
    const type = this.elements.typeInput.value;
    const category = this.elements.categoryInput.value;
    const date = this.elements.dateInput.value;

    if (!description || !amount || !category || !date) {
      this.showNotification('Iltimos, barcha maydonlarni to\'ldiring', 'error');
      return;
    }

    if (amount <= 0) {
      this.showNotification('Miqdor noldan katta bo\'lishi kerak', 'error');
      return;
    }

    const transaction = {
      id: this.currentTransactionId || Date.now(),
      description,
      amount: type === 'income' ? amount : -amount,
      type,
      category,
      date
    };

    if (this.currentTransactionId) {
      // Update existing transaction
      const index = this.transactions.findIndex(t => t.id === this.currentTransactionId);
      if (index !== -1) {
        this.transactions[index] = transaction;
      }
    } else {
      // Add new transaction
      this.transactions.push(transaction);
    }

    this.saveToLocalStorage();
    this.renderTransactions();
    this.updateSummary();
    this.renderChart();
    this.updateMonthlySummary();
    this.checkOverspending();
    this.closeModal();
    this.showNotification(
      this.currentTransactionId ? 'Tranzaksiya muvaffaqiyatli yangilandi!' : 'Tranzaksiya muvaffaqiyatli qo\'shildi!',
      'success'
    );
  }

  deleteTransaction(id) {
    if (confirm('Haqiqatan ham bu tranzaksiyani o\'chirmoqchimisiz?')) {
      this.transactions = this.transactions.filter(transaction => transaction.id !== id);
      this.saveToLocalStorage();
      this.renderTransactions();
      this.updateSummary();
      this.renderChart();
      this.updateMonthlySummary();
      this.showNotification('Tranzaksiya muvaffaqiyatli o\'chirildi!', 'success');
    }
  }

  renderTransactions() {
    const filteredTransactions = this.getFilteredTransactions();
    const sortedTransactions = this.getSortedTransactions(filteredTransactions);

    if (sortedTransactions.length === 0) {
      this.elements.transactionsList.innerHTML = `
        <div class="no-transactions">
          <p>Tranzaksiyalar topilmadi. Birinchi tranzaksiyangizni qo'shing!</p>
        </div>
      `;
      return;
    }

    this.elements.transactionsList.innerHTML = sortedTransactions.map(transaction => {
      const isIncome = transaction.amount > 0;
      const formattedAmount = Math.abs(transaction.amount).toLocaleString('uz-UZ', {
        style: 'currency',
        currency: this.currency
      });
      
      const categoryLabel = this.getCategoryLabel(transaction.category);
      
      return `
        <div class="transaction-item ${isIncome ? 'income' : 'expense'}">
          <div class="transaction-details">
            <div class="transaction-header">
              <span class="transaction-description">${transaction.description}</span>
              <span class="transaction-category">${categoryLabel}</span>
            </div>
            <div class="transaction-meta">
              <span><i class="fas fa-calendar"></i> ${transaction.date}</span>
              <span><i class="fas fa-tag"></i> ${transaction.type === 'income' ? 'Daromad' : 'Chiqim'}</span>
            </div>
          </div>
          <div class="transaction-amount">${isIncome ? '+' : '-'}${formattedAmount}</div>
          <div class="transaction-actions">
            <button class="edit-btn" data-id="${transaction.id}">
              <i class="fas fa-edit"></i>
            </button>
            <button class="delete-btn" data-id="${transaction.id}">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    // Add event listeners to action buttons
    document.querySelectorAll('.edit-btn').forEach(button => {
      button.addEventListener('click', (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'));
        const transaction = this.transactions.find(t => t.id === id);
        this.openModal(transaction);
      });
    });

    document.querySelectorAll('.delete-btn').forEach(button => {
      button.addEventListener('click', (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'));
        this.deleteTransaction(id);
      });
    });
  }

  getFilteredTransactions() {
    const categoryFilter = this.elements.filterCategory.value;
    
    if (!categoryFilter) {
      return this.transactions;
    }
    
    return this.transactions.filter(transaction => transaction.category === categoryFilter);
  }

  getSortedTransactions(transactions) {
    const sortBy = this.elements.sortTransactions.value;
    
    return [...transactions].sort((a, b) => {
      switch (sortBy) {
        case 'date-desc':
          return new Date(b.date) - new Date(a.date);
        case 'date-asc':
          return new Date(a.date) - new Date(b.date);
        case 'amount-desc':
          return Math.abs(b.amount) - Math.abs(a.amount);
        case 'amount-asc':
          return Math.abs(a.amount) - Math.abs(b.amount);
        default:
          return new Date(b.date) - new Date(a.date);
      }
    });
  }

  updateSummary() {
    const totalIncome = this.transactions
      .filter(t => t.amount > 0)
      .reduce((sum, transaction) => sum + transaction.amount, 0);
      
    const totalExpenses = this.transactions
      .filter(t => t.amount < 0)
      .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
      
    const balance = totalIncome - totalExpenses;

    document.getElementById('total-income').textContent = totalIncome.toLocaleString('uz-UZ', {
      style: 'currency',
      currency: this.currency
    });
    
    document.getElementById('total-expenses').textContent = totalExpenses.toLocaleString('uz-UZ', {
      style: 'currency',
      currency: this.currency
    });
    
    document.getElementById('current-balance').textContent = balance.toLocaleString('uz-UZ', {
      style: 'currency',
      currency: this.currency
    });
    
    // Update balance color based on value
    const balanceElement = document.getElementById('current-balance');
    if (balance > 0) {
      balanceElement.style.color = 'var(--success-color)';
    } else if (balance < 0) {
      balanceElement.style.color = 'var(--danger-color)';
    } else {
      balanceElement.style.color = 'var(--text-color)';
    }
  }

  updateCategoryFilter() {
    const filterSelect = this.elements.filterCategory;
    filterSelect.innerHTML = '<option value="">Barcha Kategoriyalar</option>';
    
    // Add income categories
    const incomeOptGroup = document.createElement('optgroup');
    incomeOptGroup.label = 'Daromad';
    this.categories.income.forEach(category => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = this.getCategoryLabel(category);
      incomeOptGroup.appendChild(option);
    });
    filterSelect.appendChild(incomeOptGroup);
    
    // Add expense categories
    const expenseOptGroup = document.createElement('optgroup');
    expenseOptGroup.label = 'Chiqimlar';
    this.categories.expense.forEach(category => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = this.getCategoryLabel(category);
      expenseOptGroup.appendChild(option);
    });
    filterSelect.appendChild(expenseOptGroup);
  }

  updateCategories() {
    const type = this.elements.typeInput.value;
    const categorySelect = this.elements.categoryInput;
    
    // Clear current options except the first one
    categorySelect.innerHTML = '<option value="">Kategoriya tanlang</option>';
    
    // Add appropriate categories based on type
    const categories = this.categories[type];
    if (categories) {
      categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = this.getCategoryLabel(category);
        categorySelect.appendChild(option);
      });
    }
  }

  getCategoryLabel(categoryKey) {
    const labels = {
      salary: 'Maosh',
      freelance: 'Frilans',
      investment: 'Investitsiya',
      other_income: 'Boshqa Daromad',
      food: 'Oziq-ovqat',
      transport: 'Transport',
      shopping: 'Xaridlar',
      entertainment: 'Ko\'ngil ochish',
      housing: 'Uy',
      utilities: 'Kommunal',
      healthcare: 'Salomatlik',
      education: 'Ta\'lim',
      other_expense: 'Boshqa Chiqim'
    };
    
    return labels[categoryKey] || categoryKey;
  }

  renderChart() {
    const ctx = document.getElementById('expense-chart');
    
    // Destroy existing chart if it exists
    if (this.chart) {
      this.chart.destroy();
    }
    
    // Get expense data by category
    const expenseData = {};
    this.transactions
      .filter(t => t.amount < 0)
      .forEach(transaction => {
        const category = this.getCategoryLabel(transaction.category);
        if (!expenseData[category]) {
          expenseData[category] = 0;
        }
        expenseData[category] += Math.abs(transaction.amount);
      });
    
    const categories = Object.keys(expenseData);
    const amounts = Object.values(expenseData);
    
    if (categories.length === 0) {
      ctx.getContext('2d').clearRect(0, 0, ctx.width, ctx.height);
      return;
    }
    
    this.chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: categories,
        datasets: [{
          data: amounts,
          backgroundColor: [
            '#4361ee', '#3f37c9', '#4cc9f0', '#f72585', 
            '#f8961e', '#7209b7', '#4895ef', '#2ec4b6', '#e71d36'
          ],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: getComputedStyle(document.body).getPropertyValue('--text-color').trim(),
              font: {
                size: 12
              }
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const label = context.label || '';
                const value = context.raw || 0;
                return `${label}: ${value.toLocaleString('uz-UZ', {
                  style: 'currency',
                  currency: 'UZS'
                })}`;
              }
            }
          }
        }
      }
    });
  }

  updateMonthlySummary() {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    // Filter transactions for current month
    const monthlyTransactions = this.transactions.filter(transaction => {
      const transactionDate = new Date(transaction.date);
      return transactionDate.getMonth() === currentMonth && 
             transactionDate.getFullYear() === currentYear;
    });
    
    // Calculate top spending category
    const expenseByCategory = {};
    monthlyTransactions
      .filter(t => t.amount < 0)
      .forEach(transaction => {
        if (!expenseByCategory[transaction.category]) {
          expenseByCategory[transaction.category] = 0;
        }
        expenseByCategory[transaction.category] += Math.abs(transaction.amount);
      });
    
    let topCategory = '-';
    let maxExpense = 0;
    for (const [category, amount] of Object.entries(expenseByCategory)) {
      if (amount > maxExpense) {
        maxExpense = amount;
        topCategory = this.getCategoryLabel(category);
      }
    }
    
    // Calculate savings rate
    const monthlyIncome = monthlyTransactions
      .filter(t => t.amount > 0)
      .reduce((sum, t) => sum + t.amount, 0);
      
    const monthlyExpenses = monthlyTransactions
      .filter(t => t.amount < 0)
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
      
    const savingsRate = monthlyIncome > 0 ? 
      Math.round(((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100) : 0;
    
    // Update DOM
    document.getElementById('top-category').textContent = topCategory;
    document.getElementById('savings-rate').textContent = `${savingsRate}%`;
    document.getElementById('monthly-transactions').textContent = monthlyTransactions.length;
  }

  checkOverspending() {
    // Define category budgets (in a real app, these might be user-defined)
    const categoryBudgets = {
      food: 500000,
      transport: 300000,
      shopping: 400000,
      entertainment: 200000,
      housing: 1500000,
      utilities: 300000,
      healthcare: 200000,
      education: 300000
    };
    
    // Calculate actual spending by category
    const spendingByCategory = {};
    this.transactions
      .filter(t => t.amount < 0)
      .forEach(transaction => {
        if (!spendingByCategory[transaction.category]) {
          spendingByCategory[transaction.category] = 0;
        }
        spendingByCategory[transaction.category] += Math.abs(transaction.amount);
      });
    
    // Check for overspending
    for (const [category, budget] of Object.entries(categoryBudgets)) {
      const spent = spendingByCategory[category] || 0;
      if (spent > budget) {
        const overspentAmount = spent - budget;
        this.showNotification(
          `Chiqim ogohlantirishi: Siz ${this.getCategoryLabel(category)} byudjetidan ${overspentAmount.toLocaleString('uz-UZ', {
            style: 'currency',
            currency: this.currency
          })} ortiq chiqim qildingiz`,
          'warning'
        );
        // Only show one notification at a time to avoid spam
        break;
      }
    }
  }

  exportData() {
    const dataStr = JSON.stringify(this.transactions, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `byudjet-kuzatuvchi-ma'lumotlar-${new Date().toISOString().slice(0, 10)}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    this.showNotification('Ma\'lumotlar muvaffaqiyatli eksport qilindi!', 'success');
  }

  importData(file) {
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        
        // Validate data structure
        if (Array.isArray(data)) {
          // Validate each transaction
          const validTransactions = data.filter(transaction => 
            transaction.id && 
            transaction.description && 
            typeof transaction.amount === 'number' && 
            transaction.type && 
            transaction.category && 
            transaction.date
          );
          
          if (validTransactions.length === data.length) {
            this.transactions = validTransactions;
            this.saveToLocalStorage();
            this.renderTransactions();
            this.updateSummary();
            this.renderChart();
            this.updateMonthlySummary();
            this.showNotification('Ma\'lumotlar muvaffaqiyatli import qilindi!', 'success');
          } else {
            this.showNotification('Faylda noto\'g\'ri ma\'lumotlar strukturasi', 'error');
          }
        } else {
          this.showNotification('Noto\'g\'ri fayl formati', 'error');
        }
      } catch (error) {
        this.showNotification('Faylni tahlil qilishda xatolik: ' + error.message, 'error');
      }
    };
    
    reader.readAsText(file);
    // Reset file input
    this.elements.importFile.value = '';
  }

  toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const isDarkMode = document.body.classList.contains('dark-theme');
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    
    // Re-render chart with new theme colors
    this.renderChart();
  }

  saveToLocalStorage() {
    localStorage.setItem('budgetTransactions', JSON.stringify(this.transactions));
    localStorage.setItem('lastSaved', new Date().toISOString());
  }

  loadFromLocalStorage() {
    const savedTransactions = localStorage.getItem('budgetTransactions');
    const savedTheme = localStorage.getItem('theme');
    
    if (savedTransactions) {
      try {
        this.transactions = JSON.parse(savedTransactions);
      } catch (e) {
        console.error('Saqlangan tranzaksiyalarni tahlil qilishda xatolik:', e);
        this.transactions = [];
      }
    }
    
    // Apply saved theme
    if (savedTheme === 'dark') {
      document.body.classList.add('dark-theme');
      this.elements.themeSwitch.checked = true;
    }
  }

  showNotification(message, type) {
    const container = document.getElementById('notification-container');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
      ${type === 'success' ? '<i class="fas fa-check-circle"></i>' : ''}
      ${type === 'error' ? '<i class="fas fa-exclamation-circle"></i>' : ''}
      ${type === 'warning' ? '<i class="fas fa-exclamation-triangle"></i>' : ''}
      ${message}
    `;
    
    container.appendChild(notification);
    
    // Trigger reflow to enable animation
    notification.offsetHeight;
    notification.classList.add('show');
    
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => {
        container.removeChild(notification);
      }, 300);
    }, 3000);
  }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new BudgetTracker();
});