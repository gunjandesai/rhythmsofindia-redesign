// Search Console failure check for the site-doctor agent (docs/agents/site-doctor.md).
//
//   GSC_SERVICE_ACCOUNT_JSON='{...}' GSC_SITE=sc-domain:rhythmsofindia.com node .github/gsc-status.mjs
//
// Reads property permission, sitemap status (errors/warnings/pending), and runs URL Inspection on every
// sitemap URL AND on every other URL Google shows impressions for in the last 90 days (URLs outside the
// sitemap). Also reports real-user Core Web Vitals from the CrUX API when a key is available (warnings only).
// The Search Console API does not expose the Page indexing report, manual actions or security issues.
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
const warns=[];
const sInfo=await (await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}`,{headers:H})).json();
console.log('## Property\n'+SITE,'permission',sInfo.permissionLevel||JSON.stringify(sInfo.error||sInfo));
if(!sInfo.permissionLevel||sInfo.permissionLevel==='siteUnverifiedUser')fails.push('property '+SITE+': service account has no usable permission ('+(sInfo.permissionLevel||sInfo.error?.message)+')');
// Treat /, /index.html and a trailing slash as the same URL so only real canonical mismatches fail.
const norm=x=>String(x||'').replace(/\/index\.html$/,'/').replace(/\/+$/,'');
console.log('## Sitemaps');
for(const m of sm.sitemap||[]){console.log(m.path,'errors',m.errors,'warnings',m.warnings,'lastDownloaded',m.lastDownloaded);if(m.isPending)warns.push('sitemap '+m.path+' is pending processing');if(Number(m.errors)||Number(m.warnings))fails.push('sitemap '+m.path+': '+m.errors+' errors, '+m.warnings+' warnings');}
if(!sm.sitemap)fails.push('no sitemap submitted or API error: '+JSON.stringify(sm.error||sm));
console.log('## URL inspection');
const xml=await (await fetch('https://rhythmsofindia.com/sitemap.xml')).text();
const sitemapUrls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
// URLs Google shows in search results but that are not in the sitemap (capped to keep quota use sane).
const end=new Date(Date.now()-2*864e5).toISOString().slice(0,10), start=new Date(Date.now()-92*864e5).toISOString().slice(0,10);
const sa=await (await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`,{method:'POST',headers:H,body:JSON.stringify({startDate:start,endDate:end,dimensions:['page'],rowLimit:100})})).json();
if(sa.error)warns.push('searchAnalytics page list failed: '+sa.error.message);
const known=new Set(sitemapUrls.map(norm));
const extra=(sa.rows||[]).map(r=>r.keys[0]).filter(x=>!known.has(norm(x))).slice(0,40);
// Legacy WordPress paths from server.js (LEGACY_REDIRECT_URLS) are the usual source of "failing" rows in the Page indexing
// report. They should 301 to a live page ("Page with redirect" is expected); anything else (404, 5xx, blocked, crawled-not-indexed
// without a redirect) is a real problem to fix.
import { readFileSync } from 'node:fs';
const srv=readFileSync(new URL('../server.js',import.meta.url),'utf8');
const legacyBlock=(srv.match(/LEGACY_REDIRECT_URLS\s*=\s*\[([\s\S]*?)\];/)||[])[1]||'';
const legacy=[...legacyBlock.matchAll(/'(\/[^']*)'/g)].map(m=>'https://rhythmsofindia.com'+m[1]).filter(x=>!known.has(norm(x)));
const targets=[...sitemapUrls.map(url=>({url,inSitemap:true})),...extra.map(url=>({url,inSitemap:false})),...legacy.filter(x=>!extra.includes(x)).map(url=>({url,inSitemap:false,legacy:true}))];
let legacyRedirect=0;
if(extra.length)console.log('Non-sitemap URLs with impressions (inspected too):',extra.length);
for(const {url,inSitemap,legacy:isLegacy} of targets){
  const r=await (await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{method:'POST',headers:H,body:JSON.stringify({inspectionUrl:url,siteUrl:SITE})})).json();
  const i=r.inspectionResult?.indexStatusResult; 
  const rich=r.inspectionResult?.richResultsResult?.verdict;
  let bad=!i||i.verdict!=='PASS'||i.robotsTxtState!=='ALLOWED'||i.indexingState!=='INDEXING_ALLOWED'||i.pageFetchState!=='SUCCESSFUL'||norm(i.googleCanonical)!==norm(url)||rich==='FAIL';
  // Non-sitemap URLs (old WordPress paths etc.) are expected to redirect or be excluded; only flag them when Google reports a real error.
  if(!inSitemap)bad=!i||['FAIL'].includes(i.verdict)&&!/redirect|alternate|canonical|noindex|excluded/i.test(i.coverageState||'')||rich==='FAIL'||['SOFT_404','ACCESS_DENIED','SERVER_ERROR','NOT_FOUND','ACCESS_FORBIDDEN','BLOCKED_ROBOTS_TXT','INVALID_URL'].includes(i?.pageFetchState);
  if(isLegacy&&/redirect/i.test(i?.coverageState||'')){legacyRedirect++;}
  else if(isLegacy&&i){const live=await fetch(url,{redirect:'manual'});if(live.status!==301)bad=true;else if(i.verdict==='PASS'||/not found|404|soft/i.test(i.coverageState||'')||['NOT_FOUND','SOFT_404','SERVER_ERROR'].includes(i.pageFetchState))bad=bad||/not found|404|soft|error/i.test(i.coverageState+' '+i.pageFetchState);else bad=false;}
  if(bad)fails.push((inSitemap?'':isLegacy?'[legacy] ':'[not in sitemap] ')+url+': '+(r.error?.message||[i?.verdict,i?.coverageState,i?.pageFetchState,'canonical '+i?.googleCanonical,'rich '+rich].join(', ')));
  for(const e of r.inspectionResult?.richResultsResult?.detectedItems||[])for(const it of e.items||[])for(const iss of it.issues||[])if(iss.severity!=='ERROR'||!inSitemap)warns.push(url+' rich result '+e.richResultType+': '+iss.severity+' '+iss.issueMessage);
  console.log(inSitemap?'':isLegacy?'[legacy]':'[extra]',url,'|',i?.verdict,'|',i?.coverageState,'|',i?.robotsTxtState,'|',i?.indexingState,'|',i?.pageFetchState,'| canon:',i?.googleCanonical, r.error?.message||'', JSON.stringify(rich||''));
}
console.log('Legacy URLs reported by Google as "Page with redirect" (expected, fine):',legacyRedirect,'of',legacy.length);
// Real-user Core Web Vitals (CrUX). Needs the Chrome UX Report API enabled for the key; low-traffic origins may have no data.
if(process.env.PAGESPEED_API_KEY){
  console.log('## Core Web Vitals (CrUX, mobile, p75)');
  const c=await (await fetch('https://chromeuxreport.googleapis.com/v1/records:queryRecord?key='+process.env.PAGESPEED_API_KEY,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({origin:'https://rhythmsofindia.com',formFactor:'PHONE'})})).json();
  if(c.error)console.log('CrUX unavailable:',c.error.message);
  else{const lim={largest_contentful_paint:2500,interaction_to_next_paint:200,cumulative_layout_shift:0.1};
    for(const [k,v] of Object.entries(lim)){const p=Number(c.record?.metrics?.[k]?.percentiles?.p75);console.log(k,p);if(p>v)warns.push('Core Web Vitals: '+k+' p75 '+p+' exceeds good threshold '+v);}}
}

console.log('\n## FAILURES');
console.log(fails.length?fails.map(f=>'- '+f).join('\n'):'None');
console.log('\n## WARNINGS (do not fail the run)');
console.log(warns.length?[...new Set(warns)].map(f=>'- '+f).join('\n'):'None');
process.exit(fails.length?1:0);
