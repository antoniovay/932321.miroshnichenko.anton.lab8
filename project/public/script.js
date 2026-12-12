'use strict';

/* Клиентская логика.
   До подключения Express и SQLite данные в будут браузере. */

const STORAGE_KEY = 'projectflow-data-v1';
const initialData = {
    projects: [
        { id: 1, name: 'Разработка сайта', budget: 200000 },
        { id: 2, name: 'Маркетинг', budget: 350000 },
        { id: 3, name: 'Мобильное приложение', budget: 400000 },
        { id: 4, name: 'Дизайн-система', budget: 300000 }
    ],
    expenses: [
        { id: 1, projectId: 1, amount: 4500, description: 'Оплата хостинга', date: '2026-12-12' },
        { id: 2, projectId: 2, amount: 18000, description: 'Реклама', date: '2026-12-11' },
        { id: 3, projectId: 3, amount: 9500, description: 'Услуги дизайнера', date: '2026-12-10' },
        { id: 4, projectId: 1, amount: 119500, description: 'Разработка и поддержка', date: '2026-12-08' },
        { id: 5, projectId: 2, amount: 192000, description: 'Продвижение проекта', date: '2026-12-07' },
        { id: 6, projectId: 3, amount: 310500, description: 'Разработка приложения', date: '2026-12-05' },
        { id: 7, projectId: 4, amount: 130000, description: 'Работа над интерфейсом', date: '2026-12-03' }
    ]
};

let data = loadData();
const money = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0
});
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric'
});
const tableBody = document.querySelector('.projects-panel tbody');
const expenseList = document.querySelector('.expense-list');
const summaryCards = document.querySelectorAll('.summary-card');
const chart = document.querySelector('.chart');

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return JSON.parse(JSON.stringify(initialData));
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed.projects) && Array.isArray(parsed.expenses)
            ? parsed : JSON.parse(JSON.stringify(initialData));
    } catch (error) {
        console.warn('Не удалось загрузить данные:', error);
        return JSON.parse(JSON.stringify(initialData));
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
        console.error('Не удалось сохранить данные:', error);
        showMessage('Не удалось сохранить данные в браузере.', true);
    }
}

function formatMoney(value) {
    return money.format(value).replace(/\u00a0/g, ' ');
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[char]);
}

function spentOnProject(projectId) {
    return data.expenses
        .filter(expense => expense.projectId === projectId)
        .reduce((sum, expense) => sum + expense.amount, 0);
}

function projectName(projectId) {
    return data.projects.find(project => project.id === projectId)?.name || 'Удалённый проект';
}

function getLocalDateString() {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function renderSummary() {
    const budget = data.projects.reduce((sum, project) => sum + project.budget, 0);
    const expenses = data.expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const values = [budget, expenses, budget - expenses];

    summaryCards.forEach((card, index) => {
        const value = card.querySelector('strong');
        if (!value) return;
        value.textContent = formatMoney(values[index]);
        value.classList.toggle('green-text', index === 2 && values[index] >= 0);
        value.classList.toggle('red-text', index === 2 && values[index] < 0);
    });
}

function renderProjects() {
    if (!tableBody) return;
    if (!data.projects.length) {
        tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">Проектов пока нет. Добавьте первый проект.</td></tr>';
        return;
    }

    tableBody.innerHTML = data.projects.map(project => {
        const spent = spentOnProject(project.id);
        const remaining = project.budget - spent;
        const percent = project.budget ? Math.min(spent / project.budget * 100, 100) : 0;
        return `
            <tr>
                <td class="project-title">${escapeHtml(project.name)}</td>
                <td>${formatMoney(project.budget)}</td>
                <td>${formatMoney(spent)}</td>
                <td class="${remaining < 0 ? 'red-text' : 'green-text'}">${formatMoney(remaining)}</td>
                <td><div class="progress"><span class="${percent >= 80 ? 'progress-warning' : ''}" style="width:${percent}%"></span></div><small class="progress-label">${Math.round(percent)}%</small></td>
                <td class="actions-cell">
                    <button class="table-action" type="button" data-action="edit-project" data-id="${project.id}">Изменить</button>
                    <button class="table-action delete-action" type="button" data-action="delete-project" data-id="${project.id}">Удалить</button>
                </td>
            </tr>`;
    }).join('');
}

function renderExpenses() {
    if (!expenseList) return;
    const recent = [...data.expenses]
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
        .slice(0, 5);

    if (!recent.length) {
        expenseList.innerHTML = '<p class="empty-state">Расходов пока нет.</p>';
        return;
    }

    expenseList.innerHTML = recent.map(expense => `
        <div class="expense-row">
            <div>
                <strong>${escapeHtml(expense.description)}</strong>
                <small>${escapeHtml(projectName(expense.projectId))} · ${dateFormat.format(new Date(`${expense.date}T12:00:00`))}</small>
            </div>
            <div class="expense-row-actions">
                <strong class="expense-value">− ${formatMoney(expense.amount)}</strong>
                <button class="expense-delete" type="button" data-action="delete-expense" data-id="${expense.id}" aria-label="Удалить расход">×</button>
            </div>
        </div>`).join('');
}

function renderChart() {
    if (!chart) return;
    if (!data.projects.length) {
        chart.innerHTML = '<p class="empty-state">Добавьте проекты, чтобы увидеть расходы.</p>';
        return;
    }
    const values = data.projects.map(project => ({
        name: project.name, amount: spentOnProject(project.id)
    }));
    const max = Math.max(...values.map(item => item.amount), 1);
    chart.innerHTML = values.map(item => `
        <div class="chart-row">
            <span title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
            <div class="chart-track"><i style="width:${item.amount / max * 100}%"></i></div>
            <strong>${formatMoney(item.amount)}</strong>
        </div>`).join('');
}

function render() {
    renderSummary();
    renderProjects();
    renderExpenses();
    renderChart();
}

function showMessage(message, isError = false) {
    let toast = document.querySelector('.toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast';
        toast.setAttribute('role', 'status');
        document.body.append(toast);
    }
    toast.textContent = message;
    toast.classList.toggle('toast-error', isError);
    toast.classList.add('toast-visible');
    clearTimeout(showMessage.timer);
    showMessage.timer = setTimeout(() => toast.classList.remove('toast-visible'), 2800);
}

function closeModal() {
    const overlay = document.querySelector('.modal-overlay.is-open');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    setTimeout(() => overlay.remove(), 180);
}

function openModal(title, description, fields, submitText, onSubmit) {
    document.querySelector('.modal-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay is-open';
    overlay.setAttribute('aria-hidden', 'false');
    overlay.innerHTML = `
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div class="modal-heading">
                <div><h2 id="modal-title">${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p></div>
                <button class="close-button" type="button" aria-label="Закрыть">×</button>
            </div>
            <form class="expense-form">${fields}
                <div class="form-actions">
                    <button class="button button-outline" type="button" data-cancel>Отмена</button>
                    <button class="button button-primary" type="submit">${escapeHtml(submitText)}</button>
                </div>
            </form>
        </section>`;
    document.body.append(overlay);
    document.body.classList.add('modal-open');

    overlay.addEventListener('click', event => {
        if (event.target === overlay || event.target.closest('.close-button, [data-cancel]')) closeModal();
    });
    overlay.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget).entries());
        if (onSubmit(values)) closeModal();
    });
    overlay.querySelector('input, select')?.focus();
}

function openProjectForm(project = null) {
    const editing = Boolean(project);
    const fields = `
        <label>Название проекта
            <input name="name" type="text" maxlength="80" required placeholder="Например, Разработка сайта" value="${project ? escapeHtml(project.name) : ''}">
        </label>
        <label>Бюджет, ₽
            <input name="budget" type="number" min="1" step="1" required placeholder="Например, 150000" value="${project ? project.budget : ''}">
        </label>`;

    openModal(editing ? 'Изменить проект' : 'Добавить проект',
        'Укажите название проекта и выделенный бюджет.', fields,
        editing ? 'Сохранить' : 'Добавить проект', values => {
            const name = values.name.trim();
            const budget = Number(values.budget);
            if (!name || !Number.isSafeInteger(budget) || budget <= 0) {
                showMessage('Введите название и корректный бюджет.', true);
                return false;
            }
            const exists = data.projects.some(item =>
                item.name.toLowerCase() === name.toLowerCase() && item.id !== project?.id
            );
            if (exists) {
                showMessage('Проект с таким названием уже существует.', true);
                return false;
            }
            if (project && budget < spentOnProject(project.id)) {
                showMessage(`Бюджет меньше уже потраченной суммы: ${formatMoney(spentOnProject(project.id))}.`, true);
                return false;
            }
            if (project) {
                project.name = name;
                project.budget = budget;
            } else {
                data.projects.push({ id: Date.now(), name, budget });
            }
            saveData();
            render();
            showMessage(editing ? 'Проект обновлён.' : 'Проект добавлен.');
            return true;
        });
}

function openExpenseForm() {
    if (!data.projects.length) {
        showMessage('Сначала добавьте проект.', true);
        return;
    }
    const options = data.projects.map(project =>
        `<option value="${project.id}">${escapeHtml(project.name)} — остаток ${formatMoney(project.budget - spentOnProject(project.id))}</option>`
    ).join('');
    const today = getLocalDateString();
    const fields = `
        <label>Проект<select name="projectId" required>${options}</select></label>
        <label>Сумма, ₽<input name="amount" type="number" min="1" step="1" required placeholder="Например, 5000"></label>
        <label>Описание<input name="description" type="text" maxlength="120" required placeholder="На что потрачены средства"></label>
        <label>Дата<input name="date" type="date" value="${today}" max="${today}" required></label>`;

    openModal('Добавить расход', 'Укажите проект и сумму новой операции.', fields,
        'Добавить расход', values => {
            const projectId = Number(values.projectId);
            const project = data.projects.find(item => item.id === projectId);
            const amount = Number(values.amount);
            const description = values.description.trim();
            const date = values.date;
            if (!project || !Number.isSafeInteger(amount) || amount <= 0 || !description || !date || date > today) {
                showMessage('Проверьте заполнение всех полей.', true);
                return false;
            }
            const remaining = project.budget - spentOnProject(project.id);
            if (amount > remaining) {
                showMessage(`Расход превышает остаток бюджета (${formatMoney(remaining)}).`, true);
                return false;
            }
            data.expenses.push({ id: Date.now(), projectId, amount, description, date });
            saveData();
            render();
            showMessage('Расход добавлен.');
            return true;
        });
}

function removeProject(id) {
    const project = data.projects.find(item => item.id === id);
    if (!project) return;
    const question = `Удалить проект «${project.name}» и все связанные с ним расходы?`;
    if (!confirm(question)) return;
    data.projects = data.projects.filter(item => item.id !== id);
    data.expenses = data.expenses.filter(item => item.projectId !== id);
    saveData();
    render();
    showMessage('Проект удалён.');
}

function removeExpense(id) {
    const expense = data.expenses.find(item => item.id === id);
    if (!expense || !confirm(`Удалить расход «${expense.description}»?`)) return;
    data.expenses = data.expenses.filter(item => item.id !== id);
    saveData();
    render();
    showMessage('Расход удалён.');
}

// Обработчики кнопок добавления и действий в таблице/списке.
document.addEventListener('click', event => {
    const actionButton = event.target.closest('[data-action]');
    if (actionButton) {
        const id = Number(actionButton.dataset.id);
        switch (actionButton.dataset.action) {
            case 'edit-project': openProjectForm(data.projects.find(item => item.id === id)); break;
            case 'delete-project': removeProject(id); break;
            case 'delete-expense': removeExpense(id); break;
        }
        return;
    }

    const button = event.target.closest('button');
    if (!button || button.closest('.modal')) return;
    const text = button.textContent.trim();
    if (text.includes('Добавить проект')) openProjectForm();
    if (text.includes('Добавить расход')) openExpenseForm();
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
});

render();