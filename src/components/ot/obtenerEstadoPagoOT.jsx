import React from 'react';
import { base44 } from '@/api/base44Client';
import { readWorkshopRows } from '@/api/workshopRead';

/**
 * P0.1 - FUENTE ÚNICA DE VERDAD: Estado de Pago de OT
 * 
 * Deriva el estado de pago EXCLUSIVAMENTE desde Ventas.
 * NO se almacena en OT.
 * 
 * @param {string} otId - ID de la Orden de Trabajo
 * @param {string} organizationId - ID de la organización
 * @returns {Promise<{status: "PAGADO"|"PENDIENTE"|"NO_CONFIRMADO", ventasRelacionadas: Array}>}
 */
export async function obtenerEstadoPagoOT(otId, organizationId) {
  if (!otId || !organizationId) {
    return { status: 'NO_CONFIRMADO', ventasRelacionadas: [] };
  }

  try {
    // Buscar ventas asociadas a esta OT
    const ventas = await readWorkshopRows(
      (name, payload) => base44.functions.invoke(name, payload),
      'Venta', organizationId, { referencia_ot_id: otId }
    );

    // Filtrar solo ventas pagadas (estado = 'pagada')
    const ventasPagadas = ventas.filter(v => v.estado === 'pagada');

    // REGLA: Si existe al menos una venta pagada → PAGADO
    // De lo contrario → PENDIENTE
    if (ventasPagadas.length > 0) {
      return { status: 'PAGADO', ventasRelacionadas: ventas };
    }

    return { status: 'PENDIENTE', ventasRelacionadas: ventas };
  } catch (error) {
    console.error('[Estado Pago OT] Error al consultar ventas:', error);
    return { status: 'NO_CONFIRMADO', ventasRelacionadas: [] };
  }
}

/**
 * Hook React para obtener estado de pago en componentes
 * (opcional, para uso con react-query)
 */
export function useEstadoPagoOT(otId, organizationId) {
  const [estado, setEstado] = React.useState({ status: 'NO_CONFIRMADO', ventasRelacionadas: [] });
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!otId || !organizationId) {
      setEstado({ status: 'NO_CONFIRMADO', ventasRelacionadas: [] });
      setLoading(false);
      return;
    }

    let active = true;
    setEstado({ status: 'NO_CONFIRMADO', ventasRelacionadas: [] });
    setLoading(true);
    obtenerEstadoPagoOT(otId, organizationId).then(resultado => {
      if (!active) return;
      setEstado(resultado);
      setLoading(false);
    });
    return () => { active = false; };
  }, [otId, organizationId]);

  return { ...estado, loading };
}