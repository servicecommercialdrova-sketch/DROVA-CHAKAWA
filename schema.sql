-- يُنفَّذ تلقائيًا عند تشغيل الخادم
CREATE TABLE IF NOT EXISTS workers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL UNIQUE,
  stn VARCHAR(200), job VARCHAR(200), dept VARCHAR(200), phone VARCHAR(200),
  "at" BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  worker VARCHAR(200) NOT NULL, stn VARCHAR(200), dept VARCHAR(200),
  cat VARCHAR(200), sev VARCHAR(20), status VARCHAR(20) DEFAULT 'new',
  details TEXT, "at" BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS complaints_status_idx ON complaints (status);
CREATE INDEX IF NOT EXISTS complaints_at_idx ON complaints ("at");
