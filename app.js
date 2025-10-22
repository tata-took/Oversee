// アプリケーション状態
const AppState = {
    tasks: [],
    categories: [],
    currentView: 'list',
    currentDate: new Date(),
    currentFilter: 'all',
    currentCategory: null,
    editingTaskId: null,
    searchQuery: '',
    theme: 'light'
};

// LocalStorageキー
const STORAGE_KEYS = {
    tasks: 'oversee_tasks',
    categories: 'oversee_categories',
    theme: 'oversee_theme'
};

// ユーティリティ関数
const Utils = {
    formatDate(date) {
        const d = new Date(date);
        return d.toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' });
    },

    formatTime(time) {
        if (!time) return '';
        return time.substring(0, 5);
    },

    isSameDay(date1, date2) {
        const d1 = new Date(date1);
        const d2 = new Date(date2);
        return d1.getFullYear() === d2.getFullYear() &&
               d1.getMonth() === d2.getMonth() &&
               d1.getDate() === d2.getDate();
    },

    isToday(date) {
        return this.isSameDay(date, new Date());
    },

    isInRange(date, startDate, endDate) {
        const d = new Date(date);
        const start = new Date(startDate);
        const end = new Date(endDate);
        return d >= start && d <= end;
    },

    isUpcoming(date) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const weekLater = new Date(today);
        weekLater.setDate(weekLater.getDate() + 7);
        const taskDate = new Date(date);
        return taskDate >= today && taskDate <= weekLater;
    },

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    getDayName(dayIndex) {
        const days = ['日', '月', '火', '水', '木', '金', '土'];
        return days[dayIndex];
    },

    getFirstDayOfMonth(date) {
        return new Date(date.getFullYear(), date.getMonth(), 1);
    },

    getLastDayOfMonth(date) {
        return new Date(date.getFullYear(), date.getMonth() + 1, 0);
    },

    getFirstDayOfWeek(date) {
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        return new Date(d.setDate(diff));
    },

    getNextDate(date, recurrence) {
        const next = new Date(date);
        switch (recurrence) {
            case 'daily':
                next.setDate(next.getDate() + 1);
                break;
            case 'weekly':
                next.setDate(next.getDate() + 7);
                break;
            case 'monthly':
                next.setMonth(next.getMonth() + 1);
                break;
        }
        return next.toISOString().split('T')[0];
    }
};

// データストレージ管理
const Storage = {
    save() {
        localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(AppState.tasks));
        localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(AppState.categories));
        localStorage.setItem(STORAGE_KEYS.theme, AppState.theme);
    },

    load() {
        const tasks = localStorage.getItem(STORAGE_KEYS.tasks);
        const categories = localStorage.getItem(STORAGE_KEYS.categories);
        const theme = localStorage.getItem(STORAGE_KEYS.theme);

        if (tasks) AppState.tasks = JSON.parse(tasks);
        if (categories) AppState.categories = JSON.parse(categories);
        if (theme) AppState.theme = theme;
    },

    exportData() {
        const data = {
            tasks: AppState.tasks,
            categories: AppState.categories,
            exportedAt: new Date().toISOString()
        };
        return JSON.stringify(data, null, 2);
    },

    importData(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            if (data.tasks) AppState.tasks = data.tasks;
            if (data.categories) AppState.categories = data.categories;
            this.save();
            return true;
        } catch (e) {
            console.error('Import error:', e);
            return false;
        }
    }
};

// カテゴリー管理
const CategoryManager = {
    addCategory(name, color) {
        const category = {
            id: Utils.generateId(),
            name,
            color
        };
        AppState.categories.push(category);
        Storage.save();
        return category;
    },

    deleteCategory(id) {
        const index = AppState.categories.findIndex(c => c.id === id);
        if (index !== -1) {
            AppState.categories.splice(index, 1);
            // カテゴリーを使っているタスクからも削除
            AppState.tasks.forEach(task => {
                if (task.category === id) {
                    task.category = '';
                }
            });
            Storage.save();
            return true;
        }
        return false;
    },

    getCategory(id) {
        return AppState.categories.find(c => c.id === id);
    }
};

// タスク管理
const TaskManager = {
    addTask(taskData) {
        const task = {
            id: Utils.generateId(),
            title: taskData.title,
            description: taskData.description || '',
            date: taskData.date || '',
            time: taskData.time || '',
            priority: taskData.priority || 'medium',
            category: taskData.category || '',
            tags: taskData.tags || [],
            recurrence: taskData.recurrence || 'none',
            reminder: taskData.reminder || 0,
            allDay: taskData.allDay || false,
            subtasks: taskData.subtasks || [],
            completed: false,
            createdAt: new Date().toISOString(),
            completedAt: null
        };
        AppState.tasks.push(task);
        Storage.save();

        // リマインダーをセット
        if (task.reminder && task.date) {
            this.setReminder(task);
        }

        return task;
    },

    updateTask(id, taskData) {
        const index = AppState.tasks.findIndex(t => t.id === id);
        if (index !== -1) {
            AppState.tasks[index] = { ...AppState.tasks[index], ...taskData };
            Storage.save();

            // リマインダーを再セット
            if (AppState.tasks[index].reminder && AppState.tasks[index].date) {
                this.setReminder(AppState.tasks[index]);
            }

            return AppState.tasks[index];
        }
        return null;
    },

    deleteTask(id) {
        const index = AppState.tasks.findIndex(t => t.id === id);
        if (index !== -1) {
            AppState.tasks.splice(index, 1);
            Storage.save();
            return true;
        }
        return false;
    },

    toggleComplete(id) {
        const task = AppState.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            task.completedAt = task.completed ? new Date().toISOString() : null;

            // 繰り返しタスクの場合、新しいタスクを作成
            if (task.completed && task.recurrence !== 'none' && task.date) {
                const nextDate = Utils.getNextDate(task.date, task.recurrence);
                this.addTask({
                    ...task,
                    id: Utils.generateId(),
                    date: nextDate,
                    completed: false,
                    createdAt: new Date().toISOString(),
                    completedAt: null
                });
            }

            Storage.save();
            return task;
        }
        return null;
    },

    toggleSubtask(taskId, subtaskIndex) {
        const task = AppState.tasks.find(t => t.id === taskId);
        if (task && task.subtasks[subtaskIndex]) {
            task.subtasks[subtaskIndex].completed = !task.subtasks[subtaskIndex].completed;
            Storage.save();
            return task;
        }
        return null;
    },

    getTask(id) {
        return AppState.tasks.find(t => t.id === id);
    },

    getFilteredTasks(filter = 'all', category = null, searchQuery = '') {
        return AppState.tasks.filter(task => {
            // 検索フィルター
            if (searchQuery) {
                const query = searchQuery.toLowerCase();
                const matchesTitle = task.title.toLowerCase().includes(query);
                const matchesDescription = task.description.toLowerCase().includes(query);
                const matchesTags = task.tags.some(tag => tag.toLowerCase().includes(query));
                if (!matchesTitle && !matchesDescription && !matchesTags) {
                    return false;
                }
            }

            // カテゴリーフィルター
            if (category && task.category !== category) {
                return false;
            }

            // 基本フィルター
            switch (filter) {
                case 'today':
                    return task.date && Utils.isToday(task.date) && !task.completed;
                case 'upcoming':
                    return task.date && Utils.isUpcoming(task.date) && !task.completed;
                case 'completed':
                    return task.completed;
                case 'all':
                default:
                    return true;
            }
        });
    },

    getTasksByPriority(priority) {
        return AppState.tasks.filter(t => t.priority === priority && !t.completed);
    },

    getTasksByDate(date) {
        return AppState.tasks.filter(task => {
            if (!task.date) return false;
            return Utils.isSameDay(task.date, date);
        });
    },

    sortTasks(tasks, sortBy = 'date') {
        return [...tasks].sort((a, b) => {
            switch (sortBy) {
                case 'priority':
                    const priorityOrder = { high: 0, medium: 1, low: 2 };
                    return priorityOrder[a.priority] - priorityOrder[b.priority];
                case 'title':
                    return a.title.localeCompare(b.title);
                case 'date':
                default:
                    if (!a.date && !b.date) return 0;
                    if (!a.date) return 1;
                    if (!b.date) return -1;
                    return new Date(a.date) - new Date(b.date);
            }
        });
    },

    setReminder(task) {
        if (!task.date || !task.reminder) return;

        const taskDateTime = new Date(task.date + (task.time ? 'T' + task.time : ''));
        const reminderTime = new Date(taskDateTime.getTime() - task.reminder * 60000);
        const now = new Date();

        if (reminderTime > now) {
            const delay = reminderTime.getTime() - now.getTime();
            setTimeout(() => {
                Notifications.show(`リマインダー: ${task.title}`, `${Utils.formatDate(task.date)} ${Utils.formatTime(task.time)}`);
            }, delay);
        }
    }
};

// 通知
const Notifications = {
    show(title, message) {
        // ブラウザ通知をリクエスト
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body: message });
        }

        // アプリ内通知
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.innerHTML = `
            <div class="notification-title">${this.escapeHtml(title)}</div>
            <div class="notification-message">${this.escapeHtml(message)}</div>
        `;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 5000);
    },

    requestPermission() {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// テーマ管理
const ThemeManager = {
    toggle() {
        AppState.theme = AppState.theme === 'light' ? 'dark' : 'light';
        this.apply();
        Storage.save();
    },

    apply() {
        if (AppState.theme === 'dark') {
            document.body.classList.add('dark-mode');
            document.getElementById('themeToggle').textContent = '☀️';
        } else {
            document.body.classList.remove('dark-mode');
            document.getElementById('themeToggle').textContent = '🌙';
        }
    }
};

// 統計
const Stats = {
    getStats() {
        const total = AppState.tasks.length;
        const completed = AppState.tasks.filter(t => t.completed).length;
        const active = total - completed;
        const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

        return {
            total,
            completed,
            active,
            completionRate
        };
    },

    getPriorityStats() {
        return {
            high: TaskManager.getTasksByPriority('high').length,
            medium: TaskManager.getTasksByPriority('medium').length,
            low: TaskManager.getTasksByPriority('low').length
        };
    },

    getWeeklyCompletionStats() {
        const stats = [];
        const today = new Date();

        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dayName = Utils.getDayName(date.getDay());

            const completed = AppState.tasks.filter(task => {
                if (!task.completedAt) return false;
                return Utils.isSameDay(task.completedAt, date);
            }).length;

            stats.push({ day: dayName, count: completed });
        }

        return stats;
    }
};

// UI更新
const UI = {
    updateCounts() {
        const allTasks = TaskManager.getFilteredTasks('all');
        const todayTasks = TaskManager.getFilteredTasks('today');
        const upcomingTasks = TaskManager.getFilteredTasks('upcoming');
        const completedTasks = TaskManager.getFilteredTasks('completed');
        const highTasks = TaskManager.getTasksByPriority('high');
        const mediumTasks = TaskManager.getTasksByPriority('medium');
        const lowTasks = TaskManager.getTasksByPriority('low');

        document.getElementById('allCount').textContent = allTasks.length;
        document.getElementById('todayCount').textContent = todayTasks.length;
        document.getElementById('upcomingCount').textContent = upcomingTasks.length;
        document.getElementById('completedCount').textContent = completedTasks.length;
        document.getElementById('highCount').textContent = highTasks.length;
        document.getElementById('mediumCount').textContent = mediumTasks.length;
        document.getElementById('lowCount').textContent = lowTasks.length;
    },

    renderCategories() {
        const container = document.getElementById('categoryList');
        const select = document.getElementById('taskCategory');

        if (AppState.categories.length === 0) {
            container.innerHTML = '<li style="padding: 0.5rem; color: var(--text-secondary); font-size: 0.875rem;">カテゴリーなし</li>';
        } else {
            container.innerHTML = AppState.categories.map(category => `
                <li class="category-item ${AppState.currentCategory === category.id ? 'active' : ''}" data-category-id="${category.id}">
                    <span class="category-color" style="background: ${category.color}"></span>
                    <span>${this.escapeHtml(category.name)}</span>
                    <button class="category-delete" data-category-id="${category.id}">×</button>
                </li>
            `).join('');
        }

        // カテゴリーセレクトを更新
        select.innerHTML = '<option value="">カテゴリーなし</option>' +
            AppState.categories.map(cat =>
                `<option value="${cat.id}">${this.escapeHtml(cat.name)}</option>`
            ).join('');

        this.attachCategoryListeners();
    },

    attachCategoryListeners() {
        document.querySelectorAll('.category-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('category-delete')) return;
                const categoryId = item.dataset.categoryId;
                document.querySelectorAll('.category-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                AppState.currentCategory = categoryId;
                UI.renderTaskList();
            });
        });

        document.querySelectorAll('.category-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const categoryId = btn.dataset.categoryId;
                if (confirm('このカテゴリーを削除しますか？')) {
                    CategoryManager.deleteCategory(categoryId);
                    if (AppState.currentCategory === categoryId) {
                        AppState.currentCategory = null;
                    }
                    UI.updateAll();
                }
            });
        });
    },

    renderTaskList() {
        const container = document.getElementById('taskList');
        const sortBy = document.getElementById('sortSelect').value;
        let tasks = TaskManager.getFilteredTasks(
            AppState.currentFilter,
            AppState.currentCategory,
            AppState.searchQuery
        );
        tasks = TaskManager.sortTasks(tasks, sortBy);

        if (tasks.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 3rem; color: var(--text-secondary);">タスクがありません</div>';
            return;
        }

        container.innerHTML = tasks.map(task => this.createTaskElement(task)).join('');
        this.attachTaskEventListeners();
    },

    createTaskElement(task) {
        const priorityClass = task.priority;
        const completedClass = task.completed ? 'completed' : '';
        const dateDisplay = task.date ? Utils.formatDate(task.date) : '';
        const timeDisplay = task.time ? Utils.formatTime(task.time) : '';
        const category = task.category ? CategoryManager.getCategory(task.category) : null;
        const tags = task.tags || [];
        const subtasksCompleted = task.subtasks ? task.subtasks.filter(st => st.completed).length : 0;
        const subtasksTotal = task.subtasks ? task.subtasks.length : 0;

        return `
            <div class="task-item ${completedClass}" data-task-id="${task.id}">
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                <div class="task-content">
                    <div class="task-header">
                        <span class="task-title">${this.escapeHtml(task.title)}</span>
                        <span class="priority-badge ${priorityClass}">${this.getPriorityLabel(task.priority)}</span>
                        ${category ? `<span class="category-color" style="background: ${category.color}; width: 12px; height: 12px; border-radius: 50%; display: inline-block;" title="${this.escapeHtml(category.name)}"></span>` : ''}
                    </div>
                    ${task.description ? `<div class="task-description">${this.escapeHtml(task.description)}</div>` : ''}
                    ${tags.length > 0 ? `
                        <div class="task-tags">
                            ${tags.map(tag => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
                        </div>
                    ` : ''}
                    <div class="task-meta">
                        ${dateDisplay ? `<span class="task-meta-item">📅 ${dateDisplay}</span>` : ''}
                        ${timeDisplay ? `<span class="task-meta-item">🕐 ${timeDisplay}</span>` : ''}
                        ${task.recurrence !== 'none' ? `<span class="task-meta-item">🔄 ${this.getRecurrenceLabel(task.recurrence)}</span>` : ''}
                        ${task.reminder ? `<span class="task-meta-item">🔔 ${task.reminder}分前</span>` : ''}
                        ${subtasksTotal > 0 ? `<span class="task-meta-item">✓ ${subtasksCompleted}/${subtasksTotal}</span>` : ''}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="task-action-btn edit-task">編集</button>
                    <button class="task-action-btn delete-task">削除</button>
                </div>
            </div>
        `;
    },

    attachTaskEventListeners() {
        document.querySelectorAll('.task-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const taskId = e.target.closest('.task-item').dataset.taskId;
                TaskManager.toggleComplete(taskId);
                this.updateAll();
            });
        });

        document.querySelectorAll('.edit-task').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const taskId = e.target.closest('.task-item').dataset.taskId;
                this.openEditModal(taskId);
            });
        });

        document.querySelectorAll('.delete-task').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const taskId = e.target.closest('.task-item').dataset.taskId;
                if (confirm('このタスクを削除しますか?')) {
                    TaskManager.deleteTask(taskId);
                    this.updateAll();
                }
            });
        });
    },

    renderDayView() {
        const container = document.getElementById('daySchedule');
        const dateHeader = document.getElementById('dayViewDate');

        dateHeader.textContent = Utils.formatDate(AppState.currentDate);

        const timeSlots = container.querySelector('.time-slots');
        const tasks = TaskManager.getTasksByDate(AppState.currentDate);

        let html = '';
        for (let hour = 0; hour < 24; hour++) {
            const hourStr = hour.toString().padStart(2, '0');
            const tasksInHour = tasks.filter(task => {
                if (!task.time) return false;
                const taskHour = parseInt(task.time.split(':')[0]);
                return taskHour === hour;
            });

            html += `
                <div class="time-slot">
                    <div class="time-label">${hourStr}:00</div>
                    <div class="time-content">
                        ${tasksInHour.map(task => `
                            <div class="event-block" data-task-id="${task.id}">
                                ${this.escapeHtml(task.title)}
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        timeSlots.innerHTML = html;
    },

    renderWeekView() {
        const container = document.getElementById('weekGrid');
        const dateHeader = document.getElementById('weekViewDate');

        const firstDay = Utils.getFirstDayOfWeek(AppState.currentDate);
        const lastDay = new Date(firstDay);
        lastDay.setDate(lastDay.getDate() + 6);

        dateHeader.textContent = `${Utils.formatDate(firstDay)} - ${Utils.formatDate(lastDay)}`;

        let html = '';
        for (let i = 0; i < 7; i++) {
            const date = new Date(firstDay);
            date.setDate(date.getDate() + i);
            const isToday = Utils.isToday(date);
            const tasks = TaskManager.getTasksByDate(date);

            html += `
                <div class="week-day ${isToday ? 'today' : ''}" data-date="${date.toISOString()}">
                    <div class="week-day-header">
                        ${Utils.getDayName(date.getDay())} ${date.getDate()}
                    </div>
                    ${tasks.map(task => `
                        <div class="event-block" data-task-id="${task.id}">
                            ${this.escapeHtml(task.title)}
                        </div>
                    `).join('')}
                </div>
            `;
        }

        container.innerHTML = html;
    },

    renderMonthView() {
        const container = document.getElementById('monthCalendar');
        const dateHeader = document.getElementById('monthViewDate');

        const year = AppState.currentDate.getFullYear();
        const month = AppState.currentDate.getMonth();

        dateHeader.textContent = `${year}年 ${month + 1}月`;

        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startDay = firstDay.getDay();

        let html = `
            <div class="calendar-header">
                ${['日', '月', '火', '水', '木', '金', '土'].map(day =>
                    `<div class="calendar-day-name">${day}</div>`
                ).join('')}
            </div>
            <div class="calendar-grid">
        `;

        const prevMonthLastDay = new Date(year, month, 0).getDate();
        for (let i = startDay - 1; i >= 0; i--) {
            html += `
                <div class="calendar-cell other-month">
                    <div class="calendar-date">${prevMonthLastDay - i}</div>
                </div>
            `;
        }

        for (let day = 1; day <= lastDay.getDate(); day++) {
            const date = new Date(year, month, day);
            const isToday = Utils.isToday(date);
            const tasks = TaskManager.getTasksByDate(date);

            html += `
                <div class="calendar-cell ${isToday ? 'today' : ''}" data-date="${date.toISOString()}">
                    <div class="calendar-date">${day}</div>
                    <div class="calendar-events">
                        ${tasks.slice(0, 3).map(task => `
                            <div class="calendar-event" data-task-id="${task.id}">
                                ${this.escapeHtml(task.title)}
                            </div>
                        `).join('')}
                        ${tasks.length > 3 ? `<div class="calendar-event">+${tasks.length - 3}件</div>` : ''}
                    </div>
                </div>
            `;
        }

        const remainingCells = 42 - (startDay + lastDay.getDate());
        for (let day = 1; day <= remainingCells; day++) {
            html += `
                <div class="calendar-cell other-month">
                    <div class="calendar-date">${day}</div>
                </div>
            `;
        }

        html += '</div>';
        container.innerHTML = html;
    },

    renderStatsView() {
        const stats = Stats.getStats();
        const priorityStats = Stats.getPriorityStats();
        const weeklyStats = Stats.getWeeklyCompletionStats();

        document.getElementById('statTotalTasks').textContent = stats.total;
        document.getElementById('statCompletedTasks').textContent = stats.completed;
        document.getElementById('statActiveTasks').textContent = stats.active;
        document.getElementById('statCompletionRate').textContent = stats.completionRate + '%';

        // 優先度チャート
        const priorityChart = document.getElementById('priorityChart');
        const maxPriority = Math.max(priorityStats.high, priorityStats.medium, priorityStats.low, 1);
        priorityChart.innerHTML = `
            <div class="chart-bar">
                <div class="chart-label">高</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(priorityStats.high / maxPriority) * 100}%; background: var(--danger-color)">
                        ${priorityStats.high}
                    </div>
                </div>
            </div>
            <div class="chart-bar">
                <div class="chart-label">中</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(priorityStats.medium / maxPriority) * 100}%; background: var(--warning-color)">
                        ${priorityStats.medium}
                    </div>
                </div>
            </div>
            <div class="chart-bar">
                <div class="chart-label">低</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(priorityStats.low / maxPriority) * 100}%; background: #0284c7">
                        ${priorityStats.low}
                    </div>
                </div>
            </div>
        `;

        // 週間チャート
        const weeklyChart = document.getElementById('weeklyChart');
        const maxWeekly = Math.max(...weeklyStats.map(s => s.count), 1);
        weeklyChart.innerHTML = weeklyStats.map(stat => `
            <div class="chart-bar">
                <div class="chart-label">${stat.day}</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(stat.count / maxWeekly) * 100}%">
                        ${stat.count}
                    </div>
                </div>
            </div>
        `).join('');
    },

    switchView(viewName) {
        AppState.currentView = viewName;

        document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

        document.getElementById(`${viewName}View`).classList.add('active');
        document.querySelector(`[data-view="${viewName}"]`).classList.add('active');

        switch (viewName) {
            case 'list':
                this.renderTaskList();
                break;
            case 'day':
                this.renderDayView();
                break;
            case 'week':
                this.renderWeekView();
                break;
            case 'month':
                this.renderMonthView();
                break;
            case 'stats':
                this.renderStatsView();
                break;
        }
    },

    openModal() {
        document.getElementById('taskModal').classList.add('active');
        document.getElementById('modalTitle').textContent = '新規タスク';
        document.getElementById('taskForm').reset();
        document.getElementById('subtaskContainer').innerHTML = '';
        AppState.editingTaskId = null;
    },

    openEditModal(taskId) {
        const task = TaskManager.getTask(taskId);
        if (!task) return;

        document.getElementById('taskModal').classList.add('active');
        document.getElementById('modalTitle').textContent = 'タスク編集';
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDescription').value = task.description;
        document.getElementById('taskDate').value = task.date;
        document.getElementById('taskTime').value = task.time;
        document.getElementById('taskPriority').value = task.priority;
        document.getElementById('taskCategory').value = task.category || '';
        document.getElementById('taskTags').value = (task.tags || []).join(', ');
        document.getElementById('taskRecurrence').value = task.recurrence || 'none';
        document.getElementById('taskReminder').value = task.reminder || '';
        document.getElementById('taskAllDay').checked = task.allDay;

        // サブタスクを表示
        const container = document.getElementById('subtaskContainer');
        container.innerHTML = (task.subtasks || []).map((subtask, index) => `
            <div class="subtask-item">
                <input type="checkbox" ${subtask.completed ? 'checked' : ''} data-subtask-index="${index}">
                <input type="text" value="${this.escapeHtml(subtask.title)}" data-subtask-index="${index}">
                <button type="button" class="subtask-delete" data-subtask-index="${index}">×</button>
            </div>
        `).join('');

        AppState.editingTaskId = taskId;
    },

    closeModal() {
        document.getElementById('taskModal').classList.remove('active');
        document.getElementById('taskForm').reset();
        AppState.editingTaskId = null;
    },

    openCategoryModal() {
        document.getElementById('categoryModal').classList.add('active');
        document.getElementById('categoryForm').reset();
    },

    closeCategoryModal() {
        document.getElementById('categoryModal').classList.remove('active');
        document.getElementById('categoryForm').reset();
    },

    updateAll() {
        this.updateCounts();
        this.renderCategories();
        this.switchView(AppState.currentView);
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    getPriorityLabel(priority) {
        const labels = { high: '高', medium: '中', low: '低' };
        return labels[priority] || '中';
    },

    getRecurrenceLabel(recurrence) {
        const labels = { daily: '毎日', weekly: '毎週', monthly: '毎月', none: 'なし' };
        return labels[recurrence] || 'なし';
    }
};

// イベントリスナーの設定
function initEventListeners() {
    // タスク追加ボタン
    document.getElementById('addTaskBtn').addEventListener('click', () => {
        UI.openModal();
    });

    // 今日ボタン
    document.getElementById('todayBtn').addEventListener('click', () => {
        AppState.currentDate = new Date();
        UI.updateAll();
    });

    // テーマ切り替え
    document.getElementById('themeToggle').addEventListener('click', () => {
        ThemeManager.toggle();
    });

    // エクスポート
    document.getElementById('exportBtn').addEventListener('click', () => {
        const data = Storage.exportData();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `oversee-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    });

    // インポート
    document.getElementById('importBtn').addEventListener('click', () => {
        document.getElementById('importFile').click();
    });

    document.getElementById('importFile').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                if (Storage.importData(event.target.result)) {
                    alert('データをインポートしました');
                    UI.updateAll();
                } else {
                    alert('インポートに失敗しました');
                }
            };
            reader.readAsText(file);
        }
    });

    // 検索
    document.getElementById('searchInput').addEventListener('input', (e) => {
        AppState.searchQuery = e.target.value;
        UI.renderTaskList();
    });

    // ビュータブ
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            UI.switchView(e.target.dataset.view);
        });
    });

    // フィルター
    document.querySelectorAll('.filter-item').forEach(item => {
        item.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-item').forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            AppState.currentFilter = item.dataset.filter;
            AppState.currentCategory = null;
            document.querySelectorAll('.category-item').forEach(i => i.classList.remove('active'));
            UI.renderTaskList();
        });
    });

    // ソート
    document.getElementById('sortSelect').addEventListener('change', () => {
        UI.renderTaskList();
    });

    // カテゴリー追加
    document.getElementById('addCategoryBtn').addEventListener('click', () => {
        UI.openCategoryModal();
    });

    document.getElementById('closeCategoryModal').addEventListener('click', () => {
        UI.closeCategoryModal();
    });

    document.getElementById('cancelCategoryBtn').addEventListener('click', () => {
        UI.closeCategoryModal();
    });

    document.getElementById('categoryForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('categoryName').value;
        const color = document.getElementById('categoryColor').value;
        CategoryManager.addCategory(name, color);
        UI.closeCategoryModal();
        UI.updateAll();
    });

    // モーダル閉じるボタン
    document.querySelector('.close-btn').addEventListener('click', () => {
        UI.closeModal();
    });

    document.getElementById('cancelBtn').addEventListener('click', () => {
        UI.closeModal();
    });

    // モーダル外クリック
    document.getElementById('taskModal').addEventListener('click', (e) => {
        if (e.target.id === 'taskModal') {
            UI.closeModal();
        }
    });

    document.getElementById('categoryModal').addEventListener('click', (e) => {
        if (e.target.id === 'categoryModal') {
            UI.closeCategoryModal();
        }
    });

    // サブタスク追加
    document.getElementById('addSubtaskBtn').addEventListener('click', () => {
        const container = document.getElementById('subtaskContainer');
        const index = container.children.length;
        const subtaskItem = document.createElement('div');
        subtaskItem.className = 'subtask-item';
        subtaskItem.innerHTML = `
            <input type="checkbox" data-subtask-index="${index}">
            <input type="text" placeholder="サブタスク" data-subtask-index="${index}">
            <button type="button" class="subtask-delete" data-subtask-index="${index}">×</button>
        `;
        container.appendChild(subtaskItem);
    });

    // サブタスク削除
    document.getElementById('subtaskContainer').addEventListener('click', (e) => {
        if (e.target.classList.contains('subtask-delete')) {
            e.target.closest('.subtask-item').remove();
        }
    });

    // タスクフォーム送信
    document.getElementById('taskForm').addEventListener('submit', (e) => {
        e.preventDefault();

        const subtasks = [];
        document.querySelectorAll('#subtaskContainer .subtask-item').forEach(item => {
            const checkbox = item.querySelector('input[type="checkbox"]');
            const textInput = item.querySelector('input[type="text"]');
            if (textInput.value.trim()) {
                subtasks.push({
                    title: textInput.value.trim(),
                    completed: checkbox.checked
                });
            }
        });

        const tags = document.getElementById('taskTags').value
            .split(',')
            .map(tag => tag.trim())
            .filter(tag => tag);

        const taskData = {
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDescription').value,
            date: document.getElementById('taskDate').value,
            time: document.getElementById('taskTime').value,
            priority: document.getElementById('taskPriority').value,
            category: document.getElementById('taskCategory').value,
            tags: tags,
            recurrence: document.getElementById('taskRecurrence').value,
            reminder: parseInt(document.getElementById('taskReminder').value) || 0,
            allDay: document.getElementById('taskAllDay').checked,
            subtasks: subtasks
        };

        if (AppState.editingTaskId) {
            TaskManager.updateTask(AppState.editingTaskId, taskData);
        } else {
            TaskManager.addTask(taskData);
        }

        UI.closeModal();
        UI.updateAll();
    });

    // 日ビューナビゲーション
    document.getElementById('prevDay').addEventListener('click', () => {
        AppState.currentDate.setDate(AppState.currentDate.getDate() - 1);
        UI.renderDayView();
    });

    document.getElementById('nextDay').addEventListener('click', () => {
        AppState.currentDate.setDate(AppState.currentDate.getDate() + 1);
        UI.renderDayView();
    });

    // 週ビューナビゲーション
    document.getElementById('prevWeek').addEventListener('click', () => {
        AppState.currentDate.setDate(AppState.currentDate.getDate() - 7);
        UI.renderWeekView();
    });

    document.getElementById('nextWeek').addEventListener('click', () => {
        AppState.currentDate.setDate(AppState.currentDate.getDate() + 7);
        UI.renderWeekView();
    });

    // 月ビューナビゲーション
    document.getElementById('prevMonth').addEventListener('click', () => {
        AppState.currentDate.setMonth(AppState.currentDate.getMonth() - 1);
        UI.renderMonthView();
    });

    document.getElementById('nextMonth').addEventListener('click', () => {
        AppState.currentDate.setMonth(AppState.currentDate.getMonth() + 1);
        UI.renderMonthView();
    });
}

// アプリ初期化
function init() {
    Storage.load();
    ThemeManager.apply();
    Notifications.requestPermission();
    initEventListeners();
    UI.updateAll();
}

// DOMContentLoadedイベント
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
