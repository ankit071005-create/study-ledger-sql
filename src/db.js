import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Initializes the SQLite database with relational `courses` and `tasks` tables.
 * @param {string} dbPath
 * @returns {DatabaseSync}
 */
export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      due_date TEXT,
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
  `);

  // Seed default courses if table is empty
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM courses').get();
  if (count === 0) {
    const insert = db.prepare('INSERT INTO courses (code, name) VALUES (?, ?)');
    insert.run('IT-301', 'Advance Programming');
    insert.run('IT-302', 'Database Management Systems');
    insert.run('IT-303', 'Web Technologies');
  }

  return db;
}

export function listCourses(db) {
  return db.prepare('SELECT id, code, name, created_at FROM courses ORDER BY code ASC').all();
}

export function addCourse(db, code, name) {
  const cleanCode = String(code ?? '').trim().toUpperCase();
  const cleanName = String(name ?? '').trim();
  if (!cleanCode || !cleanName) {
    throw new Error('Course code and name are required.');
  }
  const res = db.prepare('INSERT INTO courses (code, name) VALUES (?, ?)').run(cleanCode, cleanName);
  return db.prepare('SELECT id, code, name, created_at FROM courses WHERE id = ?').get(res.lastInsertRowid);
}

export function listTasks(db, { courseId = null, status = 'all' } = {}) {
  const clauses = [];
  const params = [];

  if (courseId) {
    clauses.push('t.course_id = ?');
    params.push(Number(courseId));
  }
  if (status === 'open') {
    clauses.push('t.completed = 0');
  } else if (status === 'done') {
    clauses.push('t.completed = 1');
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `
    SELECT
      t.id,
      t.course_id AS courseId,
      c.code AS courseCode,
      c.name AS courseName,
      t.title,
      t.due_date AS dueDate,
      t.priority,
      t.completed,
      t.created_at AS createdAt
    FROM tasks t
    INNER JOIN courses c ON c.id = t.course_id
    ${where}
    ORDER BY t.completed ASC, t.id DESC
  `;
  return db.prepare(sql).all(...params);
}

export function addTask(db, { courseId, title, dueDate = null, priority = 'medium' }) {
  const cleanTitle = String(title ?? '').trim();
  if (!cleanTitle) {
    throw new Error('Task title cannot be empty.');
  }
  const validPriority = ['low', 'medium', 'high'].includes(priority) ? priority : 'medium';
  const res = db
    .prepare('INSERT INTO tasks (course_id, title, due_date, priority) VALUES (?, ?, ?, ?)')
    .run(Number(courseId), cleanTitle, dueDate || null, validPriority);
  return listTasks(db).find((t) => t.id === Number(res.lastInsertRowid));
}

export function toggleTask(db, id) {
  const res = db
    .prepare('UPDATE tasks SET completed = CASE WHEN completed = 1 THEN 0 ELSE 1 END WHERE id = ?')
    .run(Number(id));
  return res.changes > 0;
}

export function deleteTask(db, id) {
  const res = db.prepare('DELETE FROM tasks WHERE id = ?').run(Number(id));
  return res.changes > 0;
}

export function getStats(db) {
  const row = db
    .prepare(`
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed,
        COALESCE(SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END), 0) AS pending
      FROM tasks
    `)
    .get();
  return { ...row };
}

export function deleteCourse(db, id) {
  const res = db.prepare('DELETE FROM courses WHERE id = ?').run(Number(id));
  return res.changes > 0;
}

export function getStatsByCourse(db) {
  return db
    .prepare(`
      SELECT
        c.id,
        c.code,
        c.name,
        COUNT(t.id) AS totalTasks,
        COALESCE(SUM(CASE WHEN t.completed = 1 THEN 1 ELSE 0 END), 0) AS completedTasks
      FROM courses c
      LEFT JOIN tasks t ON t.course_id = c.id
      GROUP BY c.id, c.code, c.name
      ORDER BY c.code ASC
    `)
    .all()
    .map((row) => ({ ...row }));
}

export function searchTasks(db, query) {
  const q = `%${String(query ?? '').trim()}%`;
  return db
    .prepare(`
      SELECT
        t.id,
        t.course_id AS courseId,
        c.code AS courseCode,
        c.name AS courseName,
        t.title,
        t.due_date AS dueDate,
        t.priority,
        t.completed,
        t.created_at AS createdAt
      FROM tasks t
      INNER JOIN courses c ON c.id = t.course_id
      WHERE t.title LIKE ? COLLATE NOCASE
         OR c.code LIKE ? COLLATE NOCASE
         OR c.name LIKE ? COLLATE NOCASE
      ORDER BY t.completed ASC, t.id DESC
    `)
    .all(q, q, q)
    .map((row) => ({ ...row }));
}

export function updateTaskPriority(db, id, priority) {
  if (!['low', 'medium', 'high'].includes(priority)) {
    throw new Error('Priority must be low, medium, or high.');
  }
  const res = db
    .prepare('UPDATE tasks SET priority = ? WHERE id = ?')
    .run(priority, Number(id));
  return res.changes > 0;
}

export function updateTaskDueDate(db, id, dueDate) {
  const cleanDate = dueDate ? String(dueDate).trim() : null;
  const res = db
    .prepare('UPDATE tasks SET due_date = ? WHERE id = ?')
    .run(cleanDate, Number(id));
  return res.changes > 0;
}

export function listOverdueTasks(db, referenceDate) {
  const ref = String(referenceDate ?? new Date().toISOString().slice(0, 10)).trim();
  return db
    .prepare(`
      SELECT
        t.id,
        t.course_id AS courseId,
        c.code AS courseCode,
        c.name AS courseName,
        t.title,
        t.due_date AS dueDate,
        t.priority,
        t.completed
      FROM tasks t
      INNER JOIN courses c ON c.id = t.course_id
      WHERE t.completed = 0
        AND t.due_date IS NOT NULL
        AND t.due_date < ?
      ORDER BY t.due_date ASC
    `)
    .all(ref)
    .map((row) => ({ ...row }));
}
