import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addCourse,
  addTask,
  createDatabase,
  deleteCourse,
  deleteTask,
  getStats,
  getStatsByCourse,
  listCourses,
  listTasks,
  searchTasks,
  toggleTask,
  updateTaskDueDate,
  updateTaskPriority,
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const DB_PATH = path.resolve(__dirname, '..', 'data', 'study-ledger.db');
const PORT = Number(process.env.PORT ?? 3000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

const db = createDatabase(DB_PATH);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    if (pathname === '/api/courses' && req.method === 'GET') {
      return sendJson(res, 200, listCourses(db));
    }

    if (pathname === '/api/courses' && req.method === 'POST') {
      const body = await readBody(req);
      const created = addCourse(db, body.code, body.name);
      return sendJson(res, 201, created);
    }

    if (pathname === '/api/tasks' && req.method === 'GET') {
      const q = url.searchParams.get('q');
      if (q && q.trim()) {
        return sendJson(res, 200, searchTasks(db, q));
      }
      const courseId = url.searchParams.get('courseId');
      const status = url.searchParams.get('status') ?? 'all';
      return sendJson(res, 200, listTasks(db, { courseId, status }));
    }

    if (pathname === '/api/tasks' && req.method === 'POST') {
      const body = await readBody(req);
      const created = addTask(db, body);
      return sendJson(res, 201, created);
    }

    const toggleMatch = pathname.match(/^\/api\/tasks\/(\d+)\/toggle$/);
    if (toggleMatch && req.method === 'PATCH') {
      const ok = toggleTask(db, toggleMatch[1]);
      return ok ? sendJson(res, 200, { updated: true }) : sendJson(res, 404, { error: 'Task not found' });
    }

    const priorityMatch = pathname.match(/^\/api\/tasks\/(\d+)\/priority$/);
    if (priorityMatch && req.method === 'PATCH') {
      const body = await readBody(req);
      const ok = updateTaskPriority(db, priorityMatch[1], body.priority);
      return ok ? sendJson(res, 200, { updated: true }) : sendJson(res, 404, { error: 'Task not found' });
    }

    const dueMatch = pathname.match(/^\/api\/tasks\/(\d+)\/due-date$/);
    if (dueMatch && req.method === 'PATCH') {
      const body = await readBody(req);
      const ok = updateTaskDueDate(db, dueMatch[1], body.dueDate);
      return ok ? sendJson(res, 200, { updated: true }) : sendJson(res, 404, { error: 'Task not found' });
    }

    const deleteMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
    if (deleteMatch && req.method === 'DELETE') {
      const ok = deleteTask(db, deleteMatch[1]);
      return ok ? sendJson(res, 200, { deleted: true }) : sendJson(res, 404, { error: 'Task not found' });
    }

    if (pathname === '/api/stats' && req.method === 'GET') {
      return sendJson(res, 200, getStats(db));
    }

    if (pathname === '/api/stats/courses' && req.method === 'GET') {
      return sendJson(res, 200, getStatsByCourse(db));
    }

    const deleteCourseMatch = pathname.match(/^\/api\/courses\/(\d+)$/);
    if (deleteCourseMatch && req.method === 'DELETE') {
      const ok = deleteCourse(db, deleteCourseMatch[1]);
      return ok ? sendJson(res, 200, { deleted: true }) : sendJson(res, 404, { error: 'Course not found' });
    }

    // Serve static frontend files
    const target = pathname === '/' ? '/index.html' : pathname;
    const filePath = path.join(PUBLIC_DIR, path.normalize(target));
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not Found');
    }

    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Study Ledger SQL running at http://localhost:${PORT}`);
});
