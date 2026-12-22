/**
 * MediaPipe reports even good news through console.error, and keeps whichever one it finds while loading.
 * This lends it one that sends its "INFO" lines to console.info, then puts the real one back.
 */
export async function withoutFalseAlarms<T>(load: () => Promise<T>): Promise<T> {
  const consoleError = console.error;
  console.error = (...args: unknown[]) =>
    String(args[0]).startsWith("INFO:") ? console.info(...args) : consoleError(...args);
  try {
    return await load();
  } finally {
    console.error = consoleError;
  }
}
