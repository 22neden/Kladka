const test=require('node:test');
const assert=require('node:assert/strict');
const {mailer}=require('../src/config');

const TO='private.person@example.test',CODE='482913',KEY='re_test_only_key',FROM='Kladka <noreply@example.test>';
const TEXT='Не вдалося надіслати лист. Спробуйте пізніше.';
const refusal=(status,body)=>async()=>new Response(typeof body==='string'?body:JSON.stringify(body),{status});

/** Надсилає лист через підмінений fetch і повертає помилку та все, що потрапило в лог. */
async function attempt(t,fetchStub) {
 const log=[];
 t.mock.method(globalThis,'fetch',fetchStub);
 for(const name of ['log','info','warn','error'])t.mock.method(console,name,(...args)=>log.push(args.map(String).join(' ')));
 let error;try{await mailer({production:true,mailMode:'resend',mailKey:KEY,mailFrom:FROM})(TO,CODE,'signup');}catch(e){error=e;}
 t.mock.restoreAll();
 return {error,log};
}
function assertFailure({error,log},expected) {
 assert.equal(error?.status,503);assert.equal(error.message,TEXT);
 assert.deepEqual(log,[`Resend: лист не надіслано, ${expected}`]);
 for(const secret of [TO,CODE,KEY,FROM,'Ваш код','example.test'])assert.ok(!log.join('\n').includes(secret),`у лозі є ${secret}`);
}

for(const [status,name] of [[401,'validation_error'],[403,'validation_error'],[429,'daily_quota_exceeded']])
 test(`Resend ${status}: статус і назва в лозі, зрозумілий текст користувачеві`,async t=>{
  // Справжня відповідь Resend може повторювати адресу в message.
  assertFailure(await attempt(t,refusal(status,{statusCode:status,name,message:`Refused ${TO} ${FROM} ${KEY}`})),`HTTP ${status}, ${name}`);
 });
test('таймаут Resend дає той самий текст і 503',async t=>{
 assertFailure(await attempt(t,async()=>{throw new DOMException(`timeout ${TO}`,'TimeoutError');}),'таймаут 15 с');
});
test('збій мережі: у лог іде лише код помилки',async t=>{
 assertFailure(await attempt(t,async()=>{throw new TypeError(`fetch failed ${KEY}`,{cause:Object.assign(new Error(TO),{code:'ENOTFOUND'})});}),'збій мережі, ENOTFOUND');
 assertFailure(await attempt(t,async()=>{throw new TypeError(`invalid header Bearer ${KEY}`);}),'збій мережі, unknown');
});
test('відповідь не у форматі JSON або з довільною назвою не потрапляє в лог',async t=>{
 assertFailure(await attempt(t,refusal(502,`<html>${TO}</html>`)),'HTTP 502, unknown');
 assertFailure(await attempt(t,refusal(403,{name:`error for ${TO}`})),'HTTP 403, unknown');
});
test('успішне надсилання нічого не пише в лог',async t=>{
 let sent;const {error,log}=await attempt(t,async(url,options)=>{sent={url,options};return new Response('{"id":"1"}',{status:200});});
 assert.equal(error,undefined);assert.deepEqual(log,[]);
 assert.equal(sent.url,'https://api.resend.com/emails');assert.ok(sent.options.signal instanceof AbortSignal);
});
