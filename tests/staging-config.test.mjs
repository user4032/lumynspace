import test from "node:test"
import assert from "node:assert/strict"
import { stagingDatabaseConfig, STAGING_REF, PRODUCTION_REF } from "../scripts/lib/staging-config.mjs"

const fixture = () => ({ LUMYN_STAGING_REF: STAGING_REF, LUMYN_STAGING_DB_HOST: "aws-1-eu-west-1.pooler.supabase.com", LUMYN_STAGING_DB_PORT: "5432", LUMYN_STAGING_DB_NAME: "postgres", LUMYN_STAGING_DB_USER: `postgres.${STAGING_REF}`, LUMYN_STAGING_DB_PASSWORD: "fixture-only" })
test("staging tools refuse production, mixed credentials, other destinations and missing passwords before connecting", () => {
  const config = stagingDatabaseConfig(fixture())
  assert.deepEqual(config.ssl, { rejectUnauthorized: true })
  for (const changes of [
    { LUMYN_STAGING_REF: PRODUCTION_REF },
    { LUMYN_STAGING_REF: "another-project" },
    { LUMYN_STAGING_DB_USER: `postgres.${PRODUCTION_REF}` },
    { LUMYN_STAGING_DB_HOST: "attacker.example" },
    { LUMYN_STAGING_DB_PORT: "6543" },
    { LUMYN_STAGING_DB_NAME: "other" },
    { LUMYN_STAGING_DB_PASSWORD: "" },
  ]) assert.throws(() => stagingDatabaseConfig({ ...fixture(), ...changes }), /^Error: staging_/)
})
