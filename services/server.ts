
// import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
// import Database from 'better-sqlite3';
import mysql from "mysql2/promise";
import nodemailer from 'nodemailer';
import cors from 'cors';
import express, { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

// import cors from "cors";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EMAIL_USER = 'awscloudevops00@gmail.com';
const EMAIL_PASS = 'mqfu xlgp ygjn oeia';


const db = await mysql.createConnection({
  host: "database-1.c83gumqe0pv8.us-east-1.rds.amazonaws.com",
  user: "admin",
  password: "shubhamdeshmukh",
  database: "interview_app",
});
// const db = new Database('database.db');

// Initialize database
await db.execute(`
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE,
    password VARCHAR(255)
  );
`);

await db.execute(`  
  CREATE TABLE IF NOT EXISTS results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userEmail VARCHAR(255),
    topic TEXT,
    feedback TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );`
);

async function startServer() {
  const app = express();
  const PORT = 3000;
  const SECRET_KEY: string = "karthikWasteFellow";

  app.use(express.json());
  app.use(cors());

// interface User {
//   id: number;
//   email: string;
//   password: string;
// }
//  const users: User[] = [];
// =======================
// ✅ SIGNUP API
// =======================
app.post("/signup", async (req: Request, res: Response) => {
  try {
    const { email, password }: { email: string; password: string } = req.body;

    // ✅ Check if user exists in DB
    const [existingRows]: any = await db.execute(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );

    if (existingRows.length > 0) {
      return res.status(400).json({ message: "User already exists" });
    }

    // ✅ Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // ✅ Insert into DB (store result in variable)
    const [result]: any = await db.execute(
      "INSERT INTO users (email, password) VALUES (?, ?)",
      [email, hashedPassword]
    );

    console.log("Insert Result:", result); // optional debug

    res.json({ message: "User created successfully" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Signup failed" });
  }
});


// =======================
// ✅ LOGIN API
// =======================
app.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password }: { email: string; password: string } = req.body;

    // 1. Find user
    // const user = users.find((u) => u.email === email);
    // if (!user) {
    //   return res.status(400).json({ message: "User not found" });
    // }

    const [rows]: any = await db.execute(
          "SELECT * FROM users WHERE email = ?",[email]
    );

if (rows.length === 0) {
  return res.status(400).json({ message: "User not found" });
}

const user = rows[0];

    // 2. Compare password
    const isMatch: boolean = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // 3. Generate token
    const token: string = jwt.sign(
      { userId: user.id, email: user.email },
      SECRET_KEY,
      { expiresIn: "1h" }
    );

    res.json({
      message: "Login successful",
      token,
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed" });
  }
});

  // Results & Email
  app.post('/api/results', async (req: any, res) => {
    const { topic, feedback, userEmail, userName } = req.body;

    try {
      // Store in DB
      const stmt = db.execute('INSERT INTO results (userEmail, topic, feedback) VALUES (?, ?, ?)',[userEmail, topic, feedback]);
      // stmt.run();

      // Send Email
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: EMAIL_USER,
          pass: EMAIL_PASS,
        },
      });

      const mailOptions = {
        from: `"AWS DevOps Master" <${EMAIL_USER}>`,
        to: userEmail, // Sending to the candidate
        subject: `Interview Assessment Report: ${topic}`,
        text: feedback,
        html: `
          <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1e293b; line-height: 1.6;">
            <div style="text-align: center; padding-bottom: 20px; border-bottom: 2px solid #38bdf8;">
              <h1 style="color: #0ea5e9; margin: 0; font-size: 24px; text-transform: uppercase; letter-spacing: 2px;">Interview Assessment Report</h1>
              <p style="color: #64748b; margin: 5px 0 0 0; font-size: 12px; font-weight: bold;">OFFICIAL EVALUATION OUTPUT</p>
            </div>
            
            <div style="padding: 30px 0;">
              <p style="font-size: 16px;">Hello <strong>${userName}</strong>,</p>
              <p>Thank you for completing the <strong>${topic}</strong> technical interview. Our neural evaluation engine has processed your session. Below is your detailed performance breakdown.</p>
              
              <div style="background-color: #f8fafc; border-radius: 12px; padding: 20px; margin: 20px 0; border: 1px solid #e2e8f0;">
                <pre style="white-space: pre-wrap; font-family: inherit; margin: 0; font-size: 14px; color: #334155;">${feedback}</pre>
              </div>
              
              <p style="font-size: 14px; color: #64748b; font-style: italic;">"Success is where preparation and opportunity meet."</p>
            </div>
            
            <div style="text-align: center; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 11px;">
              <p>© 2026 AWS DevOps Master Program. All rights reserved.</p>
              <p>This is an automated report generated by abinash kumar</p>
            </div>
          </div>
        `,
      };

      await transporter.sendMail(mailOptions);

      res.json({ message: 'Result saved and email sent' });
    } catch (error) {
      console.error('Error saving result or sending email:', error);
      res.status(500).json({ error: 'Failed to process result' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
