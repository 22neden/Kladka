// Адмінпанель: сторінка /admin і маршрути /api/admin. Доступ мають лише адреси з ADMIN_EMAILS, вхід — пароль і код із листа.
const express=require('express');
const path=require('node:path');
const m=require('./models');
const {fail,hash,token,text,email,choice,verifyPassword,wire}=require('./security');
const {published,moderateListing,syncUser}=require('./search-index');
const {categories}=require('./domain');
const PAGE=30;
const DAY=86400000;
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const categoryTitle=id=>categories.find(x=>x.id===id)?.title||'';
// Приховані й закриті автором оголошення на перевірку не чекають: їх ніхто не бачить.
const waiting={moderation_status:'pending',status:'active'};
const dayOf=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'});

function registerAdmin(app,c,{issue,consume,limit}) {
 const admins=c.admins||[];
 const csp=["default-src 'none'","script-src 'self'","style-src 'self'",`img-src 'self' data: ${new URL(c.publicUrl).origin}`,"connect-src 'self'","base-uri 'none'","form-action 'none'","frame-ancestors 'none'"].join('; ');
 app.use('/admin',(_req,res,next)=>{res.set({'Content-Security-Policy':csp,'X-Robots-Tag':'noindex, nofollow'});next();},express.static(path.join(__dirname,'..','admin')));

 /** Wrong address, wrong password and a user without access look the same from outside. */
 async function credentials(b){
  if(!admins.length)fail(503,'Адмінпанель вимкнено: на сервері не задано ADMIN_EMAILS.');
  const e=email(b.email);await limit('admin:'+e,10,900000);
  const u=await m.User.findOne({email:e,verified:true,deleting:false,banned_at:null});
  if(!await verifyPassword(b.password,u?.passwordHash)||!admins.includes(e))fail(401,'Неправильний email або пароль.','invalid_credentials');
  return u;
 }
 async function admin(req,_res,next){
  const raw=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const s=raw?await m.Session.findOne({hash:hash(raw),kind:'admin',expires:{$gt:new Date()}}):null;
  const u=s?await m.User.findOne({_id:s.user_id,verified:true,deleting:false,banned_at:null}):null;
  if(!u||!admins.includes(u.email))fail(401,'Увійдіть в адмінпанель.','session_expired');
  req.user=u;req.session=s;next();
 }
 const log=(req,action,target,target_id,title='',note='')=>m.Audit.create({admin_id:req.user._id,admin_email:req.user.email,action,target,target_id,title,note});
 const offsetOf=req=>{const n=Number(req.query.offset||0);if(!Number.isInteger(n)||n<0||n>100000)fail(400,'Перевірте сторінку.');return n;};
 const words=value=>value===undefined?'':text(value,0,120);
 async function page(M,query,req,sort={created_at:-1,_id:1},hide=''){
  const [total,rows]=await Promise.all([M.countDocuments(query),M.find(query).select(hide).sort(sort).skip(offsetOf(req)).limit(PAGE).lean()]);
  return {total,rows};
 }
 async function people(ids){
  const users=await m.User.find({_id:{$in:[...new Set(ids.filter(Boolean))]}}).select('email profile banned_at').lean();
  return new Map(users.map(u=>[u._id,{id:u._id,name:u.profile?.name||'',city:u.profile?.city||'',email:u.email,banned:Boolean(u.banned_at)}]));
 }
 async function titles(ids){return new Map((await m.Listing.find({_id:{$in:[...new Set(ids.filter(Boolean))]}}).select('title').lean()).map(l=>[l._id,l.title]));}
 const listingRow=(l,owners)=>{const {terms,place_keys,priced,owner,indexed,...rest}=wire(l);return {...rest,category_title:categoryTitle(l.category),author:owners.get(l.owner_id)||null};};

 app.post('/api/admin/login',async(req,res)=>{await issue(await credentials(req.body),'admin');res.status(202).json({ok:true});});
 app.post('/api/admin/confirm',async(req,res)=>{
  const u=await credentials(req.body);await consume(u,'admin',req.body.code);
  const raw=token();await m.Session.create({user_id:u._id,hash:hash(raw),kind:'admin',expires:new Date(Date.now()+12*3600000)});
  req.user=u;await log(req,'login','user',u._id);res.json({token:raw,email:u.email});
 });
 app.post('/api/admin/logout',admin,async(req,res)=>{await m.Session.deleteOne({_id:req.session._id});res.json({ok:true});});

 app.get('/api/admin/overview',admin,async(_req,res)=>{
  const since=new Date(Date.now()-29*DAY),week=new Date(Date.now()-7*DAY),count=(M,q)=>M.countDocuments(q);
  const [users,newUsers,professionals,banned,pending,services,requests,offers,orders,completed,reports,reviews]=await Promise.all([
   count(m.User,{verified:true}),count(m.User,{verified:true,created_at:{$gte:week}}),count(m.User,{verified:true,'profile.role':'professional'}),count(m.User,{banned_at:{$type:'date'}}),
   count(m.Listing,waiting),count(m.Listing,{kind:'service',...published}),count(m.Listing,{kind:'request',...published}),
   count(m.Offer,{}),count(m.Order,{status:{$in:['accepted','in_progress']}}),count(m.Order,{status:'completed'}),count(m.Report,{status:{$ne:'resolved'}}),count(m.Review,{status:'published'}),
  ]);
  const perDay=async(M,query={})=>{const days={};for(const row of await M.find({...query,created_at:{$gte:since}}).select('created_at').lean()){const day=dayOf.format(row.created_at);days[day]=(days[day]||0)+1;}return days;};
  const [u,l,o]=await Promise.all([perDay(m.User,{verified:true}),perDay(m.Listing),perDay(m.Order)]);
  const daily=Array.from({length:30},(_,i)=>dayOf.format(new Date(since.getTime()+i*DAY))).map(day=>({day,users:u[day]||0,listings:l[day]||0,orders:o[day]||0}));
  res.json({counts:{users,newUsers,professionals,banned,pending,services,requests,offers,orders,completed,reports,reviews},daily,moderation:c.moderation});
 });

 app.get('/api/admin/listings',admin,async(req,res)=>{
  const status=choice(req.query.status||'pending',['pending','approved','rejected','all']),kind=choice(req.query.kind||'all',['service','request','all']),q=words(req.query.q);
  const query={...(status==='all'?{}:status==='pending'?waiting:{moderation_status:status}),...(kind==='all'?{}:{kind}),...(req.query.owner?{owner_id:text(req.query.owner,1,80)}:{}),...(q?{$or:[{title:{$regex:escape(q),$options:'i'}},{city:{$regex:escape(q),$options:'i'}},{team_name:{$regex:escape(q),$options:'i'}},{_id:q}]}:{})};
  // Черга на перевірку йде від найдавніших: хто довше чекає, того дивимося першим.
  const {total,rows}=await page(m.Listing,query,req,{created_at:status==='pending'?1:-1,_id:1},'-terms -place_keys');
  const owners=await people(rows.map(l=>l.owner_id));res.json({total,items:rows.map(l=>listingRow(l,owners))});
 });
 app.patch('/api/admin/listings/:id',admin,async(req,res)=>{
  const status=choice(req.body.moderation_status,['approved','rejected','pending']),note=text(req.body.note||'',0,500);
  if(status==='rejected'&&note.length<3)fail(400,'Напишіть автору, що саме виправити.');
  const l=await moderateListing(text(req.params.id,1,80),status,note);if(!l)fail(404,'Оголошення не знайдено.');
  await log(req,'listing.'+status,'listing',l._id,l.title,note);
  res.json(listingRow(l,await people([l.owner_id])));
 });

 app.get('/api/admin/users',admin,async(req,res)=>{
  const filter=choice(req.query.filter||'all',['all','professional','trusted','customer','banned','unverified']),q=words(req.query.q);
  const query={...(filter==='professional'||filter==='customer'?{'profile.role':filter}:filter==='trusted'?{trusted_at:{$type:'date'}}:filter==='banned'?{banned_at:{$type:'date'}}:filter==='unverified'?{verified:false}:{}),...(q?{$or:[{email:{$regex:escape(q.toLowerCase())}},{'profile.name':{$regex:escape(q),$options:'i'}},{'profile.city':{$regex:escape(q),$options:'i'}},{_id:q}]}:{})};
  const {total,rows}=await page(m.User,query,req,{created_at:-1,_id:1},'email profile verified trusted_at banned_at ban_reason stats provider created_at');
  const items=await Promise.all(rows.map(async u=>({
   id:u._id,email:u.email,verified:u.verified,admin:admins.includes(u.email),provider:u.provider||'email',created_at:u.created_at,trusted_at:u.trusted_at||null,banned_at:u.banned_at||null,ban_reason:u.ban_reason||'',
   profile:u.profile||{},stats:u.stats||{},listings:await m.Listing.countDocuments({owner_id:u._id}),reports:await m.Report.countDocuments({reported_id:u._id}),
  })));
  res.json({total,items});
 });
 app.patch('/api/admin/users/:id',admin,async(req,res)=>{
  const banned=req.body.banned;if(typeof banned!=='boolean')fail(400,'Перевірте дію.');
  const reason=text(req.body.reason||'',0,500);if(banned&&reason.length<3)fail(400,'Вкажіть причину блокування.');
  const u=await m.User.findOne({_id:text(req.params.id,1,80)});if(!u)fail(404,'Користувача не знайдено.');
  if(banned&&admins.includes(u.email))fail(400,'Адміністратора заблокувати не можна. Спершу приберіть адресу з ADMIN_EMAILS.');
  await m.User.updateOne({_id:u._id},{$set:{banned_at:banned?new Date():null,ban_reason:banned?reason:''}});
  if(banned)await m.Session.deleteMany({user_id:u._id});
  await syncUser(u._id);await log(req,banned?'user.banned':'user.unbanned','user',u._id,u.email,reason);res.json({ok:true});
 });

 // Позначка «Перевірено». Що саме перевірено, адміністратор записує в журнал: бачать лише адміністратори.
 app.patch('/api/admin/users/:id/trust',admin,async(req,res)=>{
  const trusted=req.body.trusted;if(typeof trusted!=='boolean')fail(400,'Перевірте дію.');
  const note=text(req.body.note||'',0,500);if(trusted&&note.length<3)fail(400,'Запишіть, що саме перевірили.');
  const u=await m.User.findOne({_id:text(req.params.id,1,80)});if(!u)fail(404,'Користувача не знайдено.');
  if(trusted&&(u.profile?.role!=='professional'||!u.verified||u.banned_at))fail(400,'Позначку отримують лише майстри й бригади з підтвердженим email.');
  await m.User.updateOne({_id:u._id},{$set:{trusted_at:trusted?new Date():null}});
  await log(req,trusted?'user.trusted':'user.untrusted','user',u._id,u.email,note);res.json({ok:true});
 });

 app.get('/api/admin/reports',admin,async(req,res)=>{
  const status=choice(req.query.status||'open',['open','resolved']);
  // Старі скарги не мають статусу, тож вважаємо їх відкритими.
  const {total,rows}=await page(m.Report,status==='open'?{status:{$ne:'resolved'}}:{status},req);
  const users=await people(rows.flatMap(r=>[r.reporter_id,r.reported_id])),names=await titles(rows.map(r=>r.listing_id));
  res.json({total,items:rows.map(r=>({...wire(r),reporter:users.get(r.reporter_id)||null,reported:users.get(r.reported_id)||null,listing_title:names.get(r.listing_id)||''}))});
 });
 app.patch('/api/admin/reports/:id',admin,async(req,res)=>{
  const status=choice(req.body.status,['open','resolved']),resolution=text(req.body.resolution||'',0,500);
  const r=await m.Report.findOneAndUpdate({_id:text(req.params.id,1,80)},{$set:{status,resolution,resolved_at:status==='resolved'?new Date():null}},{returnDocument:'after'});if(!r)fail(404,'Скаргу не знайдено.');
  await log(req,'report.'+status,'report',r._id,r.reason.slice(0,120),resolution);res.json(wire(r));
 });

 app.get('/api/admin/reviews',admin,async(req,res)=>{
  const status=choice(req.query.status||'all',['all','published','hidden']),{total,rows}=await page(m.Review,status==='all'?{}:{status},req);
  const users=await people(rows.flatMap(r=>[r.author_id,r.provider_id]));res.json({total,items:rows.map(r=>({...wire(r),category_title:categoryTitle(r.category),author:users.get(r.author_id)||null,provider:users.get(r.provider_id)||null}))});
 });
 app.patch('/api/admin/reviews/:id',admin,async(req,res)=>{
  const status=choice(req.body.status,['published','hidden']),note=text(req.body.note||'',0,500);
  const r=await m.Review.findOneAndUpdate({_id:text(req.params.id,1,80)},{$set:{status}},{returnDocument:'after'});if(!r)fail(404,'Відгук не знайдено.');
  await syncUser(r.provider_id);await log(req,'review.'+status,'review',r._id,r.text.slice(0,120),note);res.json(wire(r));
 });
 app.get('/api/admin/audit',admin,async(req,res)=>{const {total,rows}=await page(m.Audit,{},req);res.json({total,items:rows.map(wire)});});
}
module.exports={registerAdmin};
