// packages
const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const { body, validationResult } = require('express-validator');

// start app
const app = express();
app.use(bodyParser.json());

// MySQL connection 
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: 'Solutions@0120',  
  database: 'users',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
}).promise();

// db data 
const mapRow = (row) => ({
  id: row.users_id,
  name: row.users_name,
  age: row.users_age,
  location: row.users_location,
  job: row.users_job,
  created_at: row.created_at
});

// Validation middleware
const validateUser = [
  body('users_name').notEmpty().withMessage('Name is required').isLength({ max: 255 }),
  body('users_age').optional().isInt({ min: 0 }).withMessage('Age must be positive integer'),
  body('users_location').optional().isLength({ max: 255 }),
  body('users_job').optional().isLength({ max: 255 }),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
    next();
  }
];

// Routes

// API docs
app.get('/api', (req, res) => {
  res.json({
    title: 'Users CRUD API',
    endpoints: [
      { method: 'POST', path: '/users', description: 'Create user' },
      { method: 'GET', path: '/users', description: 'Get all users' },
      { method: 'GET', path: '/users/:id', description: 'Get user by ID' },
      { method: 'PUT', path: '/users/:id', description: 'Update user' },
      { method: 'DELETE', path: '/users/:id', description: 'Delete user' }
    ]
  });
});

// Create user
app.post('/users', validateUser, async (req, res, next) => {
  try {
    const { users_name, users_age, users_location, users_job } = req.body;
    const [result] = await db.execute(
      'INSERT INTO users (users_name, users_age, users_location, users_job) VALUES (?, ?, ?, ?)',
      [users_name, users_age || null, users_location || null, users_job || null]
    );
    const [rows] = await db.execute('SELECT * FROM users WHERE users_id = ?', [result.insertId]);
    res.status(201).json({ data: mapRow(rows[0]) });
  } catch (err) { next(err); }
});

// Get all users
app.get('/users', async (req, res, next) => {
  try {
    const [rows] = await db.execute('SELECT * FROM users ORDER BY users_id DESC');
    res.json({ data: rows.map(mapRow) });
  } catch (err) { next(err); }
});

// Get user by ID
app.get('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid ID' });
    const [rows] = await db.execute('SELECT * FROM users WHERE users_id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json({ data: mapRow(rows[0]) });
  } catch (err) { next(err); }
});

// put user
app.put('/users/:id', validateUser, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { users_name, users_age, users_location, users_job } = req.body;
    const [existing] = await db.execute('SELECT * FROM users WHERE users_id = ?', [id]);
    if (!existing.length) return res.status(404).json({ error: 'User not found' });

    await db.execute(
      'UPDATE users SET users_name = ?, users_age = ?, users_location = ?, users_job = ? WHERE users_id = ?',
      [users_name, users_age || null, users_location || null, users_job || null, id]
    );
    const [rows] = await db.execute('SELECT * FROM users WHERE users_id = ?', [id]);
    res.json({ data: mapRow(rows[0]) });
  } catch (err) { next(err); }
});

// Delete user
app.delete('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.execute('SELECT * FROM users WHERE users_id = ?', [id]);
    if (!existing.length) return res.status(404).json({ error: 'User not found' });
    await db.execute('DELETE FROM users WHERE users_id = ?', [id]);
    res.status(204).send();
  } catch (err) { next(err); }
});

// error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// Start server
const PORT = 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
