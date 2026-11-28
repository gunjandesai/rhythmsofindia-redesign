// Search Console failure check for the site-doctor agent (docs/agents/site-doctor.md).
//
//   GSC_SERVICE_ACCOUNT_JSON='{...}' GSC_SITE=sc-domain:rhythmsofindia.com node .github/gsc-status.mjs
//
// Reads sitemap status (errors/warnings) and runs URL Inspection on every sitemap URL.
// Prints one line per URL and a FAILURES section; exits 1 if any failure was found, 0 if clean.
import { createSign } from 'node:crypto';
if (!process.env.GSC_SERVICE_ACCOUNT_JSON) { console.log('## FAILURES\n- GSC_SERVICE_ACCOUNT_JSON is not set: cannot check Search Console.'); process.exit(1); }
const key = JSON.parse(process.env.GSC_SERVICE_ACCOUNT_JSON);
const SITE = process.env.GSC_SITE || 'sc-domain:rhythmsofindia.com';
const b = v => Buffer.from(typeof v==='string'?v:JSON.stringify(v)).toString('base64url');
const now=Math.floor(Date.now()/1000);
const u=`${b({alg:'RS256',typ:'JWT'})}.${b({iss:key.client_email,scope:'https://www.googleapis.com/auth/webmasters.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})}`;
let sig;
try { sig=createSign('RSA-SHA256').update(u).sign(key.private_key,'base64url'); }
catch(e){ console.log('## FAILURES\n- Service account private_key is invalid: '+e.message); process.exit(1); }
const t=await (await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:`${u}.${sig}`})})).json();
if(!t.access_token){console.log('## FAILURES\n- Search Console token request failed: '+(t.error||'')+' '+(t.error_description||''));process.exit(1);}
const H={authorization:`Bearer ${t.access_token}`,'content-type':'application/json'};
const sm=await (await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps`,{headers:H})).json();
const fails=[];
// Treat /, /index.html and a trailing slash as the same URL so only real canonical mismatches fail.
const norm=x=>String(x||'').replace(/\/index\.html$/,'/').replace(/\/+$/,'');
console.log('## Sitemaps');
for(const m of sm.sitemap||[]){console.log(m.path,'errors',m.errors,'warnings',m.warnings,'lastDownloaded',m.lastDownloaded);if(Number(m.errors)||Number(m.warnings))fails.push('sitemap '+m.path+': '+m.errors+' errors, '+m.warnings+' warnings');}
if(!sm.sitemap)fails.push('no sitemap submitted or API error: '+JSON.stringify(sm.error||sm));
console.log('## URL inspection');
const xml=await (await fetch('https://rhythmsofindia.com/sitemap.xml')).text();
const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
for(const url of urls){
  const r=await (await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{method:'POST',headers:H,body:JSON.stringify({inspectionUrl:url,siteUrl:SITE})})).json();
  const i=r.inspectionResult?.indexStatusResult; 
  const bad=!i||i.verdict!=='PASS'||i.robotsTxtState!=='ALLOWED'||i.indexingState!=='INDEXING_ALLOWED'||i.pageFetchState!=='SUCCESSFUL'||norm(i.googleCanonical)!==norm(url)||['FAIL'].includes(r.inspectionResult?.richResultsResult?.verdict);
  if(bad)fails.push(url+': '+(r.error?.message||[i?.verdict,i?.coverageState,i?.pageFetchState,'canonical '+i?.googleCanonical,'rich '+r.inspectionResult?.richResultsResult?.verdict].join(', ')));
  console.log(url,'|',i?.verdict,'|',i?.coverageState,'|',i?.robotsTxtState,'|',i?.indexingState,'|',i?.pageFetchState,'| canon:',i?.googleCanonical, r.error?.message||'', JSON.stringify(r.inspectionResult?.richResultsResult?.verdict||''));
}

console.log('\n## FAILURES');
console.log(fails.length?fails.map(f=>'- '+f).join('\n'):'None');
process.exit(fails.length?1:0);
