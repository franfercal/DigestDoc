import sql from '../client.js'

async function dropAll(): Promise<void> {
  console.log('BORRADO COMPLETO DE ESTRUCTURA\n')

  await sql.begin(async tx => {
    const tables = [
      'audit_logs_2026_05',
      'audit_logs_default',
      'notifications',
      'approval_flow_history',
      'approval_flows',
      'audit_logs',
      'custom_permission_grants',
      'custom_permission_sets',
      'folder_permissions',
      'document_permissions',
      'label_permissions',
      'document_labels',
      'labels',
      'document_versions',
      'documents',
      'organization_permission',
      'token_refresh',
      'user_organizations',
      'user_phone',
      'folders',
      'users',
      'organizations',
      'schema_migrations',
    ]

    for (const table of tables) {
      await tx.unsafe(`DROP TABLE IF EXISTS "${table}" CASCADE`)
      console.log(`🗑️  Tabla:     ${table}`)
    }

    const enums = ['plan_type']

    for (const e of enums) {
      await tx.unsafe(`DROP TYPE IF EXISTS "${e}" CASCADE`)
      console.log(`🗑️  Tipo ENUM: ${e}`)
    }
    const functions = [
      'fn_update_timestamp',
      'fn_generate_org_slug',
    ]

    for (const fn of functions) {
      await tx.unsafe(`DROP FUNCTION IF EXISTS "${fn}"() CASCADE`)
      console.log(`Función:   ${fn}`)
    }
    await tx.unsafe(`DROP EXTENSION IF EXISTS pg_trgm CASCADE`)
    console.log(` Extensión: pg_trgm`)
  })

  console.log('\nEstructura eliminada. Ejecuta `pnpm migrate` para reconstruir.')
  await sql.end()
}

dropAll().catch(err => {
  console.error('\nError durante el borrado:', err)
  process.exit(1)
})