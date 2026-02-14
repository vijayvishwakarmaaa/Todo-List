
class App {
    constructor() {
        this.tasks = JSON.parse(localStorage.getItem('todo-tasks')) || [];
        this.categories = JSON.parse(localStorage.getItem('todo-categories')) || ['General', 'Work', 'Personal'];
        this.currentCategory = 'all';
        this.filter = 'all'; // all, pending, completed
        this.sortBy = 'manual'; // manual, newest, date, priority
        this.dragSrcEl = null;

        // Theme initialization
        const savedTheme = localStorage.getItem('todo-theme');
        if (savedTheme) {
            document.documentElement.setAttribute('data-theme', savedTheme);
        }

        this.cacheDOM();
        this.bindEvents();
        this.render();
    }

    cacheDOM() {
        this.dom = {
            taskList: document.getElementById('task-list'),
            categoryList: document.getElementById('category-list'),
            taskModal: document.getElementById('task-modal'),
            categoryModal: document.getElementById('category-modal'),
            addTaskBtn: document.getElementById('add-task-btn'),
            addCategoryBtn: document.getElementById('add-category-btn'),
            closeTaskModal: document.getElementById('close-modal'),
            closeCategoryModal: document.getElementById('close-cat-modal'),
            cancelTaskBtn: document.getElementById('cancel-task-btn'),
            cancelCatBtn: document.getElementById('cancel-cat-btn'),
            taskForm: document.getElementById('task-form'),
            categoryForm: document.getElementById('category-form'),
            taskCategorySelect: document.getElementById('task-category'),
            searchInput: document.getElementById('search-input'),
            filterSelect: document.getElementById('filter-select'),
            sortSelect: document.getElementById('sort-select'),
            themeToggle: document.getElementById('theme-toggle'),
            sidebarToggle: document.getElementById('sidebar-toggle'),
            sidebar: document.getElementById('sidebar'),
            currentViewTitle: document.getElementById('current-view-title'),
            emptyState: document.getElementById('empty-state'),
            modalTitle: document.getElementById('modal-title')
        };
    }

    bindEvents() {
        // Modals
        this.dom.addTaskBtn.addEventListener('click', () => this.openTaskModal());
        this.dom.addCategoryBtn.addEventListener('click', () => this.openCategoryModal());
        this.dom.closeTaskModal.addEventListener('click', () => this.closeModal(this.dom.taskModal));
        this.dom.closeCategoryModal.addEventListener('click', () => this.closeModal(this.dom.categoryModal));
        this.dom.cancelTaskBtn.addEventListener('click', () => this.closeModal(this.dom.taskModal));
        this.dom.cancelCatBtn.addEventListener('click', () => this.closeModal(this.dom.categoryModal));

        // Forms
        this.dom.taskForm.addEventListener('submit', (e) => this.handleTaskSubmit(e));
        this.dom.categoryForm.addEventListener('submit', (e) => this.handleCategorySubmit(e));

        // Filters & Search
        this.dom.searchInput.addEventListener('input', (e) => this.renderTasks(e.target.value));
        this.dom.filterSelect.addEventListener('change', (e) => {
            this.filter = e.target.value;
            this.renderTasks();
        });
        this.dom.sortSelect.addEventListener('change', (e) => {
            this.sortBy = e.target.value;
            this.renderTasks();
        });

        // Theme
        this.dom.themeToggle.addEventListener('click', () => this.toggleTheme());

        // Sidebar
        this.dom.sidebarToggle.addEventListener('click', () => {
            this.dom.sidebar.classList.toggle('open');
        });

        // Categories
        this.dom.categoryList.addEventListener('click', (e) => {
            const li = e.target.closest('li');
            if (li) {
                this.currentCategory = li.dataset.id;
                this.render();
                // On mobile, close sidebar after selection
                if (window.innerWidth <= 768) {
                    this.dom.sidebar.classList.remove('open');
                }
            }
        });

        // Close modal on outside click
        window.addEventListener('click', (e) => {
            if (e.target === this.dom.taskModal) this.closeModal(this.dom.taskModal);
            if (e.target === this.dom.categoryModal) this.closeModal(this.dom.categoryModal);
        });

        // Task List Events (Delegation)
        this.dom.taskList.addEventListener('click', (e) => this.handleTaskAction(e));

        // Drag and Drop Events
        this.dom.taskList.addEventListener('dragstart', (e) => this.handleDragStart(e));
        this.dom.taskList.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.dom.taskList.addEventListener('dragenter', (e) => this.handleDragEnter(e));
        this.dom.taskList.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.dom.taskList.addEventListener('drop', (e) => this.handleDrop(e));
        this.dom.taskList.addEventListener('dragend', (e) => this.handleDragEnd(e));
    }

    save() {
        localStorage.setItem('todo-tasks', JSON.stringify(this.tasks));
        localStorage.setItem('todo-categories', JSON.stringify(this.categories));
    }

    render() {
        this.renderCategories();
        this.renderTasks();
        this.updateViewTitle();
    }

    updateViewTitle() {
        if (this.currentCategory === 'all') {
            this.dom.currentViewTitle.textContent = 'All Tasks';
        } else {
            this.dom.currentViewTitle.textContent = this.currentCategory;
        }
    }

    renderCategories() {
        this.dom.categoryList.innerHTML = '';

        // 'All' Category
        const allLi = document.createElement('li');
        allLi.dataset.id = 'all';
        if (this.currentCategory === 'all') allLi.classList.add('active');
        allLi.innerHTML = `
            <span class="cat-name"><i class="fa-solid fa-layer-group"></i> All Tasks</span>
            <span class="cat-count">${this.tasks.length}</span>
        `;
        this.dom.categoryList.appendChild(allLi);

        // User Categories
        this.categories.forEach(cat => {
            const li = document.createElement('li');
            li.dataset.id = cat;
            if (this.currentCategory === cat) li.classList.add('active');

            const count = this.tasks.filter(t => t.category === cat).length;

            li.innerHTML = `
                <span class="cat-name"><i class="fa-solid fa-folder"></i> ${cat}</span>
                <span class="cat-count">${count}</span>
            `;

            // Add delete button for custom categories if needed, 
            // but require user request for that specific UI. 
            // Requirement says "Create, rename, and delete categories".
            // Adding delete button on hover would be good.

            if (cat !== 'General') {
                const deleteBtn = document.createElement('i');
                deleteBtn.className = 'fa-solid fa-trash';
                deleteBtn.style.marginLeft = 'auto'; // push to right
                deleteBtn.style.fontSize = '0.75rem';
                deleteBtn.style.opacity = '0.5';
                deleteBtn.style.cursor = 'pointer';
                deleteBtn.title = 'Delete Category';

                deleteBtn.style.display = 'none'; // hidden by default
                li.addEventListener('mouseenter', () => deleteBtn.style.display = 'block');
                li.addEventListener('mouseleave', () => deleteBtn.style.display = 'none');

                deleteBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.deleteCategory(cat);
                }
                li.querySelector('.cat-name').appendChild(deleteBtn); // Assuming flex gap handles spacing or specific placement
                // Actually better to append to li directly or a wrapper
            }

            // Simplified delete interaction for this pass:
            // Right click to delete? Or simple separate button?
            // Let's rely on a separate button in the sidebar or make it simple.
            // Re-implementing correctly:
        });

        // Re-rendering user categories cleanly with delete option
        this.categories.forEach(cat => {
            if (this.dom.categoryList.querySelector(`[data-id="${cat}"]`)) return; // skip if already added (unlikely due to innerHTML='')

            const li = document.createElement('li');
            li.dataset.id = cat;
            if (this.currentCategory === cat) li.classList.add('active');

            const count = this.tasks.filter(t => t.category === cat).length;

            let deleteHtml = '';
            if (cat !== 'General') {
                deleteHtml = `<i class="fa-solid fa-times delete-cat-btn" data-cat="${cat}" style="margin-left: auto; padding: 5px;"></i>`;
            }

            li.innerHTML = `
                <span class="cat-name"><i class="fa-solid fa-folder"></i> ${cat}</span>
                ${deleteHtml}
                <span class="cat-count">${count}</span>
            `;

            this.dom.categoryList.appendChild(li);
        });

        // Add listeners for category delete buttons
        document.querySelectorAll('.delete-cat-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm(`Delete category "${e.target.dataset.cat}" and its tasks?`)) {
                    this.deleteCategory(e.target.dataset.cat);
                }
            });
        });
    }

    renderTasks(searchTerm = '') {
        this.dom.taskList.innerHTML = '';

        let filteredTasks = [...this.tasks];

        // Filter by Category
        if (this.currentCategory !== 'all') {
            filteredTasks = filteredTasks.filter(t => t.category === this.currentCategory);
        }

        // Filter by Status
        if (this.filter === 'completed') {
            filteredTasks = filteredTasks.filter(t => t.completed);
        } else if (this.filter === 'pending') {
            filteredTasks = filteredTasks.filter(t => !t.completed);
        }

        // Search
        if (searchTerm) {
            const lowerTerm = searchTerm.toLowerCase();
            filteredTasks = filteredTasks.filter(t => t.title.toLowerCase().includes(lowerTerm));
        }

        // Sort
        if (this.sortBy === 'manual') {
            // Keep array order
        } else {
            filteredTasks.sort((a, b) => {
                if (this.sortBy === 'newest') {
                    return b.id - a.id;
                } else if (this.sortBy === 'date') {
                    return new Date(a.date || '9999-12-31') - new Date(b.date || '9999-12-31');
                } else if (this.sortBy === 'priority') {
                    const map = { high: 3, medium: 2, low: 1 };
                    return map[b.priority] - map[a.priority];
                }
            });
        }

        if (filteredTasks.length === 0) {
            this.dom.emptyState.style.display = 'flex';
        } else {
            this.dom.emptyState.style.display = 'none';
            filteredTasks.forEach(task => {
                const li = document.createElement('li');
                li.className = `task-item ${task.completed ? 'completed' : ''}`;
                li.setAttribute('draggable', 'true');
                li.dataset.id = task.id;

                li.innerHTML = `
                    <div class="task-left">
                        <div class="checkbox-wrapper">
                            <div class="custom-checkbox" data-action="toggle">
                                ${task.completed ? '<i class="fa-solid fa-check"></i>' : ''}
                            </div>
                        </div>
                        <div class="task-content">
                            <div class="task-title">${task.title}</div>
                            <div class="task-meta">
                                ${task.date ? `<span><i class="fa-regular fa-calendar"></i> ${task.date}</span>` : ''}
                                <span class="priority-tag priority-${task.priority}">${task.priority}</span>
                                <span><i class="fa-solid fa-folder"></i> ${task.category}</span>
                            </div>
                        </div>
                    </div>
                    <div class="task-actions">
                        <button class="action-btn" data-action="edit"><i class="fa-solid fa-pen"></i></button>
                        <button class="action-btn delete-btn" data-action="delete"><i class="fa-solid fa-trash"></i></button>
                    </div>
                `;
                this.dom.taskList.appendChild(li);
            });
        }
    }

    // Task Actions
    openTaskModal(task = null) {
        this.dom.taskCategorySelect.innerHTML = this.categories.map(c =>
            `<option value="${c}">${c}</option>`
        ).join('');

        if (task) {
            this.dom.modalTitle.textContent = 'Edit Task';
            document.getElementById('task-id').value = task.id;
            document.getElementById('task-title').value = task.title;
            document.getElementById('task-desc').value = task.description || '';
            document.getElementById('task-date').value = task.date || '';
            document.getElementById('task-priority').value = task.priority;
            document.getElementById('task-category').value = task.category;
        } else {
            this.dom.modalTitle.textContent = 'Add New Task';
            this.dom.taskForm.reset();
            document.getElementById('task-id').value = '';
            // Set current category if not 'all'
            if (this.currentCategory !== 'all') {
                this.dom.taskCategorySelect.value = this.currentCategory;
            }
        }
        this.dom.taskModal.classList.add('show');
    }

    openCategoryModal() {
        this.dom.categoryForm.reset();
        this.dom.categoryModal.classList.add('show');
    }

    closeModal(modal) {
        modal.classList.remove('show');
    }

    handleTaskSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('task-id').value;
        const title = document.getElementById('task-title').value;
        const desc = document.getElementById('task-desc').value;
        const date = document.getElementById('task-date').value;
        const priority = document.getElementById('task-priority').value;
        const category = document.getElementById('task-category').value;

        if (id) {
            // Edit
            const task = this.tasks.find(t => t.id == id);
            if (task) {
                task.title = title;
                task.description = desc;
                task.date = date;
                task.priority = priority;
                task.category = category;
            }
        } else {
            // Add
            const newTask = {
                id: Date.now(),
                title,
                description: desc,
                date,
                priority,
                category,
                completed: false
            };
            this.tasks.push(newTask);
        }

        this.save();
        this.render();
        this.closeModal(this.dom.taskModal);
    }

    handleCategorySubmit(e) {
        e.preventDefault();
        const title = document.getElementById('cat-title').value.trim();
        if (title && !this.categories.includes(title)) {
            this.categories.push(title);
            this.save();
            this.render();
            this.closeModal(this.dom.categoryModal);
        } else if (this.categories.includes(title)) {
            alert('Category already exists!');
        }
    }

    deleteCategory(cat) {
        this.categories = this.categories.filter(c => c !== cat);
        // Remove tasks in this category or move to General? 
        // Let's delete them as implied by "Delete category" usually deletes content
        this.tasks = this.tasks.filter(t => t.category !== cat);

        if (this.currentCategory === cat) {
            this.currentCategory = 'all';
        }
        this.save();
        this.render();
    }

    handleTaskAction(e) {
        const btn = e.target.closest('button') || e.target.closest('.custom-checkbox');
        if (!btn) return;

        const li = btn.closest('.task-item');
        const id = li.dataset.id;
        const action = btn.dataset.action;

        if (action === 'toggle') {
            const task = this.tasks.find(t => t.id == id);
            task.completed = !task.completed;
            this.save();
            this.renderTasks(this.dom.searchInput.value); // Re-render to update UI
        } else if (action === 'delete') {
            if (confirm('Delete this task?')) {
                this.tasks = this.tasks.filter(t => t.id != id);
                this.save();
                this.renderTasks(this.dom.searchInput.value);
                this.renderCategories(); // Update counts
            }
        } else if (action === 'edit') {
            const task = this.tasks.find(t => t.id == id);
            this.openTaskModal(task);
        }
    }

    toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme');
        const newTheme = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('todo-theme', newTheme);

        // Update icon
        const icon = this.dom.themeToggle.querySelector('i');
        icon.className = newTheme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    }

    // Drag and Drop
    handleDragStart(e) {
        this.dragSrcEl = e.target.closest('.task-item');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', this.dragSrcEl.innerHTML);
        this.dragSrcEl.classList.add('dragging');
    }

    handleDragOver(e) {
        if (e.preventDefault) e.preventDefault();
        return false;
    }

    handleDragEnter(e) {
        const target = e.target.closest('.task-item');
        if (target && target !== this.dragSrcEl) {
            // Visual feedback logic could go here
        }
    }

    handleDragLeave(e) {
        // Cleanup visual feedback
    }

    handleDrop(e) {
        if (e.stopPropagation) e.stopPropagation();

        const target = e.target.closest('.task-item');
        if (this.dragSrcEl && target && this.dragSrcEl !== target) {
            // Get IDs
            const srcId = this.dragSrcEl.dataset.id;
            const targetId = target.dataset.id;

            // Reorder array
            const srcIndex = this.tasks.findIndex(t => t.id == srcId);
            const targetIndex = this.tasks.findIndex(t => t.id == targetId);

            if (srcIndex > -1 && targetIndex > -1) {
                // Remove src
                const [movedTask] = this.tasks.splice(srcIndex, 1);
                // Insert at target - logic complicated by global sorting.
                // Drag and drop usually implies manual sort. 
                // If we are sorting by date/priority, drag drop should probably be disabled or only work in 'Custom' sort?
                // For simplicity, let's just swap in array. But sticky sort overrides this. 
                // We'll update array order, but visual order depends on sorting.

                // If user is sorting by "Newest" (default ID sort), this array manipulation works.
                // If sorting by Date/Priority, reordering the array won't change visual order next render.

                this.tasks.splice(targetIndex, 0, movedTask);
                this.save();

                // Force render
                this.renderTasks();
            }
        }
        return false;
    }

    handleDragEnd(e) {
        if (this.dragSrcEl) {
            this.dragSrcEl.classList.remove('dragging');
        }
    }
}

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    new App();
});
