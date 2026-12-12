// Здесь SQL запросы и операции с проектами и расходами

const db = require('./database');

// Получение всех проектов с суммой расходов и остатком бюджета
function getAllProjects() {
    return db.prepare(`
        SELECT
            projects.id,
            projects.name,
            projects.budget,
            COALESCE(SUM(project_expenses.amount), 0) AS spent,
            projects.budget - COALESCE(SUM(project_expenses.amount), 0) AS remaining
        FROM projects
        LEFT JOIN project_expenses
            ON projects.id = project_expenses.project_id
        GROUP BY projects.id
    `).all();
}

// Получение проекта по ID
function getProjectById(id) {
    return db.prepare(`
        SELECT
            projects.id,
            projects.name,
            projects.budget,
            COALESCE(SUM(project_expenses.amount), 0) AS spent,
            projects.budget - COALESCE(SUM(project_expenses.amount), 0) AS remaining
        FROM projects
        LEFT JOIN project_expenses
            ON projects.id = project_expenses.project_id
        WHERE projects.id = ?
        GROUP BY projects.id
    `).get(id);
}

// Добавление проекта
function createProject(name, budget) {
    const result = db.prepare(`
        INSERT INTO projects (name, budget)
        VALUES (?, ?)
    `).run(name, budget);

    return getProjectById(result.lastInsertRowid);
}

// Изменение проекта
function updateProject(id, name, budget) {
    const project = getProjectById(id);

    if (!project) {
        return null;
    }

    if (budget < project.spent) {
        throw new Error('Бюджет не может быть меньше уже потраченной суммы');
    }

    db.prepare(`
        UPDATE projects
        SET name = ?, budget = ?
        WHERE id = ?
    `).run(name, budget, id);

    return getProjectById(id);
}

// Удаление проекта
function deleteProject(id) {
    return db.prepare(`
        DELETE FROM projects
        WHERE id = ?
    `).run(id).changes > 0;
}

// Получение расходов
function getExpenses(projectId) {
    if (projectId) {
        return db.prepare(`
            SELECT
                project_expenses.*,
                projects.name AS project_name
            FROM project_expenses
            JOIN projects
                ON project_expenses.project_id = projects.id
            WHERE project_expenses.project_id = ?
            ORDER BY date DESC
        `).all(projectId);
    }

    return db.prepare(`
        SELECT
            project_expenses.*,
            projects.name AS project_name
        FROM project_expenses
        JOIN projects
            ON project_expenses.project_id = projects.id
        ORDER BY date DESC
    `).all();
}

// Добавление расхода
function createExpense(projectId, amount, description, date) {
    const project = getProjectById(projectId);

    if (!project) {
        throw new Error('Проект не найден');
    }

    if (amount > project.remaining) {
        throw new Error('Расход превышает остаток бюджета');
    }

    const result = db.prepare(`
        INSERT INTO project_expenses
            (project_id, amount, description, date)
        VALUES (?, ?, ?, ?)
    `).run(projectId, amount, description, date);

    return db.prepare(`
        SELECT *
        FROM project_expenses
        WHERE id = ?
    `).get(result.lastInsertRowid);
}

// Удаление расхода
function deleteExpense(id) {
    return db.prepare(`
        DELETE FROM project_expenses
        WHERE id = ?
    `).run(id).changes > 0;
}

// Общая статистика
function getSummary() {
    return db.prepare(`
        SELECT
            COALESCE(SUM(projects.budget), 0) AS total_budget,
            COALESCE(SUM(expenses.spent), 0) AS total_spent,
            COALESCE(SUM(projects.budget - expenses.spent), 0) AS total_remaining,
            COUNT(projects.id) AS project_count
        FROM projects
        LEFT JOIN (
            SELECT
                project_id,
                SUM(amount) AS spent
            FROM project_expenses
            GROUP BY project_id
        ) AS expenses
        ON projects.id = expenses.project_id
    `).get();
}

module.exports = {
    getAllProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    getExpenses,
    createExpense,
    deleteExpense,
    getSummary
};
