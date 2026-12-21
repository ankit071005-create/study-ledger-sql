# Study Ledger SQL (`study-ledger-sql`)

A lightweight, zero-dependency full-stack **Study & Assignment Tracker** built with **Node.js**, **SQLite (SQL)** via `node:sqlite`, **HTML**, **CSS**, and **Vanilla JavaScript**.

## Features

- **Relational SQLite Database:** Uses two normalized SQL tables (`courses` and `tasks`) with `FOREIGN KEY` constraints (`ON DELETE CASCADE`) and `CHECK` constraints
- **REST API Server:** Built-in `node:http` server exposing `/api/courses`, `/api/courses/:id`, `/api/tasks` (with `?q=` search), `/api/tasks/:id/toggle`, `/api/tasks/:id`, `/api/stats`, and `/api/stats/courses`
- **Interactive Frontend:** Add tasks by course, due date, and priority; filter by course or completion status; toggle completion; delete tasks
- **Live SQL Aggregations:** Real-time Total, Pending, and Completed counts powered by SQL `SUM(CASE WHEN ...)` queries
- **Unit Tested:** SQL repository tests running against an in-memory SQLite database via `node:test`

## SQL Schema

```sql
CREATE TABLE courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  due_date TEXT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);
```

## Project Structure

```text
study-ledger-sql/
├── public/
│   ├── index.html      # Responsive UI markup
│   ├── style.css       # Clean card & badge styling
│   └── app.js          # Fetch-based Vanilla JS client
├── src/
│   ├── db.js           # SQLite schema, seeding & parameterized SQL queries
│   └── server.js       # Node.js HTTP & REST API server
├── tests/
│   └── db.test.js      # SQL unit tests (in-memory SQLite)
├── package.json
└── README.md
```

## Getting Started

Requires **Node.js 24+** (uses built-in `node:sqlite`).

```bash
# Start the server (http://localhost:3000)
npm start

# Run SQL unit tests
npm test
```
