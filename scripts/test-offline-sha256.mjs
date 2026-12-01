import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { Sha256 } from "../src/features/offline/services/sha256.ts";
for (const length of [0, 1, 55, 56, 63, 64, 65, 1000, 65537]) {
  const bytes = randomBytes(length);
  const hash = new Sha256();
  for (let i=0; i<length; i+=17) hash.update(bytes.subarray(i,i+17));
  assert.equal(hash.digest(), createHash("sha256").update(bytes).digest("hex"));
}
console.log("SHA-256 vectors passed");
