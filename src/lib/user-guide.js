const es=[
  [
    "primeros-pasos",
    "Primera entrada",
    [
      "Ingresá con tu cuenta y seleccioná país y moneda cuando el alta de organización esté habilitada.",
      "Si no se confirma el alta, comprobá tu cuenta antes de repetirla. Los módulos dependen de tu rol y plan."
    ]
  ],
  [
    "recepcion",
    "Recepción de equipo",
    [
      "Abrí Órdenes de trabajo → Nueva recepción. Completá cliente, equipo, condición y falla.",
      "Registrá la recepción y verificá el número de expediente. Si el guardado es incierto, buscá la misma orden antes de crear otra. No anotés contraseñas en notas generales."
    ]
  ],
  [
    "taller",
    "Diagnóstico y reparación",
    [
      "Desde Mi Día del técnico, seleccioná la orden asignada y revisá su estado y los permisos.",
      "Registrá diagnóstico o avance sólo si el sistema lo habilita. Si requiere aprobación o cobro, no saltes el bloqueo."
    ]
  ],
  [
    "cotizacion",
    "Cotizaciones y ventas",
    [
      "En Ventas y cotizaciones, revisá artículos, cantidades y precios antes de guardar. Copiar un enlace no confirma aceptación.",
      "En Punto de venta verificá origen, sucursal y confirmación de venta. Si ya se registró un pago pero diagnóstico sigue pendiente, reportá la orden y referencia; no cobrés de nuevo."
    ]
  ],
  [
    "entrega",
    "Entrega y garantía",
    [
      "Abrí la orden y revisá estado técnico, aceptación y obligación comercial. Usá Entregar al cliente sólo cuando esté habilitado.",
      "Verificá el expediente después de la entrega y consultá garantía o comprobante según tus permisos. No fuerces estados ni presupongas cobros automáticos."
    ]
  ]
];
const en=[
  [
    "primeros-pasos",
    "Getting started",
    [
      "Sign in and select country and currency when organization setup is available.",
      "If setup is unconfirmed, check your account before repeating. Features depend on your role and plan."
    ]
  ],
  [
    "recepcion",
    "Equipment intake",
    [
      "Open Work orders → New intake. Enter customer, device, condition and issue.",
      "Register and verify the work order number. If uncertain, locate the same order before creating another. Keep passwords out of general notes."
    ]
  ],
  [
    "taller",
    "Diagnosis and repair",
    [
      "Open your technician workspace, select the assigned order and check its status and permissions.",
      "Record diagnosis or progress only when enabled. Do not bypass approval or payment requirements."
    ]
  ],
  [
    "cotizacion",
    "Quotes and sales",
    [
      "Review items, quantities and prices before saving a quote. Copying a link does not confirm acceptance.",
      "At point of sale verify source, branch and sale confirmation. If payment was recorded but diagnosis is pending, report the order and reference; do not charge again."
    ]
  ],
  [
    "entrega",
    "Delivery and warranty",
    [
      "Review technical status, acceptance and commercial requirements. Use delivery only when enabled.",
      "Verify the work order afterward and consult warranty or receipt as permitted. Do not force statuses or assume automatic payments."
    ]
  ]
];
export function guideTopics(locale="es"){return (locale==="es"?es:en).map(([id,title,steps])=>({id,title,steps}));}
const normalize=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function searchGuide(topics,query){return topics.filter(t=>normalize([t.title,...t.steps].join(" ")).includes(normalize(query)));}
