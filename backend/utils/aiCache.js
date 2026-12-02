import { createHash } from "node:crypto";

function sortObject(value) {
  if (Array.isArray(value)) {
    return value.map(sortObject);
  }

  if (
    value &&
    typeof value === "object"
  ) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [
          key,
          sortObject(value[key]),
        ])
    );
  }

  return value;
}

export function createCacheSignature(data) {
  const normalized = JSON.stringify(
    sortObject(data)
  );

  return createHash("sha256")
    .update(normalized)
    .digest("hex");
}