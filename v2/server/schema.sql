PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS orgs(
  id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id), email TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','editor','viewer')), password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), created_at TEXT NOT NULL,
  UNIQUE(org_id,email), UNIQUE(org_id,id)
) STRICT;
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS invites(
  token_hash TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id), email TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('editor','viewer')), expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS teams(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id), name TEXT NOT NULL, purpose TEXT NOT NULL,
  created_at TEXT NOT NULL, UNIQUE(org_id,id), UNIQUE(org_id,name)
) STRICT;
CREATE TABLE IF NOT EXISTS projects(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id), name TEXT NOT NULL, objective TEXT NOT NULL,
  team_id TEXT, created_at TEXT NOT NULL, UNIQUE(org_id,id), FOREIGN KEY(org_id,team_id) REFERENCES teams(org_id,id)
) STRICT;
CREATE TABLE IF NOT EXISTS tasks(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id), project_id TEXT NOT NULL, name TEXT NOT NULL,
  goal TEXT NOT NULL, owner_id TEXT, kind TEXT NOT NULL CHECK(kind IN ('routine','new')), unit TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('Not started','In progress','Blocked','Done')),
  stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 6), done REAL NOT NULL CHECK(done>=0), target REAL NOT NULL CHECK(target>0),
  missing TEXT NOT NULL, due TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(org_id,id), FOREIGN KEY(org_id,project_id) REFERENCES projects(org_id,id),
  FOREIGN KEY(org_id,owner_id) REFERENCES users(org_id,id)
) STRICT;
CREATE INDEX IF NOT EXISTS tasks_org ON tasks(org_id,project_id);
CREATE TABLE IF NOT EXISTS observations(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, task_id TEXT NOT NULL, actor_id TEXT NOT NULL,
  payload TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY(org_id,task_id) REFERENCES tasks(org_id,id), FOREIGN KEY(org_id,actor_id) REFERENCES users(org_id,id)
) STRICT;
CREATE INDEX IF NOT EXISTS observations_task ON observations(org_id,task_id);
CREATE TABLE IF NOT EXISTS evidence(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, task_id TEXT NOT NULL, actor_id TEXT NOT NULL, title TEXT NOT NULL,
  reference TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY(org_id,task_id) REFERENCES tasks(org_id,id), FOREIGN KEY(org_id,actor_id) REFERENCES users(org_id,id)
) STRICT;
CREATE TABLE IF NOT EXISTS decisions(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, task_id TEXT NOT NULL, actor_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK(decision IN ('hold','restructure','ready-for-review')), reason TEXT NOT NULL,
  task_version INTEGER NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY(org_id,task_id) REFERENCES tasks(org_id,id), FOREIGN KEY(org_id,actor_id) REFERENCES users(org_id,id)
) STRICT;
CREATE TABLE IF NOT EXISTS audit(
  org_id TEXT NOT NULL REFERENCES orgs(id), seq INTEGER NOT NULL, ts TEXT NOT NULL, actor TEXT NOT NULL,
  action TEXT NOT NULL, entity TEXT NOT NULL, payload TEXT NOT NULL, prev TEXT NOT NULL, hash TEXT NOT NULL,
  PRIMARY KEY(org_id,seq)
) STRICT;
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Audit append only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Audit append only'); END;
CREATE TRIGGER IF NOT EXISTS observation_no_update BEFORE UPDATE ON observations BEGIN SELECT RAISE(ABORT,'Observation append only'); END;
CREATE TRIGGER IF NOT EXISTS observation_no_delete BEFORE DELETE ON observations BEGIN SELECT RAISE(ABORT,'Observation append only'); END;
CREATE TRIGGER IF NOT EXISTS evidence_no_update BEFORE UPDATE ON evidence BEGIN SELECT RAISE(ABORT,'Evidence reference append only'); END;
CREATE TRIGGER IF NOT EXISTS evidence_no_delete BEFORE DELETE ON evidence BEGIN SELECT RAISE(ABORT,'Evidence reference append only'); END;
CREATE TRIGGER IF NOT EXISTS decisions_no_update BEFORE UPDATE ON decisions BEGIN SELECT RAISE(ABORT,'Review decision append only'); END;
CREATE TRIGGER IF NOT EXISTS decisions_no_delete BEFORE DELETE ON decisions BEGIN SELECT RAISE(ABORT,'Review decision append only'); END;

-- GUX work field: additive migration, no rewrite of existing teams or tasks.
CREATE TABLE IF NOT EXISTS departments(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id), name TEXT NOT NULL,
  created_at TEXT NOT NULL, UNIQUE(org_id,id), UNIQUE(org_id,name)
) STRICT;
CREATE TABLE IF NOT EXISTS department_teams(
  org_id TEXT NOT NULL, team_id TEXT NOT NULL, department_id TEXT NOT NULL,
  PRIMARY KEY(org_id,team_id),
  FOREIGN KEY(org_id,team_id) REFERENCES teams(org_id,id),
  FOREIGN KEY(org_id,department_id) REFERENCES departments(org_id,id)
) STRICT;
CREATE TABLE IF NOT EXISTS field_measurements(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, task_id TEXT NOT NULL, actor_id TEXT NOT NULL,
  axis TEXT NOT NULL CHECK(axis IN ('objective','scope','process','quality','time','capacity','resources','coordination','evidence','risk')),
  version INTEGER NOT NULL CHECK(version>=1), day TEXT NOT NULL,
  metric TEXT NOT NULL, plan REAL NOT NULL CHECK(plan>0), actual REAL NOT NULL CHECK(actual>=0),
  unit TEXT NOT NULL, direction TEXT NOT NULL CHECK(direction IN ('higher','lower')),
  reference TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY(org_id,task_id) REFERENCES tasks(org_id,id), FOREIGN KEY(org_id,actor_id) REFERENCES users(org_id,id)
) STRICT;
CREATE INDEX IF NOT EXISTS field_measurements_task ON field_measurements(org_id,task_id,version,axis);
CREATE TRIGGER IF NOT EXISTS field_measurements_no_update BEFORE UPDATE ON field_measurements BEGIN SELECT RAISE(ABORT,'Work field measurement append only'); END;
CREATE TRIGGER IF NOT EXISTS field_measurements_no_delete BEFORE DELETE ON field_measurements BEGIN SELECT RAISE(ABORT,'Work field measurement append only'); END;
-- Operations state weekly records (USER FRAMEWORK — PROVISIONAL). One row per scope and week, taken when the week closes.
-- Append-only: a correction is a new row with corrects_id and a reason. Organization totals are calculated, never stored here.
CREATE TABLE IF NOT EXISTS axis_weeks(
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, scope_type TEXT NOT NULL CHECK(scope_type IN ('task group','project','file folder','team')),
  scope TEXT NOT NULL, week TEXT NOT NULL, arrived REAL NOT NULL CHECK(arrived>=0), queued REAL NOT NULL CHECK(queued>=0),
  active REAL NOT NULL CHECK(active>=0), held REAL NOT NULL CHECK(held>=0), capacity REAL NOT NULL CHECK(capacity>=0),
  queue_allowed REAL NOT NULL CHECK(queue_allowed>=0), complete INTEGER NOT NULL CHECK(complete IN (0,1)), reason TEXT NOT NULL,
  corrects_id TEXT, source TEXT NOT NULL, actor_id TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY(org_id) REFERENCES orgs(id)
) STRICT;
CREATE INDEX IF NOT EXISTS axis_weeks_scope ON axis_weeks(org_id,scope_type,scope,week);
CREATE TRIGGER IF NOT EXISTS axis_weeks_no_update BEFORE UPDATE ON axis_weeks BEGIN SELECT RAISE(ABORT,'Weekly record append only'); END;
CREATE TRIGGER IF NOT EXISTS axis_weeks_no_delete BEFORE DELETE ON axis_weeks BEGIN SELECT RAISE(ABORT,'Weekly record append only'); END;
