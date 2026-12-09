const fs=require('node:fs');
module.exports=async(browser,context)=>{
 const spec=JSON.parse(fs.readFileSync(process.env.PERF_LH_SPEC,'utf8'));
 const page=await browser.newPage();
 page.setDefaultTimeout(60000);
 const origin=new URL(spec.url).origin;
 if(spec.person){
  await page.goto(origin+'/auth/login',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('input[placeholder="Tên đăng nhập"]');
  await page.type('input[placeholder="Tên đăng nhập"]',spec.person.username);
  await page.type('input[placeholder="Mật khẩu"]',spec.person.password);
  await page.evaluate(()=>{
   const button=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Đăng nhập');
   if(!button)throw Error('Login button not found');button.click();
  });
  await page.waitForFunction(role=>location.pathname==='/'+role||location.pathname.startsWith('/'+role+'/'),{timeout:60000},spec.person.role.toLowerCase());
  // Verify the actual Zustand auth-storage contract used by FE, without copying token into report.
  const authenticated=await page.evaluate(role=>{
   try{const stored=JSON.parse(localStorage.getItem('auth-storage')||'{}');
    return typeof stored.state?.accessToken==='string'&&location.pathname.startsWith('/'+role);
   }catch{return false;}
  },spec.person.role.toLowerCase());
  if(!authenticated)throw Error('Actual FE session not established');
 }
 await page.goto(spec.url,{waitUntil:'domcontentloaded'});
 let markerOk=false;
 try{
  await page.waitForFunction(markers=>markers.every(m=>document.body?.innerText.includes(m)),{timeout:45000},spec.markers);
  markerOk=true;
 }catch{}
 const final=new URL(page.url());
 const target=new URL(spec.url);
 const urlOk=final.pathname===target.pathname&&[...target.searchParams].every(([k,v])=>final.searchParams.get(k)===v);
 const result={url:spec.url,observedUrl:final.origin+final.pathname,markerOk,urlOk,at:new Date().toISOString(),markers:spec.markers,
  authenticatedRole:spec.person?.role??null};
 fs.writeFileSync(spec.preflight,JSON.stringify(result,null,2));
 // Collect actual audit even if expected content is missing; runner excludes invalid page from medians.
 // Never audit a redirect to login as if it were a protected page.
 if(!urlOk)throw Error('Page redirected away from requested state');
 await page.close();
};
