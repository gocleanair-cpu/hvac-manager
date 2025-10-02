import express from "express";
import path from "path";
import fs from "fs";
import cors from "cors";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import { fileURLToPath } from "url";
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import db from "./db.js";
import multer from "multer";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import nodemailer from "nodemailer";
import cron from "node-cron";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

const uploadsDir = path.join(__dirname, "uploads");
const reportsDir = path.join(process.cwd(), "reports");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

const upload = multer({ dest: uploadsDir });

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "change_this_secret";
const EMAIL_USER = process.env.EMAIL_USER || "";
const EMAIL_PASS = process.env.EMAIL_PASS || "";
const ACCOUNTANT_EMAIL = process.env.ACCOUNTANT_EMAIL || "";
const SMTP_HOST = process.env.SMTP_HOST || "";
const SMTP_PORT = process.env.SMTP_PORT || "";
const APP_URL = process.env.APP_URL || "";

const transporter = nodemailer.createTransport(process.env.SMTP_HOST ? {
  host: SMTP_HOST,
  port: Number(SMTP_PORT || 587),
  secure: false,
  auth: { user: EMAIL_USER, pass: EMAIL_PASS }
} : {
  service: "gmail",
  auth: { user: EMAIL_USER, pass: EMAIL_PASS }
});

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "10mb" }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use("/uploads", express.static(uploadsDir));

// auth middleware
function auth(role) {
  return (req, res, next) => {
    const h = req.headers["authorization"];
    if (!h) return res.status(401).json({ error: "No token" });
    const token = h.split(" ")[1];
    jwt.verify(token, JWT_SECRET, (err, payload) => {
      if (err) return res.status(401).json({ error: "Invalid token" });
      if (role && payload.role !== role) return res.status(403).json({ error: "Forbidden" });
      req.user = payload;
      next();
    });
  };
}

// Basic customer endpoints
app.post("/api/customers", auth(), (req, res) => {
  const { name, phone, email, address, notes } = req.body;
  if (!name) return res.status(400).json({ error: "Missing name" });
  const id = uuidv4();
  db.run("INSERT INTO customers (id,name,phone,email,address,notes) VALUES (?,?,?,?,?,?)", [id, name, phone, email, address, notes]);
  res.json({ id, name });
});
app.get("/api/customers", auth(), (req, res) => res.json(db.all("SELECT * FROM customers ORDER BY created_at DESC")));
app.get("/api/customers/:id", auth(), (req, res) => {
  const row = db.get("SELECT * FROM customers WHERE id = ?", [req.params.id]);
  if (!row) return res.status(404).json({ error: "Not found" });
  res.json(row);
});

// Job orders
app.post("/api/job-orders", auth(), (req, res) => {
  const { customer_id, title, description, scheduled_date } = req.body;
  const id = uuidv4();
  db.run("INSERT INTO job_orders (id,customer_id,title,description,scheduled_date) VALUES (?,?,?,?,?)", [id, customer_id, title, description, scheduled_date]);
  res.json({ id });
});
app.get("/api/job-orders", auth(), (req, res) => {
  const rows = db.all("SELECT jo.*, c.name as customer_name FROM job_orders jo LEFT JOIN customers c ON jo.customer_id = c.id ORDER BY jo.created_at DESC");
  res.json(rows);
});

// Quotations
app.post("/api/quotations", auth(), (req, res) => {
  const { job_order_id, items } = req.body;
  const id = uuidv4();
  const itemsJson = JSON.stringify(items || []);
  const total = (items || []).reduce((s,i) => s + (Number(i.qty || 0) * Number(i.price || 0)), 0);
  db.run("INSERT INTO quotations (id,job_order_id,total,items) VALUES (?,?,?,?)", [id, job_order_id, total, itemsJson]);
  res.json({ id, total });
});
app.get("/api/quotations", auth(), (req, res) => {
  const rows = db.all("SELECT q.*, jo.title as job_title, c.name as customer_name FROM quotations q LEFT JOIN job_orders jo ON q.job_order_id = jo.id LEFT JOIN customers c ON jo.customer_id = c.id ORDER BY q.created_at DESC");
  rows.forEach(r => { try { r.items = JSON.parse(r.items || "[]"); } catch(e) { r.items = []; } });
  res.json(rows);
});

// Billings
app.post("/api/billings", auth(), (req, res) => {
  const { quotation_id, amount } = req.body;
  const id = uuidv4();
  db.run("INSERT INTO billings (id,quotation_id,amount) VALUES (?,?,?)", [id, quotation_id, amount]);
  res.json({ id });
});
app.get("/api/billings", auth(), (req, res) => {
  const rows = db.all("SELECT b.*, q.total as quotation_total, jo.title as job_title, c.name as customer_name FROM billings b LEFT JOIN quotations q ON b.quotation_id = q.id LEFT JOIN job_orders jo ON q.job_order_id = jo.id LEFT JOIN customers c ON jo.customer_id = c.id ORDER BY b.issued_at DESC");
  res.json(rows);
});
app.put("/api/billings/:id/pay", auth(), (req, res) => {
  db.run("UPDATE billings SET paid = 1 WHERE id = ?", [req.params.id]);
  res.json({ ok: true });
});

// Settings
app.get("/api/settings", auth(), (req, res) => { const s = db.get("SELECT * FROM settings WHERE id = 1"); res.json(s || {}); });
app.post("/api/settings", auth("admin"), (req, res) => {
  const { company_name, logo_url, address, phone, email, website, theme } = req.body;
  db.run(`INSERT INTO settings (id, company_name, logo_url, address, phone, email, website, theme) VALUES (1,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET company_name=excluded.company_name, logo_url=excluded.logo_url, address=excluded.address, phone=excluded.phone, email=excluded.email, website=excluded.website, theme=excluded.theme`,
    [company_name, logo_url, address, phone, email, website, theme]
  );
  res.json({ success: true });
});
app.post("/api/upload-logo", auth("admin"), upload.single("logo"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file" });
  const filePath = `/uploads/${req.file.filename}`;
  db.run("INSERT INTO settings (id, logo_url) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET logo_url=excluded.logo_url", [filePath]);
  res.json({ logo_url: filePath });
});

// Accounting
app.get("/api/income", auth(), (req, res) => res.json(db.all("SELECT * FROM income ORDER BY date DESC")));
app.post("/api/income", auth(), (req, res) => {
  const { customer_id, description, amount } = req.body;
  db.run("INSERT INTO income (customer_id, description, amount) VALUES (?,?,?)", [customer_id, description, amount]);
  res.json({ ok: true });
});
app.get("/api/expenses", auth(), (req, res) => res.json(db.all("SELECT * FROM expenses ORDER BY date DESC")));
app.post("/api/expenses", auth("admin"), (req, res) => {
  const { category, description, amount } = req.body;
  db.run("INSERT INTO expenses (category, description, amount) VALUES (?,?,?)", [category, description, amount]);
  res.json({ ok: true });
});

// Dashboard
app.get("/api/dashboard", auth(), (req, res) => {
  const inc = db.get("SELECT SUM(amount) total FROM income") || { total: 0 };
  const exp = db.get("SELECT SUM(amount) total FROM expenses") || { total: 0 };
  const totalIncome = inc.total || 0;
  const totalExpenses = exp.total || 0;
  res.json({ income: totalIncome, expenses: totalExpenses, profit: totalIncome - totalExpenses });
});
app.get("/api/dashboard/monthly", auth(), (req, res) => {
  const income = db.all("SELECT strftime('%Y-%m', date) month, SUM(amount) income FROM income GROUP BY month");
  const expenses = db.all("SELECT strftime('%Y-%m', date) month, SUM(amount) expenses FROM expenses GROUP BY month");
  res.json({ income, expenses });
});

// Reports (excel/pdf)
function fetchData(table, start, end) { return db.all("SELECT * FROM " + table + " WHERE date BETWEEN ? AND ? ORDER BY date ASC", [start, end]); }
app.get("/api/reports/excel", auth("admin"), async (req, res) => {
  const { start, end } = req.query; if (!start || !end) return res.status(400).json({ error: "start,end required" });
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Accounting Report");
  sheet.columns = [{ header: "Date", key: "date", width: 15 }, { header: "Type", key: "type", width: 15 }, { header: "Amount", key: "amount", width: 15 }, { header: "Description", key: "description", width: 30 }];
  const inc = fetchData("income", start, end); inc.forEach(r => sheet.addRow({ date: r.date, type: "Income", amount: r.amount, description: r.description }));
  const exp = fetchData("expenses", start, end); exp.forEach(r => sheet.addRow({ date: r.date, type: "Expense", amount: r.amount, description: r.description }));
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", "attachment; filename=report.xlsx");
  await workbook.xlsx.write(res); res.end();
});
app.get("/api/reports/pdf", auth("admin"), (req, res) => {
  const { start, end } = req.query; if (!start || !end) return res.status(400).json({ error: "start,end required" });
  const doc = new PDFDocument(); res.setHeader("Content-Type", "application/pdf"); res.setHeader("Content-Disposition", "attachment; filename=report.pdf"); doc.pipe(res);
  doc.fontSize(18).text(`Accounting Report (${start} to ${end})`, { align: "center" }); doc.moveDown();
  const inc = fetchData("income", start, end); doc.fontSize(14).text("Income:"); inc.forEach(r => doc.fontSize(12).text(`${r.date} - ₱${r.amount} - ${r.description}`));
  doc.moveDown(); const exp = fetchData("expenses", start, end); doc.fontSize(14).text("Expenses:"); exp.forEach(r => doc.fontSize(12).text(`${r.date} - ₱${r.amount} - ${r.description}`)); doc.end();
});

// Monthly reports generation (cron) and emailing
async function generateMonthlyReport(year, month) {
  try {
    const ym = `${year}-${String(month).padStart(2,"0")}`;
    const income = db.all("SELECT * FROM income WHERE strftime('%Y-%m', date)=?",[ym]);
    const expenses = db.all("SELECT * FROM expenses WHERE strftime('%Y-%m', date)=?",[ym]);
    const excelPath = path.join(reportsDir, `report-${ym}.xlsx`);
    const pdfPath = path.join(reportsDir, `report-${ym}.pdf`);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Monthly Report");
    sheet.columns = [{ header: "Date", key: "date", width: 15 }, { header: "Type", key: "type", width: 15 }, { header: "Amount", key: "amount", width: 15 }, { header: "Description", key: "description", width: 30 }];
    income.forEach(r => sheet.addRow({ date: r.date, type: "Income", amount: r.amount, description: r.description }));
    expenses.forEach(r => sheet.addRow({ date: r.date, type: "Expense", amount: r.amount, description: r.description }));
    await workbook.xlsx.writeFile(excelPath);
    const doc = new PDFDocument(); doc.pipe(fs.createWriteStream(pdfPath)); doc.fontSize(18).text(`Accounting Report (${ym})`, { align: "center" }); doc.moveDown();
    doc.fontSize(14).text("Income:"); income.forEach(r => doc.fontSize(12).text(`${r.date} - ₱${r.amount} - ${r.description}`)); doc.moveDown();
    doc.fontSize(14).text("Expenses:"); expenses.forEach(r => doc.fontSize(12).text(`${r.date} - ₱${r.amount} - ${r.description}`)); doc.end();
    if (EMAIL_USER && EMAIL_PASS && ACCOUNTANT_EMAIL) {
      await transporter.sendMail({ from: `"HVAC System" <${EMAIL_USER}>`, to: ACCOUNTANT_EMAIL, subject: `Monthly Report - ${ym}`, text: `Please find attached the monthly report for ${ym}.`, attachments: [{ filename: `report-${ym}.xlsx`, path: excelPath }, { filename: `report-${ym}.pdf`, path: pdfPath }] });
      console.log(`Emailed ${ACCOUNTANT_EMAIL} for ${ym}`);
    }
  } catch (e) { console.error("Monthly report error", e); }
}
cron.schedule("10 0 1 * *", () => { const now = new Date(); const lastMonth = now.getMonth() === 0 ? 12 : now.getMonth(); const year = now.getMonth() === 0 ? now.getFullYear()-1 : now.getFullYear(); generateMonthlyReport(year, lastMonth); });

app.get("/api/reports/list", auth("admin"), (req, res) => res.json(fs.readdirSync(reportsDir)));
app.get("/api/reports/download/:file", auth("admin"), (req, res) => {
  const f = req.params.file; const p = path.join(reportsDir, f); if (!fs.existsSync(p)) return res.status(404).json({ error: "Not found" }); res.download(p);
});

// Auth & users
app.post("/api/register", async (req, res) => {
  const { username, password, role } = req.body; const hashed = await bcrypt.hash(password, 10); db.run("INSERT INTO users (username,password,role) VALUES (?,?,?)", [username, hashed, role]); res.json({ ok: true });
});
app.post("/api/login", (req, res) => {
  const { username, password } = req.body; const user = db.get("SELECT * FROM users WHERE username = ?", [username]); if (!user) return res.status(401).json({ error: "Invalid" });
  bcrypt.compare(password, user.password).then(valid => { if (!valid) return res.status(401).json({ error: "Invalid" }); if (user.must_change_password) return res.json({ forceChange: true, userId: user.id }); const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: "8h" }); res.json({ token, role: user.role }); });
});
app.put("/api/users/:id/self-password", auth(), async (req, res) => { if (+req.user.id !== +req.params.id) return res.status(403).json({ error: "Forbidden" }); const hashed = await bcrypt.hash(req.body.password, 10); db.run("UPDATE users SET password=?, must_change_password=0 WHERE id=?", [hashed, req.params.id]); res.json({ success: true }); });
app.get("/api/users", auth("admin"), (req, res) => res.json(db.all("SELECT id,username,role FROM users")));
app.post("/api/users", auth("admin"), async (req, res) => { const { username, password, role } = req.body; const hashed = await bcrypt.hash(password, 10); db.run("INSERT INTO users (username,password,role) VALUES (?,?,?)", [username, hashed, role]); res.json({ ok: true }); });
app.put("/api/users/:id", auth("admin"), (req, res) => { db.run("UPDATE users SET role=? WHERE id=?", [req.body.role, req.params.id]); res.json({ ok: true }); });
app.delete("/api/users/:id", auth("admin"), (req, res) => { db.run("DELETE FROM users WHERE id=?", [req.params.id]); res.json({ ok: true }); });
app.put("/api/users/:id/password", auth("admin"), async (req, res) => { const hashed = await bcrypt.hash(req.body.password, 10); db.run("UPDATE users SET password=?, must_change_password=1 WHERE id=?", [hashed, req.params.id]); res.json({ ok: true }); });

// Serve client build
const clientBuildPath = path.join(process.cwd(), "client", "build");
if (fs.existsSync(clientBuildPath)) {
  app.use(express.static(clientBuildPath));
  app.get("*", (req, res) => res.sendFile(path.join(clientBuildPath, "index.html")));
}

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
