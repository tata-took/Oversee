// アプリケーション状態
const AppState = {
    tasks: [],
    currentView: 'list',
    currentDate: new Date(),
    currentFilter: 'all',
    editingTaskId: null
};

// LocalStorageキー
const STORAGE_KEY = 'oversee_tasks';

// ユーティリティ関数
const Utils = {
    // 日付フォーマット
    formatDate(date) {
        const d = new Date(date);
        return d.toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' });
    },

    formatTime(time) {
        if (!time) return '';
        return time.substring(0, 5);
    },

    // 日付の比較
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

    // 日付の範囲チェック
    isInRange(date, startDate, endDate) {
        const d = new Date(date);
        const start = new Date(startDate);
        const end = new Date(endDate);
        return d >= start && d <= end;
    },

    // 今後7日間かチェック
    isUpcoming(date) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const weekLater = new Date(today);
        weekLater.setDate(weekLater.getDate() + 7);
        const taskDate = new Date(date);
        return taskDate >= today && taskDate <= weekLater;
    },

    // IDの生成
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    // 曜日名を取得
    getDayName(dayIndex) {
        const days = ['日', '月', '火', '水', '木', '金', '土'];
        return days[dayIndex];
    },

    // 月の最初の日を取得
    getFirstDayOfMonth(date) {
        return new Date(date.getFullYear(), date.getMonth(), 1);
    },

    // 月の最後の日を取得
    getLastDayOfMonth(date) {
        return new Date(date.getFullYear(), date.getMonth() + 1, 0);
    },

    // 週の最初の日（月曜日）を取得
    getFirstDayOfWeek(date) {
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        return new Date(d.setDate(diff));
    }
};

// データストレージ管理
const Storage = {
    save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(AppState.tasks));
    },

    load() {
        const data = localStorage.getItem(STORAGE_KEY);
        if (data) {
            AppState.tasks = JSON.parse(data);
        }
    },

    clear() {
        localStorage.removeItem(STORAGE_KEY);
        AppState.tasks = [];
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
            allDay: taskData.allDay || false,
            completed: false,
            createdAt: new Date().toISOString()
        };
        AppState.tasks.push(task);
        Storage.save();
        return task;
    },

    updateTask(id, taskData) {
        const index = AppState.tasks.findIndex(t => t.id === id);
        if (index !== -1) {
            AppState.tasks[index] = { ...AppState.tasks[index], ...taskData };
            Storage.save();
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
            Storage.save();
            return task;
        }
        return null;
    },

    getTask(id) {
        return AppState.tasks.find(t => t.id === id);
    },

    getFilteredTasks(filter = 'all') {
        return AppState.tasks.filter(task => {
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

    renderTaskList() {
        const container = document.getElementById('taskList');
        const sortBy = document.getElementById('sortSelect').value;
        let tasks = TaskManager.getFilteredTasks(AppState.currentFilter);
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

        return `
            <div class="task-item ${completedClass}" data-task-id="${task.id}">
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                <div class="task-content">
                    <div class="task-header">
                        <span class="task-title">${this.escapeHtml(task.title)}</span>
                        <span class="priority-badge ${priorityClass}">${this.getPriorityLabel(task.priority)}</span>
                    </div>
                    ${task.description ? `<div class="task-description">${this.escapeHtml(task.description)}</div>` : ''}
                    <div class="task-meta">
                        ${dateDisplay ? `<span class="task-meta-item">📅 ${dateDisplay}</span>` : ''}
                        ${timeDisplay ? `<span class="task-meta-item">🕐 ${timeDisplay}</span>` : ''}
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

        // 前月の日付
        const prevMonthLastDay = new Date(year, month, 0).getDate();
        for (let i = startDay - 1; i >= 0; i--) {
            html += `
                <div class="calendar-cell other-month">
                    <div class="calendar-date">${prevMonthLastDay - i}</div>
                </div>
            `;
        }

        // 当月の日付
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

        // 次月の日付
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
        }
    },

    openModal() {
        document.getElementById('taskModal').classList.add('active');
        document.getElementById('modalTitle').textContent = '新規タスク';
        document.getElementById('taskForm').reset();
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
        document.getElementById('taskAllDay').checked = task.allDay;

        AppState.editingTaskId = taskId;
    },

    closeModal() {
        document.getElementById('taskModal').classList.remove('active');
        document.getElementById('taskForm').reset();
        AppState.editingTaskId = null;
    },

    updateAll() {
        this.updateCounts();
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
            UI.renderTaskList();
        });
    });

    // ソート
    document.getElementById('sortSelect').addEventListener('change', () => {
        UI.renderTaskList();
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

    // タスクフォーム送信
    document.getElementById('taskForm').addEventListener('submit', (e) => {
        e.preventDefault();

        const taskData = {
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDescription').value,
            date: document.getElementById('taskDate').value,
            time: document.getElementById('taskTime').value,
            priority: document.getElementById('taskPriority').value,
            allDay: document.getElementById('taskAllDay').checked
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
    initEventListeners();
    UI.updateAll();
}

// DOMContentLoadedイベント
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
