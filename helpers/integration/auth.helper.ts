import { environment } from '@config/environment';
import { SEED_PASSWORD } from '@helpers/database/seed.constants';
export async function loginViaApi(username:string,password:string):Promise<string>{
  const response=await fetch(environment.backendUrl+'/auth/login',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password}),
    signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw new Error('API login failed: HTTP '+response.status);
  const data=await response.json() as {data?:{accessToken?:string};accessToken?:string};
  const token=data.data?.accessToken??data.accessToken;
  if(!token)throw new Error('Missing accessToken in login response');
  return token;
}
export async function cachedToken(cache:Map<string,string>,user:string,password=SEED_PASSWORD):Promise<string>{
  const key=user+':'+password;
  if(!cache.has(key))cache.set(key,await loginViaApi(user,password));
  return cache.get(key)!;
}
