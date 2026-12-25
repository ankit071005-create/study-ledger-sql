import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCourse,
  addTask,
  createDatabase,
  deleteCourse,
  deleteTask,
  getStats,
  getStatsByCourse,
  listCourses,
  listOverdueTasks,
  listTasks,
  searchTasks,
  toggleTask,
  updateTaskDueDate,
  updateTaskPriority,
} from '../src/db.js';

test('createDatabase seeds default courses and enforces relational integrity', () => {
  const db = createDatabase(':memory:');
  const courses = listCourses(db);
  assert.equal(courses.length, 3);

  const added = addCourse(db, 'it-304', 'Operating Systems');
  assert.equal(added.code, 'IT-304');
  assert.equal(listCourses(db).length, 4);
  db.close();
});

test('addTask, listTasks, toggleTask, deleteTask, and getStats work via SQL', () => {
  const db = createDatabase(':memory:');
  const [firstCourse] = listCourses(db);

  assert.throws(() => addTask(db, { courseId: firstCourse.id, title: '   ' }), /cannot be empty/);

  const t1 = addTask(db, {
    courseId: firstCourse.id,
    title: 'Implement SQL schema',
    dueDate: '2026-12-25',
    priority: 'high',
  });
  const t2 = addTask(db, {
    courseId: firstCourse.id,
    title: 'Write unit tests',
    priority: 'medium',
  });

  assert.equal(t1.courseCode, firstCourse.code);
  assert.equal(listTasks(db).length, 2);

  assert.equal(toggleTask(db, t1.id), true);
  assert.equal(listTasks(db, { status: 'done' }).length, 1);
  assert.equal(listTasks(db, { status: 'open' }).length, 1);

  assert.deepEqual(getStats(db), { total: 2, completed: 1, pending: 1 });

  assert.equal(deleteTask(db, t2.id), true);
  assert.equal(deleteTask(db, 99999), false);
  assert.equal(listTasks(db).length, 1);
  db.close();
});

test('getStatsByCourse aggregates per-course counts and deleteCourse cascades', () => {
  const db = createDatabase(':memory:');
  const [c1] = listCourses(db);
  addTask(db, { courseId: c1.id, title: 'SQL Lab 1', priority: 'high' });

  const perCourse = getStatsByCourse(db);
  const c1Stats = perCourse.find((c) => c.id === c1.id);
  assert.equal(c1Stats.totalTasks, 1);
  assert.equal(c1Stats.completedTasks, 0);

  assert.equal(deleteCourse(db, c1.id), true);
  assert.equal(listTasks(db, { courseId: c1.id }).length, 0);
  db.close();
});

test('searchTasks matches task title or course code case-insensitively', () => {
  const db = createDatabase(':memory:');
  const [c1] = listCourses(db);
  addTask(db, { courseId: c1.id, title: 'Build SQLite API', priority: 'high' });
  addTask(db, { courseId: c1.id, title: 'Read OS chapter', priority: 'low' });

  assert.equal(searchTasks(db, 'sqlite').length, 1);
  assert.equal(searchTasks(db, c1.code).length, 2);
  db.close();
});

test('updateTaskPriority updates priority and validates input', () => {
  const db = createDatabase(':memory:');
  const [c1] = listCourses(db);
  const task = addTask(db, { courseId: c1.id, title: 'Review SQL joins', priority: 'low' });

  assert.equal(updateTaskPriority(db, task.id, 'high'), true);
  assert.equal(listTasks(db)[0].priority, 'high');
  assert.throws(() => updateTaskPriority(db, task.id, 'urgent'), /Priority must be/);
  assert.equal(updateTaskPriority(db, 99999, 'medium'), false);
  db.close();
});

test('updateTaskDueDate updates or clears due date', () => {
  const db = createDatabase(':memory:');
  const [c1] = listCourses(db);
  const task = addTask(db, { courseId: c1.id, title: 'Submit lab' });

  assert.equal(updateTaskDueDate(db, task.id, '2026-12-30'), true);
  assert.equal(listTasks(db)[0].dueDate, '2026-12-30');
  assert.equal(updateTaskDueDate(db, task.id, null), true);
  assert.equal(listTasks(db)[0].dueDate, null);
  db.close();
});

test('listOverdueTasks returns pending tasks with due_date before referenceDate', () => {
  const db = createDatabase(':memory:');
  const [c1] = listCourses(db);
  addTask(db, { courseId: c1.id, title: 'Overdue task', dueDate: '2026-12-20' });
  addTask(db, { courseId: c1.id, title: 'Future task', dueDate: '2026-12-30' });

  const overdue = listOverdueTasks(db, '2026-12-25');
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].title, 'Overdue task');
  db.close();
});
