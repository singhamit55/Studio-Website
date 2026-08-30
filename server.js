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
                status TEXT DEFAULT 'Pending',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`);

            // Migrate old DB to include status
            db.run(`ALTER TABLE bookings ADD COLUMN status TEXT DEFAULT 'Pending'`, (err) => {
                // Ignore error if column already exists
            });
            
            db.run(`CREATE TABLE IF NOT EXISTS feedbacks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT,
                rating TEXT,
                feedback_text TEXT,
                improvement TEXT,
                follow_up TEXT,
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
                    
                    stmt.run('admin_password', 'admin');
                    stmt.run('admin_phone', '9807154274'); // Default owner phone number
                    stmt.finalize();
                } else {
                    // Ensure admin_password and admin_phone exist for older DBs
                    db.get("SELECT value FROM settings WHERE key = 'admin_password'", (err, row) => {
                        if (!row) db.run("INSERT INTO settings (key, value) VALUES ('admin_password', 'admin')");
                    });
                    db.get("SELECT value FROM settings WHERE key = 'admin_phone'", (err, row) => {
                        if (!row) db.run("INSERT INTO settings (key, value) VALUES ('admin_phone', '9807154274')");
                    });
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
    
    db.get("SELECT value FROM settings WHERE key = 'admin_password'", (err, row) => {
        const storedPassword = row ? row.value : 'admin'; // fallback just in case
        if (pwd === storedPassword) {
            next();
        } else {
            res.status(401).json({ error: 'Not allowed.' });
        }
    });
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

const fileFilter = (req, file, cb) => {
    // Only allow specific image types
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only JPG, PNG, WEBP, and GIF are allowed.'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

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
        
        // Ensure path traversal is impossible by strictly checking the absolute path
        const imageDir = path.resolve(__dirname, 'Image');
        const imagePath = path.resolve(__dirname, row.src);
        
        if (!imagePath.startsWith(imageDir)) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        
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

// API Endpoint: Get all bookings (Protected)
app.get('/api/bookings', authMiddleware, (req, res) => {
    db.all("SELECT * FROM bookings ORDER BY created_at DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json(rows);
    });
});

// API Endpoint: Submit a booking
app.post('/api/book', (req, res) => {
    const { name, email, phone, eventClass, eventDate, location, notes, package: pkg } = req.body;
    
    if (!name || !email || !phone) {
        return res.status(400).json({ error: 'Name, email, and phone are required.' });
    }

    const stmt = "INSERT INTO bookings (name, email, phone, event_class, event_date, location, notes, package, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')";
    db.run(stmt, [name, email, phone, eventClass, eventDate, location, notes, pkg], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to save booking.' });
        res.json({ message: 'Booking successful', id: this.lastID });
    });
});

// API Endpoint: Update booking status (Protected)
app.put('/api/bookings/:id/status', authMiddleware, (req, res) => {
    const { status } = req.body;
    db.run("UPDATE bookings SET status = ? WHERE id = ?", [status, req.params.id], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to update status' });
        res.json({ success: true });
    });
});

// API Endpoint: Delete booking (Protected)
app.delete('/api/bookings/:id', authMiddleware, (req, res) => {
    db.run("DELETE FROM bookings WHERE id = ?", [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to delete booking' });
        res.json({ success: true });
    });
});

// API Endpoint: Submit Feedback
app.post('/api/feedback', (req, res) => {
    const { name, email, subject, rating, feedbackText, improvement, followUp } = req.body;
    
    if (!name || !email || !feedbackText) {
        return res.status(400).json({ error: 'Name, email, and feedback are required.' });
    }

    const stmt = "INSERT INTO feedbacks (name, email, subject, rating, feedback_text, improvement, follow_up) VALUES (?, ?, ?, ?, ?, ?, ?)";
    db.run(stmt, [name, email, subject, rating, feedbackText, improvement, followUp], function(err) {
        if (err) return res.status(500).json({ error: 'Failed to save feedback.' });
        res.json({ message: 'Feedback submitted successfully', id: this.lastID });
    });
});

// API Endpoint: Get Recent Feedbacks
app.get('/api/feedbacks', (req, res) => {
    db.all("SELECT name, rating, feedback_text, created_at FROM feedbacks ORDER BY created_at DESC LIMIT 10", [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Failed to fetch feedbacks.' });
        res.json(rows);
    });
});

// --- OTP Mock Flow ---
const otpCache = {}; // Simple in-memory cache { phone: otp }

app.post('/api/auth/send-otp', (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required.' });
    
    // Check if phone matches admin_phone in DB
    db.get("SELECT value FROM settings WHERE key = 'admin_phone'", (err, row) => {
        const adminPhone = row ? row.value : '9807154274';
        
        if (phone !== adminPhone) {
            return res.status(401).json({ error: 'This mobile number is not registered as the owner.' });
        }
        
        // Generate a 4 digit mock OTP
        const otp = Math.floor(1000 + Math.random() * 9000).toString();
        otpCache[phone] = otp;
        
        // Simulate sending OTP
        console.log(`[MOCK SMS] Sent OTP ${otp} to phone ${phone}`);
        res.json({ message: 'OTP sent successfully', mockOtp: otp });
    });
});

app.post('/api/auth/verify-otp', (req, res) => {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP are required.' });
    
    if (otpCache[phone] === otp) {
        res.json({ message: 'OTP verified successfully' });
    } else {
        res.status(400).json({ error: 'Invalid or expired OTP.' });
    }
});

app.post('/api/auth/reset-password', (req, res) => {
    const { phone, otp, newPassword } = req.body;
    if (!phone || !otp || !newPassword) return res.status(400).json({ error: 'Missing required fields.' });
    
    if (otpCache[phone] === otp) {
        // Update password in DB
        db.run("UPDATE settings SET value = ? WHERE key = 'admin_password'", [newPassword], function(err) {
            if (err) return res.status(500).json({ error: 'Failed to update password.' });
            
            delete otpCache[phone]; // Clear OTP
            res.json({ message: 'Password reset successfully' });
        });
    } else {
        res.status(400).json({ error: 'Invalid OTP.' });
    }
});
// ---------------------

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
