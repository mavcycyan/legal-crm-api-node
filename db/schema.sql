-- Same tables and columns as the original Laravel migrations.
-- Array-like columns (worker, what_done, clients, advocates, deadlines, payments) are stored as JSON text.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    email_verified_at TEXT,
    password TEXT NOT NULL,
    birthday TEXT,
    address TEXT,
    phone TEXT,
    certificate_num TEXT,
    certificate_place TEXT,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    inactive INTEGER NOT NULL DEFAULT 0,
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    where_knows TEXT,
    birthday TEXT,
    address TEXT,
    phone TEXT,
    worker TEXT,
    review TEXT,
    inactive INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS client_works (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visit_date TEXT NOT NULL,
    visit_date_end TEXT,
    visit_purpose TEXT NOT NULL,
    what_done TEXT,
    result TEXT,
    worker TEXT,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    inactive INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    edrpou TEXT,
    contract_date TEXT,
    responsible_person_id INTEGER REFERENCES users(id),
    contact_person_name TEXT,
    contact_person_phone TEXT,
    director_person_name TEXT,
    director_person_phone TEXT,
    accountant_person_name TEXT,
    accountant_person_phone TEXT,
    legal_address TEXT,
    actual_address TEXT,
    holder TEXT,
    info TEXT,
    inactive INTEGER NOT NULL DEFAULT 0,
    stop_reason TEXT,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS subscriber_works (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    date_end TEXT,
    name TEXT,
    what_done TEXT,
    result TEXT,
    worker TEXT,
    subscriber_id INTEGER NOT NULL REFERENCES subscribers(id),
    inactive INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS advocate_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    slug TEXT NOT NULL,
    parent_id INTEGER REFERENCES advocate_categories(id) ON DELETE CASCADE,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS advocate_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visit_date TEXT NOT NULL,
    visit_date_end TEXT,
    advocates TEXT,
    clients TEXT,
    proc_num TEXT,
    plot TEXT,
    result TEXT,
    plot_big TEXT,
    advocate_category_id INTEGER REFERENCES advocate_categories(id) ON DELETE SET NULL,
    advocate_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
    inactive INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS advocate_works (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    date_end TEXT,
    name TEXT,
    what_done TEXT,
    result TEXT,
    worker TEXT,
    advocate_case_id INTEGER NOT NULL REFERENCES advocate_cases(id),
    inactive INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);

-- Finance: a "price" (fee) belongs to a parent entity and has many payments

CREATE TABLE IF NOT EXISTS fin_client_work_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, date_end TEXT, price NUMERIC, price_cur TEXT, status TEXT, info TEXT,
    client_work_id INTEGER NOT NULL REFERENCES client_works(id),
    created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS fin_client_work_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, amount NUMERIC, amount_currency TEXT,
    fin_client_work_price_id INTEGER NOT NULL REFERENCES fin_client_work_prices(id),
    created_at TEXT, updated_at TEXT
);

CREATE TABLE IF NOT EXISTS fin_subscriber_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, date_end TEXT, price NUMERIC, price_cur TEXT, status TEXT, info TEXT,
    subscriber_id INTEGER NOT NULL REFERENCES subscribers(id),
    created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS fin_subscriber_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, amount NUMERIC, amount_currency TEXT,
    fin_subscriber_price_id INTEGER NOT NULL REFERENCES fin_subscriber_prices(id),
    created_at TEXT, updated_at TEXT
);

CREATE TABLE IF NOT EXISTS fin_subscr_work_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, date_end TEXT, price NUMERIC, price_cur TEXT, status TEXT, info TEXT,
    subscriber_work_id INTEGER NOT NULL REFERENCES subscriber_works(id),
    created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS fin_subscr_work_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, amount NUMERIC, amount_currency TEXT,
    fin_subscr_work_price_id INTEGER NOT NULL REFERENCES fin_subscr_work_prices(id),
    created_at TEXT, updated_at TEXT
);

CREATE TABLE IF NOT EXISTS fin_advocate_case_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, date_end TEXT, price NUMERIC, price_cur TEXT, name TEXT, deadlines TEXT, status TEXT, info TEXT,
    advocate_case_id INTEGER NOT NULL REFERENCES advocate_cases(id),
    created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS fin_advocate_case_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT, amount NUMERIC, amount_currency TEXT,
    fin_advocate_case_price_id INTEGER NOT NULL REFERENCES fin_advocate_case_prices(id),
    created_at TEXT, updated_at TEXT
);

-- Files attached to works

CREATE TABLE IF NOT EXISTS files_client_works (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL, file_path TEXT NOT NULL,
    client_work_id INTEGER NOT NULL REFERENCES client_works(id) ON DELETE CASCADE,
    created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS files_subscriber_works (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL, file_path TEXT NOT NULL,
    subscriber_work_id INTEGER NOT NULL REFERENCES subscriber_works(id) ON DELETE CASCADE,
    created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS files_advocate_works (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL, file_path TEXT NOT NULL,
    advocate_work_id INTEGER NOT NULL REFERENCES advocate_works(id) ON DELETE CASCADE,
    created_at TEXT, updated_at TEXT
);

-- Monthly subscriber balance

CREATE TABLE IF NOT EXISTS subscr_calculations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subscriber_id INTEGER NOT NULL REFERENCES subscribers(id),
    chalk NUMERIC,
    payments TEXT,
    date TEXT,
    created_at TEXT,
    updated_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_client_works_client ON client_works(client_id);
CREATE INDEX IF NOT EXISTS idx_subscriber_works_subscriber ON subscriber_works(subscriber_id);
CREATE INDEX IF NOT EXISTS idx_advocate_cases_advocate ON advocate_cases(advocate_id, advocate_category_id);
CREATE INDEX IF NOT EXISTS idx_advocate_works_case ON advocate_works(advocate_case_id);
CREATE INDEX IF NOT EXISTS idx_subscr_calculations ON subscr_calculations(subscriber_id, date);
