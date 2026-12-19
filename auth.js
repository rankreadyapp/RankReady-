// Sign in / sign up. Uses Supabase when config.js has keys, otherwise this device only.
window.Auth = (() => {
  const { supabaseUrl, supabaseKey } = window.RANKREADY;
  const online = !!(supabaseUrl && supabaseKey);
  const get = k => JSON.parse(localStorage.getItem(k) || 'null');
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const here = location.origin + location.pathname;

  async function api(path, body, token, method = 'POST') {
    let res;
    try {
      res = await fetch(supabaseUrl.replace(/\/+$/, '') + '/auth/v1/' + path, {
        method, body: JSON.stringify(body),
        headers: { apikey: supabaseKey, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }
      });
    } catch { throw new Error('No connection. Connect to the internet and try again.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'That didn’t work. Try again.');
    return data;
  }

  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function hash(password, salt) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 200000 }, key, 256));
  }

  return {
    online,
    user: () => get('rr-user'),
    signOut: () => localStorage.removeItem('rr-user'),

    // Returns true when signed in, false when an email must be confirmed first.
    async signUp(email, password) {
      if (online) {
        const r = await api('signup?redirect_to=' + encodeURIComponent(here), { email, password });
        if (!r.access_token) return false;
      } else {
        const users = get('rr-accounts') || {};
        if (users[email]) throw new Error('That email already has an account on this device. Sign in instead.');
        const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
        users[email] = { salt, hash: await hash(password, salt) };
        set('rr-accounts', users);
      }
      set('rr-user', { email });
      return true;
    },

    async signIn(email, password) {
      if (online) await api('token?grant_type=password', { email, password });
      else {
        const u = (get('rr-accounts') || {})[email];
        if (!u) throw new Error('No account for that email on this device. Sign up first.');
        if (await hash(password, u.salt) !== u.hash) throw new Error('Wrong password. Try again.');
      }
      set('rr-user', { email });
    },

    sendReset: email => api('recover?redirect_to=' + encodeURIComponent(here), { email }),
    async newPassword(token, password) {
      const u = await api('user', { password }, token, 'PUT');
      set('rr-user', { email: u.email });
    }
  };
})();
