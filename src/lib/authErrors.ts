export const isRetryableAuthError = (error: unknown) => {
  if (!error || typeof error !== "object") return false;

  const maybeAuthError = error as {
    __isAuthError?: boolean;
    name?: string;
    status?: number;
    message?: string;
  };

  // Treat any auth fetch failure / 5xx / network error as retryable.
  if (maybeAuthError.__isAuthError) {
    if (maybeAuthError.name === "AuthRetryableFetchError") return true;
    if (typeof maybeAuthError.status === "number" && maybeAuthError.status >= 500) return true;
    if (maybeAuthError.status === 0) return true;
  }
  if (maybeAuthError.name === "AuthRetryableFetchError") return true;
  if (typeof maybeAuthError.message === "string" && /failed to fetch|networkerror|load failed/i.test(maybeAuthError.message)) {
    return true;
  }
  return false;
};

export const RETRYABLE_AUTH_MESSAGE =
  "Login service is temporarily unavailable. Please try again in a few seconds.";

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export const withTimeout = async <T>(operation: PromiseLike<T>, timeoutMs = 8000, label = "Request"): Promise<T> => {
  let timeoutId: ReturnType<typeof window.setTimeout> | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(new Error(`${label} timed out`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) window.clearTimeout(timeoutId);
  }
};

export const withAuthRetry = async <T>(operation: () => Promise<T>, attempts = 5): Promise<T> => {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetryableAuthError(error) || attempt === attempts - 1) break;
      // Exponential-ish backoff with jitter: ~400ms, 900ms, 1600ms, 2500ms
      const wait = 400 * Math.pow(attempt + 1, 1.4) + Math.random() * 200;
      await delay(wait);
    }
  }

  throw lastError;
};