import sql from '../client.js'

async function truncateAll(): Promise<void> {
  console.log('BORRADO DE DATOS (estructura conservada)\n')

  await sql.begin(async tx => {

    await tx.unsafe('SET session_replication_role = replica')

    const tables = [
      'audit_logs_2026_05',
      'audit_logs_default',
      'audit_logs',
      'notifications',
      'approval_flow_history',
      'approval_flows',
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
    ]

    for (const table of tables) {
      await tx.unsafe(`TRUNCATE TABLE "${table}" RESTART IDENTITY CASCADE`)
      console.log(`🧹 Vaciada: ${table}`)
    }

    // Restaurar comprobación de FK 
    await tx.unsafe('SET session_replication_role = DEFAULT')
  })

  console.log('\n✅ Todos los datos eliminados. Las tablas e índices siguen intactos.')
  await sql.end()
}

truncateAll().catch(err => {
  console.error('\n❌ Error durante el truncado:', err)
  process.exit(1)
})