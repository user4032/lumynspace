export const STAGING_REF = "wzlwxqacoqjzxmkholpu"
export const PRODUCTION_REF = "vzsybzyqxoevasljkwne"

export function stagingDatabaseConfig(env) {
  if (env.LUMYN_STAGING_REF !== STAGING_REF || env.LUMYN_STAGING_REF === PRODUCTION_REF) throw new Error("staging_project_mismatch")
  if (env.LUMYN_STAGING_DB_HOST !== "aws-1-eu-west-1.pooler.supabase.com" || env.LUMYN_STAGING_DB_PORT !== "5432" || env.LUMYN_STAGING_DB_NAME !== "postgres" || env.LUMYN_STAGING_DB_USER !== `postgres.${STAGING_REF}`) throw new Error("staging_connection_mismatch")
  if (!env.LUMYN_STAGING_DB_PASSWORD) throw new Error("staging_password_missing")
  return {
    host: env.LUMYN_STAGING_DB_HOST,
    port: 5432,
    database: "postgres",
    user: `postgres.${STAGING_REF}`,
    password: env.LUMYN_STAGING_DB_PASSWORD,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 15000,
    query_timeout: 30000,
    statement_timeout: 30000,
    application_name: "lumyn-staging-validation",
  }
}
