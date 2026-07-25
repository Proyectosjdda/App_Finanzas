// Main App Controller Module (ES6 Module)
import * as State from './state.js';
import * as UI from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initial State Loading
    State.loadState();
    
    // Initialize UI Icons
    if (window.lucide) {
        window.lucide.createIcons();
    }
    
    // 2. Setup Headers and Dates
    setupHeaderDateAndGreeting();
    
    // 3. Setup Navigation & Routing Tabs
    setupTabNavigation();
    
    // 4. Setup Modals Events
    setupModalsAndForms();
    
    // 5. Setup Filter Events
    setupFilters();
    
    // 6. Initial Render
    triggerFullRender();
});

// Full Render dispatcher
function triggerFullRender() {
    UI.updateDashboard();
    UI.renderTransactionsTable();
    UI.renderDebtsList(handleDebtCardClick);
    UI.renderCalendars(handleDebtCardClick);
    UI.renderTips();
}

function handleDebtCardClick(debtId) {
    UI.openDebtActionModal(debtId);
}

// GREETINGS & DATE HEADER
function setupHeaderDateAndGreeting() {
    const greetingEl = document.getElementById('greeting');
    const dateEl = document.getElementById('current-date-display');
    
    const now = new Date();
    const hours = now.getHours();
    let greetingText = 'Hola';
    
    if (hours < 12) {
        greetingText = 'Días';
    } else if (hours < 19) {
        greetingText = 'Tarde';
    } else {
        greetingText = 'Noche';
    }
    
    greetingEl.innerText = `${greetingText}, Juan David`;
    
    // Formatted current date: E.g., "Sábado, 25 de julio de 2026"
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const dateString = now.toLocaleDateString('es-CO', options);
    dateEl.innerText = dateString.charAt(0).toUpperCase() + dateString.slice(1);
    
    // Default input dates to today
    const todayStr = now.toISOString().split('T')[0];
    document.getElementById('tx-date').value = todayStr;
    document.getElementById('debt-due-date').value = todayStr;
    
    // Set default month in transactions filter to current month
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    document.getElementById('filter-month').value = `${currentYear}-${currentMonth}`;
}

// TAB NAVIGATION SYSTEM
function setupTabNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const tabPanes = document.querySelectorAll('.tab-pane');
    
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetTab = item.getAttribute('data-tab');
            
            // Toggle navigation active class
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            
            // Show corresponding tab pane with smooth animation
            tabPanes.forEach(pane => {
                pane.classList.remove('active');
                if (pane.id === `tab-${targetTab}`) {
                    pane.classList.add('active');
                }
            });
            
            // Re-render UI elements to adjust chart dimensions or update content
            if (targetTab === 'dashboard') {
                UI.updateDashboard();
            } else if (targetTab === 'transactions') {
                UI.renderTransactionsTable();
            } else if (targetTab === 'expenses-cal' || targetTab === 'debts') {
                UI.renderCalendars(handleDebtCardClick);
                if (targetTab === 'debts') {
                    UI.renderDebtsList(handleDebtCardClick);
                }
            } else if (targetTab === 'tips') {
                UI.renderTips();
            }
            
            // Reinitialize icons
            if (window.lucide) {
                window.lucide.createIcons();
            }
        });
    });
}

// MODALS AND FORMS LOGIC
function setupModalsAndForms() {
    // --- TRANSACTION MODAL ---
    const btnOpenTx = document.getElementById('btn-open-tx-modal');
    const btnCloseTx = document.getElementById('btn-close-tx-modal');
    const btnCancelTx = document.getElementById('btn-cancel-tx-modal');
    const formTx = document.getElementById('form-transaction');
    
    btnOpenTx.addEventListener('click', () => {
        // Preset today's date
        document.getElementById('tx-date').value = new Date().toISOString().split('T')[0];
        UI.openModal('modal-transaction');
    });
    
    const closeTxModal = () => {
        formTx.reset();
        // Reset category structure
        document.getElementById('label-type-egreso').click();
        UI.closeModal('modal-transaction');
    };
    
    btnCloseTx.addEventListener('click', closeTxModal);
    btnCancelTx.addEventListener('click', closeTxModal);
    
    // Toggle active state for Transaction Type radio buttons
    const labelEgreso = document.getElementById('label-type-egreso');
    const labelIngreso = document.getElementById('label-type-ingreso');
    const optgroupGastos = document.getElementById('optgroup-gastos');
    const optgroupIngresos = document.getElementById('optgroup-ingresos');
    const txCategory = document.getElementById('tx-category');
    
    labelEgreso.addEventListener('click', () => {
        labelEgreso.classList.add('active');
        labelIngreso.classList.remove('active');
        labelEgreso.querySelector('input').checked = true;
        
        optgroupGastos.disabled = false;
        optgroupIngresos.disabled = true;
        txCategory.value = 'gasto fijo';
    });
    
    labelIngreso.addEventListener('click', () => {
        labelIngreso.classList.add('active');
        labelEgreso.classList.remove('active');
        labelIngreso.querySelector('input').checked = true;
        
        optgroupGastos.disabled = true;
        optgroupIngresos.disabled = false;
        txCategory.value = 'salarios';
    });
    
    // Submit transaction form
    formTx.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const type = formTx.querySelector('input[name="tx-type"]:checked').value;
        const amount = document.getElementById('tx-amount').value;
        const description = document.getElementById('tx-description').value;
        const category = txCategory.value;
        const date = document.getElementById('tx-date').value;
        
        State.addTransaction({ type, amount, description, category, date });
        
        closeTxModal();
        triggerFullRender();
    });

    // --- DEBT MODAL ---
    const btnOpenDebt = document.getElementById('btn-open-debt-modal');
    const btnCloseDebt = document.getElementById('btn-close-debt-modal');
    const btnCancelDebt = document.getElementById('btn-cancel-debt-modal');
    const formDebt = document.getElementById('form-debt');
    
    btnOpenDebt.addEventListener('click', () => {
        document.getElementById('debt-due-date').value = new Date().toISOString().split('T')[0];
        UI.openModal('modal-debt');
    });
    
    const closeDebtModal = () => {
        formDebt.reset();
        document.getElementById('label-debt-type-pay').click();
        UI.closeModal('modal-debt');
    };
    
    btnCloseDebt.addEventListener('click', closeDebtModal);
    btnCancelDebt.addEventListener('click', closeDebtModal);
    
    // Toggle active state for Debt Direction
    const labelDebtPay = document.getElementById('label-debt-type-pay');
    const labelDebtCollect = document.getElementById('label-debt-type-collect');
    
    labelDebtPay.addEventListener('click', () => {
        labelDebtPay.classList.add('active');
        labelDebtCollect.classList.remove('active');
        labelDebtPay.querySelector('input').checked = true;
    });
    
    labelDebtCollect.addEventListener('click', () => {
        labelDebtCollect.classList.add('active');
        labelDebtPay.classList.remove('active');
        labelDebtCollect.querySelector('input').checked = true;
    });
    
    // Submit debt form
    formDebt.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const direction = formDebt.querySelector('input[name="debt-direction"]:checked').value;
        const title = document.getElementById('debt-title').value;
        const entity = document.getElementById('debt-entity').value;
        const amount = document.getElementById('debt-amount').value;
        const paid = document.getElementById('debt-paid').value || 0;
        const dueDate = document.getElementById('debt-due-date').value;
        const periodicity = document.getElementById('debt-periodicity').value;
        
        State.addDebt({ direction, title, entity, amount, paid, dueDate, periodicity });
        
        closeDebtModal();
        triggerFullRender();
    });

    // --- DEBT ACTION / PAYMENT MODAL ---
    const btnCloseAction = document.getElementById('btn-close-debt-action-modal');
    const formPayment = document.getElementById('form-debt-payment');
    const btnPayInFull = document.getElementById('btn-pay-entire-debt');
    const btnDeleteDebt = document.getElementById('btn-delete-debt');
    
    const closeActionModal = () => {
        formPayment.reset();
        UI.closeModal('modal-debt-action');
    };
    
    btnCloseAction.addEventListener('click', closeActionModal);
    
    // Submit single installment payment
    formPayment.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const debtId = document.getElementById('debt-action-id').value;
        const amount = parseFloat(document.getElementById('debt-pay-amount').value);
        const registerTx = document.getElementById('debt-pay-register-tx').checked;
        
        State.recordPayment(debtId, amount, registerTx);
        
        closeActionModal();
        triggerFullRender();
    });
    
    // Pay entire debt
    btnPayInFull.addEventListener('click', () => {
        const debtId = document.getElementById('debt-action-id').value;
        const registerTx = document.getElementById('debt-pay-register-tx').checked;
        
        if (confirm('¿Estás seguro de liquidar el saldo total restante de esta deuda?')) {
            State.payDebtInFull(debtId, registerTx);
            closeActionModal();
            triggerFullRender();
        }
    });
    
    // Delete debt
    btnDeleteDebt.addEventListener('click', () => {
        const debtId = document.getElementById('debt-action-id').value;
        if (confirm('¿Estás seguro de eliminar por completo este registro de deuda? No se borrarán los abonos ya registrados en tu historial.')) {
            State.deleteDebt(debtId);
            closeActionModal();
            triggerFullRender();
        }
    });
}

// HISTORICAL TRANSACTIONS FILTERS LISTENERS
function setupFilters() {
    const filterType = document.getElementById('filter-type');
    const filterCategory = document.getElementById('filter-category');
    const filterMonth = document.getElementById('filter-month');
    
    const onFilterChange = () => {
        UI.renderTransactionsTable();
    };
    
    filterType.addEventListener('change', onFilterChange);
    filterCategory.addEventListener('change', onFilterChange);
    filterMonth.addEventListener('change', onFilterChange);
}
