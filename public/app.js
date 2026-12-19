const courseSelect = document.getElementById('courseSelect');
const titleInput = document.getElementById('titleInput');
const dueInput = document.getElementById('dueInput');
const prioritySelect = document.getElementById('prioritySelect');
const taskForm = document.getElementById('taskForm');

const filterCourse = document.getElementById('filterCourse');
const filterStatus = document.getElementById('filterStatus');
const taskList = document.getElementById('taskList');

const statTotal = document.getElementById('statTotal');
const statPending = document.getElementById('statPending');
const statDone = document.getElementById('statDone');

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

async function loadCourses() {
  const courses = await fetchJson('/api/courses');
  courseSelect.innerHTML = '';
  filterCourse.innerHTML = '<option value="">All Courses</option>';

  courses.forEach((c) => {
    const opt1 = document.createElement('option');
    opt1.value = c.id;
    opt1.textContent = `${c.code} - ${c.name}`;
    courseSelect.appendChild(opt1);

    const opt2 = opt1.cloneNode(true);
    filterCourse.appendChild(opt2);
  });
}

async function loadStats() {
  const stats = await fetchJson('/api/stats');
  statTotal.textContent = stats.total;
  statPending.textContent = stats.pending;
  statDone.textContent = stats.completed;
}

async function loadTasks() {
  const params = new URLSearchParams();
  if (filterCourse.value) params.set('courseId', filterCourse.value);
  if (filterStatus.value) params.set('status', filterStatus.value);

  const tasks = await fetchJson(`/api/tasks?${params.toString()}`);
  taskList.innerHTML = '';

  if (tasks.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No study tasks match the current filter.';
    taskList.appendChild(li);
    return;
  }

  tasks.forEach((task) => {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed' : ''}`;

    const main = document.createElement('div');
    main.className = 'task-main';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(task.completed);
    checkbox.addEventListener('change', async () => {
      await fetchJson(`/api/tasks/${task.id}/toggle`, { method: 'PATCH' });
      await refreshAll();
    });

    const courseBadge = document.createElement('span');
    courseBadge.className = 'course-badge';
    courseBadge.textContent = task.courseCode;

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.dueDate ? `${task.title} (Due: ${task.dueDate})` : task.title;

    const prio = document.createElement('span');
    prio.className = `priority-badge priority-${task.priority}`;
    prio.textContent = task.priority;

    main.append(checkbox, courseBadge, title, prio);

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '✕';
    delBtn.title = 'Delete task';
    delBtn.addEventListener('click', async () => {
      await fetchJson(`/api/tasks/${task.id}`, { method: 'DELETE' });
      await refreshAll();
    });

    li.append(main, delBtn);
    taskList.appendChild(li);
  });
}

async function refreshAll() {
  await Promise.all([loadTasks(), loadStats()]);
}

taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetchJson('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({
      courseId: courseSelect.value,
      title: titleInput.value,
      dueDate: dueInput.value,
      priority: prioritySelect.value,
    }),
  });
  titleInput.value = '';
  dueInput.value = '';
  await refreshAll();
});

filterCourse.addEventListener('change', loadTasks);
filterStatus.addEventListener('change', loadTasks);

(async () => {
  await loadCourses();
  await refreshAll();
})();
