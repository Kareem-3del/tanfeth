/** Domain errors carry a stable code; the HTTP filter maps codes to statuses. */
export class DomainError extends Error {
  constructor(public readonly code: string, message: string, public readonly details?: unknown) {
    super(message);
  }
}
