// backend/app/services/approval.service.ts
import { sql }               from '../db/client.js'
import { requirePermission } from './permission.service.js'
import type {
  CreateApprovalFlowDto,
  ResolveApprovalDto,
  CancelApprovalDto,
  AddApprovalCommentDto,
  ListApprovalsQuery,
} from '../schemas/approval.schema.js'

interface FlowRow {
  id:          string
  documentId:  string
  submittedBy: string
  reviewerId:  string
  status:      string
  comment:     string | null
  createdAt:   string
  resolvedAt:  string | null
}

export async function createApprovalFlow(
  orgId: string, documentId: string, dto: CreateApprovalFlowDto, userId: string
): Promise<FlowRow> {

  await requirePermission({
    userId, action: 'edit',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  // Verificar que no hay un flujo pendiente ya

  const existingResult = await sql`
    SELECT id FROM approval_flows
    WHERE document_id = ${documentId} AND status = 'pending'
    LIMIT 1
  `
  const existing = existingResult[0] as { id: string } | undefined
  if (existing) {
    throw Object.assign(
      new Error('Este documento ya tiene un flujo de aprobación pendiente.'),
      { statusCode: 409 }
    )
  }

  // Cambiar el estado del documento a in_review

  await sql`
    UPDATE documents SET status = 'in_review', updated_at = now()
    WHERE id = ${documentId} AND org_id = ${orgId}
  `

  const result = await sql`
    INSERT INTO approval_flows (document_id, submitted_by, reviewer_id, comment)
    VALUES (${documentId}, ${userId}, ${dto.reviewerId}, ${dto.comment ?? null})
    RETURNING *
  `
  const flow = result[0] as FlowRow

  // Registrar en historial

  await sql`
    INSERT INTO approval_flow_history (flow_id, action, actor_id, comment)
    VALUES (${flow.id}, 'submitted', ${userId}, ${dto.comment ?? null})
  `

  return flow
}

export async function resolveApproval(
  orgId: string, flowId: string, dto: ResolveApprovalDto, userId: string
): Promise<FlowRow> {

  const flowResult = await sql`
    SELECT af.*
    FROM approval_flows af
    JOIN documents d ON d.id = af.document_id
    WHERE af.id = ${flowId} AND d.org_id = ${orgId}
    LIMIT 1
  `
  const flow = flowResult[0] as FlowRow | undefined
  if (!flow) throw Object.assign(new Error('Flujo no encontrado.'), { statusCode: 404 })

  // Solo el revisor asignado puede resolver

  if (flow.reviewerId !== userId) {
    throw Object.assign(
      new Error('Solo el revisor asignado puede resolver este flujo.'),
      { statusCode: 403 }
    )
  }

  if (flow.status !== 'pending') {
    throw Object.assign(
      new Error('Este flujo ya ha sido resuelto.'),
      { statusCode: 422 }
    )
  }

  // Actualizar el flujo

  const result = await sql`
    UPDATE approval_flows
    SET status = ${dto.action}, comment = ${dto.comment ?? null}, resolved_at = now()
    WHERE id = ${flowId}
    RETURNING *
  `

  // Actualizar el estado del documento según la resolución

  const newDocStatus = dto.action === 'approved' ? 'approved' : 'rejected'
  await sql`
    UPDATE documents SET status = ${newDocStatus}, updated_at = now()
    WHERE id = ${flow.documentId}
  `

  // Registrar en historial

  await sql`
    INSERT INTO approval_flow_history (flow_id, action, actor_id, comment)
    VALUES (${flowId}, ${dto.action}, ${userId}, ${dto.comment ?? null})
  `

  return result[0] as FlowRow
}

export async function cancelApproval(
  orgId: string, flowId: string, dto: CancelApprovalDto, userId: string
): Promise<void> {

  const flowResult = await sql`
    SELECT af.*
    FROM approval_flows af
    JOIN documents d ON d.id = af.document_id
    WHERE af.id = ${flowId} AND af.status = 'pending' AND d.org_id = ${orgId}
    LIMIT 1
  `
  const flow = flowResult[0] as FlowRow | undefined
  if (!flow) throw Object.assign(new Error('Flujo pendiente no encontrado.'), { statusCode: 404 })

  // Solo quien lo envió puede cancelarlo
  if (flow.submittedBy !== userId) {
    throw Object.assign(
      new Error('Solo quien inició el flujo puede cancelarlo.'),
      { statusCode: 403 }
    )
  }

  await sql`
    UPDATE approval_flows
    SET status = 'cancelled', resolved_at = now()
    WHERE id = ${flowId}
  `

  // Volver el documento a draft
  await sql`
    UPDATE documents SET status = 'draft', updated_at = now()
    WHERE id = ${flow.documentId}
  `

  await sql`
    INSERT INTO approval_flow_history (flow_id, action, actor_id, comment)
    VALUES (${flowId}, 'cancelled', ${userId}, ${dto.comment ?? null})
  `
}

export async function addComment(
  flowId: string, dto: AddApprovalCommentDto, userId: string
): Promise<void> {
  const flowResult = await sql`SELECT id FROM approval_flows WHERE id = ${flowId} LIMIT 1`
  if (!flowResult[0]) throw Object.assign(new Error('Flujo no encontrado.'), { statusCode: 404 })

  await sql`
    INSERT INTO approval_flow_history (flow_id, action, actor_id, comment)
    VALUES (${flowId}, 'commented', ${userId}, ${dto.comment})
  `
}

export async function listApprovals(
  orgId: string, userId: string, query: ListApprovalsQuery
): Promise<{ data: FlowRow[]; total: number }> {

  const offset = (query.page - 1) * query.limit

  const data = await sql`
    SELECT af.*, d.title as document_title
    FROM approval_flows af
    JOIN documents d ON d.id = af.document_id
    WHERE d.org_id = ${orgId}
      AND (${query.status ?? null}::text IS NULL OR af.status = ${query.status ?? null})
      AND (
        ${query.role ?? null}::text IS NULL
        OR (${query.role ?? null} = 'submitter' AND af.submitted_by = ${userId})
        OR (${query.role ?? null} = 'reviewer'  AND af.reviewer_id  = ${userId})
      )
    ORDER BY af.created_at DESC
    LIMIT ${query.limit} OFFSET ${offset}
  ` as FlowRow[]

  const countResult = await sql`
    SELECT COUNT(*) as total
    FROM approval_flows af
    JOIN documents d ON d.id = af.document_id
    WHERE d.org_id = ${orgId}
      AND (${query.status ?? null}::text IS NULL OR af.status = ${query.status ?? null})
  `
  const total = Number((countResult[0] as { total: string }).total)

  return { data, total }
}