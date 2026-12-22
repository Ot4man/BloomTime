import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, validateLogin, validateRegistration } from './auth-validation';

test('normalizeEmail trims and lowercases email addresses', () => {
  assert.equal(normalizeEmail('  Salma.B@Example.COM '), 'salma.b@example.com');
});

test('validateRegistration enforces name, email, and password rules', () => {
  assert.equal(validateRegistration('A', 'a@b.com', 'strongPass1').valid, false);
  assert.equal(validateRegistration('Salma', 'not-an-email', 'strongPass1').valid, false);
  assert.equal(validateRegistration('Salma', 'salma@example.com', 'short').valid, false);
  assert.equal(validateRegistration('Salma Benali', 'salma@example.com', 'strongPass1').valid, true);
});

test('validateLogin checks email and non-empty password', () => {
  assert.equal(validateLogin('bad', 'pass').valid, false);
  assert.equal(validateLogin('user@example.com', '').valid, false);
  assert.equal(validateLogin('user@example.com', 'secret123').valid, true);
});
