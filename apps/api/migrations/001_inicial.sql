CREATE TABLE users (id uuid PRIMARY KEY, phone text NOT NULL UNIQUE, name text, roles jsonb NOT NULL, created_at timestamptz NOT NULL, deleted_at timestamptz);
CREATE TABLE otps (id text PRIMARY KEY, code_hash text NOT NULL, expires_at timestamptz NOT NULL, attempts int NOT NULL, last_sent_at timestamptz NOT NULL, sent_count int NOT NULL, first_sent_at timestamptz NOT NULL);
CREATE TABLE sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users, device text NOT NULL, access_hash text NOT NULL UNIQUE, access_expires_at timestamptz NOT NULL,
  refresh_hash text NOT NULL UNIQUE, prev_refresh_hash text, rotation_seen boolean NOT NULL, refresh_expires_at timestamptz NOT NULL, lock_hash text, revoked_at timestamptz, created_at timestamptz NOT NULL);
CREATE INDEX ON sessions (user_id);
CREATE INDEX ON sessions (prev_refresh_hash);
CREATE TABLE appraisers (id uuid PRIMARY KEY REFERENCES users, status text NOT NULL CHECK (status IN ('pendente','aprovado','recusado')), name text NOT NULL, experience text NOT NULL, specialty text NOT NULL,
  area text NOT NULL, reach text NOT NULL, availability jsonb NOT NULL, equipment jsonb NOT NULL, pix_key text NOT NULL, pix_changed_at timestamptz, doc_file_ids jsonb NOT NULL, review_note text, created_at timestamptz NOT NULL, decided_at timestamptz);
CREATE TABLE orders (id uuid PRIMARY KEY, code text NOT NULL UNIQUE, buyer_id uuid NOT NULL REFERENCES users, appraiser_id uuid REFERENCES appraisers,
  status text NOT NULL CHECK (status IN ('criado','recusado','autorizado','pago','aceito','em_inspecao','em_revisao','entregue','contestado','repassado','estornado','cancelado')),
  model text NOT NULL, year int NOT NULL, km int NOT NULL, asking_cents bigint, plate text, ad_url text, district text NOT NULL, visit_date text NOT NULL, period text NOT NULL CHECK (period IN ('manha','tarde')),
  history boolean NOT NULL, price_cents bigint NOT NULL CHECK (price_cents > 0), payout_cents bigint NOT NULL CHECK (payout_cents BETWEEN 0 AND price_cents), seller_token text NOT NULL UNIQUE, seller_name text, seller_phone text, address text,
  created_at timestamptz NOT NULL, authorized_at timestamptz, paid_at timestamptz, accepted_at timestamptz, started_at timestamptz, submitted_at timestamptz, delivered_at timestamptz, release_at timestamptz, closed_at timestamptz, close_reason text,
  CHECK (appraiser_id IS NULL OR appraiser_id <> buyer_id));
CREATE INDEX ON orders (buyer_id);
CREATE INDEX ON orders (appraiser_id);
CREATE INDEX ON orders (status, visit_date);
CREATE TABLE payments (id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders, method text NOT NULL, amount_cents bigint NOT NULL, status text NOT NULL CHECK (status IN ('pendente','confirmado','recusado','estornado')),
  provider_ref text NOT NULL UNIQUE, pix_code text, checkout_url text, created_at timestamptz NOT NULL, confirmed_at timestamptz);
CREATE UNIQUE INDEX um_pagamento_confirmado ON payments (order_id) WHERE status = 'confirmado';
CREATE INDEX ON payments (order_id);
CREATE TABLE ledger (id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders, txn_id uuid NOT NULL, account text NOT NULL, amount_cents bigint NOT NULL, description text NOT NULL, created_at timestamptz NOT NULL);
CREATE INDEX ON ledger (order_id);
CREATE TABLE items (id text PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders, group_key text NOT NULL, status text NOT NULL CHECK (status IN ('ok','warn','crit','nv')), note text NOT NULL, updated_at timestamptz NOT NULL);
CREATE INDEX ON items (order_id);
CREATE TABLE files (id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES users, order_id uuid REFERENCES orders, kind text NOT NULL, group_key text, sha256 text NOT NULL, mime text NOT NULL, size int NOT NULL, taken_at timestamptz NOT NULL, lat double precision, lng double precision, created_at timestamptz NOT NULL);
CREATE INDEX ON files (order_id);
CREATE INDEX ON files (owner_id);
CREATE TABLE reports (id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES orders, version int NOT NULL, status text NOT NULL CHECK (status IN ('enviado','devolvido','validado')), verdict text NOT NULL, summary text NOT NULL,
  repair_min_cents bigint NOT NULL, repair_max_cents bigint NOT NULL, next_steps text NOT NULL, items jsonb NOT NULL, content_hash text NOT NULL, verify_code text NOT NULL UNIQUE, history_text text, review_note text, reviewed_by uuid REFERENCES users,
  submitted_at timestamptz NOT NULL, reviewed_at timestamptz, UNIQUE (order_id, version));
CREATE TABLE disputes (id uuid PRIMARY KEY, order_id uuid NOT NULL UNIQUE REFERENCES orders, reason text NOT NULL, status text NOT NULL, resolution text, created_at timestamptz NOT NULL, resolved_at timestamptz);
CREATE TABLE feedbacks (id uuid PRIMARY KEY REFERENCES orders, understood text NOT NULL, decision text NOT NULL, again text NOT NULL, price text NOT NULL, created_at timestamptz NOT NULL);
CREATE TABLE notifications (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users, title text NOT NULL, body text NOT NULL, order_id uuid REFERENCES orders, read_at timestamptz, created_at timestamptz NOT NULL);
CREATE INDEX ON notifications (user_id, created_at DESC);
CREATE TABLE outbox (id uuid PRIMARY KEY, topic text NOT NULL, payload jsonb NOT NULL, created_at timestamptz NOT NULL, processed_at timestamptz, attempts int NOT NULL, last_error text);
CREATE INDEX fila_pendente ON outbox (created_at) WHERE processed_at IS NULL;
CREATE TABLE audit (id uuid PRIMARY KEY, actor_id uuid, action text NOT NULL, entity_id text NOT NULL, data jsonb NOT NULL, created_at timestamptz NOT NULL);
CREATE INDEX ON audit (entity_id);
CREATE TABLE waitlist (id uuid PRIMARY KEY, phone text NOT NULL UNIQUE, city text NOT NULL, created_at timestamptz NOT NULL);

-- O banco também impede mudar o que não pode mudar, mesmo que o código tenha uma falha.
CREATE FUNCTION somente_inclusao() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'A tabela % aceita somente inclusão', TG_TABLE_NAME; END $$;
CREATE TRIGGER ledger_fixo BEFORE UPDATE OR DELETE ON ledger FOR EACH ROW EXECUTE FUNCTION somente_inclusao();
CREATE TRIGGER audit_fixo BEFORE UPDATE OR DELETE ON audit FOR EACH ROW EXECUTE FUNCTION somente_inclusao();
CREATE FUNCTION laudo_imutavel() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF TG_OP = 'DELETE' OR OLD.status <> 'enviado' OR (OLD.order_id, OLD.version, OLD.verdict, OLD.summary, OLD.repair_min_cents, OLD.repair_max_cents, OLD.next_steps, OLD.items, OLD.content_hash, OLD.verify_code)
     IS DISTINCT FROM (NEW.order_id, NEW.version, NEW.verdict, NEW.summary, NEW.repair_min_cents, NEW.repair_max_cents, NEW.next_steps, NEW.items, NEW.content_hash, NEW.verify_code)
  THEN RAISE EXCEPTION 'Laudo enviado não pode ser alterado'; END IF; RETURN NEW; END $$;
CREATE TRIGGER reports_imutavel BEFORE UPDATE OR DELETE ON reports FOR EACH ROW EXECUTE FUNCTION laudo_imutavel();
CREATE FUNCTION lancamento_fecha() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF (SELECT sum(amount_cents) FROM ledger WHERE txn_id = NEW.txn_id) <> 0 THEN RAISE EXCEPTION 'Lançamento % não fecha', NEW.txn_id; END IF; RETURN NULL; END $$;
CREATE CONSTRAINT TRIGGER ledger_fecha AFTER INSERT ON ledger DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION lancamento_fecha();
