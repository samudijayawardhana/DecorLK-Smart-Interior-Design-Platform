const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
  const dbPool = await mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'decorlk_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  try {
    const [users] = await dbPool.query('SELECT id, first_name, last_name, email, role FROM users');
    console.log("--- USERS ---");
    console.table(users);

    const [designers] = await dbPool.query('SELECT id, email, specialization FROM designers');
    console.log("--- DESIGNERS ---");
    console.table(designers);

    const [meetings] = await dbPool.query('SELECT id, user_id, designer_id, status, project_status FROM meetings');
    console.log("--- MEETINGS ---");
    console.table(meetings);

    const [chats] = await dbPool.query('SELECT id, user_id, designer_id, message, sender_type FROM chat_messages');
    console.log("--- CHAT MESSAGES ---");
    console.table(chats);

  } catch (err) {
    console.error("Error:", err);
  } finally {
    await dbPool.end();
  }
}

main();
