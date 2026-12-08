PRAGMA foreign_keys = ON;

CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('pix', 'dinheiro', 'cartao_debito', 'cartao_credito')),
  kind TEXT NOT NULL CHECK (kind IN ('integral', 'parcial', 'parcela')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  installment_number INTEGER,
  installments_total INTEGER,
  due_date TEXT,
  status TEXT NOT NULL CHECK (status IN ('pago', 'pendente', 'estornado')),
  paid_at TEXT,
  receipt_code TEXT NOT NULL UNIQUE,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_payments_order_id ON payments(order_id);
CREATE INDEX idx_payments_status_due ON payments(status, due_date);
CREATE INDEX idx_payments_paid_at ON payments(paid_at);
