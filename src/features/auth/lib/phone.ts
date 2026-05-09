const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

export function normalizePhoneNumber(value: string): string {
  const trimmed = value.trim();
  const isInternational = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  return isInternational ? `+${digitsOnly}` : digitsOnly;
}

export function isValidPhoneNumber(value: string): boolean {
  return PHONE_REGEX.test(value);
}
