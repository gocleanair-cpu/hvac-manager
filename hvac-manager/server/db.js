import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import dotenv from "dotenv";
dotenv.config();

const DATA_DIR = path.join(process.cwd(), "server", "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, "hvac.db");
const db = new Database(DB_PATH);

const migrations = fs.readFileSync(path.join(process.cwd(), "server", "migrations.sql"), "utf8");
db.exec(migrations);

export default {
  run: (sql, params=[]) => db.prepare(sql).run(...params),
  get: (sql, params=[]) => db.prepare(sql).get(...params),
  all: (sql, params=[]) => db.prepare(sql).all(...params)
};
