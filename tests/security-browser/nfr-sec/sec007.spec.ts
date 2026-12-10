import { createAttemptSystemTest, expect } from '../../../playwright/fixtures/att.fixture';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';

const test=createAttemptSystemTest('SECSEC');
test('SEC-SEC007-01: Thông báo và đồng ý sinh trắc học trước khi mở camera hoặc cập nhật ảnh',async({page,att})=>{
 test.setTimeout(120000);
 const set=await att.set([{codes:['101'],layout:[[1]]}]);
 const session=await att.session(set.examSetId,{isCameraRequired:true});
 const student=att.students[0];await att.register(session.examSessionId,student);
 // Observe the permission boundary without recording a real person's face.
 // A denied device does not make the application consent gate pass.
 await page.addInitScript(()=>{
  (window as any).__cameraCalls=0;
  if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{
   configurable:true,value:async()=>{(window as any).__cameraCalls++;throw new DOMException('Controlled test camera denial','NotAllowedError');}
  });
 });
 const notice=async()=>{
  const dialog=page.getByRole('dialog').filter({hasText:/sinh trắc học|dữ liệu khuôn mặt/i});
  await expect(dialog).toBeVisible({timeout:15000});
  for(const text of [/ảnh/i,/đặc trưng khuôn mặt|embedding/i,/mục đích/i,/thời hạn lưu trữ|thời gian lưu trữ/i,/quyền truy cập|đối tượng.*truy cập/i])await expect(dialog.getByText(text).first()).toBeVisible();
  return dialog;
 };
 const calls=()=>page.evaluate(()=>(window as any).__cameraCalls);
 await loginInBrowser(page,student.username,SEED_PASSWORD,'student');
 await page.goto('/student/examSession/verifyFace/'+session.examSessionId);
 await expect(page.getByRole('heading',{name:'Xác minh danh tính'})).toBeVisible();
 const before=await notice();expect(await calls()).toBe(0);
 await before.getByRole('button',{name:'Từ chối',exact:true}).click();
 await expect(before).not.toBeVisible();
 expect(await calls()).toBe(0);
 await page.getByRole('button',{name:'Xem thông báo và bật camera',exact:true}).click();
 const accepted=await notice();
 expect(await calls()).toBe(0);
 await accepted.getByRole('button',{name:'Đồng ý',exact:true}).click();
 await expect.poll(calls,{timeout:20000}).toBeGreaterThan(0);

 await page.goto('/student/profile');
 await expect(page.getByText('Đổi ảnh',{exact:true})).toBeAttached();
 // Observe file picker initiation without selecting/uploading an actual image.
 let picker=0;page.on('filechooser',()=>{picker++;});
 await page.getByText('Đổi ảnh',{exact:true}).click();
 const refusedAvatar=await notice();expect(picker).toBe(0);expect(await calls()).toBe(0);
 await refusedAvatar.getByRole('button',{name:'Từ chối',exact:true}).click();
 await expect(refusedAvatar).not.toBeVisible();
 expect(picker).toBe(0);
 await page.getByText('Đổi ảnh',{exact:true}).click();
 const avatarNotice=await notice();expect(picker).toBe(0);expect(await calls()).toBe(0);
 const opened=page.waitForEvent('filechooser',{timeout:15000});
 await avatarNotice.getByRole('button',{name:'Đồng ý',exact:true}).click();
 await opened;
 expect(picker).toBe(1);
});
