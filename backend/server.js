const express = require('express');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'your_jwt_secret'; // Replace with a strong secret key in a real application

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(express.static(path.join(__dirname, '../public')));


// Database setup
const db = new sqlite3.Database('./mindbank.db', (err) => {
    if (err) {
        console.error(err.message);
    }
    console.log('Connected to the mindbank.db database.');
});

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        country TEXT,
        date_published TEXT,
        topic TEXT,
        type TEXT,
        language TEXT,
        publishing_authority TEXT,
        pdf_path TEXT,
        external_url TEXT
    )`, (err) => {
        if (err) {
            console.error('Error creating table:', err.message);
        } else {
            console.log('Table "documents" is ready.');
        }
    });

    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`, (err) => {
        if (err) {
            console.error('Error creating users table:', err.message);
        } else {
            // Add a default admin user if one doesn't exist
            const adminPassword = 'adminpassword'; // In a real app, use a more secure password
            bcrypt.hash(adminPassword, 10, (err, hash) => {
                if (err) {
                    console.error('Error hashing password:', err);
                    return;
                }
                db.run('INSERT OR IGNORE INTO users (username, password) VALUES (?, ?)', ['admin', hash], (err) => {
                    if (err) {
                        console.error('Error inserting admin user:', err.message);
                    } else {
                        console.log('Admin user is ready.');
                    }
                });
            });
        }
    });

    db.run(`CREATE TABLE IF NOT EXISTS downloads_analytics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id INTEGER,
        name TEXT NOT NULL,
        organization TEXT,
        reason TEXT,
        download_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (document_id) REFERENCES documents(id)
    )`, (err) => {
        if (err) {
            console.error('Error creating downloads_analytics table:', err.message);
        } else {
            console.log('Table "downloads_analytics" is ready.');
        }
    });

    // Data migration script to fix old absolute paths
    db.all("SELECT id, pdf_path FROM documents WHERE pdf_path LIKE '/home/%'", (err, rows) => {
        if (err) {
            console.error("Migration Error - Select:", err.message);
            return;
        }
        if (rows.length > 0) {
            console.log(`Found ${rows.length} documents with old absolute paths. Migrating...`);
            const stmt = db.prepare("UPDATE documents SET pdf_path = ? WHERE id = ?");
            rows.forEach(row => {
                const filename = path.basename(row.pdf_path);
                const new_path = `/uploads/${filename}`;
                stmt.run(new_path, row.id, (err) => {
                    if (err) {
                        console.error(`Migration Error - Update ID ${row.id}:`, err.message);
                    }
                });
            });
            stmt.finalize((err) => {
                if (err) {
                    console.error("Migration Error - Finalize:", err.message);
                } else {
                    console.log("Database path migration completed successfully.");
                }
            });
        }
    });
});

// Auth middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};


// Multer setup for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/'));
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage: storage });

// Routes
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!user) {
            return res.status(400).json({ error: 'User not found' });
        }
        bcrypt.compare(password, user.password, (err, isMatch) => {
            if (err) {
                return res.status(500).json({ error: 'Error comparing passwords' });
            }
            if (isMatch) {
                const accessToken = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: '1h' });
                res.json({ accessToken: accessToken });
            } else {
                res.status(401).json({ error: 'Invalid credentials' });
            }
        });
    });
});

app.post('/record-download', (req, res) => {
    const { document_id, name, organization, reason } = req.body;
    const sql = `INSERT INTO downloads_analytics (document_id, name, organization, reason) VALUES (?, ?, ?, ?)`;
    const params = [document_id, name, organization, reason];

    db.run(sql, params, function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": { id: this.lastID },
        });
    });
});

app.post('/change-password', authenticateToken, (req, res) => {
    const { oldPassword, newPassword } = req.body;
    const { username } = req.user;

    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!user) {
            return res.status(400).json({ error: 'User not found' });
        }
        bcrypt.compare(oldPassword, user.password, (err, isMatch) => {
            if (err) {
                return res.status(500).json({ error: 'Error comparing passwords' });
            }
            if (isMatch) {
                bcrypt.hash(newPassword, 10, (err, hash) => {
                    if (err) {
                        return res.status(500).json({ error: 'Error hashing new password' });
                    }
                    db.run('UPDATE users SET password = ? WHERE username = ?', [hash, username], (err) => {
                        if (err) {
                            return res.status(500).json({ error: 'Error updating password' });
                        }
                        res.json({ message: 'Password updated successfully' });
                    });
                });
            } else {
                res.status(401).json({ error: 'Invalid credentials' });
            }
        });
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/main.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/admin.html'));
});

app.post('/upload', authenticateToken, upload.single('document'), (req, res) => {
    const { title, country, date_published, topic, type, language, publishing_authority, external_url } = req.body;
    const pdf_path = req.file ? `/uploads/${req.file.filename}` : null;

    const sql = `INSERT INTO documents (title, country, date_published, topic, type, language, publishing_authority, pdf_path, external_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const params = [title, country, date_published, topic, type, language, publishing_authority, pdf_path, external_url];

    db.run(sql, params, function(err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": { id: this.lastID },
        });
    });
});

app.get('/documents', (req, res) => {
    const { query, topic, type, country, id, recent } = req.query;
    let sql = `SELECT * FROM documents WHERE 1=1`;
    const params = [];

    if (query) {
        sql += ` AND title LIKE ?`;
        params.push(`%${query}%`);
    }
    if (topic) {
        sql += ` AND topic LIKE ?`;
        params.push(`%${topic}%`);
    }
    if (type) {
        sql += ` AND type LIKE ?`;
        params.push(`%${type}%`);
    }
    if (country) {
        sql += ` AND country LIKE ?`;
        params.push(`%${country}%`);
    }
    if (id) {
        sql += ` AND id = ?`;
        params.push(id);
    }

    sql += ` ORDER BY date_published DESC, id DESC`;

    if (recent) {
        sql += ` LIMIT 5`;
    }


    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

app.get('/document/:id', authenticateToken, (req, res) => {
    const sql = "SELECT * FROM documents WHERE id = ?";
    db.get(sql, req.params.id, (err, row) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": row
        });
    });
});

app.put('/documents/:id', authenticateToken, (req, res) => {
    const { title, country, date_published, topic, type, language, publishing_authority, external_url } = req.body;
    const sql = `UPDATE documents set 
        title = COALESCE(?,title), 
        country = COALESCE(?,country), 
        date_published = COALESCE(?,date_published), 
        topic = COALESCE(?,topic), 
        type = COALESCE(?,type), 
        language = COALESCE(?,language), 
        publishing_authority = COALESCE(?,publishing_authority), 
        external_url = COALESCE(?,external_url) 
        WHERE id = ?`;

    const params = [title, country, date_published, topic, type, language, publishing_authority, external_url, req.params.id];
    db.run(sql, params, function(err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ message: "success", changes: this.changes });
    });
});

app.delete('/documents/:id', authenticateToken, (req, res) => {
    const sql = 'DELETE FROM documents WHERE id = ?';
    db.run(sql, req.params.id, function(err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ message: "deleted", changes: this.changes });
    });
});


// Start server
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
