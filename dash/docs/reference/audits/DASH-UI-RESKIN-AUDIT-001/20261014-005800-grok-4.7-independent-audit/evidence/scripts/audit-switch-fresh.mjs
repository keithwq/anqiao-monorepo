/** Fresh-process switch 200 then 403. Does not continue into the 429 lock. */
const base = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3191';

async function post(password) {
  const res = await fetch(`${base}/api/switch-perspective`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ targetPerspective: 'device', password }),
  });
  const body = await res.json();
  return { status: res.status, code: body.code ?? null, kind: body.kind ?? null, target: body.targetPerspective ?? null };
}

const ok = await post('demo123');
const bad = await post('wrong-password');
const out = {
  generatedAt: new Date().toISOString(),
  note: 'Run after API restart so the in-memory 5-minute lock from the 429 probe does not mask 200/403.',
  ok,
  bad,
  pass200: ok.status === 200 && ok.kind === 'success',
  pass403: bad.status === 403 && bad.code === 'SWITCH_PASSWORD_INVALID',
};
const { writeFileSync } = await import('node:fs');
writeFileSync(process.argv[2], `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify({ pass200: out.pass200, pass403: out.pass403, ok: out.ok, bad: out.bad }));
if (!out.pass200 || !out.pass403) process.exitCode = 1;
