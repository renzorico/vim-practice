/** True for an error thrown by the game's own files. Browser extensions throw in the same window. */
export function isOwnError(error: unknown, origin: string): error is Error {
  return error instanceof Error && (error.stack ?? '').includes(`${origin}/`);
}
