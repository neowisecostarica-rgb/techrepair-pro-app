import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { resolveAuthorizedContext } from './_shared/userAuthorization.ts';
import { resolveAuthorizedBranch } from './_shared/operationalAuthorization.ts';
import { projectOperationalReadResult } from './_shared/dataProjections.ts';

Deno.serve(async (req) => {
  // A transport failure during create may leave a persisted row. Never tell the UI it is safe to retry blindly.
  let writeAttempted = false;
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const authorization = await resolveAuthorizedContext(base44, user, {
      allowedRoles: ['ORG_ADMIN', 'BRANCH_ADMIN', 'SALES', 'CUSTOMER_SERVICE'],
    });
    if (!authorization.ok) {
      return Response.json({ error: authorization.error }, { status: authorization.status });
    }
    const orgId = authorization.organizationId;

    const body = await req.json();
    const { nombre_completo, identificacion, tipo_cliente, telefono, email, direccion, notas } = body;
    const branchAuthorization = await resolveAuthorizedBranch(base44, authorization, body.branch_id, {
      allowSingleBranchFallback: true,
      required: false,
    });
    if (!branchAuthorization.ok) {
      return Response.json({ error: branchAuthorization.error, code: branchAuthorization.code }, { status: branchAuthorization.status });
    }

    if (!nombre_completo || !identificacion || !telefono) {
      return Response.json({ error: 'nombre_completo, identificacion y telefono son obligatorios' }, { status: 400 });
    }

    const validTipos = ['individual', 'empresa'];
    if (tipo_cliente && !validTipos.includes(tipo_cliente)) {
      return Response.json({ error: 'tipo_cliente inválido' }, { status: 400 });
    }

    const identificacionNormalizada = identificacion.trim();
    const duplicados = await base44.asServiceRole.entities.Cliente.filter({
      organization_id: orgId,
      identificacion: identificacionNormalizada,
    });
    if (duplicados.length > 0) {
      return Response.json({
        error: 'Ya existe un cliente con esta identificación en la organización',
        cliente_id: duplicados[0].id,
      }, { status: 409 });
    }

    writeAttempted = true;
    const cliente = await base44.asServiceRole.entities.Cliente.create({
      organization_id: orgId,
      ...(branchAuthorization.branchId ? { branch_id: branchAuthorization.branchId } : {}),
      nombre_completo: nombre_completo.trim(),
      identificacion: identificacionNormalizada,
      tipo_cliente: tipo_cliente || 'individual',
      telefono: telefono.trim(),
      email: email?.trim() || undefined,
      direccion: direccion?.trim() || undefined,
      notas: notas?.trim() || undefined,
    });

    // P1-05: Post-create reconciliation for race condition
    // Two concurrent requests can both pass the pre-create check and both create.
    // After create, re-query; if duplicates exist, keep the earliest and delete ours.
    const postCreateCheck = await base44.asServiceRole.entities.Cliente.filter({
      organization_id: orgId,
      identificacion: identificacionNormalizada,
    });
    if (postCreateCheck.length > 1) {
      const sorted = postCreateCheck.sort((a, b) =>
        new Date(a.created_date) - new Date(b.created_date)
      );
      const original = sorted[0];
      if (original.id !== cliente.id) {
        await base44.asServiceRole.entities.Cliente.delete(cliente.id);
        console.log('[createClient] Race condition detected; deleted duplicate', { id: cliente.id, original: original.id });
        return Response.json(projectOperationalReadResult('Cliente', original, authorization));
      }
    }

    console.log('[createClient] Cliente creado exitosamente', { id: cliente.id });
    return Response.json(projectOperationalReadResult('Cliente', cliente, authorization));
  } catch (error) {
    const message = String(error?.message || '');
    const rateLimited = /Rate limit exceeded:\s*entity_list\b/i.test(message) || (error?.response?.status ?? error?.status) === 429;
    // Log only technical state, never customer identifiers or SDK error bodies.
    console.warn('[createClient] request failed', { write_attempted: writeAttempted, rate_limited: rateLimited });
    if (writeAttempted) {
      return Response.json({
        error: 'No se pudo confirmar el resultado del guardado. Busca el cliente por identificación antes de volver a crearlo; si hay registros duplicados, contacta a administración.',
        code: 'CLIENT_WRITE_UNCONFIRMED',
        retryable: false,
      }, { status: 503 });
    }
    if (rateLimited) {
      const retryAfter = Math.min(Math.max(Number(message.match(/Retry after\s+(\d+)s/i)?.[1]) || 60, 1), 120);
      return Response.json({
        error: 'Servicio temporalmente saturado. Espera antes de volver a intentar.',
        code: 'ENTITY_LIST_RATE_LIMITED',
        retry_after_seconds: retryAfter,
      }, { status: 429, headers: { 'Retry-After': String(retryAfter) } });
    }
    return Response.json({ error: 'No se pudo crear el cliente.', code: 'CLIENT_CREATE_FAILED' }, { status: 500 });
  }
});