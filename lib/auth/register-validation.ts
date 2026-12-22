/** Client-side password checks for POST /auth/register (server trims before len). */

export function isValidRegisterPassword(password: string): boolean {
  return password.trim().length >= 8;
}