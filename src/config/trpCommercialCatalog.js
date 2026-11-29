// TRP commercial offer v2 · candidate, not an entitlement or billing authority.
// Identical versioned snapshot in APP and WEB until central catalog is connected.
export const TRP_CATALOG_VERSION = '2026-11-29-v2';
export const TRP_PLANS = Object.freeze([
  Object.freeze({id:'free',name:'Free',crc:0,usd:0,users:1,branches:1,newOrdersMonthly:30,adsEligible:true,startingAt:false}),
  Object.freeze({id:'professional',name:'Professional',crc:9900,usd:19,users:3,branches:1,newOrdersMonthly:null,adsEligible:false,startingAt:false}),
  Object.freeze({id:'business',name:'Business',crc:19900,usd:39,users:10,branches:2,newOrdersMonthly:null,adsEligible:false,startingAt:false}),
  Object.freeze({id:'corporate',name:'Corporate',crc:39900,usd:79,users:25,branches:3,newOrdersMonthly:null,adsEligible:false,startingAt:true}),
]);
export const annualPrice = (plan,currency) => plan[currency]*10;
export const TRP_OFFER_STATUS = Object.freeze({checkoutEnabled:false,adsActive:false,limitsEnforced:false});
