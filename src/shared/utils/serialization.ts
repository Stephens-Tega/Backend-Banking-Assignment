export function safeJson(value: unknown) {
  if (value === undefined) {
    return undefined;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify({ message: "Unable to serialise payload." });
  }
}

