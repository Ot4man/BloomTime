export interface AuthValidationResult {
  valid: boolean;
  message: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateRegistration(
  displayName: string,
  email: string,
  password: string,
): AuthValidationResult {
  const trimmedName = displayName.trim();
  if (trimmedName.length < 2 || trimmedName.length > 80) {
    return { valid: false, message: 'Display name must be between 2 and 80 characters.' };
  }
  if (!EMAIL_PATTERN.test(normalizeEmail(email))) {
    return { valid: false, message: 'Please enter a valid email address.' };
  }
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  return { valid: true, message: '' };
}

export function validateLogin(email: string, password: string): AuthValidationResult {
  if (!EMAIL_PATTERN.test(normalizeEmail(email))) {
    return { valid: false, message: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { valid: false, message: 'Please enter your password.' };
  }
  return { valid: true, message: '' };
}
