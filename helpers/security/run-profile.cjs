'use strict';

// Only independently gated files are deferred. No official IDs are removed.
// Keep rate limiting isolated: the full local suite performs many logins.
const groups = [
  { key:'cloudinary', file:'tests/security/qst/qst004.spec.ts', ids:['SEC-QST004-01'], supplemental:['SEC-QST004-02','SEC-QST004-03','SEC-QST004-04'], reason:'Cloudinary: dedicated approved namespace, credentials and QST_CLOUDINARY_SECURITY=yes; run separately' },
  { key:'rate-limit', file:'tests/security/nfr-sec/sec002.spec.ts', ids:['SEC-SEC002-05'], supplemental:[], reason:'Rate limiting: isolated login counters; always run separately' },
  { key:'https-zap', file:'tests/security/nfr-sec/https.spec.ts', ids:['SEC-SEC003-03','SEC-SEC004-07'], supplemental:[], reason:'HTTPS/ZAP: dedicated HTTPS proxies, trusted CA and Docker; run separately' },
  { key:'large-payload', file:'tests/security/qst/qst003.large.spec.ts', ids:[], supplemental:['SEC-QST003-02a'], reason:'Optional large payload: explicit QST_SECURITY_LARGE_PAYLOAD=yes' },
  { key:'face-queue', file:'tests/security/mon/mon002.spec.ts', ids:['SEC-MON002-01'], supplemental:[], reason:'Face queue: approved local image and isolated queue; requires INTEGRATION_ALLOW_FACE_FIXTURES=yes' }
];

function parseArgs(args) {
  let profile='local', preflight=false, seenProfile=false;
  for (const arg of args) {
    if (arg==='--preflight'&&!preflight) preflight=true;
    else if (/^--profile=(local|extended)$/.test(arg)&&!seenProfile) {
      profile=arg.split('=')[1]; seenProfile=true;
    } else throw Error('Usage: test:security:all [--profile=local|extended] [--preflight]');
  }
  return {profile,preflight};
}

function selectProfile(profile,env={}) {
  if (!['local','extended'].includes(profile)) throw Error('Unknown security run profile');
  const deferred=groups.filter(g=>g.key==='rate-limit' ||
    (g.key==='face-queue'?env.INTEGRATION_ALLOW_FACE_FIXTURES!=='yes':
      profile==='local' ||
      (g.key==='cloudinary'&&env.QST_CLOUDINARY_SECURITY!=='yes') ||
      (g.key==='https-zap'&&env.SECURITY_HTTPS_SCAN!=='yes') ||
      (g.key==='large-payload'&&env.QST_SECURITY_LARGE_PAYLOAD!=='yes')));
  // Jest matches full paths; accept both Windows and POSIX separators.
  const patterns=deferred.map(g=>g.file.split('/').map(s=>s.replace(/\./g,'\\.')).join('[/\\\\]')+'$');
  const ignorePattern=patterns.length?'(?:'+patterns.join('|')+')':null;
  return {profile,ignorePattern,deferredCases:Object.fromEntries(deferred.flatMap(g=>g.ids.map(id=>[id,g.reason]))),
    deferredSupplemental:deferred.flatMap(g=>g.supplemental),deferredFiles:deferred.map(g=>g.file)};
}

module.exports={parseArgs,selectProfile};
