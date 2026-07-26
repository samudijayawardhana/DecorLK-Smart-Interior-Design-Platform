require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2'); // callback version for most routes
const mysqlPromise = require('mysql2/promise'); // promise version for async routes
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cron = require('node-cron');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    methods: ['GET', 'POST']
  }
});

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'] }));
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// --- DB Connection - Callback version for existing routes ---
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'decorlk'
});

// --- DB Pool - Promise version for new async routes ---
const dbPool = mysqlPromise.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'decorlk',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

db.connect((err) => {
  if (err) console.error('DB Connection Failed:', err);
  else console.log('MySQL Connected to', process.env.DB_NAME || 'decorlk');
});

// --- TABLE CREATION ---
// Create leads table
db.query(`
  CREATE TABLE IF NOT EXISTS leads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    subject VARCHAR(255),
    message TEXT NOT NULL,
    status ENUM('new', 'contacted', 'closed') DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

// Create users table if not exists
db.query(`
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    role ENUM('user','admin','designer') DEFAULT 'user',
    reset_token VARCHAR(255),
    reset_token_expires DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`, (err) => {
  if (!err) {
    db.query("ALTER TABLE users MODIFY COLUMN role ENUM('user','admin','designer') DEFAULT 'user'", (alterErr) => {
      if (alterErr) console.error("Error updating users table role column:", alterErr);
    });
    db.query("SHOW COLUMNS FROM users LIKE 'phone'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE users ADD COLUMN phone VARCHAR(50) DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding phone column to users:", addErr);
          else console.log("Added column phone to users table");
        });
      }
    });
    // Profile picture support - used by the User Dashboard profile edit modal
    db.query("SHOW COLUMNS FROM users LIKE 'profile_image'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE users ADD COLUMN profile_image VARCHAR(255) DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding profile_image column to users:", addErr);
          else console.log("Added column profile_image to users table");
        });
      }
    });
  }
});


// Create materials table
db.query(`
  CREATE TABLE IF NOT EXISTS materials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category ENUM('flooring','wall','ceiling','furniture','lighting','decor','labor') NOT NULL,
    unit VARCHAR(20) NOT NULL,
    price_per_unit DECIMAL(10,2) NOT NULL,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

// Create budget_estimations table
db.query(`
  CREATE TABLE IF NOT EXISTS budget_estimations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    room_type VARCHAR(255) NOT NULL,
    room_size_sqft INT NOT NULL,
    style_multiplier DECIMAL(3,2) DEFAULT 1.00,
    materials JSON NOT NULL,
    labor_days INT DEFAULT 0,
    total_estimate DECIMAL(12,2) NOT NULL,
    breakdown JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  )
`);

// Create categories table
db.query(`
  CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    image VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

// Create projects table
db.query(`
  CREATE TABLE IF NOT EXISTS projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    style VARCHAR(100),
    designer VARCHAR(255),
    budget DECIMAL(12,2),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

// Create project_images table
db.query(`
  CREATE TABLE IF NOT EXISTS project_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    image_url VARCHAR(255) NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  )
`);

// Create project_categories table
db.query(`
  CREATE TABLE IF NOT EXISTS project_categories (
    project_id INT NOT NULL,
    category_id INT NOT NULL,
    PRIMARY KEY (project_id, category_id),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  )
`);

// Create quiz_submissions table
db.query(`
  CREATE TABLE IF NOT EXISTS quiz_submissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    name VARCHAR(255),
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    total_rooms INT,
    budget_range VARCHAR(100),
    finish_type VARCHAR(100),
    estimated_budget DECIMAL(12,2),
    estimation_id INT,
    answers JSON,
    selected_materials JSON,
    breakdown JSON DEFAULT NULL,
    status VARCHAR(50) DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  )
`, (err) => {
  if (!err) {
    db.query("SHOW COLUMNS FROM quiz_submissions LIKE 'status'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE quiz_submissions ADD COLUMN status VARCHAR(50) DEFAULT 'new'", (addErr) => {
          if (addErr) console.error("Error adding status column to quiz_submissions:", addErr);
          else console.log("Added status column to quiz_submissions table");
        });
      }
    });
    db.query("SHOW COLUMNS FROM quiz_submissions LIKE 'breakdown'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE quiz_submissions ADD COLUMN breakdown JSON DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding breakdown column to quiz_submissions:", addErr);
          else console.log("Added breakdown column to quiz_submissions table");
        });
      }
    });
  } else {
    console.error("Error creating quiz_submissions table:", err);
  }
});

// Create room_pricing table
db.query(`
  CREATE TABLE IF NOT EXISTS room_pricing (
    id INT AUTO_INCREMENT PRIMARY KEY,
    room_type VARCHAR(100) UNIQUE NOT NULL,
    price_per_room DECIMAL(10,2) NOT NULL
  )
`, (err) => {
  if (err) {
    console.error('Error creating room_pricing table:', err);
    return;
  }
  // FIX: this table was never seeded, so the Admin > Pricing tab had nothing
  // to edit and /api/budget/calculate had nothing to look up. Seed it once
  // with the room types used by the Style Quiz, with a safe default price
  // that admins can adjust from the dashboard.
  db.query('SELECT COUNT(*) as count FROM room_pricing', (countErr, rows) => {
    if (countErr || rows[0].count > 0) return;
    const defaultRoomTypes = [
      'Living Room', 'Dining Room', 'Bedroom', 'Nursery', 'Office', 'Kitchen',
      'Bathroom', 'Reading Room', 'Outdoor Space', 'Entryway', 'Playroom', 'Other'
    ];
    const seedValues = defaultRoomTypes.map(rt => [rt, 15000.00]);
    db.query('INSERT INTO room_pricing (room_type, price_per_room) VALUES ?', [seedValues], (seedErr) => {
      if (seedErr) console.error('Error seeding room_pricing table:', seedErr);
      else console.log('Seeded room_pricing table with default room types');
    });
  });
});

// Create budget_multipliers table
db.query(`
  CREATE TABLE IF NOT EXISTS budget_multipliers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    level VARCHAR(50) UNIQUE NOT NULL,
    multiplier DECIMAL(3,2) NOT NULL,
    label VARCHAR(255)
  )
`, (err) => {
  if (err) {
    console.error('Error creating budget_multipliers table:', err);
    return;
  }
  // FIX: this table was never seeded either. These are the same levels the
  // Style Quiz already asks the user to pick from, so seed them with the
  // values the quiz used to hardcode on the frontend - now the source of
  // truth lives in the DB and admins can actually change it.
  db.query('SELECT COUNT(*) as count FROM budget_multipliers', (countErr, rows) => {
    if (countErr || rows[0].count > 0) return;
    const seedValues = [
      ['luxury', 1.8, 'Premium / Luxury Finish'],
      ['premium', 1.5, 'High End Finish'],
      ['standard', 1.2, 'Standard Finish'],
      ['basic', 0.9, 'Basic Finish']
    ];
    db.query('INSERT INTO budget_multipliers (level, multiplier, label) VALUES ?', [seedValues], (seedErr) => {
      if (seedErr) console.error('Error seeding budget_multipliers table:', seedErr);
      else console.log('Seeded budget_multipliers table with default levels');
    });
  });
});

// Create designers table
db.query(`
  CREATE TABLE IF NOT EXISTS designers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(50),
    specialization VARCHAR(255),
    style_tags TEXT,
    min_budget DECIMAL(12,2) DEFAULT 0,
    max_budget DECIMAL(12,2) DEFAULT 9999999,
    rating DECIMAL(2,1) DEFAULT 5.0,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`, (err) => {
  if (err) {
    console.error('Error creating designers table:', err);
  } else {
    // Add columns dynamically if not existing
    db.query("SHOW COLUMNS FROM designers LIKE 'experience_years'", (err, cols) => {
      if (!err && cols.length === 0) {
        db.query("ALTER TABLE designers ADD COLUMN experience_years INT DEFAULT 0");
        console.log("Added column experience_years to designers table");
      }
    });
    db.query("SHOW COLUMNS FROM designers LIKE 'completed_projects'", (err, cols) => {
      if (!err && cols.length === 0) {
        db.query("ALTER TABLE designers ADD COLUMN completed_projects INT DEFAULT 0");
        console.log("Added column completed_projects to designers table");
      }
    });
    db.query("SHOW COLUMNS FROM designers LIKE 'portfolio_images'", (err, cols) => {
      if (!err && cols.length === 0) {
        db.query("ALTER TABLE designers ADD COLUMN portfolio_images JSON DEFAULT NULL");
        console.log("Added column portfolio_images to designers table");
      }
    });
    db.query("SHOW COLUMNS FROM designers LIKE 'consultation_fee'", (err, cols) => {
      if (!err && cols.length === 0) {
        db.query("ALTER TABLE designers ADD COLUMN consultation_fee DECIMAL(12,2) DEFAULT 5000.00");
        console.log("Added column consultation_fee to designers table");
      }
    });
  }
});

// Create chat_messages table
db.query(`
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    designer_id INT NOT NULL,
    sender_type ENUM('user','designer') NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (designer_id) REFERENCES designers(id) ON DELETE CASCADE
  )
`);

// Create system_settings table
db.query(`
  CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )
`, (err) => {
  if (err) {
    console.error('Error creating system_settings table:', err);
    return;
  }
  db.query("SELECT COUNT(*) as count FROM system_settings WHERE setting_key = 'tax_percentage'", (countErr, rows) => {
    if (countErr || rows[0].count > 0) return;
    db.query("INSERT INTO system_settings (setting_key, setting_value) VALUES ('tax_percentage', '10')", (seedErr) => {
      if (seedErr) console.error('Error seeding system_settings table:', seedErr);
      else console.log('Seeded system_settings table with default tax percentage (10%)');
    });
  });
});

// Create meetings table
db.query(`
  CREATE TABLE IF NOT EXISTS meetings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    designer_id INT NOT NULL,
    meeting_type ENUM('online','physical') NOT NULL,
    meeting_date DATE NOT NULL,
    meeting_time TIME NOT NULL,
    location VARCHAR(255),
    status ENUM('pending','confirmed','cancelled','completed') DEFAULT 'pending',
    project_status ENUM('not_started','started','completed') DEFAULT 'not_started',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (designer_id) REFERENCES designers(id) ON DELETE CASCADE
  )
`, (err) => {
  if (!err) {
    db.query("SHOW COLUMNS FROM meetings LIKE 'project_status'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE meetings ADD COLUMN project_status ENUM('not_started','started','completed') DEFAULT 'not_started'", (addErr) => {
          if (addErr) console.error("Error adding project_status column to meetings:", addErr);
          else console.log("Added project_status column to meetings table successfully");
        });
      }
    });
    db.query("SHOW COLUMNS FROM meetings LIKE 'total_project_cost'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE meetings ADD COLUMN total_project_cost DECIMAL(12,2) DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding total_project_cost column to meetings:", addErr);
          else console.log("Added total_project_cost column to meetings table successfully");
        });
      }
    });
    db.query("SHOW COLUMNS FROM meetings LIKE 'is_project_paid'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE meetings ADD COLUMN is_project_paid BOOLEAN DEFAULT 0", (addErr) => {
          if (addErr) console.error("Error adding is_project_paid column to meetings:", addErr);
          else console.log("Added is_project_paid column to meetings table successfully");
        });
      }
    });
    // NEW: Final design deliverable support - lets a designer upload the final
    // design files (PDF / images / CAD exports) once a project is marked completed,
    // and lets the client view/download them from their dashboard.
    db.query("SHOW COLUMNS FROM meetings LIKE 'final_design_files'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE meetings ADD COLUMN final_design_files JSON DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding final_design_files column to meetings:", addErr);
          else console.log("Added final_design_files column to meetings table successfully");
        });
      }
    });
    db.query("SHOW COLUMNS FROM meetings LIKE 'final_design_note'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE meetings ADD COLUMN final_design_note TEXT DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding final_design_note column to meetings:", addErr);
          else console.log("Added final_design_note column to meetings table successfully");
        });
      }
    });
    db.query("SHOW COLUMNS FROM meetings LIKE 'final_design_uploaded_at'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE meetings ADD COLUMN final_design_uploaded_at DATETIME DEFAULT NULL", (addErr) => {
          if (addErr) console.error("Error adding final_design_uploaded_at column to meetings:", addErr);
          else console.log("Added final_design_uploaded_at column to meetings table successfully");
        });
      }
    });
  }
});

// Create payments table
db.query(`
  CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    designer_id INT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'success',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (designer_id) REFERENCES designers(id) ON DELETE CASCADE
  )
`, (err) => {
  if (!err) {
    db.query("ALTER TABLE payments MODIFY COLUMN status VARCHAR(50) DEFAULT 'success'", (alterErr) => {
      if (!alterErr) {
        db.query("UPDATE payments SET status = 'success' WHERE status = '' OR status IS NULL OR status = 'paid'");
      }
    });
    db.query("SHOW COLUMNS FROM payments LIKE 'payment_type'", (colErr, cols) => {
      if (!colErr && cols.length === 0) {
        db.query("ALTER TABLE payments ADD COLUMN payment_type VARCHAR(50) DEFAULT 'deposit'", (addErr) => {
          if (addErr) console.error("Error adding payment_type column to payments:", addErr);
          else console.log("Added column payment_type to payments table");
        });
      }
    });
  }
});

// Create tasks table
db.query(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    designer_id INT NOT NULL,
    user_id INT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    deadline DATE,
    status ENUM('pending','in_progress','completed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (designer_id) REFERENCES designers(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  )
`, (err) => {
  if (err) {
    console.error('Error creating tasks table:', err);
  } else {
    db.query("SHOW COLUMNS FROM tasks LIKE 'priority'", (err, cols) => {
      if (!err && cols.length === 0) {
        db.query("ALTER TABLE tasks ADD COLUMN priority ENUM('low','medium','high') DEFAULT 'medium'");
        console.log("Added column priority to tasks table");
      }
    });
  }
});

// Create reviews table (Dropped and recreated once to upgrade schema)
db.query(`DROP TABLE IF EXISTS reviews`, () => {
  db.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      reviewer_name VARCHAR(255) NOT NULL,
      reviewer_role VARCHAR(100) DEFAULT 'Client',
      rating DECIMAL(2,1) NOT NULL,
      title VARCHAR(255) NOT NULL,
      comment TEXT NOT NULL,
      review_for ENUM('all', 'designers', 'projects', 'services') DEFAULT 'all',
      project_name VARCHAR(255),
      designer_name VARCHAR(255) DEFAULT NULL,
      image_url VARCHAR(255),
      is_verified BOOLEAN DEFAULT 1,
      status ENUM('published', 'pending', 'hidden') DEFAULT 'published',
      is_reported BOOLEAN DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `, (err) => {
    if (err) {
      console.error('Error creating reviews table:', err);
    } else {
      // Seed reviews table
      const seedReviews = [
        ['Sarah Johnson', 'Client', 5.0, 'Excellent Interior Design Experience!', 'DecorLK connected me with an amazing designer who understood my vision perfectly. The entire process was smooth and the results exceeded my expectations.', 'projects', 'Modern Living Room Design', 'John Doe', 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=400&q=80', 1, 'published', 0, new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)],
        ['Michael Brown', 'Client', 4.5, 'Great Service and Professional Team', 'Very professional team and excellent communication throughout the project. Highly recommended!', 'services', 'Luxury Bedroom Design', 'Jane Smith', 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=400&q=80', 1, 'published', 0, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)],
        ['Emma Davis', 'Client', 5.0, 'Outstanding Work!', 'From initial consultation to final delivery, everything was perfect. My home looks beautiful now. Thank you DecorLK!', 'projects', 'Contemporary Home Design', 'John Doe', 'https://images.unsplash.com/photo-1617806118233-18e1db207f62?auto=format&fit=crop&w=400&q=80', 1, 'published', 0, new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)],
        ['David Wilson', 'Client', 4.0, 'Very Satisfied with the Results', 'Good experience overall. The designer was creative and delivered quality work on time.', 'designers', 'Office Space Design', 'Alice Johnson', 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=400&q=80', 1, 'published', 0, new Date(Date.now() - 21 * 24 * 60 * 60 * 1000)],
        ['Olivia Martinez', 'Client', 4.5, 'Beautiful Designs and Great Support', 'Loved the designs and the support team was very helpful throughout the journey.', 'all', 'Minimalist Kitchen Design', 'Jane Smith', 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80', 1, 'published', 0, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)]
      ];
      
      const insertQuery = 'INSERT INTO reviews (reviewer_name, reviewer_role, rating, title, comment, review_for, project_name, designer_name, image_url, is_verified, status, is_reported, created_at) VALUES ?';
      db.query(insertQuery, [seedReviews], (err) => {
        if (err) console.error('Error seeding reviews table:', err);
        else console.log('Successfully seeded reviews table with mock data and designer information');
      });
    }
  });
});

// --- Multer setup ---
const storage = multer.diskStorage({
  destination: './uploads/',
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// --- MIDDLEWARE ---
const verifyAdmin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token' });
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err || decoded.role!== 'admin') return res.status(403).json({ message: 'Admin only' });
    req.user = decoded;
    next();
  });
};

const verifyUser = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token' });
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = decoded;
    next();
  });
};

async function resolveDesignerId(userId) {
  const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [userId]);
  if (userRows.length === 0) return null;
  const [designers] = await dbPool.query('SELECT id FROM designers WHERE email = ?', [userRows[0].email]);
  return designers.length > 0 ? designers[0].id : null;
}

// Fallback multiplier values used only if the budget_multipliers table is
// somehow empty (e.g. brand new DB before the seeding logic above has run).
// These match the values the Style Quiz used to hardcode on the frontend.
const FALLBACK_MULTIPLIERS = { luxury: 1.8, premium: 1.5, standard: 1.2, basic: 0.9 };

// --- AUTH ROUTES ---
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.query('SELECT * FROM users WHERE email =?', [email], async (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Server error' });
    if (results.length === 0) return res.status(401).json({ success: false, message: 'User not found' });

    const user = results[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid password' });

    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: `${user.first_name} ${user.last_name}`.trim(),
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        profileImage: user.profile_image || null
      }
    });
  });
});

app.post('/api/register', async (req, res) => {
  const { firstName, lastName, email, password } = req.body;
  db.query('SELECT id FROM users WHERE email =?', [email], async (err, results) => {
    if (err) return res.status(500).json({ success: false, message: 'Server error' });
    if (results.length > 0) return res.status(400).json({ success: false, message: 'Email already exists' });
    const hashedPassword = await bcrypt.hash(password, 10);
    db.query(
      'INSERT INTO users (first_name, last_name, email, password, role) VALUES (?,?,?,?,?)',
      [firstName, lastName, email, hashedPassword, 'user'],
      (err, result) => {
        if (err) return res.status(500).json({ success: false, message: 'Registration failed' });
        res.json({ success: true, message: 'Registered successfully' });
      }
    );
  });
});

app.post('/api/forgot-password', (req, res) => {
  const { email } = req.body;
  db.query('SELECT * FROM users WHERE email =?', [email], (err, results) => {
    if (err) return res.status(500).json({ message: 'Server error' });
    if (results.length === 0) {
      return res.json({ message: 'If that email exists, we sent a reset link.' });
    }
    const user = results[0];
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 3600000);
    db.query(
      'UPDATE users SET reset_token =?, reset_token_expires =? WHERE id =?',
      [token, expires, user.id],
      (err) => {
        if (err) return res.status(500).json({ message: 'Server error' });
        const resetLink = `http://localhost:5173/reset-password?token=${token}`;
        console.log('Reset Link:', resetLink);
        res.json({ message: 'Password reset link sent to your email!' });
      }
    );
  });
});

app.post('/api/reset-password', async (req, res) => {
  const { token, password } = req.body;
  db.query(
    'SELECT * FROM users WHERE reset_token =? AND reset_token_expires > NOW()',
    [token],
    async (err, results) => {
      if (err) return res.status(500).json({ message: 'Server error' });
      if (results.length === 0) {
        return res.status(400).json({ message: 'Invalid or expired reset link' });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      db.query(
        'UPDATE users SET password =?, reset_token = NULL, reset_token_expires = NULL WHERE id =?',
        [hashedPassword, results[0].id],
        (err) => {
          if (err) return res.status(500).json({ message: 'Server error' });
          res.json({ message: 'Password reset successful' });
        }
      );
    }
  );
});

// Admin Stats
app.get('/api/admin/stats', verifyAdmin, async (req, res) => {
  try {
    const [[{ totalProjects }]] = await dbPool.query('SELECT COUNT(*) as totalProjects FROM projects');
    const [[{ totalUsers }]] = await dbPool.query('SELECT COUNT(*) as totalUsers FROM users WHERE role="user"');
    const [[{ thisMonthProjects }]] = await dbPool.query('SELECT COUNT(*) as thisMonthProjects FROM projects WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)');
    const [[{ totalLeads }]] = await dbPool.query('SELECT COUNT(*) as totalLeads FROM leads');
    const [[{ totalDesigners }]] = await dbPool.query('SELECT COUNT(*) as totalDesigners FROM designers');
    const [[{ totalMeetings }]] = await dbPool.query('SELECT COUNT(*) as totalMeetings FROM meetings');
    const [[{ totalTasks }]] = await dbPool.query('SELECT COUNT(*) as totalTasks FROM tasks');
    const [[{ totalRevenue }]] = await dbPool.query('SELECT COALESCE(SUM(amount), 0) as totalRevenue FROM payments WHERE status="success"');
    const [[{ totalMaterials }]] = await dbPool.query('SELECT COUNT(*) as totalMaterials FROM materials');
    const [[{ totalReviews }]] = await dbPool.query('SELECT COUNT(*) as totalReviews FROM reviews');
    const [[{ pendingMeetings }]] = await dbPool.query('SELECT COUNT(*) as pendingMeetings FROM meetings WHERE status="pending"');
    
    // Fetch monthly revenue for charts
    const [monthlyRevenue] = await dbPool.query(`
      SELECT 
        DATE_FORMAT(created_at, '%b %Y') as month,
        SUM(amount) as revenue
      FROM payments
      WHERE status = 'success'
      GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
      ORDER BY MIN(created_at) ASC
    `);

    // Fetch user registrations by month for cumulative growth
    const [userRegistrations] = await dbPool.query(`
      SELECT 
        DATE_FORMAT(created_at, '%b %Y') as month,
        COUNT(*) as count
      FROM users
      GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
      ORDER BY MIN(created_at) ASC
    `);

    let cumulativeUsers = 0;
    const userGrowth = userRegistrations.map(r => {
      cumulativeUsers += r.count;
      return { month: r.month, count: cumulativeUsers };
    });

    const [leadsByStatus] = await dbPool.query('SELECT COALESCE(status, "new") as status, COUNT(*) as count FROM leads GROUP BY status');
    const [tasksByStatus] = await dbPool.query('SELECT status, COUNT(*) as count FROM tasks GROUP BY status');
    const [meetingsByStatus] = await dbPool.query('SELECT status, COUNT(*) as count FROM meetings GROUP BY status');
    const [meetingsByType] = await dbPool.query('SELECT meeting_type, COUNT(*) as count FROM meetings GROUP BY meeting_type');

    res.json({
      totalProjects: totalProjects || 0,
      totalUsers: totalUsers || 0,
      thisMonthProjects: thisMonthProjects || 0,
      totalLeads: totalLeads || 0,
      totalDesigners: totalDesigners || 0,
      totalMeetings: totalMeetings || 0,
      totalTasks: totalTasks || 0,
      totalRevenue: totalRevenue || 0,
      totalMaterials: totalMaterials || 0,
      totalReviews: totalReviews || 0,
      pendingMeetings: pendingMeetings || 0,
      monthlyRevenue: monthlyRevenue || [],
      userGrowth: userGrowth || [],
      leadsByStatus: leadsByStatus || [],
      tasksByStatus: tasksByStatus || [],
      meetingsByStatus: meetingsByStatus || [],
      meetingsByType: meetingsByType || []
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// --- LEADS / CONTACT ---
app.post('/api/leads', (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name ||!email ||!message) {
    return res.status(400).json({ message: 'Name, email and message are required' });
  }
  db.query(
    'INSERT INTO leads (name, email, phone, subject, message) VALUES (?,?,?,?,?)',
    [name, email, phone || null, subject || null, message],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Error sending message' });
      res.json({ message: 'Message sent successfully', id: result.insertId });
    }
  );
});

app.post('/api/contact', (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name ||!email ||!message) {
    return res.status(400).json({ message: 'Name, email and message are required' });
  }
  db.query(
    'INSERT INTO leads (name, email, phone, subject, message) VALUES (?,?,?,?,?)',
    [name, email, phone || null, subject || null, message],
    (err, result) => {
      if (err) return res.status(500).json({ message: 'Error sending message' });
      res.json({ message: 'Message sent successfully', id: result.insertId });
    }
  );
});

app.get('/api/leads', verifyAdmin, (req, res) => {
  db.query('SELECT * FROM leads ORDER BY created_at DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.put('/api/leads/:id', verifyAdmin, (req, res) => {
  const { status } = req.body;
  db.query('UPDATE leads SET status =? WHERE id =?', [status, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: 'Lead status updated' });
  });
});

app.delete('/api/leads/:id', verifyAdmin, (req, res) => {
  db.query('DELETE FROM leads WHERE id =?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: 'Lead deleted' });
  });
});

// --- CATEGORIES ---
app.get('/api/categories', (req, res) => {
  db.query('SELECT * FROM categories ORDER BY name', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.put('/api/categories/:id', verifyAdmin, upload.single('image'), (req, res) => {
  const { id } = req.params;
  if (!req.file) return res.status(400).json({ message: 'No image uploaded' });
  const imagePath = `/uploads/${req.file.filename}`;
  db.query('UPDATE categories SET image =? WHERE id =?', [imagePath, id], (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ success: true, image: imagePath });
  });
});

// --- USER MANAGEMENT ---
app.get('/api/users', verifyAdmin, (req, res) => {
  db.query('SELECT id, first_name, last_name, email, phone, role, created_at FROM users ORDER BY id DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.delete('/api/users/:id', verifyAdmin, (req, res) => {
  if (req.params.id == 1) return res.status(400).json({ message: 'Cannot delete super admin' });
  db.query('DELETE FROM users WHERE id =?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ success: true });
  });
});

// --- PROJECTS ---
app.get('/api/projects', (req, res) => {
  const { category } = req.query;
  let query = `
    SELECT p.*,
    GROUP_CONCAT(c.name SEPARATOR ', ') as category_name,
    (SELECT image_url FROM project_images WHERE project_id = p.id ORDER BY id ASC LIMIT 1) as main_image
    FROM projects p
    LEFT JOIN project_categories pc ON p.id = pc.project_id
    LEFT JOIN categories c ON pc.category_id = c.id
  `;
  const params = [];
  if (category && category!== 'All') {
    query += ' WHERE c.name =?';
    params.push(category);
  }
  query += ' GROUP BY p.id ORDER BY p.id DESC';
  db.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.get('/api/projects/:id', (req, res) => {
  db.query('SELECT * FROM projects WHERE id =?', [req.params.id], (err, project) => {
    if (err) return res.status(500).json({ error: err });
    if (project.length === 0) return res.status(404).json({ message: 'Project not found' });
    db.query('SELECT * FROM project_images WHERE project_id =? ORDER BY id', [req.params.id], (err, images) => {
      if (err) return res.status(500).json({ error: err });
      db.query(`
        SELECT c.id, c.name
        FROM project_categories pc
        JOIN categories c ON pc.category_id = c.id
        WHERE pc.project_id =?
      `, [req.params.id], (err, categories) => {
        if (err) return res.status(500).json({ error: err });
        res.json({...project[0], images, categories });
      });
    });
  });
});

app.post('/api/projects', verifyAdmin, upload.array('images', 6), (req, res) => {
  const { title, category_ids, style, designer, budget, description } = req.body;
  db.query(
    'INSERT INTO projects (title, style, designer, budget, description) VALUES (?,?,?,?,?)',
    [title, style, designer, budget, description],
    (err, result) => {
      if (err) return res.status(500).json({ error: err });
      const projectId = result.insertId;
      if (category_ids) {
        const cats = JSON.parse(category_ids);
        const catValues = cats.map(id => [projectId, id]);
        db.query('INSERT INTO project_categories (project_id, category_id) VALUES?', [catValues]);
      }
      if (req.files && req.files.length > 0) {
        const imageValues = req.files.map(file => [projectId, `/uploads/${file.filename}`]);
        db.query('INSERT INTO project_images (project_id, image_url) VALUES?', [imageValues], (err) => {
          if (err) return res.status(500).json({ error: err });
          res.json({ success: true, id: projectId });
        });
      } else {
        res.json({ success: true, id: projectId });
      }
    }
  );
});

app.put('/api/projects/:id', verifyAdmin, upload.array('images', 6), (req, res) => {
  const { title, category_ids, style, designer, budget, description } = req.body;
  const { id } = req.params;
  db.query(
    'UPDATE projects SET title =?, style =?, designer =?, budget =?, description =? WHERE id =?',
    [title, style, designer, budget, description, id],
    (err) => {
      if (err) return res.status(500).json({ error: err });
      db.query('DELETE FROM project_categories WHERE project_id =?', [id], (err) => {
        if (err) return res.status(500).json({ error: err });
        if (category_ids) {
          const cats = JSON.parse(category_ids);
          if (cats.length > 0) {
            const catValues = cats.map(cid => [id, cid]);
            db.query('INSERT INTO project_categories (project_id, category_id) VALUES?', [catValues]);
          }
        }
      });
      if (req.files && req.files.length > 0) {
        const imageValues = req.files.map(file => [id, `/uploads/${file.filename}`]);
        db.query('INSERT INTO project_images (project_id, image_url) VALUES?', [imageValues], (err) => {
          if (err) return res.status(500).json({ error: err });
          res.json({ success: true });
        });
      } else {
        res.json({ success: true });
      }
    }
  );
});

app.delete('/api/projects/:id', verifyAdmin, (req, res) => {
  db.query('SELECT image_url FROM project_images WHERE project_id =?', [req.params.id], (err, images) => {
    if (!err && images.length > 0) {
      images.forEach(img => {
        const filePath = path.join(__dirname, img.image_url);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      });
    }
    db.query('DELETE FROM projects WHERE id =?', [req.params.id], (err) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ success: true });
    });
  });
});

app.delete('/api/project-images/:id', verifyAdmin, (req, res) => {
  db.query('SELECT image_url FROM project_images WHERE id =?', [req.params.id], (err, result) => {
    if (err || result.length === 0) return res.status(404).json({ message: 'Image not found' });
    const filePath = path.join(__dirname, result[0].image_url);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    db.query('DELETE FROM project_images WHERE id =?', [req.params.id], (err) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ success: true });
    });
  });
});

// --- MATERIALS CRUD ---
app.get('/api/budget/materials', (req, res) => {
  db.query('SELECT * FROM materials ORDER BY category, name', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.get('/api/admin/materials', verifyAdmin, (req, res) => {
  db.query('SELECT * FROM materials ORDER BY category, name', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

app.post('/api/admin/materials', verifyAdmin, upload.single('image'), (req, res) => {
  const { name, category, unit, price_per_unit, description } = req.body;
  if (!name ||!category ||!unit ||!price_per_unit) {
    return res.status(400).json({ message: 'All fields required' });
  }
  const image_url = req.file? `/uploads/${req.file.filename}` : null;
  db.query(
    'INSERT INTO materials (name, category, unit, price_per_unit, image_url, description) VALUES (?,?,?,?,?,?)',
    [name, category, unit, parseFloat(price_per_unit), image_url, description || null],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, id: result.insertId, message: 'Material added' });
    }
  );
});

app.put('/api/admin/materials/:id', verifyAdmin, upload.single('image'), (req, res) => {
  const { name, category, unit, price_per_unit, description } = req.body;
  const { id } = req.params;
  let query = 'UPDATE materials SET name=?, category=?, unit=?, price_per_unit=?, description=?';
  let params = [name, category, unit, parseFloat(price_per_unit), description || null];
  if (req.file) {
    query += ', image_url=?';
    params.push(`/uploads/${req.file.filename}`);
  }
  query += ' WHERE id=?';
  params.push(id);
  db.query(query, params, (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, message: 'Material updated' });
  });
});

app.delete('/api/admin/materials/:id', verifyAdmin, (req, res) => {
  db.query('SELECT image_url FROM materials WHERE id=?', [req.params.id], (err, result) => {
    if (result.length > 0 && result[0].image_url) {
      const filePath = path.join(__dirname, result[0].image_url);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    db.query('DELETE FROM materials WHERE id=?', [req.params.id], (err) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ success: true, message: 'Material deleted' });
    });
  });
});

// --- PUBLIC BUDGET SETTINGS (read-only, used by the Style Quiz) ---
// FIX: the quiz used to hardcode its own multiplier values on the frontend,
// completely disconnected from whatever the admin configured in Settings.
// This endpoint lets the quiz read the *current* admin-configured values
// instead of trusting a copy baked into the frontend bundle.
app.get('/api/budget/multipliers', async (req, res) => {
  try {
    const [rows] = await dbPool.query('SELECT level, multiplier, label FROM budget_multipliers ORDER BY multiplier DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// --- BUDGET CALCULATE ---
// FIX SUMMARY (see chat discussion for full detail):
//  1. style_multiplier is no longer trusted from the client. The client now
//     sends a `budget_level` (e.g. "luxury") and the server looks up the
//     real multiplier from budget_multipliers itself.
//  2. room_pricing is now actually used - each selected room adds its
//     admin-configured base price to the estimate (previously dead code).
//  3. The labor rate lookup is wrapped in try/catch (previously an
//     uncaught error here could crash the whole process) and is now
//     deterministic (ORDER BY id ASC LIMIT 1, previously unordered).
//  4. sqft-unit materials always cost price_per_unit * total_sqft. The old
//     `qty` multiplier for sqft materials was a source of accidental
//     10x/100x cost bugs on the frontend, so it's dropped entirely -
//     selecting a sqft material means "use it for the whole area".
//  5. Breakdown line items are rounded first, then summed - so
//     materials + labor + room_base + tax always exactly equals the
//     total shown to the user (previously could be off by a rupee or two).
//  6. NEW FIX: room base price matching is now case-insensitive and
//     trimmed, and logs a warning (instead of silently producing 0) when a
//     room type sent by the quiz has no matching row in room_pricing. This
//     was the cause of room_base always coming out as 0 - a mismatch (case,
//     whitespace, or a room type missing from room_pricing entirely) meant
//     `priceMap[r.type]` was always undefined, so every room got skipped.
app.post('/api/budget/calculate', async (req, res) => {
  try {
    const { room_details, total_sqft, budget_level, materials, labor_days } = req.body;

    const token = req.headers.authorization?.split(' ')[1];
    let user_id = null;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        user_id = decoded.id;
      } catch (e) {
        // invalid/expired token on a budget calc just means "guest" - not an error
      }
    }

    const parsedTotalSqft = parseFloat(total_sqft) || 0;
    const parsedLaborDays = Math.max(0, parseInt(labor_days) || 0);
    const rooms = Array.isArray(room_details) ? room_details : [];

    if (parsedTotalSqft <= 0 || !materials || !materials.length) {
      return res.status(400).json({ error: 'Total sqft and materials required' });
    }

    // 1) Resolve the style multiplier server-side from budget_multipliers.
    //    The client only tells us *which level* it wants (e.g. "luxury"),
    //    never the numeric multiplier itself.
    let styleMultiplier = FALLBACK_MULTIPLIERS[budget_level] || FALLBACK_MULTIPLIERS.standard;
    let multiplierLabel = budget_level || 'standard';
    try {
      const [multRows] = await dbPool.query(
        'SELECT multiplier, label FROM budget_multipliers WHERE level = ?',
        [budget_level]
      );
      if (multRows.length > 0) {
        styleMultiplier = parseFloat(multRows[0].multiplier);
        multiplierLabel = multRows[0].label || multiplierLabel;
      }
    } catch (e) {
      console.error('Multiplier lookup failed, using fallback value:', e.message);
    }

    // 2) Resolve material costs from the DB (never trust client-sent prices).
    const materialIds = materials.map(m => m.id);
    const [dbMaterials] = await dbPool.query(
      'SELECT id, name, category, price_per_unit, unit FROM materials WHERE id IN (?)',
      [materialIds]
    );

    const materialMap = {};
    dbMaterials.forEach(m => {
      materialMap[m.id] = {
        price: parseFloat(m.price_per_unit),
        unit: m.unit,
        category: m.category
      };
    });

    let materialsCost = 0;
    const skippedMaterialIds = [];
    materials.forEach(item => {
      const mat = materialMap[item.id];
      if (!mat) {
        skippedMaterialIds.push(item.id);
        return;
      }
      let qty;
      if (mat.unit === 'sqft') {
        // A sqft material (e.g. flooring) always covers the whole selected
        // area. "qty" is not a multiplier here - it caused accidental
        // 10x/100x cost bugs when users typed sqft numbers into a plain
        // "Qty" field.
        qty = parsedTotalSqft;
      } else {
        qty = parseFloat(item.qty) || 0;
      }
      materialsCost += mat.price * qty;
    });

    // 3) Resolve the labor day-rate - error-safe and deterministic.
    let laborRate = 5000;
    try {
      const [laborRows] = await dbPool.query(
        "SELECT price_per_unit FROM materials WHERE category = 'labor' ORDER BY id ASC LIMIT 1"
      );
      if (laborRows.length > 0) laborRate = parseFloat(laborRows[0].price_per_unit);
    } catch (e) {
      console.error('Labor rate lookup failed, using default rate 5000:', e.message);
    }
    const laborCost = parsedLaborDays * laborRate;

    // 4) Resolve room base pricing.
    // FIX: match room types case-insensitively and trimmed - a mismatch in
    // casing or stray whitespace between the quiz's room ids and the
    // room_pricing.room_type column silently produced roomBaseCost = 0 with
    // no error anywhere. Also use `!== undefined` instead of a truthy check
    // so a room legitimately priced at Rs. 0 isn't treated as "not found".
    // A console.warn is logged for any room type that still doesn't match,
    // so a real mismatch (e.g. a room type missing from room_pricing) is
    // visible in the server logs instead of failing silently.
    let roomBaseCost = 0;
    if (rooms.length > 0) {
      try {
        const [roomPriceRows] = await dbPool.query('SELECT room_type, price_per_room FROM room_pricing');
        const priceMap = {};
        roomPriceRows.forEach(r => {
          priceMap[String(r.room_type).trim().toLowerCase()] = parseFloat(r.price_per_room);
        });
        rooms.forEach(r => {
          const key = String(r.type || '').trim().toLowerCase();
          const basePrice = priceMap[key];
          const count = parseInt(r.count) || 1;
          if (basePrice !== undefined && !isNaN(basePrice)) {
            roomBaseCost += basePrice * count;
          } else {
            console.warn(`Room base price not found for room type "${r.type}" - skipped from room_base cost. Check that this exact room type exists in the room_pricing table (Admin > Pricing).`);
          }
        });
      } catch (e) {
        console.error('Room pricing lookup failed, room base cost skipped:', e.message);
      }
    }

    // 5) Round each line item first, then sum - guarantees the total the
    //    user sees always equals materials + labor + room_base + tax.
    const roundedMaterials = Math.round(materialsCost * styleMultiplier);
    const roundedLabor = Math.round(laborCost * styleMultiplier);
    const roundedRoomBase = Math.round(roomBaseCost * styleMultiplier);
    
    const subtotal = roundedMaterials + roundedLabor + roundedRoomBase;
    const tax = 0;
    const total_estimate = subtotal;

    const breakdown = {
      materials: roundedMaterials,
      labor: roundedLabor,
      room_base: roundedRoomBase,
      tax,
      tax_percentage: 0,
      subtotal,
      total_sqft: parsedTotalSqft,
      style_multiplier: styleMultiplier,
      budget_level: multiplierLabel,
      rooms,
      skipped_material_ids: skippedMaterialIds
    };

    const roomTypeStr = rooms.length > 0
      ? rooms.map(r => `${r.type}(${r.sqft}sqft x${r.count})`).join(', ')
      : 'Multiple Rooms';

    const [result] = await dbPool.query(
      `INSERT INTO budget_estimations
       (user_id, room_type, room_size_sqft, style_multiplier, materials, labor_days, total_estimate, breakdown)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        user_id,
        roomTypeStr,
        parsedTotalSqft,
        styleMultiplier,
        JSON.stringify(materials),
        parsedLaborDays,
        total_estimate,
        JSON.stringify(breakdown)
      ]
    );

    res.json({
      id: result.insertId,
      total_estimate,
      breakdown
    });
  } catch (err) {
    console.error('Budget calculate error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// --- PDF DOWNLOAD ---
app.get('/api/budget/pdf/:id', (req, res) => {
  const PDFDocument = require('pdfkit');
  db.query('SELECT * FROM budget_estimations WHERE id =?', [req.params.id], (err, rows) => {
    if (err || rows.length === 0) return res.status(404).json({ error: 'Not found' });
    const est = rows[0];
    const breakdown = JSON.parse(est.breakdown);
    const doc = new PDFDocument();
    const filename = `Budget_Estimate_${est.id}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    doc.pipe(res);
    doc.fontSize(20).text('DecorLK - Budget Estimate', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Estimate ID: #${est.id}`);
    doc.text(`Date: ${new Date(est.created_at).toLocaleDateString()}`);
    doc.text(`Rooms: ${est.room_type}`);
    doc.text(`Total Area: ${est.room_size_sqft} sqft`);
    if (breakdown.budget_level) {
      doc.text(`Finish Level: ${breakdown.budget_level}`);
    }
    doc.moveDown();
    if (breakdown.rooms && breakdown.rooms.length > 0) {
      doc.fontSize(14).text('Room Details:', { underline: true });
      breakdown.rooms.forEach(r => {
        doc.fontSize(12).text(`- ${r.type}: ${r.sqft} sqft x ${r.count}`);
      });
      doc.moveDown();
    }
    doc.fontSize(14).text('Cost Breakdown:', { underline: true });
    doc.fontSize(12).text(`Materials: LKR ${breakdown.materials.toLocaleString()}`);
    doc.text(`Labor (${est.labor_days} days): LKR ${breakdown.labor.toLocaleString()}`);
    if (breakdown.room_base) {
      doc.text(`Room Base Cost: LKR ${breakdown.room_base.toLocaleString()}`);
    }
    doc.text(`Subtotal: LKR ${breakdown.subtotal.toLocaleString()}`);
    if (breakdown.tax && breakdown.tax > 0) {
      const taxPercentage = breakdown.tax_percentage !== undefined ? breakdown.tax_percentage : 10;
      doc.text(`Tax ${taxPercentage}%: LKR ${breakdown.tax.toLocaleString()}`);
    }
    doc.moveDown();
    doc.fontSize(16).text(`Total Estimate: LKR ${Math.round(est.total_estimate).toLocaleString()}`);
    doc.moveDown();
    doc.fontSize(10).text('*This is an estimate. Final cost may vary based on site conditions.', { align: 'center' });
    doc.end();
  });
});

// --- QUIZ SUBMIT ---



app.post('/api/quiz/submit', async (req, res) => {
  try {
    console.log('Received data:', req.body);

    const { userId, name, email, phone, budgetRange, totalRooms, finishType, answers, estimatedBudget, estimationId, selectedMaterials, breakdown } = req.body;

    if (!email) return res.status(400).json({ success: false, message: "Email required" });

    const [result] = await dbPool.execute(
      `INSERT INTO quiz_submissions
      (user_id, name, email, phone, total_rooms, budget_range, finish_type, estimated_budget, estimation_id, answers, selected_materials, breakdown, status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        userId || 0, // null නම් 0 - int column නිසා
        name || '',
        email,
        phone || null,
        totalRooms || null,
        budgetRange || null,
        finishType || null,
        Number(estimatedBudget) || 0, // decimal නිසා number වලට convert
        estimationId || null,
        JSON.stringify(answers || {}),
        JSON.stringify(selectedMaterials || []),
        JSON.stringify(breakdown || {}),
        'new'
      ]
    );

    res.json({ success: true, id: result.insertId });
  } catch (err) {
    console.error('Quiz submit error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});
app.get('/api/quiz/submissions', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await dbPool.execute(`
      SELECT qs.*, COALESCE(u.first_name, '') as user_first_name, COALESCE(u.last_name, '') as user_last_name, COALESCE(u.email, qs.email) as display_email
      FROM quiz_submissions qs
      LEFT JOIN users u ON qs.user_id = u.id
      ORDER BY qs.created_at DESC
    `);
    const roomMap = { living: 'Living Room', dining: 'Dining Room', bedroom: 'Bedroom', nursery: 'Nursery', office: 'Office', kitchen: 'Kitchen', bathroom: 'Bathroom', reading: 'Reading Room', outdoor: 'Outdoor Space', entryway: 'Entryway', playroom: 'Playroom', other: 'Other' };
    const data = rows.map(r => {
      const answers = JSON.parse(r.answers || '{}');
      const selectedRooms = (answers.roomDetails || []).map(r => `${roomMap[r.id] || r.id} x${r.count}`).join(', ');
      const selectedColors = (answers.colors || []).join(', ');
      return {...r, answers, user_name: `${r.user_first_name} ${r.user_last_name}`.trim() || 'Guest', selected_rooms_list: selectedRooms, selected_colors_list: selectedColors };
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/quiz/submissions/:id', verifyAdmin, (req, res) => {
  db.query('DELETE FROM quiz_submissions WHERE id =?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: 'Deleted' });
  });
});

app.put('/api/quiz/submissions/:id', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await dbPool.query('UPDATE quiz_submissions SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});
// --- SETTINGS: ROOM PRICING & MULTIPLIERS ---
app.get('/api/settings/room-pricing', verifyAdmin, (req, res) => {
  db.query('SELECT * FROM room_pricing ORDER BY room_type', (err, results) => {
    if (err) return res.status(500).json({ message: 'DB error' });
    res.json(results);
  });
});

app.put('/api/settings/room-pricing/:room_type', verifyAdmin, (req, res) => {
  const { price_per_room } = req.body;
  db.query('UPDATE room_pricing SET price_per_room =? WHERE room_type =?', [price_per_room, req.params.room_type], (err, result) => {
    if (err) return res.status(500).json({ message: 'DB error' });
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Room type not found' });
    res.json({ success: true });
  });
});

app.get('/api/settings/multipliers', verifyAdmin, (req, res) => {
  db.query('SELECT * FROM budget_multipliers ORDER BY multiplier', (err, results) => {
    if (err) return res.status(500).json({ message: 'DB error' });
    res.json(results);
  });
});

app.put('/api/settings/multipliers/:level', verifyAdmin, (req, res) => {
  const { multiplier, label } = req.body;
  db.query('UPDATE budget_multipliers SET multiplier =?, label =? WHERE level =?', [multiplier, label, req.params.level], (err, result) => {
    if (err) return res.status(500).json({ message: 'DB error' });
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Level not found' });
    res.json({ success: true });
  });
});

// --- USER PROFILE UPDATE ---
// Allows a logged-in client to edit their own first name, last name, phone, email,
// and profile picture. Uses multer so it can accept multipart/form-data (needed for
// the profileImage file coming from the dashboard's Edit Profile modal).
app.put('/api/user/profile', verifyUser, upload.single('profileImage'), async (req, res) => {
  try {
    const userId = req.user.id;
    const { firstName, lastName, phone, email } = req.body;

    if (!firstName || !email) {
      return res.status(400).json({ success: false, error: 'First name and email are required.' });
    }

    // Make sure another account isn't already using this email
    const [existing] = await dbPool.query(
      'SELECT id FROM users WHERE email = ? AND id != ?',
      [email, userId]
    );
    if (existing.length > 0) {
      return res.status(400).json({ success: false, error: 'Email is already in use by another account.' });
    }

    // Look up the current row so we know the old photo (to delete it) and keep
    // the existing photo if no new one was uploaded this time.
    const [currentRows] = await dbPool.query('SELECT profile_image FROM users WHERE id = ?', [userId]);
    const oldProfileImage = currentRows.length > 0 ? currentRows[0].profile_image : null;

    let profileImagePath = oldProfileImage;
    if (req.file) {
      profileImagePath = `/uploads/${req.file.filename}`;
      // Clean up the old file so uploads/ doesn't fill up with orphaned photos
      if (oldProfileImage) {
        const oldFilePath = path.join(__dirname, oldProfileImage);
        if (fs.existsSync(oldFilePath)) {
          fs.unlink(oldFilePath, () => {});
        }
      }
    }

    await dbPool.query(
      'UPDATE users SET first_name = ?, last_name = ?, phone = ?, email = ?, profile_image = ? WHERE id = ?',
      [firstName, lastName || '', phone || null, email, profileImagePath, userId]
    );

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: userId,
        firstName,
        lastName: lastName || '',
        phone: phone || null,
        email,
        profile_image: profileImagePath
      }
    });
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ success: false, error: 'Server error: ' + err.message });
  }
});

// --- CHAT APIs ---
// Get chat history
app.get('/api/chat/:designer_id/:user_id', async (req, res) => {
  try {
    const { designer_id, user_id } = req.params;
    const [messages] = await dbPool.query(
      'SELECT * FROM chat_messages WHERE designer_id=? AND user_id=? ORDER BY created_at ASC',
      [designer_id, user_id]
    );
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Send message via HTTP fallback
app.post('/api/chat/send', verifyUser, async (req, res) => {
  try {
    const { user_id, designer_id, sender_type, message } = req.body;
    if (!message || !designer_id || !user_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const [result] = await dbPool.query(
      'INSERT INTO chat_messages (user_id, designer_id, sender_type, message) VALUES (?,?,?,?)',
      [user_id, designer_id, sender_type, message]
    );
    
    // Emit via socket if room exists
    const room = `chat_${user_id}_${designer_id}`;
    io.to(room).emit('receive_message', {
      id: result.insertId,
      user_id,
      designer_id,
      sender_type,
      message,
      created_at: new Date()
    });
    
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// --- MEETINGS ---
// Book meeting
app.post('/api/meetings/book', verifyUser, async (req, res) => {
  try {
    const { user_id, designer_id, meeting_type, meeting_date, meeting_time, location } = req.body;
    
    if (!user_id || !designer_id || !meeting_date || !meeting_time) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate time: 9:00 AM to 6:00 PM (inclusive)
    const [hourStr, minStr] = meeting_time.split(':');
    const hour = parseInt(hourStr, 10);
    const minutes = parseInt(minStr, 10);
    if (hour < 9 || hour > 18 || (hour === 18 && minutes > 0)) {
      return res.status(400).json({ error: 'Meetings can only be scheduled between 9:00 AM and 6:00 PM.' });
    }

    // Check if designer is already booked at this date and time
    const [existingDesignerSlot] = await dbPool.query(
      'SELECT id FROM meetings WHERE designer_id=? AND meeting_date=? AND TIME_FORMAT(meeting_time, "%H:%i")=TIME_FORMAT(?, "%H:%i") AND status!="cancelled"',
      [designer_id, meeting_date, meeting_time]
    );
    if (existingDesignerSlot.length > 0) {
      return res.status(400).json({ error: 'This designer already has a meeting scheduled at this time. Please select another slot.' });
    }

    // Check if user is already booked at this date and time
    const [existingUserSlot] = await dbPool.query(
      'SELECT id FROM meetings WHERE user_id=? AND meeting_date=? AND TIME_FORMAT(meeting_time, "%H:%i")=TIME_FORMAT(?, "%H:%i") AND status!="cancelled"',
      [user_id, meeting_date, meeting_time]
    );
    if (existingUserSlot.length > 0) {
      return res.status(400).json({ error: 'You already have a meeting scheduled at this time. Please check your schedule.' });
    }

    const [result] = await dbPool.query(
      'INSERT INTO meetings (user_id, designer_id, meeting_type, meeting_date, meeting_time, location) VALUES (?,?,?,?,?,?)',
      [user_id, designer_id, meeting_type, meeting_date, meeting_time, location || null]
    );
    
    res.json({ success: true, id: result.insertId, message: 'Meeting booked successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user meetings
app.get('/api/meetings/user/:user_id', verifyUser, async (req, res) => {
  try {
    const [meetings] = await dbPool.query(`
      SELECT m.*, d.name as designer_name, d.email as designer_email, d.phone as designer_phone
      FROM meetings m
      JOIN designers d ON m.designer_id = d.id
      WHERE m.user_id = ?
      ORDER BY m.meeting_date DESC, m.meeting_time DESC
    `, [req.params.user_id]);
    res.json(meetings);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Designer - Get own meetings
app.get('/api/designer/meetings', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }

    // Find designer_id using user's email
    const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const email = userRows[0].email;

    const [designers] = await dbPool.query('SELECT id FROM designers WHERE email = ?', [email]);
    if (designers.length === 0) {
      return res.json([]); // No designer profile found yet
    }
    const designerId = designers[0].id;

    const [meetings] = await dbPool.query(`
      SELECT m.*, u.first_name, u.last_name, u.email as user_email, u.phone as user_phone
      FROM meetings m
      JOIN users u ON m.user_id = u.id
      WHERE m.designer_id = ?
      ORDER BY m.meeting_date, m.meeting_time
    `, [designerId]);
    res.json(meetings);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Designer - Update own meeting status
app.put('/api/designer/meetings/:id/status', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const { status } = req.body;
    if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    // Find designer_id using user's email
    const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const email = userRows[0].email;

    const [designers] = await dbPool.query('SELECT id FROM designers WHERE email = ?', [email]);
    if (designers.length === 0) {
      return res.status(404).json({ error: 'Designer profile not found' });
    }
    const designerId = designers[0].id;

    // Verify the designer owns the meeting
    const [meetings] = await dbPool.query('SELECT id FROM meetings WHERE id = ? AND designer_id = ?', [req.params.id, designerId]);
    if (meetings.length === 0) {
      return res.status(403).json({ error: 'Unauthorized to modify this meeting' });
    }

    if (status === 'completed') {
      await dbPool.query('UPDATE meetings SET status = ?, project_status = "started" WHERE id = ?', [status, req.params.id]);
    } else {
      await dbPool.query('UPDATE meetings SET status = ? WHERE id = ?', [status, req.params.id]);
    }
    res.json({ success: true, message: 'Meeting status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Designer - Update project status of a meeting/project
app.put('/api/designer/meetings/:id/project-status', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      console.log(`[403 FORBIDDEN] /project-status: user role is not designer. Role is: ${req.user.role}`);
      return res.status(403).json({ error: 'Designer access only' });
    }
    const { project_status, total_project_cost } = req.body;
    if (!['not_started', 'started', 'completed'].includes(project_status)) {
      return res.status(400).json({ error: 'Invalid project status' });
    }

    // Find designer_id using user's email
    const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const email = userRows[0].email;

    const [designers] = await dbPool.query('SELECT id FROM designers WHERE email = ?', [email]);
    if (designers.length === 0) {
      return res.status(404).json({ error: 'Designer profile not found' });
    }
    const designerId = designers[0].id;

    // Verify the designer owns the meeting
    const [meetings] = await dbPool.query('SELECT id FROM meetings WHERE id = ? AND designer_id = ?', [req.params.id, designerId]);
    if (meetings.length === 0) {
      console.log(`[403 FORBIDDEN] /project-status: designer ${designerId} does not own meeting ${req.params.id}`);
      return res.status(403).json({ error: 'Unauthorized to modify this meeting' });
    }

    if (project_status === 'completed' && total_project_cost !== undefined && total_project_cost !== null) {
      await dbPool.query('UPDATE meetings SET project_status = ?, total_project_cost = ?, is_project_paid = 0 WHERE id = ?', [project_status, total_project_cost, req.params.id]);
    } else {
      await dbPool.query('UPDATE meetings SET project_status = ? WHERE id = ?', [project_status, req.params.id]);
    }
    res.json({ success: true, message: 'Project status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Upload final design files for a completed project.
// Only allowed once BOTH the consultation status AND the project status are "completed".
app.post('/api/designer/meetings/:id/final-design', verifyUser, upload.array('final_design_files', 5), async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }

    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.status(404).json({ error: 'Designer profile not found' });

    // Verify the designer owns this meeting
    const [meetings] = await dbPool.query(
      'SELECT * FROM meetings WHERE id = ? AND designer_id = ?',
      [req.params.id, designerId]
    );
    if (meetings.length === 0) {
      return res.status(403).json({ error: 'Unauthorized to modify this meeting' });
    }
    const meeting = meetings[0];

    if (meeting.status !== 'completed' || meeting.project_status !== 'completed') {
      return res.status(400).json({ error: 'Final design can only be uploaded once the project is marked completed.' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files were uploaded.' });
    }

    const fileUrls = req.files.map(f => `/uploads/${f.filename}`);
    const { note } = req.body;

    await dbPool.query(
      'UPDATE meetings SET final_design_files = ?, final_design_note = ?, final_design_uploaded_at = NOW() WHERE id = ?',
      [JSON.stringify(fileUrls), note || null, req.params.id]
    );

    res.json({ success: true, files: fileUrls, message: 'Final design uploaded successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// User - view/download final design files for their own meeting.
app.get('/api/meetings/:id/final-design', verifyUser, async (req, res) => {
  try {
    const [meetings] = await dbPool.query(
      'SELECT id, user_id, final_design_files, final_design_note, final_design_uploaded_at FROM meetings WHERE id = ?',
      [req.params.id]
    );
    if (meetings.length === 0) return res.status(404).json({ error: 'Meeting not found' });
    const meeting = meetings[0];

    // Only the client who owns this meeting (or an admin) may view it
    if (meeting.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    res.json({
      success: true,
      files: meeting.final_design_files ? JSON.parse(meeting.final_design_files) : [],
      note: meeting.final_design_note,
      uploaded_at: meeting.final_design_uploaded_at
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Get own tasks
app.get('/api/designer/tasks', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) return res.status(404).json({ error: 'User not found' });
    const email = userRows[0].email;
    const [designers] = await dbPool.query('SELECT id FROM designers WHERE email = ?', [email]);
    if (designers.length === 0) return res.json([]);
    const designerId = designers[0].id;

    const [tasks] = await dbPool.query(`
      SELECT t.*, CONCAT(u.first_name, ' ', u.last_name) as user_name, u.email as user_email, u.phone as user_phone
      FROM tasks t
      LEFT JOIN users u ON t.user_id = u.id
      WHERE t.designer_id = ?
      ORDER BY t.created_at DESC
    `, [designerId]);
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Update own task status
app.put('/api/designer/tasks/:id/status', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const { status } = req.body;
    if (!['pending', 'in_progress', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) return res.status(404).json({ error: 'User not found' });
    const email = userRows[0].email;
    const [designers] = await dbPool.query('SELECT id FROM designers WHERE email = ?', [email]);
    if (designers.length === 0) return res.status(404).json({ error: 'Designer profile not found' });
    const designerId = designers[0].id;

    const [tasks] = await dbPool.query('SELECT id FROM tasks WHERE id = ? AND designer_id = ?', [req.params.id, designerId]);
    if (tasks.length === 0) {
      return res.status(403).json({ error: 'Unauthorized to modify this task' });
    }

    await dbPool.query('UPDATE tasks SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ success: true, message: 'Task status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Get own profile
app.get('/api/designer/profile', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const [userRows] = await dbPool.query('SELECT email, first_name, last_name, phone FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) return res.status(404).json({ error: 'User not found' });
    const user = userRows[0];

    const [designers] = await dbPool.query('SELECT * FROM designers WHERE email = ?', [user.email]);
    let designer = designers.length > 0 ? designers[0] : null;

    if (!designer) {
      const [insertRes] = await dbPool.query(
        'INSERT INTO designers (name, email, phone, specialization, rating, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [`${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Designer', user.email, user.phone || '', 'Interior Designer', 5.0, 1]
      );
      const [newDes] = await dbPool.query('SELECT * FROM designers WHERE id = ?', [insertRes.insertId]);
      designer = newDes[0];
    }
    res.json(designer);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Update own profile
app.put('/api/designer/profile', verifyUser, upload.array('portfolio_images', 3), async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const [userRows] = await dbPool.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (userRows.length === 0) return res.status(404).json({ error: 'User not found' });
    const email = userRows[0].email;

    const [designers] = await dbPool.query('SELECT * FROM designers WHERE email = ?', [email]);
    if (designers.length === 0) return res.status(404).json({ error: 'Designer profile not found' });
    const designer = designers[0];

    const { phone, specialization, style_tags, min_budget, max_budget, experience_years, completed_projects, consultation_fee } = req.body;

    let portfolioImages = designer.portfolio_images;
    if (req.files && req.files.length > 0) {
      const newImgs = req.files.map(f => `/uploads/${f.filename}`);
      portfolioImages = JSON.stringify(newImgs);
    }

    await dbPool.query(`
      UPDATE designers 
      SET phone = ?, specialization = ?, style_tags = ?, min_budget = ?, max_budget = ?, experience_years = ?, completed_projects = ?, consultation_fee = ?${req.files && req.files.length > 0 ? ', portfolio_images = ?' : ''}
      WHERE id = ?
    `, req.files && req.files.length > 0 ? [
      phone || designer.phone,
      specialization || designer.specialization,
      style_tags || designer.style_tags,
      min_budget !== undefined ? min_budget : designer.min_budget,
      max_budget !== undefined ? max_budget : designer.max_budget,
      experience_years !== undefined ? experience_years : designer.experience_years,
      completed_projects !== undefined ? completed_projects : designer.completed_projects,
      consultation_fee !== undefined ? consultation_fee : designer.consultation_fee,
      portfolioImages,
      designer.id
    ] : [
      phone || designer.phone,
      specialization || designer.specialization,
      style_tags || designer.style_tags,
      min_budget !== undefined ? min_budget : designer.min_budget,
      max_budget !== undefined ? max_budget : designer.max_budget,
      experience_years !== undefined ? experience_years : designer.experience_years,
      completed_projects !== undefined ? completed_projects : designer.completed_projects,
      consultation_fee !== undefined ? consultation_fee : designer.consultation_fee,
      designer.id
    ]);

    if (phone) {
      await dbPool.query('UPDATE users SET phone = ? WHERE id = ?', [phone, req.user.id]);
    }

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Get chat conversations with clients
app.get('/api/designer/conversations', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.json([]);

    const [conversations] = await dbPool.query(`
      SELECT u.id as user_id, u.first_name, u.last_name, u.email, u.phone,
        lm.message as last_message, lm.created_at as last_message_at, lm.sender_type as last_sender_type
      FROM (
        SELECT user_id FROM chat_messages WHERE designer_id = ?
        UNION
        SELECT user_id FROM meetings WHERE designer_id = ?
      ) clients
      JOIN users u ON clients.user_id = u.id
      LEFT JOIN chat_messages lm ON lm.id = (
        SELECT id FROM chat_messages
        WHERE user_id = clients.user_id AND designer_id = ?
        ORDER BY created_at DESC LIMIT 1
      )
      ORDER BY lm.created_at DESC, u.first_name ASC
    `, [designerId, designerId, designerId]);
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Get chat history with a specific client
app.get('/api/designer/chat/:user_id', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.status(404).json({ error: 'Designer profile not found' });

    const [messages] = await dbPool.query(
      'SELECT * FROM chat_messages WHERE designer_id = ? AND user_id = ? ORDER BY created_at ASC',
      [designerId, req.params.user_id]
    );
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Designer - Schedule a meeting with a client
app.post('/api/designer/meetings/schedule', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.status(404).json({ error: 'Designer profile not found' });

    const { user_id, meeting_type, meeting_date, meeting_time, location } = req.body;
    if (!user_id || !meeting_date || !meeting_time) {
      return res.status(400).json({ error: 'Client, date and time are required' });
    }

    const [hourStr, minStr] = meeting_time.split(':');
    const hour = parseInt(hourStr, 10);
    const minutes = parseInt(minStr, 10);
    if (hour < 9 || hour > 18 || (hour === 18 && minutes > 0)) {
      return res.status(400).json({ error: 'Meetings can only be scheduled between 9:00 AM and 6:00 PM.' });
    }

    const [existingDesignerSlot] = await dbPool.query(
      'SELECT id FROM meetings WHERE designer_id = ? AND meeting_date = ? AND TIME_FORMAT(meeting_time, "%H:%i") = TIME_FORMAT(?, "%H:%i") AND status != "cancelled"',
      [designerId, meeting_date, meeting_time]
    );
    if (existingDesignerSlot.length > 0) {
      return res.status(400).json({ error: 'You already have a meeting at this time.' });
    }

    const [existingUserSlot] = await dbPool.query(
      'SELECT id FROM meetings WHERE user_id = ? AND meeting_date = ? AND TIME_FORMAT(meeting_time, "%H:%i") = TIME_FORMAT(?, "%H:%i") AND status != "cancelled"',
      [user_id, meeting_date, meeting_time]
    );
    if (existingUserSlot.length > 0) {
      return res.status(400).json({ error: 'This client already has a meeting at this time.' });
    }

    const [result] = await dbPool.query(
      'INSERT INTO meetings (user_id, designer_id, meeting_type, meeting_date, meeting_time, location, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [user_id, designerId, meeting_type || 'online', meeting_date, meeting_time, location || null, 'confirmed']
    );
    res.json({ success: true, id: result.insertId, message: 'Meeting scheduled successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer - Get payments / earnings
app.get('/api/designer/payments', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.json({ payments: [], totalEarnings: 0 });

    const [payments] = await dbPool.query(`
      SELECT p.*, CONCAT(u.first_name, ' ', u.last_name) as user_name, u.email as user_email
      FROM payments p
      JOIN users u ON p.user_id = u.id
      WHERE p.designer_id = ? AND p.status = 'success'
      ORDER BY p.created_at DESC
    `, [designerId]);

    const totalEarnings = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    res.json({ payments, totalEarnings });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Admin - Get all meetings
app.get('/api/admin/meetings', verifyAdmin, async (req, res) => {
  try {
    const [meetings] = await dbPool.query(`
      SELECT m.*, d.name as designer_name, u.first_name, u.last_name, u.email as user_email
      FROM meetings m
      JOIN designers d ON m.designer_id = d.id
      JOIN users u ON m.user_id = u.id
      ORDER BY m.meeting_date, m.meeting_time
    `);
    res.json(meetings);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update meeting status
app.put('/api/admin/meetings/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await dbPool.query('UPDATE meetings SET status =? WHERE id =?', [status, req.params.id]);
    res.json({ success: true, message: 'Meeting status updated' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// --- PAYMENTS ---
app.post('/api/payments/pay', verifyUser, async (req, res) => {
  try {
    const { designer_id, amount, payment_type, meeting_id } = req.body;
    const user_id = req.user.id;
    if (!designer_id || !amount) {
      return res.status(400).json({ error: 'Designer ID and amount are required' });
    }
    
    await dbPool.query(
      'INSERT INTO payments (user_id, designer_id, amount, payment_type, status) VALUES (?, ?, ?, ?, ?)',
      [user_id, designer_id, amount, payment_type || 'deposit', 'success']
    );

    if (meeting_id && payment_type === 'remaining') {
      await dbPool.query(
        'UPDATE meetings SET is_project_paid = 1 WHERE id = ?',
        [meeting_id]
      );
    }
    res.json({ success: true, message: 'Payment processed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.get('/api/payments/my', verifyUser, async (req, res) => {
  try {
    const user_id = req.user.id;
    const [rows] = await dbPool.query(
      `SELECT p.*, d.name as designer_name, d.specialization as designer_specialization, d.email as designer_email 
       FROM payments p 
       JOIN designers d ON p.designer_id = d.id 
       WHERE p.user_id = ? AND p.status = 'success'
       ORDER BY p.created_at DESC`,
      [user_id]
    );
    res.json({ success: true, payments: rows });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Admin - Get all online payments
app.get('/api/admin/payments', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await dbPool.query(`
      SELECT p.*, d.name as designer_name, d.specialization as designer_specialization, 
             CONCAT(u.first_name, ' ', u.last_name) as user_name, u.email as user_email, u.phone as user_phone
      FROM payments p
      JOIN designers d ON p.designer_id = d.id
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `);
    res.json({ success: true, payments: rows });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// --- ADMIN REPORT GENERATION (PDF) ---
// Generates a comprehensive business report PDF for the admin: projects,
// users/designers counts, revenue, meetings, tasks, top designers, and
// recent leads. Supports optional ?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
// query params to scope revenue/leads to a date range - if omitted, the
// report covers all-time data.
app.get('/api/admin/reports/generate', verifyAdmin, async (req, res) => {
  try {
    const PDFDocument = require('pdfkit');
    const { startDate, endDate } = req.query;

    // Optional date range filter (applies to revenue & leads created in range)
    let dateFilter = '';
    let dateParams = [];
    if (startDate && endDate) {
      dateFilter = ' AND created_at BETWEEN ? AND ? ';
      dateParams = [startDate + ' 00:00:00', endDate + ' 23:59:59'];
    }

    // --- Gather all stats ---
    const [[{ totalProjects }]] = await dbPool.query('SELECT COUNT(*) as totalProjects FROM projects');
    const [[{ totalUsers }]] = await dbPool.query('SELECT COUNT(*) as totalUsers FROM users WHERE role="user"');
    const [[{ totalDesigners }]] = await dbPool.query('SELECT COUNT(*) as totalDesigners FROM designers');
    const [[{ totalLeads }]] = await dbPool.query(`SELECT COUNT(*) as totalLeads FROM leads WHERE 1=1 ${dateFilter}`, dateParams);
    const [[{ totalMeetings }]] = await dbPool.query('SELECT COUNT(*) as totalMeetings FROM meetings');
    const [[{ pendingMeetings }]] = await dbPool.query('SELECT COUNT(*) as pendingMeetings FROM meetings WHERE status="pending"');
    const [[{ confirmedMeetings }]] = await dbPool.query('SELECT COUNT(*) as confirmedMeetings FROM meetings WHERE status="confirmed"');
    const [[{ completedMeetings }]] = await dbPool.query('SELECT COUNT(*) as completedMeetings FROM meetings WHERE status="completed"');
    const [[{ totalTasks }]] = await dbPool.query('SELECT COUNT(*) as totalTasks FROM tasks');
    const [[{ completedTasks }]] = await dbPool.query('SELECT COUNT(*) as completedTasks FROM tasks WHERE status="completed"');
    const [[{ totalMaterials }]] = await dbPool.query('SELECT COUNT(*) as totalMaterials FROM materials');
    const [[{ totalReviews }]] = await dbPool.query('SELECT COUNT(*) as totalReviews FROM reviews');
    const [[{ avgRating }]] = await dbPool.query('SELECT COALESCE(AVG(rating),0) as avgRating FROM reviews WHERE status="published"');
    const [[{ totalRevenue }]] = await dbPool.query(
      `SELECT COALESCE(SUM(amount), 0) as totalRevenue FROM payments WHERE status="success" ${dateFilter}`,
      dateParams
    );

    // Revenue by month (last 12 entries)
    const [monthlyRevenue] = await dbPool.query(`
      SELECT DATE_FORMAT(created_at, '%b %Y') as month, SUM(amount) as revenue
      FROM payments WHERE status = 'success'
      GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
      ORDER BY MIN(created_at) DESC LIMIT 12
    `);

    // Top 5 designers by rating
    const [topDesigners] = await dbPool.query(`
      SELECT name, specialization, rating, experience_years, completed_projects
      FROM designers WHERE is_active = 1
      ORDER BY rating DESC, completed_projects DESC LIMIT 5
    `);

    // Recent leads
    const [recentLeads] = await dbPool.query(`
      SELECT name, email, subject, status, created_at FROM leads
      WHERE 1=1 ${dateFilter}
      ORDER BY created_at DESC LIMIT 10
    `, dateParams);

    // Task breakdown
    const [tasksByStatus] = await dbPool.query('SELECT status, COUNT(*) as count FROM tasks GROUP BY status');

    // --- Build PDF ---
    const doc = new PDFDocument({ margin: 50 });
    const filename = `DecorLK_Admin_Report_${new Date().toISOString().split('T')[0]}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    doc.pipe(res);

    // Header
    doc.fontSize(22).fillColor('#FF8C42').text('DecorLK - Admin Business Report', { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('gray').text(`Generated on: ${new Date().toLocaleString('en-GB')}`, { align: 'center' });
    if (startDate && endDate) {
      doc.text(`Report Period: ${startDate} to ${endDate}`, { align: 'center' });
    }
    doc.moveDown(1.5);
    doc.strokeColor('#FF8C42').moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1);

    // Summary Section
    doc.fontSize(15).fillColor('black').text('Business Overview', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('black');
    const summaryLines = [
      `Total Projects: ${totalProjects}`,
      `Total Clients (Users): ${totalUsers}`,
      `Total Designers: ${totalDesigners}`,
      `Total Leads/Inquiries: ${totalLeads}`,
      `Total Materials Listed: ${totalMaterials}`,
      `Total Revenue: LKR ${Number(totalRevenue).toLocaleString()}`,
      `Total Reviews: ${totalReviews} (Avg Rating: ${parseFloat(avgRating).toFixed(1)} / 5.0)`
    ];
    summaryLines.forEach(line => doc.text(line));
    doc.moveDown(1);

    // Meetings Section
    doc.fontSize(15).text('Consultations & Meetings', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(11);
    doc.text(`Total Meetings: ${totalMeetings}`);
    doc.text(`Pending: ${pendingMeetings}   Confirmed: ${confirmedMeetings}   Completed: ${completedMeetings}`);
    doc.moveDown(1);

    // Tasks Section
    doc.fontSize(15).text('Task Management', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(11);
    doc.text(`Total Tasks: ${totalTasks}   Completed: ${completedTasks}`);
    tasksByStatus.forEach(t => doc.text(`  - ${t.status}: ${t.count}`));
    doc.moveDown(1);

    // Revenue Table
    if (monthlyRevenue.length > 0) {
      doc.fontSize(15).text('Monthly Revenue (Recent)', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(11);
      monthlyRevenue.forEach(r => {
        doc.text(`${r.month}: LKR ${Number(r.revenue).toLocaleString()}`);
      });
      doc.moveDown(1);
    }

    // Top Designers
    if (topDesigners.length > 0) {
      doc.fontSize(15).text('Top Performing Designers', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(11);
      topDesigners.forEach((d, i) => {
        doc.text(`${i + 1}. ${d.name} - ${d.specialization || 'Designer'} | Rating: ${parseFloat(d.rating).toFixed(1)} | ${d.experience_years || 0} yrs exp | ${d.completed_projects || 0} projects`);
      });
      doc.moveDown(1);
    }

    // Recent Leads
    if (recentLeads.length > 0) {
      if (doc.y > 650) doc.addPage();
      doc.fontSize(15).text('Recent Leads / Inquiries', { underline: true });
      doc.moveDown(0.5);
      doc.fontSize(10);
      recentLeads.forEach(l => {
        doc.text(`${new Date(l.created_at).toLocaleDateString('en-GB')} - ${l.name} (${l.email}) - ${l.subject || 'General'} [${l.status}]`);
      });
      doc.moveDown(1);
    }

    doc.moveDown(2);
    doc.fontSize(9).fillColor('gray').text('This report was auto-generated by the DecorLK Admin Panel.', { align: 'center' });

    doc.end();
  } catch (err) {
    console.error('Report generation error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// Designer Task Management Endpoints
app.post('/api/designer/tasks', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.status(404).json({ error: 'Designer profile not found' });

    const { user_id, title, description, deadline, priority } = req.body;
    if (!user_id || !title) {
      return res.status(400).json({ error: 'Client and title are required' });
    }

    await dbPool.query(
      'INSERT INTO tasks (designer_id, user_id, title, description, deadline, priority, status) VALUES (?,?,?,?,?,?,?)',
      [designerId, user_id, title, description || null, deadline || null, priority || 'medium', 'pending']
    );
    res.json({ success: true, message: 'Task created successfully by designer' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.put('/api/designer/tasks/:id', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.status(404).json({ error: 'Designer profile not found' });

    // Verify task belongs to this designer
    const [existing] = await dbPool.query('SELECT id FROM tasks WHERE id = ? AND designer_id = ?', [req.params.id, designerId]);
    if (existing.length === 0) {
      return res.status(403).json({ error: 'Unauthorized to modify this task' });
    }

    const { title, description, deadline, priority, status } = req.body;
    await dbPool.query(
      'UPDATE tasks SET title = ?, description = ?, deadline = ?, priority = ?, status = ? WHERE id = ?',
      [title, description || null, deadline || null, priority || 'medium', status || 'pending', req.params.id]
    );
    res.json({ success: true, message: 'Task updated successfully by designer' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.delete('/api/designer/tasks/:id', verifyUser, async (req, res) => {
  try {
    if (req.user.role !== 'designer') {
      return res.status(403).json({ error: 'Designer access only' });
    }
    const designerId = await resolveDesignerId(req.user.id);
    if (!designerId) return res.status(404).json({ error: 'Designer profile not found' });

    // Verify task belongs to this designer
    const [existing] = await dbPool.query('SELECT id FROM tasks WHERE id = ? AND designer_id = ?', [req.params.id, designerId]);
    if (existing.length === 0) {
      return res.status(403).json({ error: 'Unauthorized to delete this task' });
    }

    await dbPool.query('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// --- TASKS ---
app.post('/api/admin/tasks', verifyAdmin, async (req, res) => {
  try {
    const { designer_id, user_id, title, description, deadline, priority } = req.body;
    if (!designer_id || !title) {
      return res.status(400).json({ error: 'Designer and title required' });
    }
    
    await dbPool.query(
      'INSERT INTO tasks (designer_id, user_id, title, description, deadline, priority) VALUES (?,?,?,?,?,?)',
      [designer_id, user_id || null, title, description || null, deadline || null, priority || 'medium']
    );
    res.json({ success: true, message: 'Task created' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.get('/api/admin/tasks', verifyAdmin, async (req, res) => {
  try {
    const [tasks] = await dbPool.query(`
      SELECT t.*, d.name as designer_name, CONCAT(u.first_name, ' ', u.last_name) as user_name
      FROM tasks t
      JOIN designers d ON t.designer_id = d.id
      LEFT JOIN users u ON t.user_id = u.id
      ORDER BY t.created_at DESC
    `);
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.put('/api/admin/tasks/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await dbPool.query('UPDATE tasks SET status =? WHERE id =?', [status, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.put('/api/admin/tasks/:id', verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { designer_id, user_id, title, description, deadline, priority, status } = req.body;
    if (!designer_id || !title) {
      return res.status(400).json({ error: 'Designer and title required' });
    }
    
    await dbPool.query(
      'UPDATE tasks SET designer_id = ?, user_id = ?, title = ?, description = ?, deadline = ?, priority = ?, status = ? WHERE id = ?',
      [designer_id, user_id || null, title, description || null, deadline || null, priority || 'medium', status || 'pending', id]
    );
    res.json({ success: true, message: 'Task updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

app.delete('/api/admin/tasks/:id', verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await dbPool.query('DELETE FROM tasks WHERE id = ?', [id]);
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// --- REVIEWS ROUTES ---
app.get('/api/reviews', verifyUser, async (req, res) => {
  try {
    const { rating, review_for, sortBy, page = 1, limit = 5 } = req.query;
    
    // Parse pagination parameters
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    // 1. Calculate overall global stats (only for published reviews!)
    const [statsRows] = await dbPool.query(`
      SELECT 
        COUNT(*) as total_reviews,
        COALESCE(AVG(rating), 0) as average_rating,
        SUM(CASE WHEN rating = 5.0 THEN 1 ELSE 0 END) as star_5,
        SUM(CASE WHEN rating >= 4.0 AND rating < 5.0 THEN 1 ELSE 0 END) as star_4,
        SUM(CASE WHEN rating >= 3.0 AND rating < 4.0 THEN 1 ELSE 0 END) as star_3,
        SUM(CASE WHEN rating >= 2.0 AND rating < 3.0 THEN 1 ELSE 0 END) as star_2,
        SUM(CASE WHEN rating >= 1.0 AND rating < 2.0 THEN 1 ELSE 0 END) as star_1
      FROM reviews
      WHERE status = 'published'
    `);
    const stats = statsRows[0];
    
    // Convert stats values to numbers
    stats.total_reviews = parseInt(stats.total_reviews || 0);
    stats.average_rating = parseFloat(stats.average_rating || 0).toFixed(1);
    stats.star_5 = parseInt(stats.star_5 || 0);
    stats.star_4 = parseInt(stats.star_4 || 0);
    stats.star_3 = parseInt(stats.star_3 || 0);
    stats.star_2 = parseInt(stats.star_2 || 0);
    stats.star_1 = parseInt(stats.star_1 || 0);

    // 2. Build filtered query
    let whereClauses = ["status = 'published'"];
    let queryParams = [];

    // Filter by rating (ratings can be selected as checkboxes, e.g. rating=5,4)
    if (rating) {
      const ratingValues = rating.split(',').map(r => parseFloat(r.trim()));
      if (ratingValues.length > 0) {
        let ratingConditions = [];
        ratingValues.forEach(val => {
          if (val === 5.0) {
            ratingConditions.push("rating = 5.0");
          } else if (val === 4.0) {
            ratingConditions.push("(rating >= 4.0 AND rating < 5.0)");
          } else if (val === 3.0) {
            ratingConditions.push("(rating >= 3.0 AND rating < 4.0)");
          } else if (val === 2.0) {
            ratingConditions.push("(rating >= 2.0 AND rating < 3.0)");
          } else if (val === 1.0) {
            ratingConditions.push("(rating >= 1.0 AND rating < 2.0)");
          }
        });
        if (ratingConditions.length > 0) {
          whereClauses.push(`(${ratingConditions.join(' OR ')})`);
        }
      }
    }

    // Filter by category (review_for)
    if (review_for && review_for !== 'all') {
      whereClauses.push('review_for = ?');
      queryParams.push(review_for);
    }

    const whereSql = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

    // Get total count of filtered reviews
    const [countRows] = await dbPool.query(
      `SELECT COUNT(*) as filtered_count FROM reviews ${whereSql}`,
      queryParams
    );
    const filteredCount = countRows[0].filtered_count;

    // Apply sorting
    let orderBySql = 'ORDER BY created_at DESC'; // default to 'recent'
    if (sortBy === 'highest') {
      orderBySql = 'ORDER BY rating DESC, created_at DESC';
    } else if (sortBy === 'lowest') {
      orderBySql = 'ORDER BY rating ASC, created_at DESC';
    }

    // Apply pagination
    const paginatedSql = `${whereSql} ${orderBySql} LIMIT ? OFFSET ?`;
    const paginatedParams = [...queryParams, limitNum, offset];

    const [reviews] = await dbPool.query(
      `SELECT * FROM reviews ${paginatedSql}`,
      paginatedParams
    );

    res.json({
      success: true,
      stats,
      filteredCount,
      reviews,
      page: pageNum,
      totalPages: Math.ceil(filteredCount / limitNum) || 1
    });
  } catch (err) {
    console.error('Error in GET /api/reviews:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET designers list (failsafe fallback)
app.get('/api/designers/list', async (req, res) => {
  try {
    const [rows] = await dbPool.query("SELECT id, name FROM designers WHERE is_active = 1 ORDER BY name");
    if (rows.length === 0) {
      return res.json([
        { id: 1, name: 'John Doe' },
        { id: 2, name: 'Jane Smith' },
        { id: 3, name: 'Alice Johnson' }
      ]);
    }
    res.json(rows);
  } catch (err) {
    res.json([
      { id: 1, name: 'John Doe' },
      { id: 2, name: 'Jane Smith' },
      { id: 3, name: 'Alice Johnson' }
    ]);
  }
});

// GET designers recommendation based on budget and preferred style
app.get('/api/designers/recommend', async (req, res) => {
  try {
    const { budget, style } = req.query;
    const projectBudget = parseFloat(budget) || 0;
    const preferredStyle = (style || '').trim().toLowerCase();

    // 1. Fetch active designers
    const [designers] = await dbPool.query("SELECT * FROM designers WHERE is_active = 1");

    // 2. Fetch projects to map for portfolio preview
    const [projects] = await dbPool.query(`
      SELECT p.id, p.title, p.designer, p.style,
             (SELECT image_url FROM project_images WHERE project_id = p.id ORDER BY id ASC LIMIT 1) as main_image
      FROM projects p
    `);

    // Group projects by designer name (lowercased)
    const projectsByDesigner = {};
    projects.forEach(p => {
      const dName = (p.designer || '').toLowerCase().trim();
      if (!projectsByDesigner[dName]) {
        projectsByDesigner[dName] = [];
      }
      projectsByDesigner[dName].push({
        id: p.id,
        title: p.title,
        style: p.style,
        image_url: p.main_image
      });
    });

    // 3. Score designers
    const recommendations = designers.map(designer => {
      let score = 0;

      // a. Budget Fit (Max 25 pts)
      const minB = parseFloat(designer.min_budget) || 0;
      const maxB = parseFloat(designer.max_budget) || 99999999;
      if (projectBudget >= minB && projectBudget <= maxB) {
        score += 25;
      } else if (projectBudget > 0) {
        const diff = Math.min(Math.abs(projectBudget - minB), Math.abs(projectBudget - maxB));
        const pctDiff = diff / projectBudget;
        if (pctDiff < 0.2) {
          score += 15;
        } else if (pctDiff < 0.5) {
          score += 5;
        }
      } else {
        score += 25;
      }

      // b. Style Fit (Max 30 pts)
      const tags = (designer.style_tags || '').toLowerCase().split(',').map(t => t.trim());
      if (preferredStyle) {
        if (tags.includes(preferredStyle)) {
          score += 30;
        } else {
          const matches = tags.filter(t => t.includes(preferredStyle) || preferredStyle.includes(t));
          if (matches.length > 0) {
            score += 15;
          }
        }
      } else {
        score += 30;
      }

      // c. Rating (Max 20 pts)
      const rating = parseFloat(designer.rating) || 0;
      score += (rating / 5.0) * 20;

      // d. Experience (Max 15 pts)
      const exp = parseInt(designer.experience_years) || 0;
      if (exp >= 8) score += 15;
      else if (exp >= 5) score += 12;
      else if (exp >= 3) score += 8;
      else if (exp >= 1) score += 5;

      // e. Completed Projects (Max 10 pts)
      const proj = parseInt(designer.completed_projects) || 0;
      if (proj >= 20) score += 10;
      else if (proj >= 10) score += 7;
      else if (proj >= 5) score += 4;
      else if (proj >= 1) score += 2;

      // Fetch portfolio preview
      const designerNameLower = (designer.name || '').toLowerCase().trim();
      let portfolio = projectsByDesigner[designerNameLower] || [];

      // Fallback to uploaded portfolio images
      if (portfolio.length === 0 && designer.portfolio_images) {
        try {
          const uploads = JSON.parse(designer.portfolio_images) || [];
          portfolio = uploads.map((url, idx) => ({
            id: `fb-${designer.id}-${idx}`,
            title: `${designer.name} Work ${idx + 1}`,
            image_url: url
          }));
        } catch (e) {}
      }

      return {
        ...designer,
        match_percentage: Math.min(100, Math.round(score)),
        portfolio_preview: portfolio
      };
    });

    // Sort: highest match percentage first, then ratings
    recommendations.sort((a, b) => {
      if (b.match_percentage !== a.match_percentage) {
        return b.match_percentage - a.match_percentage;
      }
      return b.rating - a.rating;
    });

    res.json(recommendations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin - GET all designers
app.get('/api/admin/designers', verifyAdmin, async (req, res) => {
  try {
    const [rows] = await dbPool.query("SELECT * FROM designers ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin - POST new designer
app.post('/api/admin/designers', verifyAdmin, upload.array('portfolio_images', 3), async (req, res) => {
  try {
    const { name, email, password, phone, specialization, style_tags, min_budget, max_budget, rating, experience_years, completed_projects, is_active } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    if (!email) return res.status(400).json({ error: 'Email is required' });
    if (!password) return res.status(400).json({ error: 'Password is required' });

    // Check if email already exists in users
    const [existingUser] = await dbPool.query("SELECT id FROM users WHERE email = ?", [email]);
    if (existingUser.length > 0) {
      return res.status(400).json({ error: 'Email already exists in users' });
    }

    // Check if email already exists in designers
    const [existingDesigner] = await dbPool.query("SELECT id FROM designers WHERE email = ?", [email]);
    if (existingDesigner.length > 0) {
      return res.status(400).json({ error: 'Email already exists in designers' });
    }

    // Create user with 'designer' role
    const hashedPassword = await bcrypt.hash(password, 10);
    await dbPool.query(
      'INSERT INTO users (first_name, last_name, email, password, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
      [name, '', email, hashedPassword, phone || null, 'designer']
    );

    let portfolioImages = [];
    if (req.files && req.files.length > 0) {
      portfolioImages = req.files.map(file => `/uploads/${file.filename}`);
    }

    const isActiveVal = (is_active === 'true' || is_active === '1' || is_active === 1 || is_active === undefined) ? 1 : 0;

    const [result] = await dbPool.query(
      `INSERT INTO designers 
       (name, email, phone, specialization, style_tags, min_budget, max_budget, rating, experience_years, completed_projects, is_active, portfolio_images) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        email,
        phone || null,
        specialization || null,
        style_tags || null,
        parseFloat(min_budget) || 0,
        parseFloat(max_budget) || 9999999,
        parseFloat(rating) || 5.0,
        parseInt(experience_years) || 0,
        parseInt(completed_projects) || 0,
        isActiveVal,
        JSON.stringify(portfolioImages)
      ]
    );

    res.json({ success: true, id: result.insertId, message: 'Designer added successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin - PUT edit designer
app.put('/api/admin/designers/:id', verifyAdmin, upload.array('portfolio_images', 3), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password, phone, specialization, style_tags, min_budget, max_budget, rating, experience_years, completed_projects, is_active, existing_portfolio } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    if (!email) return res.status(400).json({ error: 'Email is required' });

    // Find current designer to get old email
    const [currDesigner] = await dbPool.query('SELECT email FROM designers WHERE id = ?', [id]);
    if (currDesigner.length === 0) {
      return res.status(404).json({ error: 'Designer not found' });
    }
    const oldEmail = currDesigner[0].email;

    // Check if new email is taken by another user/designer
    if (email !== oldEmail) {
      const [existingUser] = await dbPool.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existingUser.length > 0) {
        return res.status(400).json({ error: 'Email is already in use' });
      }
    }

    // Check if user exists
    const [existingUser] = await dbPool.query('SELECT id FROM users WHERE email = ?', [oldEmail]);
    if (existingUser.length === 0) {
      // Create user account for this designer
      const defaultPassword = password && password.trim() !== '' ? password : 'password123';
      const hashedPassword = await bcrypt.hash(defaultPassword, 10);
      await dbPool.query(
        'INSERT INTO users (first_name, last_name, email, password, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
        [name, '', email, hashedPassword, phone || null, 'designer']
      );
    } else {
      // Update user record
      if (password && password.trim() !== '') {
        const hashedPassword = await bcrypt.hash(password, 10);
        await dbPool.query(
          'UPDATE users SET first_name = ?, email = ?, password = ?, phone = ? WHERE email = ? AND role = \'designer\'',
          [name, email, hashedPassword, phone || null, oldEmail]
        );
      } else {
        await dbPool.query(
          'UPDATE users SET first_name = ?, email = ?, phone = ? WHERE email = ? AND role = \'designer\'',
          [name, email, phone || null, oldEmail]
        );
      }
    }

    let portfolioImages = [];
    if (existing_portfolio) {
      try {
        portfolioImages = JSON.parse(existing_portfolio);
      } catch (e) {}
    }

    if (req.files && req.files.length > 0) {
      const newImages = req.files.map(file => `/uploads/${file.filename}`);
      portfolioImages = [...portfolioImages, ...newImages].slice(0, 3);
    }

    const isActiveVal = (is_active === 'true' || is_active === '1' || is_active === 1 || is_active === true) ? 1 : 0;

    await dbPool.query(
      `UPDATE designers SET 
       name = ?, email = ?, phone = ?, specialization = ?, style_tags = ?, 
       min_budget = ?, max_budget = ?, rating = ?, experience_years = ?, 
       completed_projects = ?, is_active = ?, portfolio_images = ?
       WHERE id = ?`,
      [
        name,
        email,
        phone || null,
        specialization || null,
        style_tags || null,
        parseFloat(min_budget) || 0,
        parseFloat(max_budget) || 9999999,
        parseFloat(rating) || 5.0,
        parseInt(experience_years) || 0,
        parseInt(completed_projects) || 0,
        isActiveVal,
        JSON.stringify(portfolioImages),
        id
      ]
    );

    res.json({ success: true, message: 'Designer updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin - DELETE designer
app.delete('/api/admin/designers/:id', verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await dbPool.query("SELECT email, portfolio_images FROM designers WHERE id = ?", [id]);
    if (rows.length > 0) {
      const email = rows[0].email;
      if (email) {
        // Delete corresponding user
        await dbPool.query("DELETE FROM users WHERE email = ? AND role = 'designer'", [email]);
      }
      if (rows[0].portfolio_images) {
        try {
          const imgs = JSON.parse(rows[0].portfolio_images) || [];
          imgs.forEach(img => {
            const filePath = path.join(__dirname, img);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          });
        } catch (e) {}
      }
    }

    await dbPool.query("DELETE FROM designers WHERE id = ?", [id]);
    res.json({ success: true, message: 'Designer deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reviews/my', verifyUser, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await dbPool.query(
      'SELECT * FROM reviews WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
    res.json({ success: true, reviews: rows });
  } catch (err) {
    console.error('Error fetching user reviews:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- USER DASHBOARD SUMMARY ---
app.get('/api/user/dashboard-summary', verifyUser, async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Pending Counts (meetings pending + quiz submissions status = 'new')
    const [[{ pendingMeetings }]] = await dbPool.query(
      'SELECT COUNT(*) as pendingMeetings FROM meetings WHERE user_id = ? AND status = "pending"',
      [userId]
    );
    const [[{ pendingQuizzes }]] = await dbPool.query(
      'SELECT COUNT(*) as pendingQuizzes FROM quiz_submissions WHERE user_id = ? AND status = "new"',
      [userId]
    );
    const pendingRequestsCount = (pendingMeetings || 0) + (pendingQuizzes || 0);

    // 2. Upcoming Meetings (confirmed or pending, future or today)
    const [upcomingMeetings] = await dbPool.query(
      `SELECT m.*, d.name as designer_name, d.specialization as designer_specialization, d.email as designer_email 
       FROM meetings m 
       JOIN designers d ON m.designer_id = d.id 
       WHERE m.user_id = ? AND m.status IN ('confirmed', 'pending') 
       AND (m.meeting_date > CURDATE() OR (m.meeting_date = CURDATE() AND m.meeting_time >= CURTIME())) 
       ORDER BY m.meeting_date ASC, m.meeting_time ASC 
       LIMIT 3`,
      [userId]
    );

    // 2.1 Fetch all user meetings to trace overall project status
    const [allMeetings] = await dbPool.query(
      `SELECT m.*, d.name as designer_name, d.specialization as designer_specialization 
       FROM meetings m 
       JOIN designers d ON m.designer_id = d.id 
       WHERE m.user_id = ? 
       ORDER BY m.meeting_date DESC, m.meeting_time DESC`,
      [userId]
    );

    // 3. Latest Style Quiz Submission
    const [quizRows] = await dbPool.query(
      'SELECT * FROM quiz_submissions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    const latestQuiz = quizRows.length > 0 ? quizRows[0] : null;

    // 4. Latest Budget Estimation
    const [budgetRows] = await dbPool.query(
      'SELECT * FROM budget_estimations WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    const latestEstimation = budgetRows.length > 0 ? budgetRows[0] : null;

    // 5. Payments Summary
    const [[{ totalPaid }]] = await dbPool.query(
      'SELECT SUM(amount) as totalPaid FROM payments WHERE user_id = ? AND status = "success"',
      [userId]
    );
    const [recentPayments] = await dbPool.query(
      `SELECT p.*, d.name as designer_name 
       FROM payments p 
       JOIN designers d ON p.designer_id = d.id 
       WHERE p.user_id = ? AND p.status = 'success' 
       ORDER BY p.created_at DESC 
       LIMIT 5`,
      [userId]
    );

    // 6. Project Progress & Tasks
    const [tasks] = await dbPool.query(
      `SELECT t.*, d.name as designer_name 
       FROM tasks t 
       JOIN designers d ON t.designer_id = d.id 
       WHERE t.user_id = ? 
       ORDER BY t.deadline ASC, t.created_at DESC`,
      [userId]
    );
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
    const pendingTasks = tasks.filter(t => t.status === 'pending').length;
    const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // 7. Recommended Designers
    let recommendations = [];
    if (latestQuiz) {
      const budget = parseFloat(latestQuiz.estimated_budget) || 0;
      const style = (latestQuiz.finish_type || '').trim().toLowerCase();

      // Similar to recommend endpoint logic
      const [designers] = await dbPool.query("SELECT * FROM designers WHERE is_active = 1");
      
      const [projects] = await dbPool.query(`
        SELECT p.id, p.title, p.designer, p.style,
               (SELECT image_url FROM project_images WHERE project_id = p.id ORDER BY id ASC LIMIT 1) as main_image
        FROM projects p
      `);

      const projectsByDesigner = {};
      projects.forEach(p => {
        const dName = (p.designer || '').toLowerCase().trim();
        if (!projectsByDesigner[dName]) projectsByDesigner[dName] = [];
        projectsByDesigner[dName].push({
          id: p.id,
          title: p.title,
          style: p.style,
          image_url: p.main_image
        });
      });

      recommendations = designers.map(d => {
        let score = 0;
        // Budget
        const minB = parseFloat(d.min_budget) || 0;
        const maxB = parseFloat(d.max_budget) || 99999999;
        if (budget >= minB && budget <= maxB) score += 25;
        else if (budget > 0) {
          const diff = Math.min(Math.abs(budget - minB), Math.abs(budget - maxB));
          if (diff / budget < 0.2) score += 15;
          else if (diff / budget < 0.5) score += 5;
        } else score += 25;

        // Style
        const tags = (d.style_tags || '').toLowerCase().split(',').map(t => t.trim());
        if (style) {
          if (tags.includes(style)) score += 30;
          else {
            const matches = tags.filter(t => t.includes(style) || style.includes(t));
            if (matches.length > 0) score += 15;
          }
        } else score += 30;

        // Rating
        score += ((parseFloat(d.rating) || 0) / 5.0) * 20;

        // Experience
        const exp = parseInt(d.experience_years) || 0;
        if (exp >= 8) score += 15;
        else if (exp >= 5) score += 12;
        else if (exp >= 3) score += 8;
        else if (exp >= 1) score += 5;

        // Projects
        const proj = parseInt(d.completed_projects) || 0;
        if (proj >= 20) score += 10;
        else if (proj >= 10) score += 7;
        else if (proj >= 5) score += 4;
        else if (proj >= 1) score += 2;

        const dNameLower = (d.name || '').toLowerCase().trim();
        return {
          id: d.id,
          name: d.name,
          specialization: d.specialization,
          rating: d.rating,
          experience_years: d.experience_years,
          completed_projects: d.completed_projects,
          style_tags: d.style_tags,
          min_budget: d.min_budget,
          max_budget: d.max_budget,
          match_percentage: Math.min(100, Math.round(score)),
          portfolio_preview: projectsByDesigner[dNameLower] || []
        };
      });

      recommendations.sort((a, b) => b.match_percentage - a.match_percentage);
      recommendations = recommendations.slice(0, 3);
    } else {
      // Fallback: top rated designers
      const [rows] = await dbPool.query(
        "SELECT id, name, specialization, rating, experience_years, completed_projects, style_tags, min_budget, max_budget FROM designers WHERE is_active = 1 ORDER BY rating DESC LIMIT 3"
      );
      recommendations = rows.map(d => ({ ...d, match_percentage: 90, portfolio_preview: [] }));
    }

    // 8. Compile dynamic recent notifications
    const notifications = [];
    
    // Quiz Notification
    if (latestQuiz) {
      notifications.push({
        id: `quiz_${latestQuiz.id}`,
        type: 'quiz',
        title: 'Style Quiz Submitted',
        description: `We analyzed your design style preference as ${latestQuiz.finish_type || 'Custom'}.`,
        created_at: latestQuiz.created_at
      });
    }

    // Meeting Notifications
    upcomingMeetings.forEach(m => {
      notifications.push({
        id: `meeting_${m.id}_${m.status}`,
        type: 'meeting',
        title: `Meeting ${m.status === 'confirmed' ? 'Confirmed' : 'Scheduled'}`,
        description: `Your ${m.meeting_type} meeting with ${m.designer_name} is set for ${new Date(m.meeting_date).toLocaleDateString()} at ${m.meeting_time.substring(0, 5)}.`,
        created_at: m.created_at
      });
    });

    // Payment Notifications
    recentPayments.forEach(p => {
      notifications.push({
        id: `pay_${p.id}`,
        type: 'payment',
        title: 'Payment Successful',
        description: `Successfully paid LKR ${parseFloat(p.amount).toLocaleString()} to ${p.designer_name}.`,
        created_at: p.created_at
      });
    });

    // Task Notifications
    tasks.forEach(t => {
      if (t.status === 'completed') {
        notifications.push({
          id: `task_${t.id}_comp`,
          type: 'task',
          title: 'Task Completed',
          description: `Designer ${t.designer_name} completed task: "${t.title}".`,
          created_at: t.created_at
        });
      } else if (t.status === 'in_progress') {
        notifications.push({
          id: `task_${t.id}_prog`,
          type: 'task',
          title: 'Task in Progress',
          description: `"${t.title}" is now being worked on by ${t.designer_name}.`,
          created_at: t.created_at
        });
      }
    });

    // Sort notifications by date descending and limit to 8
    notifications.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const recentNotifications = notifications.slice(0, 8);

    res.json({
      success: true,
      pendingRequestsCount,
      upcomingMeetings,
      latestQuiz,
      latestEstimation,
      paymentsSummary: {
        totalPaid: parseFloat(totalPaid || 0),
        recentPayments
      },
      projectProgress: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        pendingTasks,
        progressPercentage,
        tasks
      },
      recommendedDesigners: recommendations,
      recentNotifications,
      allMeetings
    });

  } catch (err) {
    console.error('Error fetching user dashboard summary:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/reviews', verifyUser, upload.single('image'), async (req, res) => {
  try {
    const { reviewer_name, reviewer_role, rating, title, comment, review_for, project_name, designer_name } = req.body;
    
    if (!reviewer_name || !rating || !title || !comment) {
      return res.status(400).json({ error: 'Reviewer name, rating, title, and comment are required.' });
    }

    const user_id = req.user.id;

    const image_url = req.file ? `/uploads/${req.file.filename}` : null;
    const is_verified = 1; // Since it's from the client, default to verified

    const [result] = await dbPool.query(
      'INSERT INTO reviews (user_id, reviewer_name, reviewer_role, rating, title, comment, review_for, project_name, designer_name, image_url, is_verified, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [user_id, reviewer_name, reviewer_role || 'Client', parseFloat(rating), title, comment, review_for || 'all', project_name || null, designer_name || null, image_url, is_verified, 'published']
    );

    res.json({
      success: true,
      message: 'Review submitted successfully!',
      reviewId: result.insertId
    });
  } catch (err) {
    console.error('Error in POST /api/reviews:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/reviews/:id/report', verifyUser, async (req, res) => {
  try {
    await dbPool.query('UPDATE reviews SET is_reported = 1 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Review has been reported for moderation.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// --- ADMIN REVIEWS MODERATION & ANALYTICS ---
app.get('/api/admin/reviews', verifyAdmin, async (req, res) => {
  try {
    const { rating, designer, startDate, endDate, search, status, page = 1, limit = 10 } = req.query;
    
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const offset = (pageNum - 1) * limitNum;

    // 1. Calculate stats across ALL reviews
    const [statsRows] = await dbPool.query(`
      SELECT 
        COUNT(*) as total_reviews,
        COALESCE(AVG(rating), 0) as average_rating,
        SUM(CASE WHEN rating = 5.0 THEN 1 ELSE 0 END) as star_5,
        SUM(CASE WHEN rating >= 4.0 AND rating < 5.0 THEN 1 ELSE 0 END) as star_4,
        SUM(CASE WHEN rating >= 3.0 AND rating < 4.0 THEN 1 ELSE 0 END) as star_3,
        SUM(CASE WHEN rating >= 2.0 AND rating < 3.0 THEN 1 ELSE 0 END) as star_2,
        SUM(CASE WHEN rating >= 1.0 AND rating < 2.0 THEN 1 ELSE 0 END) as star_1
      FROM reviews
    `);
    const stats = statsRows[0];
    stats.total_reviews = parseInt(stats.total_reviews || 0);
    stats.average_rating = parseFloat(stats.average_rating || 0).toFixed(1);
    stats.star_5 = parseInt(stats.star_5 || 0);
    stats.star_4 = parseInt(stats.star_4 || 0);
    stats.star_3 = parseInt(stats.star_3 || 0);
    stats.star_2 = parseInt(stats.star_2 || 0);
    stats.star_1 = parseInt(stats.star_1 || 0);

    // 2. Build filters
    let whereClauses = [];
    let queryParams = [];

    if (rating) {
      const ratingValues = rating.split(',').map(r => parseFloat(r.trim()));
      if (ratingValues.length > 0) {
        let ratingConditions = [];
        ratingValues.forEach(val => {
          if (val === 5.0) ratingConditions.push("rating = 5.0");
          else if (val === 4.0) ratingConditions.push("(rating >= 4.0 AND rating < 5.0)");
          else if (val === 3.0) ratingConditions.push("(rating >= 3.0 AND rating < 4.0)");
          else if (val === 2.0) ratingConditions.push("(rating >= 2.0 AND rating < 3.0)");
          else if (val === 1.0) ratingConditions.push("(rating >= 1.0 AND rating < 2.0)");
        });
        if (ratingConditions.length > 0) {
          whereClauses.push(`(${ratingConditions.join(' OR ')})`);
        }
      }
    }

    if (designer) {
      whereClauses.push('designer_name = ?');
      queryParams.push(designer);
    }

    if (startDate) {
      whereClauses.push('created_at >= ?');
      queryParams.push(startDate + ' 00:00:00');
    }
    if (endDate) {
      whereClauses.push('created_at <= ?');
      queryParams.push(endDate + ' 23:59:59');
    }

    if (search) {
      whereClauses.push('(reviewer_name LIKE ? OR title LIKE ? OR comment LIKE ? OR project_name LIKE ?)');
      const searchWild = `%${search}%`;
      queryParams.push(searchWild, searchWild, searchWild, searchWild);
    }

    if (status) {
      if (status === 'reported') {
        whereClauses.push('is_reported = 1');
      } else {
        whereClauses.push('status = ?');
        queryParams.push(status);
      }
    }

    const whereSql = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

    // Count query
    const [countRows] = await dbPool.query(
      `SELECT COUNT(*) as filtered_count FROM reviews ${whereSql}`,
      queryParams
    );
    const filteredCount = countRows[0].filtered_count;

    // paginated select
    const paginatedSql = `${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    const paginatedParams = [...queryParams, limitNum, offset];

    const [reviews] = await dbPool.query(
      `SELECT * FROM reviews ${paginatedSql}`,
      paginatedParams
    );

    // 3. Analytics queries
    // Top Rated Designers
    const [topDesigners] = await dbPool.query(`
      SELECT designer_name, COALESCE(AVG(rating), 0) as avg_rating, COUNT(*) as review_count 
      FROM reviews 
      WHERE designer_name IS NOT NULL AND status = 'published' 
      GROUP BY designer_name 
      ORDER BY avg_rating DESC, review_count DESC 
      LIMIT 5
    `);

    // Lowest Rated Designers
    const [lowestDesigners] = await dbPool.query(`
      SELECT designer_name, COALESCE(AVG(rating), 0) as avg_rating, COUNT(*) as review_count 
      FROM reviews 
      WHERE designer_name IS NOT NULL AND status = 'published' 
      GROUP BY designer_name 
      ORDER BY avg_rating ASC, review_count DESC 
      LIMIT 5
    `);

    // Recent Reviews
    const [recentReviews] = await dbPool.query(`
      SELECT * FROM reviews 
      ORDER BY created_at DESC 
      LIMIT 5
    `);

    res.json({
      success: true,
      stats,
      filteredCount,
      reviews,
      page: pageNum,
      totalPages: Math.ceil(filteredCount / limitNum) || 1,
      analytics: {
        topDesigners,
        lowestDesigners,
        recentReviews
      }
    });
  } catch (err) {
    console.error('Error in GET /api/admin/reviews:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/admin/reviews/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['published', 'pending', 'hidden'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }

    // If setting to published, also clear reported flag
    let query = 'UPDATE reviews SET status = ?';
    let params = [status];
    if (status === 'published') {
      query += ', is_reported = 0';
    }
    query += ' WHERE id = ?';
    params.push(req.params.id);

    await dbPool.query(query, params);
    res.json({ success: true, message: 'Review status updated successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/admin/reviews/:id', verifyAdmin, async (req, res) => {
  try {
    await dbPool.query('DELETE FROM reviews WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Review deleted successfully!' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// --- SOCKET.IO CHAT ---
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join_room', (room) => {
    socket.join(room);
    console.log(`User ${socket.id} joined room: ${room}`);
  });

  socket.on('send_message', async (data) => {
    try {
      const { room, user_id, designer_id, sender_type, message } = data;
      
      // Save to DB
      const [result] = await dbPool.query(
        'INSERT INTO chat_messages (user_id, designer_id, sender_type, message) VALUES (?,?,?,?)',
        [user_id, designer_id, sender_type, message]
      );
      
      const messageData = {
        id: result.insertId,
        user_id,
        designer_id,
        sender_type,
        message,
        created_at: new Date()
      };
      
      // Emit to room
      socket.to(room).emit('receive_message', messageData);
      socket.emit('message_sent', messageData);
    } catch (err) {
      console.error('Socket message error:', err);
      socket.emit('message_error', { error: 'Failed to send message' });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// --- CRON JOB - Meeting Reminders every hour ---
cron.schedule('0 * * * *', async () => {
  try {
    const [meetings] = await dbPool.query(`
      SELECT m.*, d.name as designer_name, d.email as designer_email,
             u.email as user_email, CONCAT(u.first_name, ' ', u.last_name) as user_name
      FROM meetings m
      JOIN designers d ON m.designer_id = d.id
      JOIN users u ON m.user_id = u.id
      WHERE m.status='confirmed' 
      AND m.meeting_date = CURDATE() 
      AND m.meeting_time BETWEEN TIME(NOW() + INTERVAL 2 HOUR) AND TIME(NOW() + INTERVAL 3 HOUR)
    `);
    
    meetings.forEach(m => {
      console.log(`Reminder: Meeting ID ${m.id} - ${m.user_name} with ${m.designer_name} in 2-3 hours`);
      // Here add Nodemailer code to send actual emails
      // Example:
      // sendEmail(m.user_email, 'Meeting Reminder', `You have a meeting with ${m.designer_name} at ${m.meeting_time}`);
      // sendEmail(m.designer_email, 'Meeting Reminder', `You have a meeting with ${m.user_name} at ${m.meeting_time}`);
    });
  } catch (err) {
    console.error('Cron job error:', err);
  }
});

// --- START SERVER ---
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Socket.io ready for real-time chat`);
});