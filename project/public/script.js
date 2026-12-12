// Форматирование денежных значений
function formatMoney(value) {
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        maximumFractionDigits: 0
    }).format(value);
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
    return String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    }[char]));
}

// Уведомления
function showToast(message) {
    const toast = document.getElementById('toast');

    toast.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

// Получение данных с сервера
async function loadData() {
    try {
        const [projects, expenses, summary] = await Promise.all([
            api('/api/projects'),
            api('/api/expenses'),
            api('/api/reports/summary')
        ]);

        renderProjects(projects);
        renderExpenses(expenses);
        renderSummary(summary);
        renderChart(projects);

    } catch (error) {
        showToast(error.message);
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

    document.getElementById('project-count').textContent =
        summary.project_count;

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

    if (projects.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="6" class="empty">
                    Проектов пока нет
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = projects.map(project => {
        const percent = Math.min(
            100,
            project.spent / project.budget * 100
        );

        return `
            <tr>
                <td class="project-name">
                    ${escapeHtml(project.name)}
                </td>

                <td>${formatMoney(project.budget)}</td>
                <td>${formatMoney(project.spent)}</td>
                <td class="remaining">
                    ${formatMoney(project.remaining)}
                </td>

                <td class="progress-cell">
                    <div class="progress-label">
                        ${percent.toFixed(0)}%
                    </div>
                    <div class="progress">
                        <span style="width: ${percent}%"></span>
                    </div>
                </td>

                <td class="actions">
                    <button class="text-button"
                        data-edit="${project.id}">
                        Изменить
                    </button>

                    <button class="text-button danger"
                        data-delete="${project.id}">
                        Удалить
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// Отображение расходов
function renderExpenses(expenses) {
    const list = document.getElementById('expenses-list');

    if (expenses.length === 0) {
        list.innerHTML = '<p class="empty">Расходов пока нет</p>';
        return;
    }

    list.innerHTML = expenses.slice(0, 7).map(expense => `
        <div class="expense-item">
            <div>
                <div class="expense-title">
                    ${escapeHtml(expense.description)}
                </div>

                <div class="expense-meta">
                    ${escapeHtml(expense.project_name)}
                    · ${escapeHtml(expense.date)}
                </div>
            </div>

            <div class="expense-right">
                <div class="expense-amount">
                    ${formatMoney(expense.amount)}
                </div>

                <button class="text-button danger"
                    data-delete-expense="${expense.id}">
                    Удалить
                </button>
            </div>
        </div>
    `).join('');
}

// Диаграмма расходов
function renderChart(projects) {
    const chart = document.getElementById('chart');

    if (projects.length === 0) {
        chart.innerHTML = '<p class="empty">Нет данных</p>';
        return;
    }

    const maxSpent = Math.max(
        1,
        ...projects.map(project => project.spent)
    );

    chart.innerHTML = projects.map(project => {
        const percent = project.spent / maxSpent * 100;

        return `
            <div class="chart-row">
                <span class="chart-name">
                    ${escapeHtml(project.name)}
                </span>

                <div class="chart-track">
                    <span style="width: ${percent}%"></span>
                </div>

                <span class="chart-value">
                    ${formatMoney(project.spent)}
                </span>
            </div>
        `;
    }).join('');
}

// Закрытие модального окна
function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
}

// Создание модального окна
function openModal(title, fields, onSubmit) {
    const root = document.getElementById('modal-root');

    root.innerHTML = `
        <div class="modal-backdrop">
            <section class="modal">
                <h2>${title}</h2>

                <form id="modal-form">
                    ${fields}

                    <div class="modal-actions">
                        <button type="button"
                            class="button button-light"
                            id="cancel-modal">
                            Отмена
                        </button>

                        <button type="submit"
                            class="button button-primary">
                            Сохранить
                        </button>
                    </div>
                </form>
            </section>
        </div>
    `;

    document.getElementById('cancel-modal')
        .addEventListener('click', closeModal);

    document.getElementById('modal-form')
        .addEventListener('submit', async event => {
            event.preventDefault();

            const formData = Object.fromEntries(
                new FormData(event.target).entries()
            );

            try {
                await onSubmit(formData);
                closeModal();
                await loadData();
            } catch (error) {
                showToast(error.message);
            }
        });
}

// Поле формы
function createField(label, name, type, extra = '') {
    return `
        <label class="form-field">
            <span>${label}</span>
            <input
                type="${type}"
                name="${name}"
                ${extra}
                required
            >
        </label>
    `;
}

// Добавление или изменение проекта
async function openProjectModal(project = null) {
    const isEdit = project !== null;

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
        isEdit ? 'Изменить проект' : 'Новый проект',
        fields,
        async data => {
            await api(
                isEdit
                    ? `/api/projects/${project.id}`
                    : '/api/projects',
                {
                    method: isEdit ? 'PUT' : 'POST',
                    body: JSON.stringify({
                        name: data.name,
                        budget: Number(data.budget)
                    })
                }
            );

            showToast('Проект сохранён');
        }
    );

    if (isEdit) {
        document.querySelector('[name="name"]').value = project.name;
        document.querySelector('[name="budget"]').value = project.budget;
    }
}

// Добавление расхода
async function openExpenseModal() {
    const projects = await api('/api/projects');

    if (projects.length === 0) {
        showToast('Сначала создайте проект');
        return;
    }

    const options = projects.map(project => `
        <option value="${project.id}">
            ${escapeHtml(project.name)}
        </option>
    `).join('');

    const today = new Date();
    const offset = today.getTimezoneOffset();
    const localToday = new Date(
        today.getTime() - offset * 60000
    ).toISOString().slice(0, 10);

    const fields = `
        <label class="form-field">
            <span>Проект</span>
            <select name="project_id" required>
                ${options}
            </select>
        </label>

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
            `value="${localToday}"`
        )}
    `;

    openModal('Добавить расход', fields, async data => {
        await api('/api/expenses', {
            method: 'POST',
            body: JSON.stringify({
                project_id: Number(data.project_id),
                amount: Number(data.amount),
                description: data.description,
                date: data.date
            })
        });

        showToast('Расход добавлен');
    });
}

// Обработчики кнопок
document.getElementById('add-project')
    .addEventListener('click', () => openProjectModal());

document.getElementById('add-expense')
    .addEventListener('click', openExpenseModal);

// Изменение и удаление проектов
document.getElementById('projects-body')
    .addEventListener('click', async event => {
        const editId = event.target.dataset.edit;
        const deleteId = event.target.dataset.delete;

        if (editId) {
            const projects = await api('/api/projects');
            const project = projects.find(
                item => item.id === Number(editId)
            );

            if (project) {
                openProjectModal(project);
            }
        }

        if (deleteId && confirm('Удалить проект?')) {
            try {
                await api(`/api/projects/${deleteId}`, {
                    method: 'DELETE'
                });

                showToast('Проект удалён');
                await loadData();
            } catch (error) {
                showToast(error.message);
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
                showToast(error.message);
            }
        }
    });

// Первоначальная загрузка данных
loadData();
