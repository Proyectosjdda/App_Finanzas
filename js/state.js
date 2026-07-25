// State Management Module (ES6 Module)

const STORAGE_KEYS = {
    TRANSACTIONS: 'aether_finance_txs',
    DEBTS: 'aether_finance_debts'
};

// Initial State structures
let state = {
    transactions: [],
    debts: []
};

// Load data from LocalStorage
export function loadState() {
    try {
        const txsData = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
        const debtsData = localStorage.getItem(STORAGE_KEYS.DEBTS);
        
        state.transactions = txsData ? JSON.parse(txsData) : getInitialTransactions();
        state.debts = debtsData ? JSON.parse(debtsData) : getInitialDebts();
        
        // Ensure dates are parsed correctly
        state.transactions.forEach(t => t.amount = parseFloat(t.amount));
        state.debts.forEach(d => {
            d.amount = parseFloat(d.amount);
            d.paid = parseFloat(d.paid);
            if (!d.payments) d.payments = [];
            d.payments.forEach(p => {
                p.amount = parseFloat(p.amount);
            });
        });
    } catch (e) {
        console.error("Error loading local storage data, using defaults", e);
        state.transactions = getInitialTransactions();
        state.debts = getInitialDebts();
    }
    return state;
}

// Save data to LocalStorage
export function saveState() {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(state.transactions));
    localStorage.setItem(STORAGE_KEYS.DEBTS, JSON.stringify(state.debts));
}

// Transaction operations
export function getTransactions() {
    return state.transactions;
}

export function addTransaction(tx) {
    const newTx = {
        id: 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        type: tx.type, // 'ingreso' or 'egreso'
        amount: parseFloat(tx.amount),
        description: tx.description,
        category: tx.category,
        date: tx.date // 'YYYY-MM-DD'
    };
    state.transactions.unshift(newTx); // Add to the top
    saveState();
    return newTx;
}

export function deleteTransaction(id) {
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
}

// Debt operations
export function getDebts() {
    return state.debts;
}

export function addDebt(debt) {
    const newDebt = {
        id: 'debt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        title: debt.title,
        entity: debt.entity,
        amount: parseFloat(debt.amount),
        paid: parseFloat(debt.paid || 0),
        dueDate: debt.dueDate, // 'YYYY-MM-DD'
        periodicity: debt.periodicity, // 'once', 'weekly', 'monthly', 'yearly'
        direction: debt.direction || 'pay', // 'pay' (yo debo), 'collect' (me deben)
        payments: debt.paid > 0 ? [{ amount: parseFloat(debt.paid), date: new Date().toISOString().split('T')[0] }] : []
    };
    state.debts.unshift(newDebt);
    saveState();
    return newDebt;
}

export function recordPayment(debtId, amount, registerAsTx = true, customDate = null) {
    const debt = state.debts.find(d => d.id === debtId);
    if (!debt) return null;
    
    const paymentAmount = parseFloat(amount);
    debt.paid = Math.min(debt.amount, debt.paid + paymentAmount);
    
    const paymentDate = customDate || new Date().toISOString().split('T')[0];
    
    debt.payments.push({
        amount: paymentAmount,
        date: paymentDate
    });
    
    saveState();
    
    // Register transaction automatically if selected
    if (registerAsTx) {
        addTransaction({
            type: debt.direction === 'pay' ? 'egreso' : 'ingreso',
            amount: paymentAmount,
            description: `Abono de deuda: ${debt.title} (${debt.entity})`,
            category: debt.direction === 'pay' ? 'gasto fijo' : 'ingreso',
            date: paymentDate
        });
    }
    
    return debt;
}

export function payDebtInFull(debtId, registerAsTx = true) {
    const debt = state.debts.find(d => d.id === debtId);
    if (!debt) return null;
    
    const remaining = debt.amount - debt.paid;
    if (remaining <= 0) return debt;
    
    return recordPayment(debtId, remaining, registerAsTx);
}

export function deleteDebt(id) {
    state.debts = state.debts.filter(d => d.id !== id);
    saveState();
}

// Financial Statistics calculations
export function getSummaries() {
    let balance = 0;
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    let totalPendingDebts = 0;
    
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const monthKey = `${currentYear}-${currentMonth}`; // 'YYYY-MM'
    
    // Transactions calculations
    let totalIncomeCount = 0;
    let totalExpenseCount = 0;

    state.transactions.forEach(t => {
        const val = parseFloat(t.amount);
        if (t.type === 'ingreso') {
            balance += val;
            if (t.date.startsWith(monthKey)) {
                monthlyIncome += val;
                totalIncomeCount++;
            }
        } else {
            balance -= val;
            if (t.date.startsWith(monthKey)) {
                monthlyExpenses += val;
                totalExpenseCount++;
            }
        }
    });
    
    // Debts calculation (only active debts that are "por pagar")
    let activeDebtsCount = 0;
    state.debts.forEach(d => {
        const remaining = d.amount - d.paid;
        if (remaining > 0) {
            if (d.direction === 'pay') {
                totalPendingDebts += remaining;
                activeDebtsCount++;
            } else {
                // If it's a receivable debt, it increases the total asset balance conceptually
                // but let's keep it separate as a debt metric. We can subtract it or keep it as receivables.
                // We'll show pending debts to pay.
            }
        }
    });
    
    return {
        balance,
        monthlyIncome,
        monthlyExpenses,
        totalPendingDebts,
        incomeCount: totalIncomeCount,
        expenseCount: totalExpenseCount,
        activeDebtsCount
    };
}

// Date helpers
export function getDaysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
}

// Recursion math for projection
// Check if a debt matches a specific date YYYY-MM-DD
export function isDebtDueOnDate(debt, dateStr) {
    const targetDate = new Date(dateStr + 'T00:00:00');
    const baseDate = new Date(debt.dueDate + 'T00:00:00');
    
    // Debt doesn't start before due date
    if (targetDate < baseDate) return false;
    
    // If debt is fully paid, let's still project historical occurrences 
    // but in general we show them. However, if completed, maybe we don't show active notifications.
    
    const diffTime = targetDate - baseDate;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (debt.periodicity === 'once') {
        return diffDays === 0;
    }
    
    if (debt.periodicity === 'weekly') {
        return diffDays % 7 === 0;
    }
    
    if (debt.periodicity === 'monthly') {
        // Matches if it's the same day of the month
        // Handle cases like 31st of month: if base date is 31st, matches last day of month if target month is shorter
        const baseDay = baseDate.getDate();
        const targetDay = targetDate.getDate();
        
        // If target day matches base day, it's a hit
        if (baseDay === targetDay) return true;
        
        // Edge case: if base date is 29, 30, 31 and target month has fewer days, matches last day of target month
        const maxDaysInTargetMonth = getDaysInMonth(targetDate.getFullYear(), targetDate.getMonth() + 1);
        if (baseDay > maxDaysInTargetMonth && targetDay === maxDaysInTargetMonth) {
            return true;
        }
        
        return false;
    }
    
    if (debt.periodicity === 'yearly') {
        return baseDate.getDate() === targetDate.getDate() && baseDate.getMonth() === targetDate.getMonth();
    }
    
    return false;
}

// Get all debt occurrences in a specific month
export function getDebtOccurrencesForMonth(year, month) {
    const occurrences = [];
    const daysInMonth = getDaysInMonth(year, month);
    
    state.debts.forEach(d => {
        // Skip completed debts for future months (already settled)
        const remaining = d.amount - d.paid;
        
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            
            // Check if debt falls on this day
            if (isDebtDueOnDate(d, dateStr)) {
                // If it is completed AND target date is after the last payment date, let's not clutter
                // the calendar. But if it's in the past or on the payment date, we keep it.
                if (remaining <= 0) {
                    const lastPayment = d.payments.length > 0 ? d.payments[d.payments.length - 1].date : d.dueDate;
                    if (dateStr > lastPayment) {
                        continue; // Already paid, don't show future recurring slots
                    }
                }
                
                occurrences.push({
                    debtId: d.id,
                    title: d.title,
                    entity: d.entity,
                    amount: d.amount,
                    remaining: remaining,
                    dueDate: dateStr,
                    periodicity: d.periodicity,
                    direction: d.direction,
                    day: day,
                    completed: remaining <= 0
                });
            }
        }
    });
    
    return occurrences;
}

// Default initial data for nice visual on first load
function getInitialTransactions() {
    return [
        {
            id: 'tx_init_1',
            type: 'ingreso',
            amount: 2500.00,
            description: 'Salario Mensual Empresa',
            category: 'salarios',
            date: '2026-07-01'
        },
        {
            id: 'tx_init_2',
            type: 'egreso',
            amount: 600.00,
            description: 'Renta de Apartamento',
            category: 'gasto fijo',
            date: '2026-07-05'
        },
        {
            id: 'tx_init_3',
            type: 'egreso',
            amount: 150.00,
            description: 'Mercado Mensual Supermercado',
            category: 'mercado',
            date: '2026-07-10'
        },
        {
            id: 'tx_init_4',
            type: 'egreso',
            amount: 85.00,
            description: 'Cena Restaurante Italiano',
            category: 'comida',
            date: '2026-07-12'
        },
        {
            id: 'tx_init_5',
            type: 'egreso',
            amount: 120.00,
            description: 'Compras impulsivas ropa de marca',
            category: 'gasto innecesario',
            date: '2026-07-15'
        },
        {
            id: 'tx_init_6',
            type: 'ingreso',
            amount: 300.00,
            description: 'Venta de celular usado',
            category: 'ganancia ocasional',
            date: '2026-07-18'
        },
        {
            id: 'tx_init_7',
            type: 'egreso',
            amount: 200.00,
            description: 'Aporte a Fondo de Inversión',
            category: 'inversión',
            date: '2026-07-20'
        },
        {
            id: 'tx_init_8',
            type: 'egreso',
            amount: 35.00,
            description: 'Suscripciones Streaming Netflix/Spotify',
            category: 'gasto fijo',
            date: '2026-07-22'
        }
    ];
}

function getInitialDebts() {
    return [
        {
            id: 'debt_init_1',
            title: 'Crédito de Libre Inversión',
            entity: 'Banco Valju',
            amount: 1500.00,
            paid: 500.00,
            dueDate: '2026-07-15',
            periodicity: 'monthly',
            direction: 'pay',
            payments: [
                { amount: 250.00, date: '2026-06-15' },
                { amount: 250.00, date: '2026-07-15' }
            ]
        },
        {
            id: 'debt_init_2',
            title: 'Préstamo de viaje a Cancún',
            entity: 'Mi hermano Carlos',
            amount: 800.00,
            paid: 800.00,
            dueDate: '2026-05-10',
            periodicity: 'once',
            direction: 'pay',
            payments: [
                { amount: 800.00, date: '2026-06-10' }
            ]
        },
        {
            id: 'debt_init_3',
            title: 'Reembolso de compra compartida',
            entity: 'Sofía Gómez',
            amount: 120.00,
            paid: 0.00,
            dueDate: '2026-07-28',
            periodicity: 'once',
            direction: 'collect',
            payments: []
        }
    ];
}
