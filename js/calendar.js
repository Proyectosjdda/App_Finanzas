// Calendar Renderer Module (ES6 Module)
import { getDaysInMonth, getDebtOccurrencesForMonth } from './state.js';

const MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const WEEK_LABELS = [
    'Semana 1 (Días 1 - 7)',
    'Semana 2 (Días 8 - 14)',
    'Semana 3 (Días 15 - 21)',
    'Semana 4 (Días 22 - 28)',
    'Semana 5 (Días 29 en adelante)'
];

// Helper to determine week number from day of month (1-indexed)
function getWeekNumber(day) {
    if (day <= 7) return 1;
    if (day <= 14) return 2;
    if (day <= 21) return 3;
    if (day <= 28) return 4;
    return 5;
}

// Format numbers as currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount).replace('COP', '$');
}

// HTML accordion generator
function createAccordionNode({ id, title, badgeText, badgeClass = 'badge-tag', contentHtml, nodeClass = '' }) {
    const badgeMarkup = badgeText ? `<span class="accordion-badge ${badgeClass}">${badgeText}</span>` : '';
    return `
        <div class="accordion-node ${nodeClass}" id="${id}">
            <div class="accordion-header">
                <div class="accordion-header-left">
                    <i data-lucide="chevron-right" class="arrow-icon"></i>
                    <span>${title}</span>
                </div>
                <div class="accordion-header-right">
                    ${badgeMarkup}
                </div>
            </div>
            <div class="accordion-content">
                ${contentHtml}
            </div>
        </div>
    `;
}

// EXPENSES CALENDAR RENDERING
export function renderExpensesCalendar(container, transactions) {
    // Only care about expenses
    const expenses = transactions.filter(t => t.type === 'egreso');
    
    if (expenses.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i data-lucide="calendar-x"></i>
                <p>Registra algunos gastos (egresos) en la pestaña de Movimientos para verlos organizados por fechas.</p>
            </div>
        `;
        return;
    }
    
    // Group expenses by Year -> Month -> Week -> Day
    const tree = {};
    expenses.forEach(tx => {
        const date = new Date(tx.date + 'T00:00:00');
        const year = date.getFullYear();
        const month = date.getMonth() + 1; // 1-12
        const day = date.getDate();
        const week = getWeekNumber(day);
        
        if (!tree[year]) tree[year] = { total: 0, months: {} };
        if (!tree[year].months[month]) tree[year].months[month] = { total: 0, weeks: {} };
        if (!tree[year].months[month].weeks[week]) tree[year].months[month].weeks[week] = { total: 0, days: {} };
        if (!tree[year].months[month].weeks[week].days[day]) tree[year].months[month].weeks[week].days[day] = [];
        
        tree[year].total += tx.amount;
        tree[year].months[month].total += tx.amount;
        tree[year].months[month].weeks[week].total += tx.amount;
        tree[year].months[month].weeks[week].days[day].push(tx);
    });
    
    // Build HTML representation
    let html = '';
    
    // Sort years descending
    const sortedYears = Object.keys(tree).sort((a, b) => b - a);
    
    sortedYears.forEach(year => {
        const yearData = tree[year];
        const yearId = `exp-cal-y-${year}`;
        let monthsHtml = '';
        
        // Render 12 months for this year if they have expenses, sorted by month number descending
        const activeMonths = Object.keys(yearData.months).sort((a, b) => b - a);
        
        activeMonths.forEach(mStr => {
            const month = parseInt(mStr);
            const monthData = yearData.months[month];
            const monthId = `exp-cal-y-${year}-m-${month}`;
            let weeksHtml = '';
            
            // Sort weeks descending
            const activeWeeks = Object.keys(monthData.weeks).sort((a, b) => b - a);
            
            activeWeeks.forEach(wStr => {
                const week = parseInt(wStr);
                const weekData = monthData.weeks[week];
                const weekId = `exp-cal-y-${year}-m-${month}-w-${week}`;
                let daysHtml = '';
                
                // Sort days descending
                const activeDays = Object.keys(weekData.days).sort((a, b) => b - a);
                
                activeDays.forEach(dStr => {
                    const day = parseInt(dStr);
                    const dayTxs = weekData.days[day];
                    const dayId = `exp-cal-y-${year}-m-${month}-w-${week}-d-${day}`;
                    
                    // Show transactions for this day
                    let txsMarkup = '';
                    dayTxs.forEach(tx => {
                        txsMarkup += `
                            <div class="day-event-item">
                                <div class="event-details">
                                    <span class="event-desc">${tx.description}</span>
                                    <span class="event-sub badge badge-tag mt-xs">${tx.category}</span>
                                </div>
                                <span class="event-amount text-expense">${formatCurrency(tx.amount)}</span>
                            </div>
                        `;
                    });
                    
                    // Format day text (e.g. "Día 15")
                    const formattedDate = new Date(year, month - 1, day);
                    const dayName = formattedDate.toLocaleDateString('es-CO', { weekday: 'long' });
                    const capitalizedDayName = dayName.charAt(0).toUpperCase() + dayName.slice(1);
                    const dayTitle = `${capitalizedDayName} ${day} de ${MONTH_NAMES[month-1]}`;
                    
                    const dayTotal = dayTxs.reduce((sum, t) => sum + t.amount, 0);
                    
                    daysHtml += createAccordionNode({
                        id: dayId,
                        title: dayTitle,
                        badgeText: formatCurrency(dayTotal),
                        badgeClass: 'badge-expense',
                        contentHtml: `<div class="day-events-list">${txsMarkup}</div>`,
                        nodeClass: 'node-day'
                    });
                });
                
                weeksHtml += createAccordionNode({
                    id: weekId,
                    title: WEEK_LABELS[week - 1],
                    badgeText: formatCurrency(weekData.total),
                    badgeClass: 'badge-tag',
                    contentHtml: daysHtml,
                    nodeClass: 'node-week'
                });
            });
            
            monthsHtml += createAccordionNode({
                id: monthId,
                title: MONTH_NAMES[month - 1],
                badgeText: formatCurrency(monthData.total),
                badgeClass: 'badge-tag',
                contentHtml: weeksHtml,
                nodeClass: 'node-month'
            });
        });
        
        html += createAccordionNode({
            id: yearId,
            title: `Año ${year}`,
            badgeText: formatCurrency(yearData.total),
            badgeClass: 'badge-tag',
            contentHtml: monthsHtml,
            nodeClass: 'node-year'
        });
    });
    
    container.innerHTML = html;
    
    // Add event listeners for accordion headers
    initAccordionEvents(container);
}

// DEBTS CALENDAR RENDERING WITH PROJECTIONS
export function renderDebtsCalendar(container, debts, onDebtClickCallback) {
    if (debts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i data-lucide="calendar-check"></i>
                <p>Registra deudas activas para verlas proyectadas en tu calendario de vencimientos.</p>
            </div>
        `;
        return;
    }
    
    // We will render projections for the current year, and optionally previous/next year
    const currentYear = new Date().getFullYear();
    const yearsToProject = [currentYear, currentYear + 1];
    
    let html = '';
    
    yearsToProject.forEach(year => {
        let monthsHtml = '';
        let yearTotalPending = 0;
        
        // Loop months 1-12
        for (let month = 1; month <= 12; month++) {
            // Get projected occurrences of debts for this month
            const occurrences = getDebtOccurrencesForMonth(year, month);
            
            if (occurrences.length === 0) continue; // Skip empty months to keep tree clean
            
            const monthId = `debt-cal-y-${year}-m-${month}`;
            const monthTotalPending = occurrences.reduce((sum, occ) => occ.completed ? sum : sum + occ.remaining, 0);
            yearTotalPending += monthTotalPending;
            
            // Group occurrences by Week -> Day
            const weeksData = {};
            occurrences.forEach(occ => {
                const weekNum = getWeekNumber(occ.day);
                if (!weeksData[weekNum]) {
                    weeksData[weekNum] = {
                        total: 0,
                        days: {}
                    };
                }
                
                if (!weeksData[weekNum].days[occ.day]) {
                    weeksData[weekNum].days[occ.day] = [];
                }
                
                weeksData[weekNum].days[occ.day].push(occ);
                if (!occ.completed && occ.direction === 'pay') {
                    weeksData[weekNum].total += occ.remaining;
                }
            });
            
            let weeksHtml = '';
            const sortedWeeks = Object.keys(weeksData).sort((a, b) => a - b);
            
            sortedWeeks.forEach(wStr => {
                const weekNum = parseInt(wStr);
                const week = weeksData[weekNum];
                const weekId = `debt-cal-y-${year}-m-${month}-w-${weekNum}`;
                
                let daysHtml = '';
                const sortedDays = Object.keys(week.days).sort((a, b) => a - b);
                
                sortedDays.forEach(dStr => {
                    const dayNum = parseInt(dStr);
                    const dayOccs = week.days[dayNum];
                    const dayId = `debt-cal-y-${year}-m-${month}-w-${weekNum}-d-${dayNum}`;
                    
                    let occsMarkup = '';
                    dayOccs.forEach(occ => {
                        const directionClass = occ.direction === 'pay' ? 'text-debt' : 'text-income';
                        const completedClass = occ.completed ? 'text-decoration: line-through; opacity: 0.6;' : '';
                        const badgeCompleted = occ.completed 
                            ? `<span class="badge badge-income ml-sm">Pagada</span>` 
                            : `<span class="badge badge-expense ml-sm">${occ.direction === 'pay' ? 'Por Pagar' : 'Por Cobrar'}</span>`;
                        
                        occsMarkup += `
                            <div class="day-event-item event-actionable" data-debt-id="${occ.debtId}" style="cursor:pointer;">
                                <div class="event-details">
                                    <span class="event-desc" style="${completedClass}">${occ.title}</span>
                                    <span class="event-sub mt-xs">
                                        ${occ.direction === 'pay' ? 'Acreedor:' : 'Deudor:'} <strong>${occ.entity}</strong> 
                                        | Repetición: ${translatePeriodicity(occ.periodicity)}
                                        ${badgeCompleted}
                                    </span>
                                </div>
                                <span class="event-amount ${directionClass}">${formatCurrency(occ.remaining > 0 ? occ.remaining : occ.amount)}</span>
                            </div>
                        `;
                    });
                    
                    const formattedDate = new Date(year, month - 1, dayNum);
                    const dayName = formattedDate.toLocaleDateString('es-CO', { weekday: 'long' });
                    const capitalizedDayName = dayName.charAt(0).toUpperCase() + dayName.slice(1);
                    const dayTitle = `${capitalizedDayName} ${dayNum} de ${MONTH_NAMES[month-1]}`;
                    
                    const dayTotalPending = dayOccs.reduce((sum, o) => (!o.completed && o.direction === 'pay') ? sum + o.remaining : sum, 0);
                    
                    daysHtml += createAccordionNode({
                        id: dayId,
                        title: dayTitle,
                        badgeText: dayTotalPending > 0 ? `Por pagar: ${formatCurrency(dayTotalPending)}` : 'Sin deudas pendientes',
                        badgeClass: dayTotalPending > 0 ? 'badge-expense' : 'badge-income',
                        contentHtml: `<div class="day-events-list">${occsMarkup}</div>`,
                        nodeClass: 'node-day'
                    });
                });
                
                weeksHtml += createAccordionNode({
                    id: weekId,
                    title: WEEK_LABELS[weekNum - 1],
                    badgeText: week.total > 0 ? formatCurrency(week.total) : 'Al día',
                    badgeClass: week.total > 0 ? 'badge-expense' : 'badge-income',
                    contentHtml: daysHtml,
                    nodeClass: 'node-week'
                });
            });
            
            monthsHtml += createAccordionNode({
                id: monthId,
                title: MONTH_NAMES[month - 1],
                badgeText: monthTotalPending > 0 ? formatCurrency(monthTotalPending) : 'Al día',
                badgeClass: monthTotalPending > 0 ? 'badge-expense' : 'badge-income',
                contentHtml: weeksHtml,
                nodeClass: 'node-month'
            });
        }
        
        if (monthsHtml) {
            const yearId = `debt-cal-y-${year}`;
            html += createAccordionNode({
                id: yearId,
                title: `Año ${year}`,
                badgeText: yearTotalPending > 0 ? `Pendiente: ${formatCurrency(yearTotalPending)}` : 'Todo pagado',
                badgeClass: yearTotalPending > 0 ? 'badge-expense' : 'badge-income',
                contentHtml: monthsHtml,
                nodeClass: 'node-year'
            });
        }
    });
    
    if (!html) {
        container.innerHTML = `
            <div class="empty-state">
                <i data-lucide="check-circle-2"></i>
                <p>No hay deudas proyectadas para este año o el próximo.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = html;
    
    // Add event listeners
    initAccordionEvents(container);
    
    // Event listeners for clicking on actionable debts
    container.querySelectorAll('.event-actionable').forEach(el => {
        el.addEventListener('click', (e) => {
            const debtId = el.getAttribute('data-debt-id');
            if (debtId && typeof onDebtClickCallback === 'function') {
                onDebtClickCallback(debtId);
            }
        });
    });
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

// Collapsible accordion triggers
function initAccordionEvents(container) {
    container.querySelectorAll('.accordion-header').forEach(header => {
        header.addEventListener('click', (e) => {
            // Prevent triggering if clicked on inner buttons/badges if they are interactive (none are right now)
            
            const node = header.parentElement;
            node.classList.toggle('node-expanded');
            
            // Re-render Lucide icons for the arrow indicator changes
            if (window.lucide) {
                window.lucide.createIcons();
            }
            
            e.stopPropagation();
        });
    });
    
    // Trigger initial icon creation
    if (window.lucide) {
        window.lucide.createIcons();
    }
}
