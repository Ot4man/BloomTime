import { normalizeEmail, validateLogin, validateRegistration } from './auth-validation';

describe('auth-validation', () => {
  it('normalizeEmail trims and lowercases email addresses', () => {
    expect(normalizeEmail('  Salma.B@Example.COM ')).toBe('salma.b@example.com');
  });

  it('validateRegistration enforces name, email, and password rules', () => {
    expect(validateRegistration('A', 'a@b.com', 'strongPass1').valid).toBe(false);
    expect(validateRegistration('Salma', 'not-an-email', 'strongPass1').valid).toBe(false);
    expect(validateRegistration('Salma', 'salma@example.com', 'short').valid).toBe(false);
    expect(validateRegistration('Salma Benali', 'salma@example.com', 'strongPass1').valid).toBe(true);
  });

  it('validateLogin checks email and non-empty password', () => {
    expect(validateLogin('bad', 'pass').valid).toBe(false);
    expect(validateLogin('user@example.com', '').valid).toBe(false);
    expect(validateLogin('user@example.com', 'secret123').valid).toBe(true);
  });
});
