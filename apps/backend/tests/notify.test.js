// Листи про події, позначка «Перевірено» та бажана дата заявки.
const test=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const {installMemoryRepository}=require('./memory-repository');
const m=require('../src/models');
const {createApp}=require('../src/app');
const {mailer}=require('../src/config');
const {hash,token}=require('../src/security');
const {syncUser}=require('../src/search-index');

installMemoryRepository();
const ADMIN='chief@test.com';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let letters=[],failing=false;
const base={secret:'test-only-secret-'.repeat(4),publicUrl:'https://api.example.test',origins:[],redirects:[],terms:'https://example.test/terms',termsVersion:'t',moderation:'auto',mediaLimit:1e6,admins:[ADMIN],testNoRate:true,notifyDelay:5};
const appWith=changes=>createApp({...base,...changes},async(to,data,kind)=>{if(failing)throw new Error('mail');letters.push({to,data,kind});});
let app=appWith({});
const call=(method,url,as,body)=>{let q=request(app)[method](url);if(as)q=q.set('Authorization','Bearer '+as.token);return body===undefined?q:q.send(body);};
let n=0;
async function person(profile={},extra={}){
 const name='user'+(++n),u=await m.User.create({email:name+'@test.com',verified:true,profile:{name,city:'Рівне',...profile},...extra});
 const raw=token();await m.Session.create({user_id:u._id,hash:hash(raw),expires:new Date(Date.now()+1e7)});await syncUser(u._id);
 return {id:u._id,token:raw,email:u.email};
}
const draft={kind:'request',title:'Плитка у ванній кімнаті',description:'Потрібно покласти плитку у ванній, основа вже готова.',category:'tile',city:'Рівне',price:9000,unit:'об’єкт',images:[]};
const day=shift=>new Date(Date.now()+shift*86400000).toISOString().slice(0,10);
const listingOf=async(as,changes={})=>(await call('post','/api/listings',as,{...draft,...changes}).expect(201)).body;
const settled=async()=>{await pause(60);const now=letters;letters=[];return now;};
const say=(as,chat,body)=>call('post',`/api/conversations/${chat}/messages`,as,{body,client_id:token()}).expect(201);

test('пропозиція: один лист замовнику без імені та тексту майстра',async()=>{
 const customer=await person(),master=await person({role:'professional'}),job=await listingOf(customer);
 const offer=body=>call('post',`/api/requests/${job.id}/offers`,master,{price:8000,message:'Таємний текст',...body});
 const {body:first}=await offer().expect(201);
 let sent=await settled();
 assert.deepEqual(sent,[{to:customer.email,kind:'offer',data:{id:job.id,title:draft.title,price:8000,unit:'об’єкт'}}]);
 await offer({price:7500}).expect(200);assert.deepEqual(await settled(),[],'оновлена ціна не пише вдруге');
 await call('patch',`/api/offers/${first.id}/status`,master,{status:'withdrawn'}).expect(200);await offer().expect(200);
 assert.deepEqual(await settled(),[],'відкликати й надіслати знову — не спосіб засипати листами');
 await call('post',`/api/offers/${first.id}/accept`,customer).expect(201);sent=await settled();
 assert.deepEqual(sent.map(x=>[x.to,x.kind]),[[master.email,'chosen']]);
});
test('повідомлення: один лист на розмову, доки її не прочитали',async()=>{
 const customer=await person(),master=await person({role:'professional'}),job=await listingOf(customer);
 const chat=(await call('post','/api/conversations',master,{listing_id:job.id}).expect(200)).body.id;
 await say(master,chat,'Перше');await say(master,chat,'Друге');
 assert.deepEqual((await settled()).map(x=>[x.to,x.kind,x.data]),[[customer.email,'message',{id:chat,title:draft.title}]]);
 await say(master,chat,'Третє');assert.deepEqual(await settled(),[],'ще не прочитано');
 const readAt=(await call('get','/api/workspace?scope=own',customer).expect(200)).body.readAt;assert.ok(!readAt[chat],'лист не позначає чат прочитаним');
 await call('put',`/api/conversations/${chat}/read`,customer).expect(200);
 await pause(5);await say(master,chat,'Четверте');assert.equal((await settled()).length,1,'після прочитання — новий лист');
 // Прочитав до того, як минула хвилина очікування.
 app=appWith({notifyDelay:80});await call('put',`/api/conversations/${chat}/read`,customer).expect(200);
 await pause(5);await say(master,chat,'П’яте');await pause(5);await call('put',`/api/conversations/${chat}/read`,customer).expect(200);
 await pause(120);assert.deepEqual(await settled(),[]);app=appWith({});
});
test('лист не пише тим, хто вимкнув, заблокував або заблокований',async()=>{
 const customer=await person(),master=await person({role:'professional'}),job=await listingOf(customer);
 const settings=async()=>(await call('get','/api/workspace?scope=own',customer).expect(200)).body.settings;
 assert.equal((await settings()).email_notifications,true);
 await call('patch','/api/settings',customer,{phone:'',newsletter_opt_in:false,email_notifications:false}).expect(200);
 await call('patch','/api/settings',customer,{phone:'',newsletter_opt_in:false}).expect(200);assert.equal((await settings()).email_notifications,false,'старий застосунок не вмикає листи');
 await call('patch','/api/settings',customer,{phone:'',newsletter_opt_in:false,email_notifications:'так'}).expect(400);
 await call('post',`/api/requests/${job.id}/offers`,master,{price:1}).expect(201);assert.deepEqual(await settled(),[]);
 const other=await person({role:'professional'});await call('patch','/api/settings',customer,{phone:'',newsletter_opt_in:false,email_notifications:true}).expect(200);
 await call('put','/api/blocks/'+other.id,customer).expect(200);await call('post',`/api/requests/${job.id}/offers`,other,{price:1});assert.deepEqual(await settled(),[]);
});
test('ліміти: не більше 10 листів людині та загальна межа на добу',async()=>{
 app=appWith({notifyDaily:1000});
 const customer=await person();
 for(let i=0;i<12;i++){const job=await listingOf(customer),master=await person({role:'professional'});await call('post',`/api/requests/${job.id}/offers`,master,{price:1}).expect(201);}
 assert.equal((await settled()).length,10);
 app=appWith({notifyDaily:0});const another=await person(),job=await listingOf(another);
 await call('post',`/api/requests/${job.id}/offers`,customer,{price:1}).expect(201);assert.deepEqual(await settled(),[]);app=appWith({notifyDaily:1000});
});
test('збій пошти не ламає дію, а наступне повідомлення пробує знову',async t=>{
 t.mock.method(console,'error',()=>{});
 const customer=await person(),master=await person({role:'professional'}),job=await listingOf(customer);
 const chat=(await call('post','/api/conversations',master,{listing_id:job.id}).expect(200)).body.id;
 failing=true;await say(master,chat,'Перше');assert.deepEqual(await settled(),[]);
 failing=false;await say(master,chat,'Друге');assert.equal((await settled()).length,1);
});
test('тексти листів мають посилання та спосіб вимкнути',async t=>{
 const sent=[];t.mock.method(globalThis,'fetch',async(_url,o)=>{sent.push(JSON.parse(o.body));return new Response('{"ok":true}');});
 const send=mailer({production:true,mailMode:'gmail',gmailUrl:'https://script.google.com/macros/s/AK/exec',gmailKey:'k',publicUrl:'https://k.test'});
 await send('a@b.test',{id:'1',title:'Плитка',price:12500,unit:'м²'},'offer');await send('a@b.test',{id:'1',title:'Плитка'},'chosen');await send('a@b.test',{id:'2',title:''},'message');
 assert.match(sent[0].text,/«Плитка».*12\s500 ₴ \/ м²[\s\S]*https:\/\/k\.test\/listing\/1/);assert.match(sent[2].text,/https:\/\/k\.test\/chat\/2/);
 for(const {text,subject} of sent){assert.match(text,/https:\/\/k\.test\/settings/);assert.ok(subject&&subject.length<200&&!/undefined/.test(text));}
});
test('бажана дата: лише для заявок і лише майбутня',async()=>{
 const customer=await person();
 const job=await listingOf(customer,{needed_by:day(10)});assert.equal(job.needed_by,day(10));
 for(const needed_by of [day(-3),'2026-02-31','30.12.2026','завтра',20261230,day(5000)])await call('post','/api/listings',customer,{...draft,needed_by}).expect(400);
 assert.equal((await listingOf(customer,{kind:'service',needed_by:day(10)})).needed_by,null);
 const edit=async body=>(await call('patch','/api/listings/'+job.id,customer,{...draft,...body}).expect(200)).body.needed_by;
 assert.equal(await edit({}),day(10),'старий застосунок дату не стирає');
 await m.Listing.updateOne({_id:job.id},{$set:{needed_by:day(-3)}});assert.equal(await edit({needed_by:day(-3)}),day(-3),'дата, що минула, не заважає редагувати');
 assert.equal(await edit({needed_by:null}),null);
});
test('«Перевірено» ставить лише адміністратор, зміна назви її знімає',async()=>{
 const chief=await m.User.create({email:ADMIN,verified:true,profile:{name:'Адмін'}}),raw=token();
 await m.Session.create({user_id:chief._id,hash:hash(raw),kind:'admin',expires:new Date(Date.now()+1e7)});const admin={token:raw};
 const team=await person({role:'professional',provider_type:'team',specialties:['tile']}),viewer=await person();
 const trust=(as,id,body)=>call('patch',`/api/admin/users/${id}/trust`,as,body);
 const seen=async()=>(await call('get','/api/members/'+team.id,viewer).expect(200)).body.profile.trusted;
 await trust(team,team.id,{trusted:true,note:'Сам себе'}).expect(401);
 await trust(admin,team.id,{trusted:true}).expect(400);await trust(admin,viewer.id,{trusted:true,note:'Телефон'}).expect(400);
 assert.equal(await seen(),undefined);await trust(admin,team.id,{trusted:true,note:'Телефон і фото'}).expect(200);assert.equal(await seen(),true);
 const found=(await call('post','/api/search',viewer,{kind:'master',limit:20}).expect(200)).body.masters.find(x=>x.id===team.id);assert.equal(found.profile.trusted,true);
 assert.deepEqual((await call('get','/api/admin/users?filter=trusted',admin).expect(200)).body.items.map(u=>u.id),[team.id]);
 assert.equal((await call('get','/api/admin/audit',admin).expect(200)).body.items[0].note,'Телефон і фото');
 const profile={name:'user',city:'Рівне',bio:'',role:'professional',specialties:['tile'],provider_type:'team'};
 const saved=(await m.User.findById(team.id)).profile.name;
 await call('patch','/api/profile',team,{...profile,name:saved,bio:'Новий опис',trusted:true}).expect(200);assert.equal(await seen(),true);
 await call('patch','/api/profile',team,{...profile,name:'Зовсім інша бригада'}).expect(200);assert.equal(await seen(),undefined);
});
