PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS job_orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  title TEXT,
  description TEXT,
  status TEXT DEFAULT 'open',
  scheduled_date TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quotations (
  id TEXT PRIMARY KEY,
  job_order_id TEXT,
  total REAL DEFAULT 0,
  items TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(job_order_id) REFERENCES job_orders(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS billings (
  id TEXT PRIMARY KEY,
  quotation_id TEXT,
  amount REAL,
  paid INTEGER DEFAULT 0,
  issued_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(quotation_id) REFERENCES quotations(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY,
  company_name TEXT,
  logo_url TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  website TEXT,
  theme TEXT DEFAULT 'light'
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE,
  password TEXT,
  role TEXT CHECK(role IN ('admin','staff')) NOT NULL DEFAULT 'staff',
  must_change_password INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS income (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT,
  description TEXT,
  amount REAL,
  date TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(customer_id) REFERENCES customers(id)
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT,
  description TEXT,
  amount REAL,
  date TEXT DEFAULT (datetime('now'))
);
