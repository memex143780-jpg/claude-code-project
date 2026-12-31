// Read-only check of the real account server. Creates no account and stores nothing.
import { SUPABASE_URL as U, SUPABASE_ANON_KEY as K } from '../www/config.js';
if (!U) { console.log('no server configured'); process.exit(0); }
const H = { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json', Origin: 'https://localhost' }; let bad = 0;
const t = (n, ok, x) => { console.log(ok ? 'PASS' : 'FAIL', n, x ?? ''); if (!ok) bad = 1; };
let r = await fetch(U + '/auth/v1/settings', { headers: H }), j = await r.json(); t('auth is up, e-mail sign-in on', r.ok && j.external?.email && !j.disable_signup, JSON.stringify({ email: j.external?.email, autoconfirm: j.mailer_autoconfirm, signupOff: j.disable_signup }));
r = await fetch(U + '/auth/v1/token?grant_type=password', { method: 'POST', headers: H, body: JSON.stringify({ email: 'nobody@example.com', password: 'wrong-password' }) }); j = await r.json(); t('wrong password refused', r.status === 400, r.status + ' ' + (j.msg || j.error_description)); t('phone origin allowed', ['*', 'https://localhost'].includes(r.headers.get('access-control-allow-origin')));
r = await fetch(U + '/rest/v1/records?select=key&limit=1', { headers: H }); t('data closed without an account', r.status === 401 || r.status === 403, r.status + ' ' + (await r.text()).slice(0, 120));
process.exit(bad);
