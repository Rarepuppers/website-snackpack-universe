// GoatCounter truncates date-only requests at the edges. Specify both instants,
// including at recursive pagination splits. Sydney changes clocks after midnight.
function midnight(day) {
  const utc=Date.parse(day+'T00:00:00Z');
  const probe=new Date(utc-12*3600000);
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Australia/Sydney',hour:'2-digit',hourCycle:'h23'}).format(probe));
  return utc-(hour-12)*3600000;
}
export function eventDays(first,last) {
  const tomorrow=new Date(Date.parse(last+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const stamp=ms=>new Date(ms).toISOString().replace('.000Z','Z');
  return {start:stamp(midnight(first)),end:stamp(midnight(tomorrow)-1000)};
}
