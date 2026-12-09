// Shared Node-side guard. Existing integration guards remain unchanged.
const {isIP}=require('node:net');
function privateHost(host){
  if(['localhost','127.0.0.1','[::1]'].includes(host))return true;
  if(isIP(host)===4){
    const [a,b]=host.split('.').map(Number);
    return a===10||a===192&&b===168||a===172&&b>=16&&b<=31;
  }
  return /^[a-z0-9.-]+\.test$/i.test(host);
}
function validateDatabase(env=process.env){
  if(env.PERF_ALLOW_LOAD!=='YES')throw new Error('Set PERF_ALLOW_LOAD=YES only in a dedicated test environment');
  const db=new URL(env.DATABASE_URL||'');
  if(!['postgres:','postgresql:'].includes(db.protocol)||!['localhost','127.0.0.1','[::1]'].includes(db.hostname)||
      db.port!=='5433'||db.pathname!=='/itest_test')
    throw new Error('Dedicated PostgreSQL localhost:5433/itest_test required (SSH tunnel permitted)');
  if(env.DIRECT_URL&&new URL(env.DIRECT_URL).href!==db.href)throw new Error('DIRECT_URL must match DATABASE_URL');
  return db.href;
}
function validateEnvironment(env=process.env){
  validateDatabase(env);
  const api=new URL(env.PERF_API_URL||env.BACKEND_URL||'http://127.0.0.1:3000/api/v1');
  if(!['http:','https:'].includes(api.protocol)||api.username||api.password||api.search||api.hash||
     api.pathname.replace(/\/$/,'')!=='/api/v1'||!privateHost(api.hostname))
    throw new Error('Performance API must be a private test host with /api/v1');
  const url=api.href.replace(/\/$/,'');
  const local=['localhost','127.0.0.1','[::1]'].includes(api.hostname);
  if(local&&api.port!=='3000')throw new Error('Local Backend must use port 3000');
  if(!local&&(env.PERF_ALLOW_REMOTE!=='YES'||env.PERF_ALLOWED_API_URL!==url))
    throw new Error('Remote test API requires PERF_ALLOW_REMOTE=YES and exact PERF_ALLOWED_API_URL');
  const redis=new URL(env.REDIS_URL||'redis://localhost:6380');
  if(!['redis:','rediss:'].includes(redis.protocol)||!['localhost','127.0.0.1','[::1]'].includes(redis.hostname)||
     redis.port!=='6380'||!['','/','/0'].includes(redis.pathname))
    throw new Error('Dedicated Redis localhost:6380 required (SSH tunnel permitted)');
  return {url,remote:!local};
}
module.exports={validateDatabase,validateEnvironment};
