import type { Tx } from "./database.js";
import { digest, sha256 } from "./crypto.js";
import { ensure } from "./errors.js";
function stable(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => JSON.stringify(key) + ":" + stable(item))
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
function fingerprints(secret: string, key: string | undefined, request: unknown) {
  ensure(
    key && key.length >= 8 && key.length <= 128,
    400,
    "IDEMPOTENCY_KEY_REQUIRED",
    "Provide an Idempotency-Key of 8-128 characters",
  );
  return { hash: digest(secret, key), body: sha256(stable(request)) };
}
export async function idempotentReplay<T>(
  tx: Tx, secret: string, actor: string, operation: string, key: string | undefined, request: unknown,
): Promise<T | null> {
  const { hash, body } = fingerprints(secret, key, request);
  const { rows: [saved] } = await tx.query<{ request_digest: string; result: T | null }>(
    "SELECT request_digest,result FROM studio.idempotency WHERE actor=$1 AND operation=$2 AND key_digest=$3",
    [actor, operation, hash],
  );
  ensure(!saved || saved.request_digest === body,
    409, "IDEMPOTENCY_CONFLICT", "This key was already used for a different request");
  return saved?.result ?? null;
}
export async function once<T>(
  tx: Tx,
  secret: string,
  actor: string,
  operation: string,
  key: string | undefined,
  request: unknown,
  fn: () => Promise<T>,
): Promise<T> {
  const { hash, body } = fingerprints(secret, key, request);
  await tx.query(
    "INSERT INTO studio.idempotency(actor,operation,key_digest,request_digest) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    [actor, operation, hash, body],
  );
  const saved = (
    await tx.query(
      "SELECT * FROM studio.idempotency WHERE actor=$1 AND operation=$2 AND key_digest=$3 FOR UPDATE",
      [actor, operation, hash],
    )
  ).rows[0];
  ensure(
    saved.request_digest === body,
    409,
    "IDEMPOTENCY_CONFLICT",
    "This key was already used for a different request",
  );
  if (saved.result !== null) return saved.result as T;
  const result = await fn();
  await tx.query(
    "UPDATE studio.idempotency SET result=$4 WHERE actor=$1 AND operation=$2 AND key_digest=$3",
    [actor, operation, hash, JSON.stringify(result)],
  );
  return result;
}
