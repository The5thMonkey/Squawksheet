// The site password (owner): visitors see a password screen until they enter it, once per browser. The data file holds
// only a scrambled form of it, in meta.gate = "pbkdf2$<rounds>$<salt>$<hash>"; the admin sets a new one on the Save &
// publish tab. Changing it asks everyone again. With no meta.gate the site is open.
// This is a curtain, not a vault: the repository and its data file are public, so anyone who knows where to look can
// still read them without the password.
const KEY = 'squawks-unlocked';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function derive(pw, salt, rounds) {
  const te = new TextEncoder(), k = await crypto.subtle.importKey('raw', te.encode(pw.trim().normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(salt), iterations: rounds }, k, 256));
}
export async function makeGate(pw, rounds = 200000) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return ['pbkdf2', rounds, salt, await derive(pw, salt, rounds)].join('$');
}
export async function checkGate(gate, pw) { const [, rounds, salt, hash] = gate.split('$'); return await derive(pw, salt, +rounds) === hash; }
// the last few passwords this browser has entered or set, so whoever changes it isn't asked again before or after publishing
const list = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export function remember(gate) { try { localStorage.setItem(KEY, JSON.stringify([gate, ...list().filter(x => x !== gate)].slice(0, 4))); } catch { } }
const known = gate => list().includes(gate);

// Resolves once this browser may see the site. The page starts as <body class="locked">, which hides the menu.
export function unlock(data, root) {
  const gate = data.meta?.gate, open = () => document.body.classList.remove('locked');
  if (!gate || known(gate)) { open(); return Promise.resolve(); }
  return new Promise(done => {
    const box = document.createElement('form'); box.className = 'gate'; root.before(box);
    box.innerHTML = `<img src="img/logos/primary.png" alt=""><h1>WinterSquawks</h1>
      <label for="gate-pw">Password</label><div class="gate-row"><input id="gate-pw" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required>
      <button class="btn pri">Enter</button></div><p class="gate-msg" role="alert"></p>`;
    const inp = box.querySelector('input'), btn = box.querySelector('button'), msg = box.querySelector('.gate-msg'); inp.focus();
    box.addEventListener('submit', async e => {
      e.preventDefault(); btn.disabled = true; msg.textContent = '';
      let ok = false; try { ok = await checkGate(gate, inp.value); } catch { msg.textContent = 'This browser can\'t check the password. Try a newer one.'; btn.disabled = false; return; }
      btn.disabled = false;
      if (!ok) { msg.textContent = 'That\'s not the password.'; inp.select(); return; }
      remember(gate); box.remove(); open(); done();
    });
  });
}
