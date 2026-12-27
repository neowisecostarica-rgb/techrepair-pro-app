// Verificación de reconciliación de la fuente comercial (decisión ejecutiva 3).
// Cadena esperada: _shared/commercialOffer.ts (autoridad) → entry.ts inlineado → bundle.ts desplegado
//                  → snapshot de frontend (cross-check fail-closed).
// Falla si cualquier artefacto diverge, o si la "fuente preservada" deja de ser la fuente escrita
// (es decir, si alguien pega un archivo ya inlineado en scripts/base44-function-sources).
import { readFileSync } from 'node:fs';

const read = p => readFileSync(p, 'utf8');
const fails = [];
const ok = [];

const AUTHORITY = 'base44/functions/identityGateway/_shared/commercialOffer.ts';
const INLINED = 'base44/functions/identityGateway/entry.ts';
const BUNDLE = 'base44/functions/identityGateway/bundle.ts';
const PRESERVED = 'scripts/base44-function-sources/identityGateway/entry.ts';
const FRONTEND = 'src/config/trpCommercialCatalog.js';

// Tupla canónica: usuarios / sucursales / órdenes nuevas por mes.
const EXPECTED = ['1/1/30', '3/1/null', '10/2/null', '25/3/null'];

const tuples = text => {
  const out = [];
  const re = /users:\s*(\d+)\s*,\s*branches:\s*(\d+)\s*,\s*newOrdersMonthly:\s*(null|\d+)/g;
  let m;
  while ((m = re.exec(text))) out.push(`${m[1]}/${m[2]}/${m[3]}`);
  return out;
};

const check = (label, file) => {
  const found = tuples(read(file));
  const unique = [...new Set(found)];
  const missing = EXPECTED.filter(t => !unique.includes(t));
  const extra = unique.filter(t => !EXPECTED.includes(t));
  if (!unique.length) fails.push(`${label}: no se encontró ninguna tupla de plan en ${file}`);
  else if (missing.length || extra.length) {
    fails.push(`${label}: divergencia en ${file} — faltan [${missing.join(', ')}], sobran [${extra.join(', ')}]`);
  } else ok.push(`${label}: ${unique.length} planes idénticos a la autoridad`);
};

check('autoridad', AUTHORITY);
check('entry inlineado', INLINED);
check('bundle desplegado', BUNDLE);
check('snapshot de frontend', FRONTEND);

// La fuente preservada debe ser la versión escrita (importa módulos), nunca una copia inlineada.
const preserved = read(PRESERVED);
if (!preserved.includes("from './_shared/")) {
  fails.push(`fuente preservada: ${PRESERVED} no importa _shared — parece un artefacto inlineado, no la fuente escrita`);
} else if (tuples(preserved).length) {
  fails.push(`fuente preservada: ${PRESERVED} contiene tuplas de plan inlineadas — debe importarlas`);
} else {
  ok.push('fuente preservada: es la fuente escrita (importa _shared, sin inlineado)');
}

// El cross-check del frontend debe seguir existiendo y ser fail-closed.
const presentation = read('src/config/commercialOfferPresentation.js');
if (!/limits\?\.users!==p\.users/.test(presentation.replace(/\s/g, ''))) {
  fails.push('cross-check fail-closed ausente en src/config/commercialOfferPresentation.js');
} else ok.push('cross-check fail-closed del frontend: intacto');

console.log('— Reconciliación de fuente comercial —');
ok.forEach(l => console.log('  OK   ' + l));
if (fails.length) {
  fails.forEach(l => console.log('  FAIL ' + l));
  console.log(`\nRESULTADO: NO-GO (${fails.length} divergencias)`);
  process.exit(1);
}
console.log('\nRESULTADO: GO — los cuatro artefactos coinciden con la autoridad única.');