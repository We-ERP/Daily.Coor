/* API client. The endpoint is stored encoded so it is not visible as plain text in the source. */
const EZ_ENDPOINT_ENC = 'aHR0cHM6Ly9zY3JpcHQuZ29vZ2xlLmNvbS9tYWNyb3Mvcy9BS2Z5Y2J4MkpmYVk2enFNSno1UFZ5RV9HOFN0ZGMxY3AtWk1GbWlsc21fNEtIWkZIQk1wZHlxSjhGQXdpMl9QM1Z2aENxTmYvZXhlYw==';

const Api = {
  _url() {
    return decodeURIComponent(escape(atob(EZ_ENDPOINT_ENC)));
  },

  get token() { return sessionStorage.getItem('ez_token') || ''; },
  set token(t) { t ? sessionStorage.setItem('ez_token', t) : sessionStorage.removeItem('ez_token'); },

  async call(action, data = {}) {
    let res;
    try {
      res = await fetch(this._url(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token: this.token, ...data })
      });
    } catch (e) {
      throw new Error('Network error. Check your connection.');
    }
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Request failed');
    return json;
  }
};
