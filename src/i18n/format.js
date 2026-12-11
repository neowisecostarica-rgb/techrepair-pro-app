export const INTL_LOCALES={es:'es-CR',en:'en-US',pt:'pt-BR',fr:'fr-FR',no:'nb-NO'};
export function intlLocale(locale){return INTL_LOCALES[locale]||INTL_LOCALES.es}
/** @param {string|number|Date} value @param {string} locale @param {Intl.DateTimeFormatOptions} [options] */
export function formatDateTime(value,locale,options={dateStyle:'medium',timeStyle:'short'}){if(!value)return'—';const d=new Date(value);if(Number.isNaN(d.getTime()))return'—';return new Intl.DateTimeFormat(intlLocale(locale),options).format(d)}
/** @param {string|number|Date} value @param {string} locale @param {Intl.DateTimeFormatOptions} [options] */
export function formatDate(value,locale,options={dateStyle:'medium'}){
  // YYYY-MM-DD is a civil calendar date, not an instant in the user's time zone.
  if(typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value)){
    const day=new Date(value+'T00:00:00.000Z');
    if(Number.isNaN(day.getTime()) || day.toISOString().slice(0,10)!==value)return'—';
    return new Intl.DateTimeFormat(intlLocale(locale),{...options,timeZone:'UTC'}).format(day);
  }
  return formatDateTime(value,locale,options);
}
export function localCalendarDate(value=new Date()){
  if(Number.isNaN(value.getTime()))return'';
  return [String(value.getFullYear()).padStart(4,'0'),String(value.getMonth()+1).padStart(2,'0'),String(value.getDate()).padStart(2,'0')].join('-');
}
export function formatLongDate(value,locale){return formatDate(value,locale,{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}
