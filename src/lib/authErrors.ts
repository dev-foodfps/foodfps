export const isRetryableAuthError = (error: unknown) => {
  if (!error || typeof error !== "object") return false;

  const maybeAuthError = error as {
    __isAuthError?: boolean;
    name?: string;
    status?: number;
  };

  return Boolean(
    maybeAuthError.__isAuthError &&
      (maybeAuthError.name === "AuthRetryableFetchError" || maybeAuthError.status === 503)
  );
};

export const RETRYABLE_AUTH_MESSAGE =
  "Login service is temporarily unavailable. Please try again in a few seconds.";

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export const withAuthRetry = async <T>(operation: () => Promise<T>, attempts = 2): Promise<T> => {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetryableAuthError(error) || attempt === attempts - 1) break;
      await delay(700 * (attempt + 1));
    }
  }

  throw lastError;
};