// Confirm the server response; never fabricate a sent quote.
export function confirmedSentQuote(result,previous){
 const q=result?.cotizacion;
 if(result?.success!==true||!previous?.id||q?.id!==previous.id||q.estado!=='enviada'||!previous.organization_id||q.organization_id!==previous.organization_id||!previous.branch_id||q.branch_id!==previous.branch_id||!Number.isFinite(Date.parse(q.enviada_at)))throw Error('QUOTE_SEND_UNCONFIRMED');
 return q;
}
