// Candidate for NEO-CERT-001. Not imported by runtime authorization.
// Existing customer contracts stay untouched until migration and durable evidence are approved.
export const RELEASE_STAGES=Object.freeze(['locked','admin_qa','certified']);
export function releaseStage(records,capability,revision){
 if(!Array.isArray(records)||typeof capability!=='string'||!capability||typeof revision!=='string'||!revision)return 'locked';
 const rows=records.filter(row=>row?.capability===capability&&row.revision===revision);
 if(rows.length!==1||!RELEASE_STAGES.includes(rows[0].stage))return 'locked';
 const row=rows[0];
 if(row.stage==='certified'&&(!row.evidenceId||!row.certifiedBy||!row.certifiedAt))return 'locked';
 return row.stage;
}
export function candidateCapabilityGrant({records,capability,revision,platformAdmin=false,authenticated=false,activeLicense=false,contractCapabilities=[],commercialEnabled=false}={}){
 if(authenticated!==true)return false;
 const stage=releaseStage(records,capability,revision);
 if(platformAdmin===true)return stage==='admin_qa'||stage==='certified';
 return stage==='certified'&&activeLicense===true&&commercialEnabled===true&&Array.isArray(contractCapabilities)&&contractCapabilities.includes(capability);
}
