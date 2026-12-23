/**
 * Convert Firestore Timestamp (Client or Admin SDK) or Date to ISO string.
 */
export function toIsoString(value: unknown): string {
  if (!value) return new Date(0).toISOString();
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date(0).toISOString();
}

export function toNullableIsoString(value: unknown): string | null {
  if (!value) return null;
  return toIsoString(value);
}
