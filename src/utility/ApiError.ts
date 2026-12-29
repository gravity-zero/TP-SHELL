/** Erreur renvoyée telle quelle au client par le gestionnaire d'erreurs. */
export class ApiError extends Error {
  constructor(
    public readonly httpCode: number,
    public readonly structured: string,
    message: string,
  ) {
    super(message);
  }

  get json() {
    return {
      code: this.httpCode,
      structured: this.structured,
      message: this.message,
    };
  }
}
