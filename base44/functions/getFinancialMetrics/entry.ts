import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { resolveAuthorizedContext } from './_shared/userAuthorization.ts';
import { getCanonicalBranchScope, validateRequestedBranch } from './_shared/operationalAuthorization.ts';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return Response.json({ error: 'Solicitud inválida', code: 'FINANCIAL_INVALID_REQUEST' }, { status: 400 });
  const organizationHint = typeof body.organization_id === 'string' ? body.organization_id.trim() || null : null;
  const authorization = await resolveAuthorizedContext(base44, user, {
    organizationHint,
    allowedRoles: ['ORG_ADMIN', 'BRANCH_ADMIN'],
  });
  if (!authorization.ok) return Response.json({ error: authorization.error, code: authorization.code || 'FINANCIAL_ACCESS_DENIED' }, { status: authorization.status });
  const branchScope = getCanonicalBranchScope(authorization);
  if (!branchScope.ok) return Response.json({ error: branchScope.error, code: branchScope.code }, { status: branchScope.status });
  const requestedBranchId = typeof body.branch_id === 'string' ? body.branch_id.trim() : null;
  const branchCheck = validateRequestedBranch(branchScope, requestedBranchId);
  if (!branchCheck.ok) return Response.json({ error: branchCheck.error, code: branchCheck.code }, { status: branchCheck.status });
  const effectiveBranchId = branchScope.organizationWide ? requestedBranchId : branchScope.branchId;
  if (effectiveBranchId && branchScope.organizationWide) {
    const branches = await base44.asServiceRole.entities.Branch.filter({ id: effectiveBranchId, organization_id: authorization.organizationId, active: true }, '-created_date', 2);
    if (branches?.length !== 1) return Response.json({ error: 'Sucursal no autorizada', code: 'OPERATIONAL_BRANCH_INVALID' }, { status: 403 });
  }

  // Determinar período: por defecto mes actual
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString();

  // Accept both naming conventions: frontend sends start_date/end_date,
  // legacy callers may send period_start/period_end.
  const periodStart = body.period_start || body.start_date || defaultStart;
  const periodEnd = body.period_end || body.end_date || defaultEnd;

  // Adjust date-only end strings to include the full day
  const adjustedEnd = typeof periodEnd === 'string' && periodEnd.length === 10 ? periodEnd + 'T23:59:59.999Z' : periodEnd;

  const orgId = authorization.organizationId;
  if(!orgId || (body.organization_id && body.organization_id!==orgId)) return Response.json({error:'Organización no autorizada'},{status:403});
  if(typeof periodStart!=='string'||typeof adjustedEnd!=='string'||!Number.isFinite(Date.parse(periodStart))||!Number.isFinite(Date.parse(adjustedEnd))||Date.parse(periodStart)>Date.parse(adjustedEnd)) return Response.json({error:'Período inválido'},{status:422});
  const readComplete=async(entity,filter)=>{
    const rows=await entity.filter(filter,'-created_date',500);
    if(!Array.isArray(rows)||rows.length>=500) throw new Error('FINANCIAL_SOURCE_INCOMPLETE');
    return rows;
  };
  try {

  // 1. Obtener Organization para marketing_spend
  const orgs = await base44.asServiceRole.entities.Organization.filter({ id: orgId });
  const organization = orgs[0] || {};
  const marketingSpend = organization.marketing_spend || 0;

  // 2. Obtener ventas pagadas del período
  const ventas = await readComplete(base44.asServiceRole.entities.Venta,{
    organization_id: orgId,
    estado: 'pagada',
    ...(effectiveBranchId ? { branch_id: effectiveBranchId } : {}),
  });

  const ventasEnPeriodo = ventas.filter(v => {
    const fecha = v.created_date || v.fecha_venta;
    return Date.parse(fecha) >= Date.parse(periodStart) && Date.parse(fecha) <= Date.parse(adjustedEnd);
  });

  if(ventas.some(v=>!Number.isFinite(Date.parse(v.created_date||v.fecha_venta)))||ventasEnPeriodo.some(v=>typeof v.total!=='number'||!Number.isFinite(v.total)||v.total<0)) throw new Error('FINANCIAL_SOURCE_INVALID');
  const totalSales = ventasEnPeriodo.length;
  const totalRevenue = ventasEnPeriodo.reduce((sum, v) => sum + (v.total || 0), 0);

  // 3. Calcular margen estimado usando VentaItem + Inventario
  let totalMargin = 0;

  if (totalSales > 0) {
    const ventaIds = ventasEnPeriodo.map(v => v.id);

    // Obtener todos los VentaItems de las ventas del período
    const todosLosItems = await readComplete(base44.asServiceRole.entities.VentaItem,{
      organization_id: orgId
    });

    const itemsDelPeriodo = todosLosItems.filter(item => ventaIds.includes(item.venta_id));

    // Obtener IDs únicos de inventario referenciados
    const inventarioIds = [...new Set(
      itemsDelPeriodo
        .filter(item => item.referencia_id && item.tipo === 'producto')
        .map(item => item.referencia_id)
    )];

    // Obtener costos de inventario en una sola consulta
    let costosMap = {};
    if (inventarioIds.length > 0) {
      const inventarios = await readComplete(base44.asServiceRole.entities.Inventario,{
        organization_id: orgId
      });
      inventarios.forEach(inv => {
        costosMap[inv.id] = inv.costo_unitario || 0;
      });
    }

    // Calcular margen por item
    for (const item of itemsDelPeriodo) {
      const precioUnitario = item.precio_unitario || 0;
      const cantidad = item.cantidad || 1;

      let costoUnitario = 0;
      if (item.tipo === 'producto') {
        // Fuente principal: snapshot histórico del costo al momento de la venta
        if (item.costo_unitario_snapshot != null && item.costo_unitario_snapshot !== '') {
          costoUnitario = item.costo_unitario_snapshot;
        } else if (item.referencia_id) {
          // Fallback: costo actual en inventario (solo si no hay snapshot)
          costoUnitario = costosMap[item.referencia_id] || 0;
        }
      }
      // Servicios: costo asumido en 0 (no tienen costo en inventario)

      const margenItem = (precioUnitario - costoUnitario) * cantidad;
      totalMargin += margenItem;
    }
  }

  const avgMargin = totalSales > 0 ? totalMargin / totalSales : 0;

  // 4. CPA = marketing_spend / total_sales
  const cpa = totalSales > 0 ? marketingSpend / totalSales : 0;

  // 5. CAC = marketing_spend / clientes nuevos en el período
  const clientes = await readComplete(base44.asServiceRole.entities.Cliente,{
    organization_id: orgId,
    ...(effectiveBranchId ? { branch_id: effectiveBranchId } : {}),
  });

  const clientesNuevos = clientes.filter(c => {
    const fecha = c.created_date;
    return Date.parse(fecha) >= Date.parse(periodStart) && Date.parse(fecha) <= Date.parse(adjustedEnd);
  });

  const totalClientesNuevos = clientesNuevos.length;
  const cac = totalClientesNuevos > 0 ? marketingSpend / totalClientesNuevos : 0;

  // gross_margin as a percentage of revenue (0-100)
  const grossMarginPct = totalRevenue > 0
    ? Math.round((totalMargin / totalRevenue) * 10000) / 100
    : 0;

  return Response.json({
    // Nested structure consumed by Finanzas.jsx and DashboardOrgAdmin.jsx
    sales: {
      total_revenue: Math.round(totalRevenue * 100) / 100,
      gross_margin: grossMarginPct,
      total_sales_count: totalSales,
    },
    marketing: {
      cac: Math.round(cac * 100) / 100,
      marketing_spend: marketingSpend,
      total_new_clients: totalClientesNuevos,
    },
    // Flat fields retained for backward compatibility
    total_sales: totalSales,
    total_revenue: Math.round(totalRevenue * 100) / 100,
    avg_margin: Math.round(avgMargin * 100) / 100,
    cpa: Math.round(cpa * 100) / 100,
    cac: Math.round(cac * 100) / 100,
    coverage: 'bounded_source',
    margin_basis: 'estimated_historical_or_current_cost',
    period_start: periodStart,
    period_end: periodEnd,
    marketing_spend: marketingSpend,
    total_new_clients: totalClientesNuevos
  });
  }catch{return Response.json({error:'No se pudo confirmar la cobertura de las métricas financieras'},{status:503});}
});