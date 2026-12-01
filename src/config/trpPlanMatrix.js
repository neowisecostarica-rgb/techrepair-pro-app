// Commercial scope v2, not a role grant or runtime certification.
import {TRP_PLANS,TRP_CATALOG_VERSION} from './trpCommercialCatalog.js';
export const PLAN_MATRIX_REVISION=TRP_CATALOG_VERSION;
const tier=(id,minimum,labels)=>Object.freeze({id,minimum,labels:Object.freeze(labels)});
export const PLAN_FEATURES=Object.freeze([
 tier('workshop','free',['Ciclo completo de OT','Complete work order cycle','Ciclo completo de OS','Cycle complet des interventions','Komplett arbeidsordresyklus']),
 tier('customer','free',['Clientes, equipos e historial','Customers, devices and history','Clientes, equipamentos e histórico','Clients, équipements et historique','Kunder, utstyr og historikk']),
 tier('quote','free',['Cotización y aprobación','Quote and approval','Orçamento e aprovação','Devis et approbation','Tilbud og godkjenning']),
 tier('servicePayment','free',['Cobro de servicio y comprobante interno','Service payment and internal receipt','Pagamento de serviço e recibo interno','Paiement du service et reçu interne','Tjenestebetaling og intern kvittering']),
 tier('warranty','free',['Entrega, garantía y portal básico','Delivery, warranty and basic portal','Entrega, garantia e portal básico','Livraison, garantie et portail de base','Levering, garanti og grunnleggende portal']),
 tier('agenda','free',['Agenda y Mi Día','Calendar and My Day','Agenda e Meu Dia','Agenda et Ma journée','Kalender og Min dag']),
 tier('security','free',['Seguridad, trazabilidad y exportación esencial','Security, traceability and essential export','Segurança, rastreabilidade e exportação essencial','Sécurité, traçabilité et export essentiel','Sikkerhet, sporbarhet og grunnleggende eksport']),
 tier('assignment','professional',['Asignación y solicitudes técnicas','Assignment and technical requests','Atribuição e solicitações técnicas','Affectation et demandes techniques','Tildeling og tekniske forespørsler']),
 tier('stock','professional',['Inventario operativo y reservas','Operational inventory and reservations','Estoque operacional e reservas','Stock opérationnel et réservations','Driftslager og reservasjoner']),
 tier('supplier','professional',['Proveedores e importación','Suppliers and imports','Fornecedores e importação','Fournisseurs et importation','Leverandører og import']),
 tier('sales','professional',['Ventas directas y caja básica','Direct sales and basic cash register','Vendas diretas e caixa básico','Ventes directes et caisse de base','Direktesalg og grunnleggende kasse']),
 tier('operations','professional',['Gastos, actividad y reportes operativos','Expenses, activity and operational reports','Despesas, atividade e relatórios operacionais','Dépenses, activité et rapports opérationnels','Utgifter, aktivitet og driftsrapporter']),
 tier('branches','business',['Dos sucursales y consolidación básica','Two branches and basic consolidation','Duas filiais e consolidação básica','Deux sites et consolidation de base','To avdelinger og grunnleggende konsolidering']),
 tier('retail','business',['POS retail e historial de ventas','Retail POS and sales history','PDV varejo e histórico de vendas','Point de vente et historique','Butikkasse og salgshistorikk']),
 tier('crm','business',['CRM avanzado y Customer 360','Advanced CRM and Customer 360','CRM avançado e Customer 360','CRM avancé et Customer 360','Avansert CRM og Customer 360']),
 tier('purchases','business',['Compras y cuentas por pagar','Purchasing and payables','Compras e contas a pagar','Achats et comptes fournisseurs','Innkjøp og leverandørgjeld']),
 tier('quality','business',['Calidad, productividad y reciclaje','Quality, productivity and recycling','Qualidade, produtividade e reciclagem','Qualité, productivité et recyclage','Kvalitet, produktivitet og gjenvinning']),
 tier('executive','business',['Indicadores y conciliación','Executive metrics and reconciliation','Indicadores e conciliação','Indicateurs et rapprochement','Nøkkeltall og avstemming']),
 tier('custody','corporate',['Custodia y asignación de activos','Asset custody and assignment','Custódia e atribuição de ativos','Garde et affectation des actifs','Forvaring og tildeling av eiendeler']),
 tier('enterprise','corporate',['Onboarding, offboarding y evidencia empresarial','Enterprise onboarding, offboarding and evidence','Onboarding, offboarding e evidências empresariais','Intégration, départ et preuves entreprise','Onboarding, offboarding og virksomhetsbevis']),
 tier('governance','corporate',['Gobierno y consolidación avanzada','Governance and advanced consolidation','Governança e consolidação avançada','Gouvernance et consolidation avancée','Styring og avansert konsolidering']),
]);
const ids=TRP_PLANS.map(p=>p.id);
export function planIncludesFeature(planId,featureId){
 const row=PLAN_FEATURES.find(f=>f.id===featureId);
 return Boolean(row&&ids.includes(planId)&&ids.indexOf(planId)>=ids.indexOf(row.minimum));
}
export function featureLabel(feature,locale){
 const index=['es','en','pt','fr','no'].indexOf(locale);
 return feature.labels[index<0?0:index];
}
