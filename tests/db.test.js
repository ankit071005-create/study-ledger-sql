import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCourse,
  addTask,
  createDatabase,
  deleteTask,
  getStats,
  listCourses,
  listTasks,
  toggleTask,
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
