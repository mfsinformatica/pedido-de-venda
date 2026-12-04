import { sqliteService } from '../database/sqliteService'; // ajuste o caminho da pasta se necessário

export class SecurityGuard {
  static MAX_ATTEMPTS = 3;
  static LOCKOUT_TIME_MS = 30000;
  static SESSION_TTL_MS = 3600000 * 8; // 8 horas

  /**
   * 1. Proteção contra Força Bruta (Bloqueio de 30s após 3 falhas)
   */
  static checkBruteForce(username) {
    const key = `bf_${this.sanitizeInput(username)}`;
    const record = JSON.parse(localStorage.getItem(key) || '{"attempts":0,"lockUntil":0}');
    const now = Date.now();

    if (record.lockUntil > now) {
      const remaining = Math.ceil((record.lockUntil - now) / 1000);
      throw new Error(`Conta bloqueada temporariamente. Tente novamente em ${remaining}s.`);
    }
    return true;
  }

  static registerLoginFailure(username) {
    const key = `bf_${this.sanitizeInput(username)}`;
    const record = JSON.parse(localStorage.getItem(key) || '{"attempts":0,"lockUntil":0}');
    record.attempts += 1;

    if (record.attempts >= this.MAX_ATTEMPTS) {
      record.lockUntil = Date.now() + this.LOCKOUT_TIME_MS;
      record.attempts = 0;
    }
    localStorage.setItem(key, JSON.stringify(record));
  }

  static resetLoginAttempts(username) {
    localStorage.removeItem(`bf_${this.sanitizeInput(username)}`);
  }

  /**
   * 2. Autenticação Segura: Hash SHA-256 com Salt via Web Crypto API
   */
  static generateSalt(length = 16) {
    const array = new Uint8Array(length);
    window.crypto.getRandomValues(array);
    return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  static async hashPassword(password, salt) {
  
   if (!window.isSecureContext || !window.crypto?.subtle) {
     throw new Error("Conexão só é possível através de canal seguro!");
     }

    const encoder = new TextEncoder();
    const data = encoder.encode(`${salt}:${password}`);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 3. Proteção contra SQL Injection (Validação Regex complementar aos Prepared Statements)
   */
  static validateSqlSafe(value) {
    if (typeof value !== 'string') return value;
    const sqliPattern = /(\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|EXEC|TRUNCATE)\b|--|;|\/\*|\*\/|\bOR\s+1\s*=\s*1\b)/i;
    if (sqliPattern.test(value)) {
      throw new Error('Entrada bloqueada por política de segurança (Padrão SQL inválido).');
    }
    return value;
  }

  /**
   * 4. Proteção contra XSS (Sanitização estrita de strings)
   */
  static sanitizeInput(input) {
    if (typeof input !== 'string') return input;
    return input
      .replace(/<[^>]*>?/gm, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .trim();
  }

  /**
   * 5. Proteção contra CSRF / XDR (Token criptográfico vinculado à origem)
   */
  static createSession(userPayload) {
    const tokenBytes = new Uint8Array(32);
    window.crypto.getRandomValues(tokenBytes);
    const csrfToken = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, '0')).join('');

    const sessionData = {
      token: csrfToken,
      origin: window.location.origin,
      expiresAt: Date.now() + this.SESSION_TTL_MS,
      user: userPayload
    };

    sessionStorage.setItem('mfs_session', JSON.stringify(sessionData));
    return csrfToken;
  }

  static validarSession() {
    const raw = sessionStorage.getItem('mfs_session');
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

static async auditLog(nivel, mensagem) {
    try {
      await sqliteService.logAudit(nivel, mensagem);
    } catch (error) {
      console.warn('Falha registrando log de auditoria:', error);
    }
  }

  static destroySession() {
    sessionStorage.removeItem('mfs_session');
  }
}

