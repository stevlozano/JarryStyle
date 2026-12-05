-- Analizador facial: solo agrega (no borra ni cambia nada existente)
ALTER TABLE settings ADD COLUMN IF NOT EXISTS face_retention_days integer NOT NULL DEFAULT 90;
CREATE TABLE IF NOT EXISTS face_analyses (
  id text PRIMARY KEY,
  client_id text REFERENCES users(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  barber_id text REFERENCES users(id) ON DELETE SET NULL,
  shape text NOT NULL,
  confirmed_shape text NOT NULL,
  confidence integer NOT NULL,
  scores jsonb NOT NULL,
  measures jsonb NOT NULL,
  traits jsonb NOT NULL,
  service_id text REFERENCES services(id) ON DELETE SET NULL,
  notes text,
  consent_name text NOT NULL,
  consent_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS face_analyses_time_idx ON face_analyses (created_at);
CREATE INDEX IF NOT EXISTS face_analyses_expires_idx ON face_analyses (expires_at);
ALTER TABLE face_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE face_analyses ADD COLUMN IF NOT EXISTS photo_key text;
ALTER TABLE face_analyses ADD COLUMN IF NOT EXISTS chosen_cut text;
