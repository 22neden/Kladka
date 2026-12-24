// Пошук, рекомендації, відгуки й адмінпанель. З KLADKA_REAL_MONGO=1 ті самі перевірки йдуть на справжній MongoDB.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const mongoose=require('mongoose');
const request=require('supertest');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const m=require('../src/models');
const domain=require('../src/domain');
const {createApp}=require('../src/app');
const {config}=require('../src/config');
const {reindex,syncUser}=require('../src/search-index');
const {passwordHash,hash,token,publicProfile,wireListing}=require('../src/security');

const real=Boolean(process.env.KLADKA_REAL_MONGO);
const PASSWORD='Password123',ADMIN='admin@test.com';
// Повторювана «випадковість», щоб невдачу можна було відтворити.
function random(seed){return ()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};}

test(real?'platform on real MongoDB':'platform on the in-memory repository',{timeout:300000},async t=>{
 const repl=real?await MongoMemoryReplSet.create({binary:{version:process.env.MONGOMS_VERSION||'8.0.17'},replSet:{count:1}}):null;
 if(!real)require('./memory-repository').installMemoryRepository();
 try{
 if(real)await mongoose.connect(repl.getUri());
 await Promise.all(Object.values(m).map(x=>x.init()));
 const mail=[],cfg={secret:'test-only-secret-'.repeat(4),publicUrl:'https://api.example.test',origins:['https://app.example.test'],redirects:[],terms:'https://example.test/terms',termsVersion:'test-1',moderation:'manual',mediaLimit:20*1024*1024,admins:[ADMIN],support:'help@example.test',testNoRate:true};
 const app=createApp(cfg,async(email,code,kind)=>mail.push({email,code,kind}));
 const call=(method,path,as,body)=>{let q=request(app)[method](path);if(as)q=q.set('Authorization','Bearer '+(as.token||as));return body===undefined?q:q.send(body);};
 const passhash=await passwordHash(PASSWORD);
 /** A confirmed user with an open session, without going through the letters. */
 async function person(name,profile={}){
  const u=await m.User.create({email:name+'@test.com',passwordHash:passhash,verified:true,profile:{name,city:'Рівне',...profile}});
  const raw=token();await m.Session.create({user_id:u._id,hash:hash(raw),expires:new Date(Date.now()+86400000)});await syncUser(u._id);
  return {id:u._id,token:raw,email:u.email};
 }
 const draft={kind:'service',title:'Укладання плитки у ванній',description:'Укладаю плитку та керамограніт, готую основу й затираю шви.',category:'tile',city:'Рівне',price:800,unit:'м²',team_name:'',images:[],work_items:['Затирання швів']};
 const publish=async(as,changes={})=>{const l=(await call('post','/api/listings',as,{...draft,...changes}).expect(201)).body;await call('patch','/api/admin/listings/'+l.id,admin,{moderation_status:'approved'}).expect(200);return l;};
 const search=async(as,criteria)=>(await call('post','/api/search',as,{kind:'service',limit:40,...criteria}).expect(200)).body;
 let admin,master,team,customer;

 await t.test('admin panel: only listed addresses, password and a code from the letter',async()=>{
  master=await person('master',{role:'professional',specialties:['tile'],experience_years:7});
  await person('admin');
  await call('post','/api/admin/login',null,{email:master.email,password:PASSWORD}).expect(401);
  await call('post','/api/admin/login',null,{email:ADMIN,password:'wrong'}).expect(401);
  await call('post','/api/admin/login',null,{email:ADMIN,password:PASSWORD}).expect(202);
  const {code}=mail.findLast(x=>x.kind==='admin'&&x.email===ADMIN);
  await call('post','/api/admin/confirm',null,{email:ADMIN,password:PASSWORD,code:'000000'}).expect(400);
  admin=(await call('post','/api/admin/confirm',null,{email:ADMIN,password:PASSWORD,code}).expect(200)).body.token;
  // Сесії не взаємозамінні: звичайна не відкриває панель, адмінська не працює як користувацька.
  await call('get','/api/admin/overview',master).expect(401);await call('get','/api/admin/overview').expect(401);
  await call('get','/api/workspace',admin).expect(401);
  assert.equal((await call('get','/api/admin/overview',admin).expect(200)).body.daily.length,30);
  const closed=createApp({...cfg,admins:[]},async()=>{});
  await request(closed).post('/api/admin/login').send({email:ADMIN,password:PASSWORD}).expect(503);
  await request(closed).get('/api/admin/overview').set('Authorization','Bearer '+admin).expect(401);
  assert.deepEqual(config({MONGODB_URI:'x',AUTH_SECRET:'x'.repeat(32),ADMIN_EMAILS:' One@Test.com, two@test.com ,'}).admins,['one@test.com','two@test.com']);
 });
 await t.test('admin page is served with a strict policy and is not indexed',async()=>{
  const page=await request(app).get('/admin/').expect(200);
  assert.match(page.headers['content-security-policy'],/default-src 'none'/);assert.match(page.headers['x-robots-tag'],/noindex/);assert.match(page.text,/admin\.js/);
  assert.match((await request(app).get('/privacy').expect(200)).text,/help@example\.test/);
 });
 await t.test('the website: hashed files are kept for a year, the page itself is always fresh',async()=>{
  const root=path.join(__dirname,'../public'),files=fs.readdirSync(root,{recursive:true}).map(name=>String(name).replace(/\\/g,'/'));
  const cache=async file=>(await request(app).get('/'+file).expect(200)).headers['cache-control'];
  const needed={script:/^_expo\/static\/js\/web\/.*\.js$/,font:/^assets\/.*\/Manrope_400Regular\.[0-9a-f]{32}\.ttf$/,retina:/^assets\/.*@2x\.png$/};
  for(const [what,pattern] of Object.entries(needed)){const name=files.find(file=>pattern.test(file));assert.ok(name,`у apps/backend/public немає файлу: ${what}`);assert.match(await cache(name),/immutable/,name);}
  assert.equal(await cache('icons/icon-180.png'),'public, max-age=86400');
  for(const name of ['','index.html','manifest.json','requests','listing/3f2a9c1b-0000-4000-8000-000000000001'])assert.equal(await cache(name),'no-store',name);
  for(const name of ['assets/missing.ttf','_expo/static/js/web/old-chunk.js'])await request(app).get('/'+name).set('Accept','*/*').expect(404);
 });
 await t.test('a new listing waits for the review, the reason of a rejection is shown to the author only',async()=>{
  const l=(await call('post','/api/listings',master,draft).expect(201)).body;
  await new Promise(r=>setTimeout(r,50));
  assert.deepEqual(mail.filter(x=>x.kind==='pending').map(x=>[x.email,x.code]),[[ADMIN,'1']]);
  assert.equal((await search(master)).total,0);
  const queue=(await call('get','/api/admin/listings',admin).expect(200)).body;assert.equal(queue.total,1);assert.equal(queue.items[0].author.email,master.email);assert.equal(queue.items[0].terms,undefined);
  await call('patch','/api/admin/listings/'+l.id,admin,{moderation_status:'rejected'}).expect(400);
  await call('patch','/api/admin/listings/'+l.id,admin,{moderation_status:'rejected',note:'Додайте фото робіт.'}).expect(200);
  assert.equal((await call('get','/api/listings/'+l.id,master).expect(200)).body.listing.moderation_note,'Додайте фото робіт.');
  customer=await person('customer');await call('get','/api/listings/'+l.id,customer).expect(404);
  // Після виправлення оголошення знову на перевірці, а зауваження зникає.
  const fixed=(await call('patch','/api/listings/'+l.id,master,{...draft,title:'Плитка у ванній кімнаті'}).expect(200)).body;assert.equal(fixed.moderation_status,'pending');assert.equal(fixed.moderation_note,undefined);
  await call('patch','/api/admin/listings/'+l.id,admin,{moderation_status:'approved'}).expect(200);
  const found=await search(customer,{query:'плитка ванна'});assert.deepEqual(found.items.map(i=>i.id),[l.id]);assert.equal(found.profiles[0].name,'master');
  for(const field of ['terms','place_keys','owner','indexed','moderation_note'])assert.equal(found.items[0][field],undefined,field);
  const log=(await call('get','/api/admin/audit',admin).expect(200)).body.items.map(a=>a.action);assert.ok(log.includes('listing.rejected')&&log.includes('listing.approved')&&log.includes('login'));
 });
 await t.test('a request is visible at once, and one taken down returns only after the review',async()=>{
  const ask={...draft,kind:'request',title:'Поклеїти шпалери у спальні',unit:'об’єкт',category:'painting',work_items:[]},before=mail.length;
  const l=(await call('post','/api/listings',customer,{...ask,moderation_status:'rejected'}).expect(201)).body;assert.equal(l.moderation_status,'approved');
  const seen=async()=>(await search(master,{kind:'request',query:'шпалери'})).total;
  assert.equal(await seen(),1);await new Promise(r=>setTimeout(r,50));assert.equal(mail.length,before);
  assert.equal((await call('patch','/api/listings/'+l.id,customer,{...ask,price:900}).expect(200)).body.moderation_status,'approved');
  await call('patch','/api/admin/listings/'+l.id,admin,{moderation_status:'rejected',note:'Уточніть, що саме зробити.'}).expect(200);assert.equal(await seen(),0);
  for(const price of [950,960])assert.equal((await call('patch','/api/listings/'+l.id,customer,{...ask,price}).expect(200)).body.moderation_status,'pending');
  assert.equal(await seen(),0);
  // Послуга не обходить перевірку через зміну виду.
  await call('patch','/api/admin/listings/'+l.id,admin,{moderation_status:'approved'}).expect(200);assert.equal(await seen(),1);
  assert.equal((await call('patch','/api/listings/'+l.id,customer,{...ask,kind:'service'}).expect(200)).body.moderation_status,'pending');
  assert.equal((await call('patch','/api/listings/'+l.id,customer,ask).expect(200)).body.moderation_status,'pending');
  await call('delete','/api/listings/'+l.id,customer);await m.Listing.deleteOne({_id:l.id});
 });
 await t.test('teams: the type and size are kept when an old app saves the profile',async()=>{
  team=await person('team',{role:'professional',specialties:['roof'],city:'Львів'});
  const own={name:'Бригада Дах',city:'Львів',bio:'Покрівлі під ключ',role:'professional',specialties:['roof'],experience_years:12,availability:'available',avatar_url:''};
  await call('patch','/api/profile',team,{...own,provider_type:'team',team_size:1}).expect(400);
  await call('patch','/api/profile',team,{...own,provider_type:'company'}).expect(400);
  await call('patch','/api/profile',team,{...own,provider_type:'team',team_size:5}).expect(200);
  await call('patch','/api/profile',team,own).expect(200);
  const {profile}=(await call('get','/api/workspace',team)).body;assert.equal(profile.provider_type,'team');assert.equal(profile.team_size,5);assert.equal(profile.rating,undefined);
 });
 await t.test('masters are found by a service or by the trade, customers are not',async()=>{
  const ids=async criteria=>(await search(customer,{kind:'master',...criteria})).masters.map(x=>x.id).sort();
  assert.deepEqual(await ids({}),[master.id,team.id].sort());
  assert.deepEqual(await ids({provider:'team'}),[team.id]);
  assert.deepEqual(await ids({category:'roof',city:'Львівська область'}),[team.id]);
  assert.deepEqual(await ids({query:'покрівля'}),[team.id]);
  assert.deepEqual(await ids({max:900}),[master.id]);
  const {masters:[card]}=await search(customer,{kind:'master',category:'tile'});assert.deepEqual([card.price,card.unit,card.services,card.profile.experience_years],[800,'м²',1,7]);
  assert.ok(!JSON.stringify(card).includes('@test.com'));
 });
 await t.test('search input is validated',async()=>{
  await call('post','/api/search',null,{kind:'service'}).expect(401);
  for(const bad of [{kind:'all'},{query:{$ne:''}},{query:'x'.repeat(121)},{min:'100'},{min:-1},{works:'tile'},{works:[{$ne:1}]},{category:'x'},{limit:41},{offset:-1},{offset:1.5},{facets:['owner']},{urgency:'now'},{provider:'all'}])
   await call('post','/api/search',customer,{kind:'service',...bad}).expect(400);
  // Невідомі сортування та критерії з новішої версії застосунку не ламають пошук.
  assert.equal((await search(customer,{sort:'distance',extras:['verified']})).total,1);
  // Спецсимволи в запиті — це просто символи.
  assert.equal((await search(customer,{query:'.*'})).total,1);assert.equal((await search(customer,{query:'плитка (космодром+)+$'})).anyWord,true);
 });
 let order;
 await t.test('the owner of a published request invites a listed master',async()=>{
  const job=await publish(customer,{kind:'request',title:'Покласти плитку у ванній',unit:'об’єкт',price:20000,urgency:'week'});
  await call('post','/api/conversations',customer,{listing_id:job.id,peer_id:customer.id}).expect(404);
  const stranger=await person('stranger');await call('post','/api/conversations',customer,{listing_id:job.id,peer_id:stranger.id}).expect(404);
  const chat=(await call('post','/api/conversations',customer,{listing_id:job.id,peer_id:team.id}).expect(200)).body;assert.ok([chat.participant_a,chat.participant_b].includes(team.id));
  const {picks}=(await call('get','/api/recommendations',customer).expect(200)).body;
  assert.deepEqual(picks.map(p=>[p.id,p.listing_id,p.result.masters.map(x=>x.id)]),[['for-request',job.id,[master.id]]]);assert.deepEqual(picks[0].result.reasons[master.id],['Для вашої заявки','Ваше місто']);
  const forMaster=(await call('get','/api/recommendations',master).expect(200)).body.picks;assert.deepEqual(forMaster.map(p=>[p.id,p.result.items.map(l=>l.id)]),[['for-trade',[job.id]]]);
  const offer=(await call('post',`/api/requests/${job.id}/offers`,master,{message:'Зроблю за тиждень',price:18000}).expect(201)).body;
  // Замовник бачить ім’я майстра з пропозиції, навіть коли каталог не завантажено.
  assert.ok((await call('get','/api/workspace?scope=own',customer)).body.profiles.some(p=>p.id===master.id));
  order=(await call('post',`/api/offers/${offer.id}/accept`,customer).expect(201)).body;
 });
 await t.test('a review needs a finished order and changes the rating everywhere',async()=>{
  const url=`/api/orders/${order.id}/review`;
  await call('put',url,customer,{rating:5}).expect(409);
  await call('patch',`/api/orders/${order.id}/status`,master,{status:'in_progress'}).expect(200);
  await call('patch',`/api/orders/${order.id}/status`,customer,{status:'completed'}).expect(200);
  await call('put',url,master,{rating:5}).expect(404);await call('put',url,customer,{rating:6}).expect(400);await call('put',url,customer,{rating:4.5}).expect(400);
  await call('put',url,customer,{rating:3,text:'Довго'}).expect(200);await call('put',url,customer,{rating:5,text:'Акуратні шви'}).expect(200);
  assert.equal(await m.Review.countDocuments({order_id:order.id}),1);
  const page=(await call('get','/api/members/'+master.id,customer).expect(200)).body;
  assert.deepEqual([page.profile.rating,page.profile.reviews,page.profile.jobs],[5,1,1]);assert.deepEqual(page.reviews.map(r=>[r.rating,r.text,r.author,r.category]),[[5,'Акуратні шви','customer','tile']]);assert.equal(page.listings.length,1);
  assert.equal((await search(customer,{extras:['rated']})).total,1);assert.deepEqual((await call('get','/api/workspace',customer)).body.reviews.map(r=>r.order_id),[order.id]);
  const [review]=(await call('get','/api/admin/reviews',admin).expect(200)).body.items;
  await call('patch','/api/admin/reviews/'+review.id,admin,{status:'hidden'}).expect(200);
  assert.equal((await search(customer,{extras:['rated']})).total,0);assert.equal((await call('get','/api/members/'+master.id,customer)).body.profile.rating,undefined);
  await call('patch','/api/admin/reviews/'+review.id,admin,{status:'published'}).expect(200);
 });
 await t.test('a profile without public activity is not open to strangers',async()=>{
  const quiet=await person('quiet');await call('get','/api/members/'+quiet.id,team).expect(404);await call('get','/api/members/'+quiet.id,quiet).expect(200);
  await call('get','/api/members/'+customer.id,team).expect(200); // спільний чат про заявку
  await call('get','/api/members/unknown',team).expect(404);
 });
 await t.test('blocking hides a master from the search and pages',async()=>{
  await call('put','/api/blocks/'+master.id,customer).expect(200);
  assert.equal((await search(customer)).total,0);assert.deepEqual((await search(customer,{kind:'master'})).masters.map(x=>x.id),[team.id]);
  await call('get','/api/members/'+master.id,customer).expect(404);await call('delete','/api/blocks/'+master.id,customer).expect(200);
 });
 await t.test('a banned account loses access and disappears, unbanning brings it back',async()=>{
  const listing=(await search(customer)).items[0];
  await call('post','/api/reports',customer,{reported_id:master.id,listing_id:listing.id,reason:'Не прийшов на об’єкт'}).expect(201);
  const [report]=(await call('get','/api/admin/reports',admin).expect(200)).body.items;assert.equal(report.listing_title,listing.title);assert.equal(report.reported.name,'master');
  await call('patch','/api/admin/users/'+master.id,admin,{banned:true}).expect(400);
  const self=await m.User.findOne({email:ADMIN});await call('patch','/api/admin/users/'+self._id,admin,{banned:true,reason:'Перевірка'}).expect(400);
  await call('patch','/api/admin/users/'+master.id,admin,{banned:true,reason:'Скарги замовників'}).expect(200);
  await call('get','/api/workspace',master).expect(401);
  assert.equal((await call('post','/api/auth/login',null,{email:master.email,password:PASSWORD}).expect(403)).body.code,'banned');
  assert.equal((await search(customer)).total,0);await call('get','/api/listings/'+listing.id,customer).expect(404);await call('get','/api/members/'+master.id,customer).expect(404);
  assert.ok(!(await call('get','/api/workspace',team)).body.listings.some(l=>l.id===listing.id),'old apps do not see it either');
  assert.equal((await call('get','/api/admin/users?filter=banned',admin)).body.items[0].ban_reason,'Скарги замовників');
  await call('patch','/api/admin/reports/'+report.id,admin,{status:'resolved',resolution:'Заблоковано'}).expect(200);assert.equal((await call('get','/api/admin/reports',admin)).body.total,0);
  await call('patch','/api/admin/users/'+master.id,admin,{banned:false}).expect(200);
  master.token=(await call('post','/api/auth/login',null,{email:master.email,password:PASSWORD}).expect(200)).body.token;assert.equal((await search(customer)).total,1);
 });
 await t.test('admin panel searches people and never returns phones or passwords',async()=>{
  await call('patch','/api/settings',customer,{phone:'+380671234567',newsletter_opt_in:false}).expect(200);
  const users=(await call('get','/api/admin/users?q=CUSTOMER',admin).expect(200)).body;assert.deepEqual(users.items.map(u=>u.email),[customer.email]);assert.ok(!JSON.stringify(users).includes('38067'));assert.ok(!JSON.stringify(users).includes('passwordHash'));
  await call('get','/api/admin/users?q=(a%2B)%2B%24',admin).expect(200);await call('get','/api/admin/users?q=1&q=2',admin).expect(400);
 });
 await t.test('a small workspace has own and saved listings, the old one has the whole catalogue',async()=>{
  const [listing]=(await search(customer)).items;
  assert.equal((await call('get','/api/workspace?scope=own',team)).body.listings.some(l=>l.id===listing.id),false);assert.equal((await call('get','/api/workspace',team)).body.listings.some(l=>l.id===listing.id),true);
  await call('put','/api/favorites/'+listing.id,team).expect(200);assert.equal((await call('get','/api/workspace?scope=own',team)).body.listings.some(l=>l.id===listing.id),true);
 });

 await t.test('the server and the app find the same on 400 random searches',async()=>{
  const next=random(20261214),pick=list=>list[Math.floor(next()*list.length)],chance=p=>next()<p;
  const cities=['Рівне','Дубно','Львів','Київ','Бровари','Шпанів, Рівненський район','Невідоме село','Миколаїв','Миколаїв, Стрийський район','м. Рівне'],places=['','','Рівне','Рівненська область','Рівненський район','Львівська область','Київ','Миколаїв','Невідоме село'];
  const ids=domain.categories.map(x=>x.id).slice(0,6),units=['м²','точка','об’єкт'],prices=[null,0,100,450,450,900,5000],queries=['','','','ремонт','плитка','електрик Рівне','ремонт стін','бригада','космодром плитка','розетки'];
  const people=[];
  for(let i=0;i<14;i++){
   const u=await m.User.create({email:`r${i}@test.com`,verified:true,passwordHash:'',profile:{name:pick(['Іван','Олена','Бригада Простір'])+' '+i,city:pick(cities),bio:pick(['','Ремонт квартир і будинків']),role:chance(0.7)?'professional':'customer',specialties:chance(0.7)?[pick(ids),pick(ids)].filter((x,n,all)=>all.indexOf(x)===n):[],experience_years:Math.floor(next()*12),availability:chance(0.3)?'busy':'available',...(chance(0.4)?{provider_type:pick(['team','master'])}:{})}});
   for(let r=0;r<Math.floor(next()*4);r++)await m.Review.create({order_id:`o${i}-${r}`,author_id:'x',provider_id:u._id,rating:3+Math.floor(next()*3)});
   people.push(u._id);
  }
  for(let i=0;i<110;i++){
   const category=pick(ids),input={kind:chance(0.6)?'service':'request',title:pick(['Ремонт під ключ','Укладання плитки','Електрика в будинку','Послуги для дому'])+' '+i,description:pick(['Працюємо охайно та вчасно','Ремонт стін і стелі','Розетки, щитки, освітлення']),category,city:pick(cities),price:pick(prices),unit:pick(units),team_name:chance(0.3)?'Бригада Простір':'',images:chance(0.5)?['https://api.example.test/api/media/'+i]:[],work_items:chance(0.6)?[pick(domain.workItems[category]),pick(domain.workItems[category])].filter((x,n,all)=>all.indexOf(x)===n):[]};
   await m.Listing.create({...input,urgency:input.kind==='request'?pick(['urgent','week','month']):undefined,owner_id:pick(people),status:chance(0.9)?'active':'closed',moderation_status:chance(0.9)?'approved':'pending',created_at:new Date(Date.now()-Math.floor(next()*20)*86400000-i*1000)});
  }
  // Документи створено без полів пошуку, як у старій версії: їх додає перерахунок на старті.
  const counted=await reindex();assert.ok(counted.listings>=110&&counted.users>=14,JSON.stringify(counted));assert.deepEqual(await reindex(),{listings:0,users:0});
  const listings=(await m.Listing.find({}).lean()).map(l=>({...JSON.parse(JSON.stringify(wireListing(l,''))),price:l.price??null})),profiles=(await m.User.find({verified:true}).lean()).map(u=>({bio:'',city:'',...publicProfile(u)}));
  const all={listings,profiles,blocked:[]};let found=0,relaxed=0;
  for(let i=0;i<400;i++){
   const kind=pick(['service','request','master']),category=chance(0.5)?pick(ids):'all',facets=['category','work','city'];
   const body={kind,query:pick(queries),city:pick(places),category,works:category!=='all'&&chance(0.4)?[pick(domain.workItems[category]),pick(domain.workItems[category])]:[],min:chance(0.15)?pick([0,100,400]):null,max:chance(0.2)?pick([100,450,1000]):null,unit:chance(0.15)?pick(units):'',urgency:chance(0.2)?pick(['urgent','week']):'any',provider:chance(0.2)?pick(['team','master']):'any',extras:['photos','priced','fresh','available','experienced','rated'].filter(()=>chance(0.1)),sort:pick(domain.sortsFor[kind]),offset:chance(0.2)?5:0,limit:20,facets};
   const server=await search(customer,body),criteria=domain.normalizeCriteria({...body,anyWord:false});
   const local=domain.searchLocal(all,criteria,{offset:body.offset,limit:20,facets},null);
   const label=JSON.stringify(body);found+=server.total?1:0;relaxed+=server.anyWord?1:0;
   assert.equal(server.total,local.total,label);assert.equal(server.anyWord,local.anyWord,label);
   const sorted=f=>({category:Object.entries(f.category).sort(),work:Object.entries(f.work).sort(),city:f.city.map(([c,n])=>[[...c].sort().join('|'),n]).sort()});
   assert.deepEqual(sorted(server.facets),sorted(local.facets),label);
   const rows=r=>(kind==='master'?r.masters:r.items).map(x=>x.id);
   if(body.sort!=='recommended')assert.deepEqual(rows(server),rows(local),label);
   else if(server.total<=20&&!body.offset)assert.deepEqual(rows(server).sort(),rows(local).sort(),label);
   if(kind==='master'&&body.sort!=='recommended')assert.deepEqual(server.masters,JSON.parse(JSON.stringify(local.masters)),label);
  }
  assert.ok(found>150&&found<390&&relaxed>5,`перевірка змістовна: знайдено ${found}, частковий збіг ${relaxed}`);
 });
 await t.test('pages of recommendations do not repeat and end with the total',async()=>{
  const seen=[];let total=1;for(let offset=0;offset<total;offset+=15){const page=await search(customer,{offset,limit:15,sort:'recommended'});total=page.total;seen.push(...page.items.map(l=>l.id));assert.ok(page.items.length);}
  assert.equal(seen.length,total);assert.equal(new Set(seen).size,total);
 });
 await t.test('deleting the author removes the review and recounts the rating',async()=>{
  assert.equal((await call('get','/api/members/'+master.id,team)).body.profile.rating,5);
  await call('delete','/api/account',customer).expect(200);assert.equal(await m.Review.countDocuments({author_id:customer.id}),0);
  assert.equal((await call('get','/api/members/'+master.id,team)).body.profile.rating,undefined);
 });
 }finally{if(real){await mongoose.disconnect();await repl.stop();}}
});
