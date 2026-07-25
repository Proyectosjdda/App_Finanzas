// UI Renderer and Event Handlers Module (ES6 Module)
import * as State from './state.js';
import * as Calendar from './calendar.js';
import { calculateFinancialHealth } from './tips.js';

// Chart references
let cashFlowChartInstance = null;
let categoriesChartInstance = null;

// Categories configuration for UI
const CATEGORY_NAMES = {
    'gasto innecesario': 'Gasto Innecesario',
    'viaje': 'Viaje',
    'gasto fijo': 'Gasto Fijo',
    'inversión': 'Inversión',
    'ingreso': 'Ingreso (Otros)',
    'salarios': 'Salario',
    'ganancia ocasional': 'Ganancia Ocasional',
    'comida': 'Comida',
    'mercado': 'Mercado'
};

const CATEGORY_COLORS = {
    'gasto innecesario': '#f43f5e',
    'viaje': '#3b82f6',
    'gasto fijo': '#a855f7',
    'inversión': '#10b981',
    'comida': '#ec4899',
    'mercado': '#f59e0b',
    'ingreso': '#0d9488',
    'salarios': '#059669',
    'ganancia ocasional': '#84cc16'
};

// Format currency helper
export function formatCurrency(amount) {
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount).replace('COP', '$');
}

// 1. UPDATE DASHBOARD STATS
export function updateDashboard() {
    const summary = State.getSummaries();
    
    // Set amounts
    document.getElementById('dash-balance').innerText = formatCurrency(summary.balance);
    document.getElementById('dash-income').innerText = formatCurrency(summary.monthlyIncome);
    document.getElementById('dash-expenses').innerText = formatCurrency(summary.monthlyExpenses);
    document.getElementById('dash-debts').innerText = formatCurrency(summary.totalPendingDebts);
    
    // Set subtexts
    document.getElementById('dash-income-subtext').innerText = `${summary.incomeCount} ingresos este mes`;
    document.getElementById('dash-expense-subtext').innerText = `${summary.expenseCount} egresos este mes`;
    document.getElementById('dash-debt-subtext').innerText = `${summary.activeDebtsCount} deudas activas`;
    
    // Update charts
    renderCashFlowChart();
    renderCategoriesChart();
    
    // Update Financial Health Score
    updateFinancialHealthSection();
}

// 2. UPDATE FINANCIAL HEALTH SCORE SECTION
function updateFinancialHealthSection() {
    const transactions = State.getTransactions();
    const debts = State.getDebts();
    const health = calculateFinancialHealth(transactions, debts);
    
    const scoreEl = document.getElementById('health-score');
    const summaryEl = document.getElementById('health-summary');
    
    scoreEl.innerText = `${health.score}/100`;
    summaryEl.innerText = health.summary;
    
    // Dynamically change health badge colors if needed
    const banner = document.getElementById('dash-health-banner');
    if (health.score >= 80) {
        banner.style.backgroundImage = 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(99, 102, 241, 0.05) 100%)';
        scoreEl.style.color = 'var(--color-income)';
    } else if (health.score >= 50) {
        banner.style.backgroundImage = 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(99, 102, 241, 0.05) 100%)';
        scoreEl.style.color = 'var(--color-debt)';
    } else {
        banner.style.backgroundImage = 'linear-gradient(135deg, rgba(244, 63, 94, 0.15) 0%, rgba(168, 85, 247, 0.05) 100%)';
        scoreEl.style.color = 'var(--color-expense)';
    }
}

// 3. RENDER CASH FLOW CHART (Income vs Expenses)
function renderCashFlowChart() {
    const ctx = document.getElementById('chart-cashflow').getContext('2d');
    const transactions = State.getTransactions();
    
    // Group by months for the current year
    const currentYear = new Date().getFullYear();
    const monthlyIncome = Array(12).fill(0);
    const monthlyExpense = Array(12).fill(0);
    
    transactions.forEach(t => {
        const date = new Date(t.date + 'T00:00:00');
        if (date.getFullYear() === currentYear) {
            const m = date.getMonth(); // 0-11
            if (t.type === 'ingreso') {
                monthlyIncome[m] += t.amount;
            } else {
                monthlyExpense[m] += t.amount;
            }
        }
    });
    
    const monthsLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    
    if (cashFlowChartInstance) {
        cashFlowChartInstance.destroy();
    }
    
    cashFlowChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: monthsLabels,
            datasets: [
                {
                    label: 'Ingresos',
                    data: monthlyIncome,
                    backgroundColor: 'rgba(16, 185, 129, 0.75)',
                    borderColor: '#10b981',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'Gastos',
                    data: monthlyExpense,
                    backgroundColor: 'rgba(244, 63, 94, 0.75)',
                    borderColor: '#f43f5e',
                    borderWidth: 1,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#94a3b8', font: { family: 'Outfit' } }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#94a3b8', font: { family: 'Outfit' } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: {
                        color: '#94a3b8',
                        font: { family: 'Outfit' },
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    }
                }
            }
        }
    });
}

// 4. RENDER CATEGORY DISTRIBUTION DOUGHNUT
function renderCategoriesChart() {
    const canvas = document.getElementById('chart-categories');
    const ctx = canvas.getContext('2d');
    const transactions = State.getTransactions();
    
    // Summarize expenses by category
    const catTotals = {};
    let totalExpenses = 0;
    
    transactions.forEach(t => {
        if (t.type === 'egreso') {
            catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
            totalExpenses += t.amount;
        }
    });
    
    const categories = Object.keys(catTotals);
    const dataValues = categories.map(c => catTotals[c]);
    const backgroundColors = categories.map(c => CATEGORY_COLORS[c] || '#64748b');
    const labels = categories.map(c => CATEGORY_NAMES[c] || c);
    
    if (categoriesChartInstance) {
        categoriesChartInstance.destroy();
    }
    
    if (categories.length === 0) {
        // Draw empty indicator state on chart
        categoriesChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Sin datos'],
                datasets: [{
                    data: [1],
                    backgroundColor: ['rgba(255, 255, 255, 0.05)'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                }
            }
        });
        return;
    }
    
    categoriesChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: dataValues,
                backgroundColor: backgroundColors,
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#94a3b8', font: { family: 'Outfit', size: 11 } }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = context.raw;
                            const pct = ((val / totalExpenses) * 100).toFixed(1);
                            return ` ${context.label}: ${formatCurrency(val)} (${pct}%)`;
                        }
                    }
                }
            },
            cutout: '65%'
        }
    });
}

// 5. TRANSACTIONS TABLE RENDERING
export function renderTransactionsTable() {
    const tbody = document.getElementById('transactions-tbody');
    const emptyState = document.getElementById('tx-empty-state');
    
    // Get filter inputs
    const filterType = document.getElementById('filter-type').value;
    const filterCategory = document.getElementById('filter-category').value;
    const filterMonth = document.getElementById('filter-month').value; // 'YYYY-MM'
    
    let list = State.getTransactions();
    
    // Apply filters
    if (filterType !== 'all') {
        list = list.filter(t => t.type === filterType);
    }
    if (filterCategory !== 'all') {
        list = list.filter(t => t.category === filterCategory);
    }
    if (filterMonth) {
        list = list.filter(t => t.date.startsWith(filterMonth));
    }
    
    if (list.length === 0) {
        tbody.innerHTML = '';
        emptyState.style.display = 'flex';
        return;
    }
    
    emptyState.style.display = 'none';
    let html = '';
    
    list.forEach(tx => {
        const typeBadge = tx.type === 'ingreso' 
            ? `<span class="badge badge-income">Ingreso</span>` 
            : `<span class="badge badge-expense">Gasto</span>`;
            
        const amountClass = tx.type === 'ingreso' ? 'text-income' : 'text-expense';
        const amountPrefix = tx.type === 'ingreso' ? '+' : '-';
        
        // Parse date for visual formatting: E.g. "Jul 25, 2026"
        const dateObj = new Date(tx.date + 'T00:00:00');
        const formattedDate = dateObj.toLocaleDateString('es-CO', {
            day: '2-digit', month: 'short', year: 'numeric'
        });
        
        html += `
            <tr id="row-${tx.id}">
                <td>${formattedDate}</td>
                <td><strong>${tx.description}</strong></td>
                <td><span class="badge badge-tag">${CATEGORY_NAMES[tx.category] || tx.category}</span></td>
                <td>${typeBadge}</td>
                <td class="text-right ${amountClass} font-weight-700">
                    ${amountPrefix}${formatCurrency(tx.amount)}
                </td>
                <td class="text-center">
                    <button class="btn-icon-delete" data-id="${tx.id}" title="Eliminar Registro">
                        <i data-lucide="trash-2"></i>
                    </button>
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
    
    // Add delete click triggers
    tbody.querySelectorAll('.btn-icon-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = btn.getAttribute('data-id');
            if (confirm('¿Estás seguro de eliminar esta transacción?')) {
                State.deleteTransaction(id);
                // Refresh views
                updateDashboard();
                renderTransactionsTable();
                renderCalendars();
                renderTips();
            }
        });
    });
    
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// 6. DEBTS LIST & CARDS RENDERING
export function renderDebtsList(onDebtClickCallback) {
    const container = document.getElementById('debts-list');
    const emptyState = document.getElementById('debts-empty-state');
    const debts = State.getDebts();
    
    // Only display active debts in the main outstanding panel
    const activeDebts = debts.filter(d => (d.amount - d.paid) > 0);
    
    if (activeDebts.length === 0) {
        container.innerHTML = '';
        emptyState.style.display = 'flex';
        return;
    }
    
    emptyState.style.display = 'none';
    let html = '';
    
    activeDebts.forEach(d => {
        const remaining = d.amount - d.paid;
        const pct = Math.round((d.paid / d.amount) * 100);
        
        const typeClass = d.direction === 'pay' ? 'debt-pay' : 'debt-collect';
        const typeBadge = d.direction === 'pay' 
            ? `<span class="badge badge-expense">Debo</span>` 
            : `<span class="badge badge-income">Me deben</span>`;
            
        // Calculate status or check if overdue
        const nowStr = new Date().toISOString().split('T')[0];
        const isOverdue = d.dueDate < nowStr && remaining > 0;
        const dateObj = new Date(d.dueDate + 'T00:00:00');
        const formattedDate = dateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
        
        const dateSubtext = isOverdue 
            ? `<span class="overdue"><i data-lucide="alert-circle" style="width:12px;height:12px;display:inline;"></i> Vencido</span>`
            : `Límite: ${formattedDate}`;
            
        html += `
            <div class="debt-item-card ${typeClass}" data-id="${d.id}">
                <div class="debt-card-top">
                    <div>
                        <h4>${d.title}</h4>
                        <p class="text-secondary">${d.direction === 'pay' ? 'Acreedor' : 'Deudor'}: <strong>${d.entity}</strong></p>
                    </div>
                    <div class="debt-card-amount">
                        <h4 class="${d.direction === 'pay' ? 'text-debt' : 'text-income'}">${formatCurrency(remaining)}</h4>
                        <span>Restante de ${formatCurrency(d.amount)}</span>
                    </div>
                </div>
                
                <div class="debt-card-progress">
                    <div class="flex-between text-xs mb-xs">
                        <span>Abonado: ${pct}%</span>
                        <span>${formatCurrency(d.paid)} pagados</span>
                    </div>
                    <div class="progress-bar-container">
                        <div class="progress-bar" style="width: ${pct}%;"></div>
                    </div>
                </div>
                
                <div class="debt-card-bottom">
                    <span>Vence: ${translatePeriodicity(d.periodicity)}</span>
                    <span>${dateSubtext}</span>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
    
    // Add click event triggers to manage debt payment
    container.querySelectorAll('.debt-item-card').forEach(card => {
        card.addEventListener('click', () => {
            const id = card.getAttribute('data-id');
            if (typeof onDebtClickCallback === 'function') {
                onDebtClickCallback(id);
            }
        });
    });
    
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

function translatePeriodicity(p) {
    switch(p) {
        case 'once': return 'Única vez';
        case 'weekly': return 'Semanal';
        case 'monthly': return 'Mensual';
        case 'yearly': return 'Anual';
        default: return p;
    }
}

// 7. RENDER CALENDARS Accordions
export function renderCalendars(onDebtOccurClick = null) {
    const expensesContainer = document.getElementById('expenses-calendar-root');
    const debtsContainer = document.getElementById('debts-calendar-root');
    
    const transactions = State.getTransactions();
    const debts = State.getDebts();
    
    Calendar.renderExpensesCalendar(expensesContainer, transactions);
    Calendar.renderDebtsCalendar(debtsContainer, debts, onDebtOccurClick);
}

// 8. RENDER RECOMMENDATIONS (TIPS) PAGE
export function renderTips() {
    const grid = document.getElementById('tips-cards-grid');
    const transactions = State.getTransactions();
    const debts = State.getDebts();
    
    const health = calculateFinancialHealth(transactions, debts);
    
    let html = '';
    health.recommendations.forEach(tip => {
        let cardTypeClass = 'tip-info';
        let iconName = 'info';
        
        if (tip.type === 'saving') {
            cardTypeClass = 'tip-saving';
            iconName = 'wallet';
        } else if (tip.type === 'debt') {
            cardTypeClass = 'tip-debt';
            iconName = 'trending-down';
        } else if (tip.type === 'warning') {
            cardTypeClass = 'tip-warning';
            iconName = 'alert-triangle';
        }
        
        html += `
            <div class="tip-card ${cardTypeClass}">
                <div class="tip-card-header">
                    <div class="tip-icon">
                        <i data-lucide="${iconName}"></i>
                    </div>
                    <h3>${tip.title}</h3>
                </div>
                <p>${tip.description}</p>
                <div class="tip-action-box">
                    <strong>Sugerencia de acción:</strong>
                    <p class="mt-xs text-primary">${tip.actionText}</p>
                </div>
            </div>
        `;
    });
    
    grid.innerHTML = html;
    
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// 9. MODALS CONTROL HELPERS
export function openModal(id) {
    const modal = document.getElementById(id);
    modal.classList.add('open');
}

export function closeModal(id) {
    const modal = document.getElementById(id);
    modal.classList.remove('open');
}

// Show specific debt payment details
export function openDebtActionModal(debtId) {
    const debt = State.getDebts().find(d => d.id === debtId);
    if (!debt) return;
    
    const remaining = debt.amount - debt.paid;
    const pct = Math.round((debt.paid / debt.amount) * 100);
    
    // Bind data to DOM
    document.getElementById('debt-action-id').value = debt.id;
    document.getElementById('debt-action-title').innerText = debt.title;
    document.getElementById('debt-action-entity').innerText = `${debt.direction === 'pay' ? 'Acreedor' : 'Deudor'}: ${debt.entity}`;
    document.getElementById('debt-action-pct').innerText = `${pct}%`;
    document.getElementById('debt-action-progress-bar').style.width = `${pct}%`;
    document.getElementById('debt-action-paid').innerText = `${formatCurrency(debt.paid)} abonados`;
    document.getElementById('debt-action-total').innerText = `de ${formatCurrency(debt.amount)}`;
    document.getElementById('debt-action-remaining').innerText = formatCurrency(remaining);
    
    // Reset payment input
    const payInput = document.getElementById('debt-pay-amount');
    payInput.value = '';
    payInput.max = remaining.toFixed(2);
    payInput.placeholder = remaining.toFixed(2);
    
    // Handle pay whole debt button state
    const btnWhole = document.getElementById('btn-pay-entire-debt');
    if (remaining <= 0) {
        btnWhole.style.display = 'none';
        document.getElementById('form-debt-payment').style.display = 'none';
    } else {
        btnWhole.style.display = 'block';
        document.getElementById('form-debt-payment').style.display = 'block';
    }
    
    openModal('modal-debt-action');
}
