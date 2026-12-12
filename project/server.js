// Здесь сервер, API и прочее

const express = require('express');
const path = require('path');

const projectModel = require('./projectModel');

const app = express();
const PORT = 3000;

// Настройки сервера
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Получение всех проектов
app.get('/api/projects', (req, res) => {
    res.json(projectModel.getAllProjects());
});

// Получение проекта по ID
app.get('/api/projects/:id', (req, res) => {
    const project = projectModel.getProjectById(Number(req.params.id));

    if (!project) {
        return res.status(404).json({ error: 'Проект не найден' });
    }

    res.json(project);
});

// Добавление проекта
app.post('/api/projects', (req, res) => {
    const { name, budget } = req.body;

    if (!name || !Number.isFinite(Number(budget)) || Number(budget) <= 0) {
        return res.status(400).json({ error: 'Некорректные данные проекта' });
    }

    const project = projectModel.createProject(name.trim(), Number(budget));

    res.status(201).json(project);
});

// Изменение проекта
app.put('/api/projects/:id', (req, res) => {
    const id = Number(req.params.id);
    const { name, budget } = req.body;

    if (!Number.isInteger(id) || id <= 0 ||
        !name || !Number.isFinite(Number(budget)) || Number(budget) <= 0) {
        return res.status(400).json({ error: 'Некорректные данные проекта' });
    }

    try {
        const project = projectModel.updateProject(id, name.trim(), Number(budget));

        if (!project) {
            return res.status(404).json({ error: 'Проект не найден' });
        }

        res.json(project);
    } catch (error) {
        res.status(409).json({ error: error.message });
    }
});

// Удаление проекта
app.delete('/api/projects/:id', (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Некорректный ID' });
    }

    const deleted = projectModel.deleteProject(id);

    if (!deleted) {
        return res.status(404).json({ error: 'Проект не найден' });
    }

    res.json({ message: 'Проект удалён' });
});

// Получение расходов
app.get('/api/expenses', (req, res) => {
    const projectId = req.query.project_id
        ? Number(req.query.project_id)
        : undefined;

    if (projectId !== undefined &&
        (!Number.isInteger(projectId) || projectId <= 0)) {
        return res.status(400).json({ error: 'Некорректный ID проекта' });
    }

    res.json(projectModel.getExpenses(projectId));
});

// Добавление расхода
app.post('/api/expenses', (req, res) => {
    const { project_id, amount, description, date } = req.body;

    if (!Number.isInteger(Number(project_id)) ||
        Number(project_id) <= 0 ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) <= 0 ||
        !description?.trim() ||
        !date) {
        return res.status(400).json({ error: 'Некорректные данные расхода' });
    }

    try {
        const expense = projectModel.createExpense(
            Number(project_id),
            Number(amount),
            description.trim(),
            date
        );

        res.status(201).json(expense);
    } catch (error) {
        const status = error.message === 'Проект не найден' ? 404 : 409;
        res.status(status).json({ error: error.message });
    }
});

// Удаление расхода
app.delete('/api/expenses/:id', (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Некорректный ID' });
    }

    const deleted = projectModel.deleteExpense(id);

    if (!deleted) {
        return res.status(404).json({ error: 'Расход не найден' });
    }

    res.json({ message: 'Расход удалён' });
});

// Получение общей статистики
app.get('/api/reports/summary', (req, res) => {
    res.json(projectModel.getSummary());
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
});
