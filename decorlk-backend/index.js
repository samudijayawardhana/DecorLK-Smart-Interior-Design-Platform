const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME
}).promise();

app.get('/', (req, res) => {
  res.send('DecorLK Backend is Running!');
});

app.get('/api/projects', async (req, res) => {
  try {
    const[rows] = await db.query("SELECT id, project_code, room_type, style, image_url FROM projects WHERE is_featured = 1 LIMIT 4");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(process.env.PORT, () => {
  console.log(`Backend running on http://localhost:${process.env.PORT}`);
});