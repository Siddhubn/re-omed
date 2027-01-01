// Keep application URLs and credentials out of errors that callers may log.
const urls = /\b(?:https?|wss?|file):\/\/[^\s<>"'`]+/giu;
const authorizationHeader = /\bAuthorization\s*[:=]\s*[^\r\n]+/giu;
const authorization = /\b(Bearer|Basic)\s+[^\s,;]+/giu;
const assignments = /\b((?:access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|client[_-]?secret|password|passwd|secret|authorization|auth[_-]?token|session[_-]?id)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/giu;

export function redactDiagnostic(value) {
  return String(value)
    .replace(urls, '[URL redacted]')
    .replace(authorizationHeader, 'Authorization: [redacted]')
    .replace(authorization, '$1 [redacted]')
    .replace(assignments, '$1[redacted]');
}

export function redactError(error) {
  if (!(error instanceof Error)) return new Error(redactDiagnostic(error));
  const message = redactDiagnostic(error.message);
  const cause = error.cause instanceof Error ? redactError(error.cause) : undefined;
  if (message === error.message && cause === error.cause) return error;
  const safe = new Error(message, cause ? { cause } : undefined);
  safe.name = error.name;
  if (typeof error.code === 'string') safe.code = error.code;
  return safe;
}
