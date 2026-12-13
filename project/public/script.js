// Форматирование денежных значений
function formatMoney(value) {
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

// Запросы к серверу
async function api(url, options = {}) {
    const response = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options
    });
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || 'Ошибка запроса');
    }

    return data;
}

// Защита текста при выводе в HTML
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    }[char]));
}

// Уведомления
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.toggle('toast-error', isError);
    toast.classList.add('toast-visible');

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove('toast-visible');
    }, 2600);
}

// Кэш проектов
let projectsCache = [];

// Получение данных с сервера
async function loadData() {
    try {
        const [projects, expenses, summary] = await Promise.all([
            api('/api/projects'),
            api('/api/expenses'),
            api('/api/reports/summary')
        ]);

        projectsCache = projects;

        renderProjects(projects);
        renderExpenses(expenses);
        renderSummary(summary);
        renderChart(projects);

    } catch (error) {
        showToast(error.message, true);
    }
}

// Отображение общей статистики
function renderSummary(summary) {
    document.getElementById('total-budget').textContent =
        formatMoney(summary.total_budget);

    document.getElementById('total-spent').textContent =
        formatMoney(summary.total_spent);

    document.getElementById('total-remaining').textContent =
        formatMoney(summary.total_remaining);

    document.getElementById('current-date').textContent =
        new Intl.DateTimeFormat('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(new Date());
}

// Отображение проектов
function renderProjects(projects) {
    const body = document.getElementById('projects-body');

    if (!projects.length) {
        body.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Проектов пока нет
                </td>
            </tr>`;
        return;
    }

    body.innerHTML = projects.map(project => {
        const percent = project.budget > 0
            ? Math.min(100, project.spent / project.budget * 100)
            : 0;

        const remainingClass =
            project.remaining < 0 ? 'red-text' : 'green-text';

        const progressClass =
            percent >= 80 ? 'progress-warning' : '';

        return `
            <tr>
                <td class="project-title">
                    ${escapeHtml(project.name)}
                </td>
                <td>${formatMoney(project.budget)}</td>
                <td>${formatMoney(project.spent)}</td>
                <td class="${remainingClass}">
                    ${formatMoney(project.remaining)}
                </td>
                <td>
                    <div class="progress">
                        <span class="${progressClass}"
                            style="width:${percent}%">
                        </span>
                    </div>
                    <small class="progress-label">
                        ${percent.toFixed(0)}%
                    </small>
                </td>
                <td>
                    <div class="actions-cell">
                        <button class="table-action"
                            type="button"
                            data-edit="${project.id}">
                            Изменить
                        </button>
                        <button class="table-action delete-action"
                            type="button"
                            data-delete="${project.id}">
                            Удалить
                        </button>
                    </div>
                </td>
            </tr>`;
    }).join('');
}

// Отображение расходов
function renderExpenses(expenses) {
    const list = document.getElementById('expenses-list');

    if (!expenses.length) {
        list.innerHTML = `
            <p class="empty-state">Расходов пока нет</p>`;
        return;
    }

    list.innerHTML = expenses.slice(0, 7).map(expense => `
        <div class="expense-row">
            <div>
                <strong>${escapeHtml(expense.description)}</strong>
                <small>
                    ${escapeHtml(expense.project_name)}
                    · ${escapeHtml(expense.date)}
                </small>
            </div>
            <div class="expense-row-actions">
                <strong class="expense-value">
                    − ${formatMoney(expense.amount)}
                </strong>
                <button class="expense-delete"
                    type="button"
                    aria-label="Удалить расход"
                    data-delete-expense="${expense.id}">
                    ×
                </button>
            </div>
        </div>
    `).join('');
}

// Диаграмма расходов
function renderChart(projects) {
    const chart = document.getElementById('chart');

    if (!projects.length) {
        chart.innerHTML = `
            <p class="empty-state">Нет данных</p>`;
        return;
    }

    const maxSpent = Math.max(
        1,
        ...projects.map(project => Number(project.spent) || 0)
    );

    chart.innerHTML = projects.map(project => {
        const percent =
            (Number(project.spent) || 0) / maxSpent * 100;

        return `
            <div class="chart-row">
                <span>${escapeHtml(project.name)}</span>
                <div class="chart-track">
                    <i style="width:${percent}%"></i>
                </div>
                <strong>${formatMoney(project.spent)}</strong>
            </div>`;
    }).join('');
}

// Закрытие модального окна
function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    document.body.classList.remove('modal-open');
}

// Создание модального окна
function openModal(title, description, fields, onSubmit) {
    const root = document.getElementById('modal-root');

    root.innerHTML = `
        <div class="modal-overlay is-open">
            <section class="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-title">

                <div class="modal-heading">
                    <div>
                        <h2 id="modal-title">
                            ${escapeHtml(title)}
                        </h2>
                        <p>${escapeHtml(description)}</p>
                    </div>

                    <button class="close-button"
                        type="button"
                        aria-label="Закрыть">
                        ×
                    </button>
                </div>

                <form class="expense-form" id="modal-form">
                    ${fields}

                    <div class="form-actions">
                        <button class="button button-outline"
                            type="button"
                            id="cancel-modal">
                            Отмена
                        </button>
                        <button class="button button-primary"
                            type="submit">
                            Сохранить
                        </button>
                    </div>
                </form>
            </section>
        </div>`;

    document.body.classList.add('modal-open');

    root.querySelector('.close-button')
        .addEventListener('click', closeModal);

    root.querySelector('#cancel-modal')
        .addEventListener('click', closeModal);

    root.querySelector('.modal-overlay')
        .addEventListener('click', event => {
            if (event.target.classList.contains('modal-overlay')) {
                closeModal();
            }
        });

    root.querySelector('#modal-form')
        .addEventListener('submit', async event => {
            event.preventDefault();

            const data = Object.fromEntries(
                new FormData(event.target).entries()
            );

            try {
                await onSubmit(data);
                closeModal();
                await loadData();
            } catch (error) {
                showToast(error.message, true);
            }
        });
}

// Поле формы
function createField(label, name, type, extra = '') {
    return `
        <label>
            ${label}
            <input
                type="${type}"
                name="${name}"
                ${extra}
                required>
        </label>`;
}

// Добавление или изменение проекта
function openProjectModal(project = null) {
    const editing = Boolean(project);

    const fields = `
        ${createField(
            'Название проекта',
            'name',
            'text',
            'maxlength="100"'
        )}

        ${createField(
            'Бюджет, ₽',
            'budget',
            'number',
            'min="1" step="0.01"'
        )}
    `;

    openModal(
        editing ? 'Изменить проект' : 'Добавить проект',
        'Укажите название и бюджет проекта.',
        fields,
        async data => {
            await api(
                editing
                    ? `/api/projects/${project.id}`
                    : '/api/projects',
                {
                    method: editing ? 'PUT' : 'POST',
                    body: JSON.stringify({
                        name: data.name.trim(),
                        budget: Number(data.budget)
                    })
                }
            );

            showToast(
                editing ? 'Проект обновлён' : 'Проект добавлен'
            );
        }
    );

    if (editing) {
        document.querySelector('[name="name"]').value =
            project.name;

        document.querySelector('[name="budget"]').value =
            project.budget;
    }
}

// Добавление расхода
function openExpenseModal() {
    if (!projectsCache.length) {
        showToast('Сначала создайте проект', true);
        return;
    }

    // Формирование списка проектов
    const options = projectsCache.map((project, index) => `
        <option value="${project.id}" ${index === 0 ? 'selected' : ''}>
            ${escapeHtml(project.name)}
        </option>
    `).join('');

    // Получение текущей даты
    const now = new Date();

    const localDate = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);

    const fields = `
        <label>
            Проект
            <select name="project_id" id="expense-project" required>
                ${options}
            </select>
        </label>

        <label id="expense-remaining"></label>

        ${createField(
            'Сумма, ₽',
            'amount',
            'number',
            'min="0.01" step="0.01"'
        )}

        ${createField(
            'Описание',
            'description',
            'text',
            'maxlength="150"'
        )}

        ${createField(
            'Дата',
            'date',
            'date',
            `value="${localDate}"`
        )}
    `;

    // Отправка нового расхода на сервер
    openModal(
        'Добавить расход',
        'Укажите проект и сумму операции.',
        fields,
        async data => {
            await api('/api/expenses', {
                method: 'POST',
                body: JSON.stringify({
                    project_id: Number(data.project_id),
                    amount: Number(data.amount),
                    description: data.description.trim(),
                    date: data.date
                })
            });

            showToast('Расход добавлен');
        }
    );

    // Отображение остатка бюджета выбранного проекта
    const select = document.getElementById('expense-project');
    const remaining = document.getElementById('expense-remaining');

    function updateRemaining() {
        const project = projectsCache.find(
            item => item.id === Number(select.value)
        );

        remaining.textContent = project
            ? `Остаток бюджета: ${formatMoney(project.remaining)}`
            : '';
    }

    select.addEventListener('change', updateRemaining);
    updateRemaining();
}

// Обработчики кнопок
document.querySelectorAll(
    '#add-project, #add-project-secondary'
).forEach(button => {
    button.addEventListener('click', () => openProjectModal());
});

document.getElementById('add-expense')
    .addEventListener('click', openExpenseModal);

// Изменение и удаление проектов
document.getElementById('projects-body')
    .addEventListener('click', async event => {
        const editId = event.target.dataset.edit;
        const deleteId = event.target.dataset.delete;

        if (editId) {
            const project = projectsCache.find(
                item => item.id === Number(editId)
            );

            if (project) {
                openProjectModal(project);
            }
        }

        if (deleteId && confirm(
            'Удалить проект? Все его расходы также будут удалены.'
        )) {
            try {
                await api(`/api/projects/${deleteId}`, {
                    method: 'DELETE'
                });

                showToast('Проект удалён');
                await loadData();

            } catch (error) {
                showToast(error.message, true);
            }
        }
    });

// Удаление расходов
document.getElementById('expenses-list')
    .addEventListener('click', async event => {
        const id = event.target.dataset.deleteExpense;

        if (id && confirm('Удалить расход?')) {
            try {
                await api(`/api/expenses/${id}`, {
                    method: 'DELETE'
                });

                showToast('Расход удалён');
                await loadData();

            } catch (error) {
                showToast(error.message, true);
            }
        }
    });

// Первоначальная загрузка данных
loadData();

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js')
            .then(registration => {
                console.log(
                    'Service Worker зарегистрирован:',
                    registration.scope
                );
            })
            .catch(error => {
                console.error(
                    'Ошибка регистрации Service Worker:',
                    error
                );
            });
    });
}