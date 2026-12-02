export class SecurityGuard {
  static MAX_ATTEMPTS = 3;
  static LOCKOUT_TIME_MS = 30000;
  static SESSION_TTL_MS = 3600000 * 8;

  static checkBruteForce(username) {
    const key = `adm_bf_${this.sanitizeInput(username)}`;
    const record = JSON.parse(localStorage.getItem(key) || '{"attempts":0,"lockUntil":0}');
    const now = Date.now();
    if (record.lockUntil > now) {
      const remaining = Math.ceil((record.lockUntil - now) / 1000);
      throw new Error(`Acesso bloqueado por segurança. Aguarde ${remaining}s.`);
    }
    return true;
  }

  static registerLoginFailure(username) {
    const key = `adm_bf_${this.sanitizeInput(username)}`;
    const record = JSON.parse(localStorage.getItem(key) || '{"attempts":0,"lockUntil":0}');
    record.attempts += 1;
    if (record.attempts >= this.MAX_ATTEMPTS) {
      record.lockUntil = Date.now() + this.LOCKOUT_TIME_MS;
      record.attempts = 0;
    }
    localStorage.setItem(key, JSON.stringify(record));
  }

  static resetLoginAttempts(username) {
    localStorage.removeItem(`adm_bf_${this.sanitizeInput(username)}`);
  }

  static validateSqlSafe(value) {
    if (typeof value !== 'string') return value;
    const sqliPattern = /(\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|EXEC|TRUNCATE)\b|--|;|\/\*|\*\/|\bOR\s+1\s*=\s*1\b)/i;
    if (sqliPattern.test(value)) {
      throw new Error('Entrada bloqueada por política anti-SQL Injection.');
    }
    return value;
  }

  static sanitizeInput(input) {
    if (typeof input !== 'string') return input;
    return input
      .replace(/<[^>]*>?/gm, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .trim();
  }

  static createSession(jwtToken, userPayload) {
    const tokenBytes = new Uint8Array(32);
    window.crypto.getRandomValues(tokenBytes);
    const csrfToken = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, '0')).join('');

    const sessionData = {
      jwt: jwtToken,
      csrfToken,
      origin: window.location.origin,
      expiresAt: Date.now() + this.SESSION_TTL_MS,
      user: userPayload,
    };

    sessionStorage.setItem('mfs_admin_session', JSON.stringify(sessionData));
    return sessionData;
  }

  static validateSession() {
    const raw = sessionStorage.getItem('mfs_admin_session');
    if (!raw) return null;
    try {
      const session = JSON.parse(raw);
      if (session.origin !== window.location.origin || Date.now() > session.expiresAt) {
        this.destroySession();
        return null;
      }
      return session;
    } catch {
      this.destroySession();
      return null;
    }
  }

  static destroySession() {
    sessionStorage.removeItem('mfs_admin_session');
  }
}

