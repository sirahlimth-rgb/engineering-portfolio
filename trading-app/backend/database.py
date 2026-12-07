import sqlite3
import json
from datetime import datetime

DB_NAME = "simulations.db"


def get_connection():
    return sqlite3.connect(DB_NAME)


def create_table():
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS simulations (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol          TEXT    NOT NULL,
            strategy        TEXT    NOT NULL,
            initial_capital REAL    NOT NULL,
            final_value     REAL    NOT NULL,
            profit_loss     REAL    NOT NULL,
            return_percent  REAL    NOT NULL,
            created_at      TEXT    NOT NULL,
            total_days      INTEGER DEFAULT 0,
            buy_count       INTEGER DEFAULT 0,
            sell_count      INTEGER DEFAULT 0,
            hold_count      INTEGER DEFAULT 0,
            transactions    TEXT    DEFAULT '[]',
            user_id         INTEGER DEFAULT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            username     TEXT    UNIQUE NOT NULL,
            password_hash TEXT   NOT NULL,
            created_at   TEXT    NOT NULL
        )
    """)

    # Migrate existing databases that are missing the new columns
    existing = {row[1] for row in cursor.execute("PRAGMA table_info(simulations)")}
    for col, defn in [
        ("total_days",   "INTEGER DEFAULT 0"),
        ("buy_count",    "INTEGER DEFAULT 0"),
        ("sell_count",   "INTEGER DEFAULT 0"),
        ("hold_count",   "INTEGER DEFAULT 0"),
        ("transactions", "TEXT DEFAULT '[]'"),
        ("user_id",      "INTEGER DEFAULT NULL"),
    ]:
        if col not in existing:
            cursor.execute(f"ALTER TABLE simulations ADD COLUMN {col} {defn}")

    conn.commit()
    conn.close()


# ─── User auth ────────────────────────────────────────────────────────────────

def register_user(username: str, password: str):
    from werkzeug.security import generate_password_hash
    conn   = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
            (username, generate_password_hash(password),
             datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
        )
        conn.commit()
        uid = cursor.lastrowid
        return {"id": uid, "username": username}
    except sqlite3.IntegrityError:
        return None
    finally:
        conn.close()


def login_user(username: str, password: str):
    from werkzeug.security import check_password_hash
    conn = get_connection()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
    user = cursor.fetchone()
    conn.close()
    if user and check_password_hash(user["password_hash"], password):
        return {"id": user["id"], "username": user["username"]}
    return None


# ─── Simulations ─────────────────────────────────────────────────────────────

def save_simulation(result, user_id=None):
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO simulations (
            symbol, strategy, initial_capital, final_value,
            profit_loss, return_percent, created_at,
            total_days, buy_count, sell_count, hold_count, transactions, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        result["symbol"],
        result["strategy"],
        result["initial_capital"],
        result["final_value"],
        result["profit_loss"],
        result["return_percent"],
        datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        result.get("total_days",  0),
        result.get("buy_count",   0),
        result.get("sell_count",  0),
        result.get("hold_count",  0),
        json.dumps(result.get("transactions", [])),
        user_id,
    ))

    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return new_id


def get_all_simulations(user_id=None):
    conn = get_connection()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    if user_id:
        cursor.execute(
            "SELECT * FROM simulations WHERE user_id = ? ORDER BY id DESC", (user_id,)
        )
    else:
        cursor.execute("SELECT * FROM simulations ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()

    result = []
    for row in rows:
        d = dict(row)
        try:
            d["transactions"] = json.loads(d.get("transactions") or "[]")
        except Exception:
            d["transactions"] = []
        result.append(d)
    return result


def delete_simulation(simulation_id):
    conn   = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM simulations WHERE id = ?", (simulation_id,))
    conn.commit()
    conn.close()