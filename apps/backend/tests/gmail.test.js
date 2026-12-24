const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const {config,mailer}=require('../src/config');

const TO='private.person@example.test',CODE='482913',KEY='test-only-script-key',URL_='https://script.google.com/macros/s/AKfy_test-Only/exec';
const TEXT='Не вдалося надіслати лист. Спробуйте пізніше.';
const settings={production:true,mailMode:'gmail',gmailUrl:URL_,gmailKey:KEY};
const json=(body,status=200)=>async()=>new Response(JSON.stringify(body),{status});

async function attempt(t,fetchStub,c=settings,kind='recovery') {
 const log=[];
 t.mock.method(globalThis,'fetch',fetchStub);
 for(const name of ['log','info','warn','error'])t.mock.method(console,name,(...args)=>log.push(args.map(String).join(' ')));
 let error;try{await mailer(c)(TO,CODE,kind);}catch(e){error=e;}
 t.mock.restoreAll();
 return {error,log};
}
function assertFailure({error,log},expected) {
 assert.equal(error?.status,503);assert.equal(error.message,TEXT);
 assert.deepEqual(log,[`Gmail: лист не надіслано, ${expected}`]);
 for(const secret of [TO,CODE,KEY,URL_])assert.ok(!log.join('\n').includes(secret),`у лозі є ${secret}`);
}

test('Gmail: лист іде до скрипта, ключ лише в тілі запиту',async t=>{
 let sent;const {error,log}=await attempt(t,async(url,options)=>{sent={url,options};return new Response('{"ok":true}');});
 assert.equal(error,undefined);assert.deepEqual(log,[]);assert.equal(sent.url,URL_);
 const body=JSON.parse(sent.options.body);
 assert.deepEqual(Object.keys(body).sort(),['key','subject','text','to']);
 assert.equal(body.key,KEY);assert.equal(body.to,TO);assert.ok(body.text.includes(CODE));
});
test('Gmail: HTTP 200 без ok:true є відмовою',async t=>{
 assertFailure(await attempt(t,json({ok:false,error:'unauthorized'})),'HTTP 200, unauthorized');
 assertFailure(await attempt(t,json({ok:false,error:'daily_quota_exceeded'})),'HTTP 200, daily_quota_exceeded');
 assertFailure(await attempt(t,json({ok:false,error:`bad ${TO}`})),'HTTP 200, unknown');
 // Сторінка входу Google, якщо скрипт розгорнуто не для всіх.
 assertFailure(await attempt(t,async()=>new Response(`<html>${TO}</html>`)),'HTTP 200, unknown');
 assertFailure(await attempt(t,json({ok:true},500)),'HTTP 500, unknown');
});
test('Gmail: таймаут і збій мережі',async t=>{
 assertFailure(await attempt(t,async()=>{throw new DOMException('timeout','TimeoutError');}),'таймаут 25 с');
 assertFailure(await attempt(t,async()=>{throw new TypeError(KEY,{cause:Object.assign(new Error(TO),{code:'ENOTFOUND'})});}),'збій мережі, ENOTFOUND');
});
test('Gmail: без ключа або з чужою адресою запит не надсилається',async t=>{
 for(const change of [{gmailKey:''},{gmailUrl:''},{gmailUrl:'https://example.test/exec'},{gmailUrl:'https://script.google.com.example.test/macros/s/a/exec'},{gmailUrl:URL_.replace('https','http')},{gmailUrl:URL_.replace(/exec$/,'dev')}]){
  let called=false;const {error}=await attempt(t,async()=>{called=true;},{...settings,...change});
  assert.equal(error?.message,'Сервіс листів ще не налаштовано.');assert.equal(called,false);
 }
});
test('Gmail: налаштування читаються без зайвих пробілів',()=>{
 const c=config({MONGODB_URI:'mongodb://localhost/test',AUTH_SECRET:'x'.repeat(32),MAIL_MODE:'gmail',GMAIL_SCRIPT_URL:` ${URL_}\n`,GMAIL_SCRIPT_KEY:` ${KEY} `});
 assert.equal(c.mailMode,'gmail');assert.equal(c.gmailUrl,URL_);assert.equal(c.gmailKey,KEY);
});

/** Запускає справжній scripts/gmail-sender.gs із підміненими сервісами Google. */
function script({key=KEY,quota=100}={}) {
 const props=key?{KEY:key}:{},mails=[],log=[];
 const context=vm.createContext({console:{log:x=>log.push(x)},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{props[k]=v;}})},
  Utilities:{getUuid:()=>crypto.randomUUID(),DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(a,v)=>createHash(a).update(v).digest(),base64Encode:b=>b.toString('base64')},
  MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:m=>mails.push(m)},
  ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>value})}});
 vm.runInContext(readFileSync(`${__dirname}/../scripts/gmail-sender.gs`,'utf8'),context);
 return {props,mails,log,setup:()=>context.setup(),post:body=>JSON.parse(context.doPost({postData:{contents:typeof body==='string'?body:JSON.stringify(body)}}))};
}
const letter={key:KEY,to:TO,subject:'Відновлення Kladka.UA',text:'Ваш код'};
test('скрипт надсилає лист одному одержувачу',()=>{
 const s=script();assert.deepEqual(s.post(letter),{ok:true});
 assert.equal(s.mails.length,1);assert.equal(s.mails[0].to,TO);assert.equal(s.mails[0].body,'Ваш код');
});
test('скрипт відхиляє чужий ключ, розсилку й некоректні запити',()=>{
 const s=script();
 for(const key of ['wrong','',undefined,null,{}])assert.equal(s.post({...letter,key}).error,'unauthorized');
 assert.equal(script({key:''}).post({...letter,key:''}).error,'unauthorized');
 for(const to of ['a@b.c,d@e.f','a@b.c;d@e.f','a b@c.d','none','',['a@b.c']])assert.equal(s.post({...letter,to}).error,'invalid_recipient');
 assert.equal(s.post({...letter,text:'x'.repeat(5001)}).error,'invalid_message');
 assert.equal(s.post({...letter,subject:''}).error,'invalid_message');
 assert.equal(s.post('not json').error,'script_error');
 assert.equal(s.mails.length,0);
 assert.equal(script({quota:0}).post(letter).error,'daily_quota_exceeded');
});
test('setup створює новий ключ, і він одразу діє',()=>{
 const s=script({key:''});s.setup();
 assert.match(s.props.KEY,/^[0-9a-f]{64}$/);assert.ok(s.log[0].endsWith(s.props.KEY));
 assert.deepEqual(s.post({...letter,key:s.props.KEY}),{ok:true});
});
