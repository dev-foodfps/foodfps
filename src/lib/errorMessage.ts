export const toUserErrorMessage = (error: unknown, fallback = "Something went wrong. Please try again."): string => {
  if (typeof error === "string") {
    const trimmed = error.trim();
    if (!trimmed || trimmed === "{}" || trimmed === "[object Object]") return fallback;
    return trimmed;
  }

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;

    const messageLike = [record["message"], record["error_description"], record["details"], record["hint"]]
      .find((value) => typeof value === "string" && value.trim().length > 0);

    if (typeof messageLike === "string") {
      const trimmed = messageLike.trim();
      if (trimmed && trimmed !== "{}" && trimmed !== "[object Object]") return trimmed;
    }

    try {
      const serialized = JSON.stringify(record);
      if (serialized && serialized !== "{}") return serialized;
    } catch {
      // no-op
    }
  }

  return fallback;
};
