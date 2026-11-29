import { createClientFromRequest } from 'npm:@base44/sdk@0.8.48';
import { resolveAuthorizedContext } from './_shared/userAuthorization.ts';

// P0-04: scoped quote command. OT transition and quote update are separate writes;
// durable atomicity/recovery remains a release gate.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const authorization = await resolveAuthorizedContext(base44, user, {
      allowedRoles: ['ORG_ADMIN', 'BRANCH_ADMIN', 'SALES'],
    });
    if (!authorization.ok) {
      return Response.json({ error: authorization.error }, { status: authorization.status });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return Response.json({ error: 'Solicitud inválida', code: 'QUOTE_INVALID_REQUEST' }, { status: 400 });
    const { cotizacion_id, canal_envio = 'link', action = 'SEND', motivo = null } = body;

    if (!cotizacion_id) {
      return Response.json({ error: 'cotizacion_id es obligatorio' }, { status: 400 });
    }

    // Load cotizacion with asServiceRole (Cotizacion RLS is deny-all)
    const cotizaciones = await base44.asServiceRole.entities.Cotizacion.filter({
      id: cotizacion_id,
      organization_id: authorization.organizationId,
    }, '-created_date', 2);
    if (!cotizaciones || cotizaciones.length === 0) {
      return Response.json({ error: 'Cotización no encontrada' }, { status: 404 });
    }
    if (cotizaciones.length !== 1) return Response.json({ error: 'Cotización ambigua', code: 'QUOTE_AMBIGUOUS' }, { status: 409 });
    const cotizacion = cotizaciones[0];
    // Never use service-role access to bypass the caller's canonical branch.
    const quoteBranch = cotizacion.branch_id;
    if (!quoteBranch || ((authorization.role !== 'ORG_ADMIN' || authorization.pilotMode) && quoteBranch !== authorization.branchId)) {
      return Response.json({ error: 'Sucursal de cotización no autorizada', code: 'QUOTE_BRANCH_DENIED' }, { status: 403 });
    }
    const branches = await base44.asServiceRole.entities.Branch.filter({
      id: quoteBranch, organization_id: authorization.organizationId, active: true,
    }, '-created_date', 2);
    if (branches?.length !== 1) return Response.json({ error: 'Sucursal de cotización inválida', code: 'QUOTE_BRANCH_INVALID' }, { status: 403 });

    let linkedOrder = null;
    if (cotizacion.orden_trabajo_id) {
      const orders = await base44.asServiceRole.entities.OrdenTrabajo.filter({
        id: cotizacion.orden_trabajo_id, organization_id: authorization.organizationId, branch_id: quoteBranch,
      }, '-created_date', 2);
      if (orders?.length !== 1) return Response.json({ error: 'Orden vinculada no autorizada', code: 'QUOTE_ORDER_SCOPE_INVALID' }, { status: 409 });
      linkedOrder = orders[0];
    }


    // Internal discount approval is a separate sovereign decision from sending.
    // Only ORG_ADMIN may approve/reject; the quote must still be a draft requiring approval.
    if (['APPROVE_INTERNAL', 'REJECT_INTERNAL'].includes(action)) {
      if (authorization.role !== 'ORG_ADMIN') {
        return Response.json({ error: 'Solo ORG_ADMIN puede decidir la aprobación interna' }, { status: 403 });
      }
      if (cotizacion.estado !== 'borrador' || !cotizacion.requiere_aprobacion) {
        return Response.json({ error: 'La cotización no requiere una decisión interna pendiente' }, { status: 409 });
      }
      if (action === 'REJECT_INTERNAL' && !String(motivo || '').trim()) {
        return Response.json({ error: 'El motivo de rechazo es obligatorio' }, { status: 400 });
      }

      const now = new Date().toISOString();
      const approvalData = action === 'APPROVE_INTERNAL'
        ? {
            aprobacion_interna_status: 'APROBADA',
            aprobacion_interna_motivo: null,
            aprobada_por: user.id,
            aprobada_at: now,
          }
        : {
            aprobacion_interna_status: 'RECHAZADA',
            aprobacion_interna_motivo: String(motivo).trim(),
            aprobada_por: null,
            aprobada_at: null,
          };
      const updatedApproval = await base44.asServiceRole.entities.Cotizacion.update(cotizacion_id, approvalData);
      return Response.json({ success: true, cotizacion: updatedApproval, action });
    }

    if (action !== 'SEND') {
      return Response.json({ error: 'Acción de cotización no soportada' }, { status: 400 });
    }

    // Validate current state — only borrador can be sent
    if (cotizacion.estado !== 'borrador') {
      return Response.json({
        error: `Solo se pueden enviar cotizaciones en estado borrador (actual: ${cotizacion.estado})`,
      }, { status: 400 });
    }

    // Server-side descuento policy check — cannot be bypassed by client
    if (cotizacion.requiere_aprobacion && !cotizacion.aprobada_por) {
      return Response.json({
        error: 'Esta cotización requiere aprobación interna por el descuento aplicado',
        code: 'DISCOUNT_REQUIRES_APPROVAL',
      }, { status: 403 });
    }

    // If OT exists and is DIAGNOSTICADA, transition to COTIZADA first.
    // Order matters: OT transition before cotizacion update so a failure leaves
    // the cotizacion in borrador (safe retry) instead of enviada without OT (inconsistent).
    if (cotizacion.orden_trabajo_id) {
      if (linkedOrder?.estado === 'DIAGNOSTICADA') {
        const transitionResponse = await base44.functions.invoke('transitionWorkOrderStatus', {
          orden_trabajo_id: cotizacion.orden_trabajo_id,
          newStatus: 'COTIZADA',
          observacion: `Cotización ${cotizacion.id} enviada al cliente`,
        });
        const transitionData = transitionResponse?.data;
        if (transitionData?.success !== true) {
          return Response.json({
            error: `No se pudo transicionar la OT: ${transitionData?.error || 'respuesta no confirmada'}`,
            code: 'OT_TRANSITION_FAILED',
          }, { status: 500 });
        }
      }
    }

    // Update cotizacion to 'enviada' with envio metadata
    const now = new Date().toISOString();
    const envioRecord = {
      canal: canal_envio,
      fecha: now,
      enviado_por: user.id,
      enviado_por_nombre: user.full_name || user.email,
    };

    const historial = Array.isArray(cotizacion.historial_envios) ? [...cotizacion.historial_envios] : [];
    historial.push(envioRecord);

    const updated = await base44.asServiceRole.entities.Cotizacion.update(cotizacion_id, {
      estado: 'enviada',
      enviada_at: now,
      ultimo_envio: envioRecord,
      historial_envios: historial,
    });

    return Response.json({ success: true, cotizacion: updated });
  } catch (error) {
    console.error('[approveCotizacion]', error?.message || error);
    return Response.json({ error: 'No se pudo completar la operación de cotización', code: 'QUOTE_COMMAND_FAILED' }, { status: 500 });
  }
});