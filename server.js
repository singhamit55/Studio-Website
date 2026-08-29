const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = 'admin'; // Simplified password

// Initialize SQLite database
const db = new sqlite3.Database(path.join(__dirname, 'database.sqlite'), (err) => {
    if (err) console.error('Error opening database:', err);
    else {
        // Create tables if they don't exist
        db.serialize(() => {
            db.run(`CREATE TABLE IF NOT EXISTS gallery (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                src TEXT NOT NULL,
                alt TEXT,
                category TEXT DEFAULT 'Photography'
            )`);

            // Migrate old DB to include category
            db.run(`ALTER TABLE gallery ADD COLUMN category TEXT DEFAULT 'Photography'`, (err) => {
                // Ignore error if column already exists
            });
            
            db.run(`CREATE TABLE IF NOT EXISTS bookings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT NOT NULL,
                event_class TEXT,
                event_date TEXT,
                location TEXT,
                notes TEXT,
                package TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            db.run(`CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            )`);

            // Initialize default settings if empty
            db.get("SELECT COUNT(*) as count FROM settings", (err, row) => {
                if (row && row.count === 0) {
                    const stmt = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)");
                    stmt.run('price_basic', '₹15,000');
                    stmt.run('tagline_basic', 'Ideal for short events & quick portraits.');
                    stmt.run('features_basic', '2 Hours Coverage\n1 Photographer\n100 Edited Photos\nOnline Gallery\nBasic Color Editing');
                    
                    stmt.run('price_standard', '₹30,000');
                    stmt.run('tagline_standard', 'Perfect for half-day events and ceremonies.');
                    stmt.run('features_standard', '5 Hours Coverage\n1 Photographer + 1 Assistant\n250 Edited Photos\nOnline Gallery\nAdvanced Color Editing\n1 Highlight Video');
                    
                    stmt.run('price_premium', '₹50,000');
                    stmt.run('tagline_premium', 'Comprehensive full-day coverage and cinematic video.');
                    stmt.run('features_premium', 'Full-Day Coverage\n2 Photographers\n500+ Edited Photos\nPremium Album\nCinematic Editing\nHighlight + Cinematic Video');
                    stmt.finalize();
                }
            });

            // Migrate data from gallery-data.json if gallery table is empty
            db.get("SELECT COUNT(*) as count FROM gallery", (err, row) => {
                if (row && row.count === 0) {
                    const dataPath = path.join(__dirname, 'gallery-data.json');
                    if (fs.existsSync(dataPath)) {
                        try {
                            const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
                            const stmt = db.prepare("INSERT INTO gallery (id, src, alt) VALUES (?, ?, ?)");
                            data.forEach(item => stmt.run(item.id, item.src, item.alt));
                            stmt.finalize();
                            console.log("Migrated data from JSON to SQLite.");
                        } catch (e) {
                            console.error("Failed to migrate data:", e);
                        }
                    }
                }
            });
        });
    }
});

// Custom Auth Middleware
const authMiddleware = (req, res, next) => {
    const pwd = req.headers['x-admin-password'];
    if (pwd === ADMIN_PASSWORD) {
        next();
    } else {
        res.status(401).json({ error: 'Not allowed.' });
    }
};

// Set up Multer for handling file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, 'Image')); 
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload = multer({ storage: storage });

app.use(express.json());
app.use(express.static(__dirname));

// Clean URL routes
app.get('/gallery', (req, res) => res.sendFile(path.join(__dirname, 'gallery.html')));
app.get('/booking', (req, res) => res.sendFile(path.join(__dirname, 'booking.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

// Login Endpoint
app.post('/api/login', (req, res) => {
    if (req.body.password === ADMIN_PASSWORD) {
        res.json({ message: 'Success' });
    } else {
        res.status(401).json({ error: 'Not allowed.' });
    }
});

// Get Settings (Prices)
app.get('/api/settings', (req, res) => {
    db.all("SELECT * FROM settings", [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        const settings = {};
        rows.forEach(row => settings[row.key] = row.value);
        res.json(settings);
    });
});

// Update Settings (Prices and Features) - Protected
app.post('/api/settings', authMiddleware, (req, res) => {
    const fields = [
        'price_basic', 'price_standard', 'price_premium',
        'tagline_basic', 'tagline_standard', 'tagline_premium',
        'features_basic', 'features_standard', 'features_premium'
    ];
    
    db.serialize(() => {
        const stmt = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
        fields.forEach(field => {
            if (req.body[field] !== undefined) {
                stmt.run(field, req.body[field]);
            }
        });
        stmt.finalize((err) => {
            if (err) return res.status(500).json({ error: 'Failed to update settings.' });
            res.json({ message: 'Settings updated successfully' });
        });
    });
});

// API Endpoint: Get all gallery images
app.get('/api/gallery', (req, res) => {
    db.all("SELECT * FROM gallery ORDER BY id ASC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json(rows);
    });
});

// API Endpoint: Upload new images (Protected)
app.post('/api/upload', authMiddleware, upload.array('photo', 20), (req, res) => {
    if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No files uploaded.' });

    const altText = req.body.altText || 'Studio Photography';
    const category = req.body.category || 'Photography';
    const entries = [];
    
    db.serialize(() => {
        const stmt = db.prepare("INSERT INTO gallery (src, alt, category) VALUES (?, ?, ?)");
        req.files.forEach(file => {
            const imagePath = `Image/${file.filename}`;
            stmt.run([imagePath, altText, category], function(err) {
                if (!err) entries.push({ id: this.lastID, src: imagePath, alt: altText, category: category });
            });
        });
        stmt.finalize((err) => {
            if (err) return res.status(500).json({ error: 'Failed to save to database.' });
            res.json({ message: 'Success', entries });
        });
    });
});

// API Endpoint: Delete image (Protected)
app.delete('/api/gallery/:id', authMiddleware, (req, res) => {
    const id = req.params.id;
    // First get the image path
    db.get("SELECT src FROM gallery WHERE id = ?", [id], (err, row) => {
        if (err || !row) {
            return res.status(404).json({ error: 'Image not found.' });
        }
        
        const imagePath = path.join(__dirname, row.src);
        
        // Delete from DB
        db.run("DELETE FROM gallery WHERE id = ?", [id], (err) => {
            if (err) return res.status(500).json({ error: 'Failed to delete from database.' });
            
            // Delete physical file (ignoring errors if file doesn't exist)
            fs.unlink(imagePath, (unlinkErr) => {
                if (unlinkErr) console.error("Could not delete physical file:", unlinkErr);
            });
            
            res.json({ message: 'Deleted successfully' });
        });
    });
});

// API Endpoint: Submit a booking
app.post('/api/book', (req, res) => {
    const { name, email, phone, eventClass, eventDate, location, notes, package: pkg } = req.body;
    
    if (!name || !email || !phone) {
        return res.status(400).json({ error: 'Name, email, and phone are required.' });
    }

    const stmt = "INSERT INTO bookings (name, email, phone, event_class, event_date, location, notes, package) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    db.run(stmt, [name, email, phone, eventClass, eventDate, location, notes, pkg], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to save booking.' });
        res.json({ message: 'Booking successful', id: this.lastID });
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
