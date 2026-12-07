import {TRP_PLANS,TRP_CATALOG_VERSION} from './trpCommercialCatalog.js';
export const OFFER_PACKAGES=Object.freeze({free:'core',professional:'core',business:'advanced',corporate:'enterprise'});
export function confirmedCommercialOffer(entitlement){
 const o=entitlement?.commercial_offer;
 if(o?.state!=='pending_certification'||o.revision!==TRP_CATALOG_VERSION||o.commercialEnabled!==false||o.limitsEnforced!==false||!o.policyId||o.policyId!==entitlement.policy_id)return null;
 const p=TRP_PLANS.find(p=>p.id===o.planId);
 if(!p||OFFER_PACKAGES[p.id]!==entitlement.package_id||o.limits?.users!==p.users||o.limits?.branches!==p.branches||o.limits?.newOrdersMonthly!==p.newOrdersMonthly)return null;
 return p;
}
export function eligibleOfferAssignments(entitlement){
 if(!entitlement?.policy_id||!Number.isFinite(Date.parse(entitlement.policy_updated_date))||!['unassigned','pending_certification'].includes(entitlement.commercial_offer?.state)||entitlement.commercial_offer.policyId!==entitlement.policy_id)return [];
 return TRP_PLANS.filter(p=>OFFER_PACKAGES[p.id]===entitlement.package_id);
}
export function confirmedOfferAssignment(result,expected){
 const o=result?.commercial_offer;
 const plan=confirmedCommercialOffer({commercial_offer:o,policy_id:expected.policy_id,package_id:OFFER_PACKAGES[expected.plan_id]});
 return !!plan&&result?.success===true&&result.organization_id===expected.organization_id&&plan.id===expected.plan_id;
}
// A successful request is not evidence that the selected organization's contract was read back.
export function confirmedOfferReadback(query,expected){
 if(query?.isError!==false||!query.data||!Array.isArray(query.data.organizations))return false;
 const matches=query.data.organizations.filter(org=>org?.id===expected.organization_id);
 const entitlement=query.data.entitlements?.[expected.organization_id];
 return matches.length===1&&entitlement?.policy_id===expected.policy_id&&
   Number.isFinite(Date.parse(entitlement.policy_updated_date))&&
   Date.parse(entitlement.policy_updated_date)>Date.parse(expected.expected_updated_date)&&
   confirmedCommercialOffer(entitlement)?.id===expected.plan_id;
}
export function offerControlsAvailable({refreshing,pilotState,impersonating}){
 return !refreshing&&!impersonating&&pilotState?.enabled===false&&pilotState?.configurationValid===true;
}
export const commercialOfferCopy={
 es:{plan:'Plan registrado',legacy:'Sin plan V2 confirmado',pending:'Pendiente de certificación',notActive:'El plan registrado no modifica permisos, límites ni cobros.',assign:'Asignar plan comercial',choose:'Seleccionar plan',confirm:'Confirmar asignación',saved:'Asignación guardada. No se activaron nuevos derechos.',uncertain:'No se confirmó el resultado. Actualiza el contrato antes de repetir.',refresh:'Actualizar contrato',users:'Usuarios previstos',branches:'Sucursales previstas',orders:'OT nuevas/mes previstas',unlimited:'Sin límite explícito',current:'Contrato operativo',free:'Registro Free sin tarjeta ni cobros',skipTeam:'El plan Free prevé un usuario. Puedes configurar tu equipo más adelante.',continue:'Continuar'},
 en:{plan:'Recorded plan',legacy:'No confirmed V2 plan',pending:'Certification pending',notActive:'The recorded plan does not change permissions, limits or charges.',assign:'Assign commercial plan',choose:'Select plan',confirm:'Confirm assignment',saved:'Assignment saved. No new rights activated.',uncertain:'Result unconfirmed. Refresh the contract before retrying.',refresh:'Refresh contract',users:'Planned users',branches:'Planned branches',orders:'Planned new work orders/month',unlimited:'No explicit limit',current:'Operational contract',free:'Free registration, no card or charges',skipTeam:'Free is intended for one user. You can configure your team later.',continue:'Continue'},
 pt:{plan:'Plano registrado',legacy:'Sem plano V2 confirmado',pending:'Certificação pendente',notActive:'O plano registrado não altera permissões, limites ou cobranças.',assign:'Atribuir plano comercial',choose:'Selecionar plano',confirm:'Confirmar atribuição',saved:'Atribuição salva. Nenhum novo direito ativado.',uncertain:'Resultado não confirmado. Atualize o contrato antes de tentar novamente.',refresh:'Atualizar contrato',users:'Usuários previstos',branches:'Filiais previstas',orders:'Novas OS/mês previstas',unlimited:'Sem limite explícito',current:'Contrato operacional',free:'Cadastro Free sem cartão nem cobranças',skipTeam:'Free prevê um usuário. Configure sua equipe mais tarde.',continue:'Continuar'},
 fr:{plan:'Offre enregistrée',legacy:'Aucune offre V2 confirmée',pending:'Certification en attente',notActive:'L’offre enregistrée ne modifie ni droits, ni limites, ni paiements.',assign:'Attribuer une offre',choose:'Sélectionner une offre',confirm:'Confirmer l’attribution',saved:'Attribution enregistrée. Aucun nouveau droit activé.',uncertain:'Résultat non confirmé. Actualisez le contrat avant de réessayer.',refresh:'Actualiser le contrat',users:'Utilisateurs prévus',branches:'Sites prévus',orders:'Nouvelles interventions/mois prévues',unlimited:'Sans limite explicite',current:'Contrat opérationnel',free:'Inscription Free sans carte ni paiement',skipTeam:'Free prévoit un utilisateur. Configurez votre équipe plus tard.',continue:'Continuer'},
 no:{plan:'Registrert plan',legacy:'Ingen bekreftet V2-plan',pending:'Sertifisering venter',notActive:'Registrert plan endrer ikke tilgang, grenser eller betaling.',assign:'Tildel kommersiell plan',choose:'Velg plan',confirm:'Bekreft tildeling',saved:'Tildeling lagret. Ingen nye rettigheter aktivert.',uncertain:'Resultat ikke bekreftet. Oppdater kontrakten før nytt forsøk.',refresh:'Oppdater kontrakt',users:'Planlagte brukere',branches:'Planlagte avdelinger',orders:'Planlagte nye arbeidsordrer/måned',unlimited:'Ingen eksplisitt grense',current:'Operativ kontrakt',free:'Gratis registrering uten kort eller betaling',skipTeam:'Free er beregnet på én bruker. Du kan konfigurere teamet senere.',continue:'Fortsett'},
};
