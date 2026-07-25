// Financial Tips and Health Score Engine (ES6 Module)

// Format currency helper
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount).replace('COP', '$');
}

export function calculateFinancialHealth(transactions, debts) {
    // 1. Get totals
    let totalIncome = 0;
    let totalExpenses = 0;
    let fixedExpenses = 0;
    let unnecessaryExpenses = 0;
    let foodGroceries = 0;
    let investment = 0;
    
    // Use current month/year for active analysis
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const monthKey = `${currentYear}-${currentMonth}`;
    
    // Filter this month's transactions
    const monthlyTxs = transactions.filter(t => t.date.startsWith(monthKey));
    
    monthlyTxs.forEach(t => {
        const val = parseFloat(t.amount);
        if (t.type === 'ingreso') {
            totalIncome += val;
        } else {
            totalExpenses += val;
            if (t.category === 'gasto fijo') fixedExpenses += val;
            if (t.category === 'gasto innecesario') unnecessaryExpenses += val;
            if (t.category === 'comida' || t.category === 'mercado') foodGroceries += val;
            if (t.category === 'inversión') investment += val;
        }
    });
    
    // Debts calculation
    let totalPendingDebt = 0;
    debts.forEach(d => {
        if (d.direction === 'pay') {
            totalPendingDebt += (d.amount - d.paid);
        }
    });
    
    // If no income recorded, use historical averages or all transactions
    if (totalIncome === 0 && transactions.length > 0) {
        transactions.forEach(t => {
            const val = parseFloat(t.amount);
            if (t.type === 'ingreso') totalIncome += val;
            else {
                totalExpenses += val;
                if (t.category === 'gasto fijo') fixedExpenses += val;
                if (t.category === 'gasto innecesario') unnecessaryExpenses += val;
                if (t.category === 'comida' || t.category === 'mercado') foodGroceries += val;
                if (t.category === 'inversión') investment += val;
            }
        });
        
        // Normalize if it's over multiple months (simple estimate)
        const uniqueMonths = new Set(transactions.map(t => t.date.substr(0, 7))).size || 1;
        totalIncome /= uniqueMonths;
        totalExpenses /= uniqueMonths;
        fixedExpenses /= uniqueMonths;
        unnecessaryExpenses /= uniqueMonths;
        foodGroceries /= uniqueMonths;
        investment /= uniqueMonths;
    }
    
    // 2. Score Logic
    let score = 100;
    const deductions = [];
    
    const savings = totalIncome - totalExpenses;
    const savingRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;
    const unnecessaryRatio = totalExpenses > 0 ? (unnecessaryExpenses / totalExpenses) * 100 : 0;
    const fixedRatio = totalIncome > 0 ? (fixedExpenses / totalIncome) * 100 : 0;
    const debtRatio = totalIncome > 0 ? (totalPendingDebt / totalIncome) : 0;
    const foodRatio = totalExpenses > 0 ? (foodGroceries / totalExpenses) * 100 : 0;
    
    // Rule A: Saving Rate
    if (totalIncome === 0) {
        score -= 20;
        deductions.push("No se registran ingresos");
    } else if (savingRate < 0) {
        score -= 30;
        deductions.push("Gasto mayor que ingresos (Ahorro negativo)");
    } else if (savingRate < 10) {
        score -= 15;
        deductions.push("Tasa de ahorro muy baja (<10%)");
    } else if (savingRate < 20) {
        score -= 5;
        deductions.push("Tasa de ahorro moderada (10% - 20%)");
    }
    
    // Rule B: Unnecessary Spending
    if (unnecessaryRatio > 25) {
        score -= 15;
        deductions.push("Alto porcentaje de gastos innecesarios (>25% de egresos)");
    } else if (unnecessaryRatio > 15) {
        score -= 8;
        deductions.push("Gastos innecesarios elevados (15% - 25%)");
    }
    
    // Rule C: Fixed costs ratio
    if (fixedRatio > 55) {
        score -= 15;
        deductions.push("Gastos fijos comprometen demasiado tu ingreso (>55%)");
    }
    
    // Rule D: Debt Burden
    if (debtRatio > 3) {
        score -= 20;
        deductions.push("Carga de deuda extremadamente alta (>3x ingresos mensuales)");
    } else if (debtRatio > 1.5) {
        score -= 10;
        deductions.push("Carga de deuda moderada-alta (>1.5x ingresos mensuales)");
    }
    
    // Rule E: No investments
    if (totalIncome > 0 && investment === 0 && savings > 0) {
        score -= 5;
        deductions.push("Falta de asignación a inversiones");
    }
    
    score = Math.max(0, Math.min(100, score));
    
    // 3. Generate Actionable Recommendations
    const recommendations = [];
    
    // Tip: Savings
    if (totalIncome > 0 && savingRate < 20) {
        const minSuggestedSaving = totalIncome * 0.20;
        const currentSavingStr = savings > 0 ? formatCurrency(savings) : '$0';
        recommendations.push({
            id: 'tip_saving_503020',
            type: 'saving',
            title: 'Optimiza con la Regla 50/30/20',
            description: `Tu tasa de ahorro actual es de ${savingRate.toFixed(1)}% (${currentSavingStr}). La regla sugiere destinar el 50% de tus ingresos a necesidades básicas (gastos fijos, mercado), 30% a deseos (viajes, comida fuera, entretenimiento) y el 20% restante a ahorro o inversión.`,
            actionText: `Para lograr la meta del 20%, deberías apartar al menos <strong>${formatCurrency(minSuggestedSaving)}</strong> cada mes tan pronto recibas tus ingresos, antes de empezar a gastar.`
        });
    } else if (totalIncome > 0 && savingRate >= 20) {
        recommendations.push({
            id: 'tip_saving_good',
            type: 'info',
            title: '¡Excelente hábito de ahorro!',
            description: `Estás ahorrando el ${savingRate.toFixed(1)}% de tus ingresos. Esto supera el estándar del 20% recomendado y te ayuda a construir riqueza rápidamente.`,
            actionText: `Sigue así. Asegúrate de transferir este capital a un fondo que te genere rendimientos para que tu dinero trabaje por ti.`
        });
    }

    // Tip: Unnecessary Expenses
    if (unnecessaryExpenses > 0) {
        const potentialSavings = unnecessaryExpenses * 0.5;
        recommendations.push({
            id: 'tip_unnecessary_cut',
            type: 'warning',
            title: 'Aplica la regla de las 24 horas',
            description: `Este mes has registrado <strong>${formatCurrency(unnecessaryExpenses)}</strong> en gastos innecesarios (compras impulsivas, salidas no planificadas). Para compras no esenciales, espera 24 horas antes de comprar; esto elimina el impulso emocional.`,
            actionText: `Si reduces estos gastos a la mitad el próximo mes, liberarías <strong>${formatCurrency(potentialSavings)}</strong> adicionales para abono a deudas o inversión.`
        });
    }

    // Tip: Debts
    if (totalPendingDebt > 0) {
        recommendations.push({
            id: 'tip_debt_snowball',
            type: 'debt',
            title: 'Acelera pagos con el Método Bola de Nieve',
            description: `Tienes un saldo total de <strong>${formatCurrency(totalPendingDebt)}</strong> en deudas pendientes. Este método consiste en pagar el mínimo de todas tus deudas, y destinar cualquier dinero extra al saldo de la deuda más pequeña. Al liquidarla rápido, liberas flujo de caja y ganas motivación psicológica.`,
            actionText: `Ubica tu deuda de menor cuantía y enfócate en liquidarla primero haciendo abonos extraordinarios desde la pestaña "Control de Deudas".`
        });
    }

    // Tip: Food & Groceries
    if (foodGroceries > 0 && foodRatio > 30) {
        const suggestedCut = foodGroceries * 0.15;
        recommendations.push({
            id: 'tip_food_budget',
            type: 'warning',
            title: 'Reduce gastos de comida preparando un menú',
            description: `Tus compras de comida y mercado suman <strong>${formatCurrency(foodGroceries)}</strong> (${foodRatio.toFixed(1)}% de tus egresos). Los gastos en restaurantes ("comida fuera") suelen inflar este valor de forma silenciosa.`,
            actionText: `Planear un menú semanal, ir al mercado con una lista escrita y cocinar en lotes (meal prep) puede recortar este gasto en un 15%, ahorrándote aproximadamente <strong>${formatCurrency(suggestedCut)}</strong> al mes.`
        });
    }

    // Tip: Investments
    if (savings > 0 && investment === 0) {
        const suggestedInvestment = savings * 0.5;
        recommendations.push({
            id: 'tip_invest_start',
            type: 'saving',
            title: 'Empieza a invertir tu excedente',
            description: 'Dejar el dinero de tu ahorro en una cuenta bancaria tradicional hace que pierda poder adquisitivo frente a la inflación. Es hora de crear un plan de inversión básico.',
            actionText: `Destina el 50% de tu ahorro mensual actual (unos <strong>${formatCurrency(suggestedInvestment)}</strong>) a un fondo indexado de bajo costo, un CDT o un fondo de pensiones voluntarias.`
        });
    }
    
    // Fallback recommendation if no data
    if (recommendations.length === 0) {
        recommendations.push({
            id: 'tip_fallback',
            type: 'info',
            title: 'Registra tus primeros movimientos',
            description: 'Para poder darte recomendaciones financieras personalizadas y detalladas, necesitamos que comiences a registrar tus ingresos y egresos diarios.',
            actionText: 'Usa el botón "+ Registrar Movimiento" arriba a la derecha para agregar tu primer salario o compra.'
        });
    }
    
    // Summary determination
    let summary = '';
    if (score >= 85) {
        summary = '¡Tu salud financiera es excelente! Tienes un buen control sobre tus gastos, deudas bajas y una tasa de ahorro saludable. Sigue invirtiendo.';
    } else if (score >= 60) {
        summary = 'Tu salud financiera es aceptable. Hay algunas áreas de oportunidad, como reducir gastos innecesarios o acelerar el pago de deudas pequeñas para liberar presupuesto.';
    } else if (score >= 40) {
        summary = 'Tu situación financiera está bajo presión. Te aconsejamos priorizar la reducción de egresos variables y revisar tus fechas de vencimiento de deudas de inmediato.';
    } else {
        summary = '¡Alerta financiera! Tus gastos superan tus ingresos o la carga de deudas es excesiva. Es crítico reestructurar tu presupuesto y aplicar las sugerencias a continuación.';
    }
    
    return {
        score,
        summary,
        recommendations
    };
}
