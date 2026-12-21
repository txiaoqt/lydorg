export function adminSignInError(data?: { remaining?: number; retry_minutes?: number } | null) {
  const remaining = data?.remaining;
  const minutes = data?.retry_minutes;
  if (remaining === 0 && minutes && minutes > 0) {
    return `Sign-in locked. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"} or contact a Super Admin.`;
  }
  const message = "Invalid admin credentials.";
  if (!remaining || remaining < 1 || remaining > 4) return message;
  return `${message} ${remaining} ${remaining === 1 ? "attempt" : "attempts"} remaining before lockout.`;
}
