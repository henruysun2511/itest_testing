import { collectHeaders, collectCookie, saveHeaderEvidence, httpsEnabled } from './https.security.helper';
describe('NFR-SEC - HTTPS và HTTP Security Headers (ZAP Baseline)',()=>{
 httpsEnabled('SEC-SEC003-03: HSTS trên HTTPS Frontend và API',async()=>{
  const {observations}=await collectHeaders();
  saveHeaderEvidence('SEC-SEC003-03',observations);
  for(const o of observations){
   const h=o.headers['strict-transport-security'];
   expect(h).toBeTruthy();
   const age=Number(h?.match(/(?:^|;)\s*max-age\s*=\s*(\d+)/i)?.[1]);
   expect(age).toBeGreaterThanOrEqual(31536000);
   expect(h).toMatch(/(?:^|;)\s*includeSubDomains(?:\s*;|$)/i);
   expect(o.alerts).not.toContain('10035');
  }
 },900000);
 httpsEnabled('SEC-SEC004-07: Security headers và thuộc tính cookie trên HTTPS',async()=>{
  const {observations}=await collectHeaders();
  const cookie=await collectCookie();
  saveHeaderEvidence('SEC-SEC004-07',observations,cookie);
  for(const o of observations){
   const h=o.headers;
   expect(h['content-security-policy']).toBeTruthy();
   expect(h['x-content-type-options']?.toLowerCase()).toBe('nosniff');
   expect(/^(DENY|SAMEORIGIN)$/i.test(h['x-frame-options']??'')||/(?:^|;)\s*frame-ancestors\s+[^;]+/i.test(h['content-security-policy']??'')).toBe(true);
   expect(h['referrer-policy']).toBeTruthy();
   expect(h['x-powered-by']).toBeNull();
   // Alerts are independent evidence; direct checks cannot silently ignore relevant alerts.
   expect(o.alerts.filter(id=>['10038','10021','10020','10037','10054'].includes(id))).toEqual([]);
  }
  expect(cookie).toEqual({httpOnly:true,secure:true,sameSite:true});
 },900000);
});
