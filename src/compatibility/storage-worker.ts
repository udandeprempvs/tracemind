import { Database } from '@relate/relate';
import assert from 'node:assert/strict';
const [mode, path, nonce] = process.argv.slice(2);
assert(path && nonce && (mode === 'write' || mode === 'read'));
const db = Database.open(path, { readOnly: mode === 'read' });
const connection = db.connect();
if (mode === 'write') {
  connection.query('CREATE (:ProbeSession {id: $id})', { id: nonce });
  connection.query('CREATE (:ProbeLearning {id: $id})', { id: `${nonce}:lesson` });
  connection.query('MATCH (s:ProbeSession {id: $id}), (l:ProbeLearning {id: $lesson}) CREATE (l)-[:DERIVED_FROM]->(s)', { id: nonce, lesson: `${nonce}:lesson` });
  db.checkpoint();
}
const rows = connection.query('MATCH (l:ProbeLearning)-[:DERIVED_FROM]->(s:ProbeSession) RETURN s.id AS session, l.id AS lesson').rows;
assert.deepEqual(rows, [{ session: nonce, lesson: `${nonce}:lesson` }]);
console.log(JSON.stringify({ mode, pid: process.pid, rows }));
// This binding exposes no close method. Process exit releases native handles/lease.
