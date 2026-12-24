// Пошук послуг, заявок і майстрів, рекомендації та сторінки оголошення й користувача.
const m=require('./models');
const domain=require('./domain');
const {fail,text,choice,publicProfile,wireListing}=require('./security');
const {published,asListing}=require('./search-index');
const PAGE=40;
const POOL=400; // стільки найновіших оголошень сортуємо за рекомендаціями, решта йде за датою
const MASTERS=3000;
const newest={created_at:-1,_id:1};
const sorts={newest,price:{priced:-1,price:1,...newest},price_desc:{priced:-1,price:-1,...newest},rating:{'owner.rank':-1,...newest}};
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** Words of the query as index conditions: every one must be found, or with anyWord at least one. */
function wordsQuery(c){
 const words=domain.queryStems(c.query).map(s=>({terms:{$regex:'^'+escape(s)}}));
 return words.length?[c.anyWord?{$or:words}:{$and:words}]:[];
}
/** The same rules as matchesListing in the app; tests compare both. */
function listingQuery(c,hidden,now){
 const q={kind:c.kind,...published,owner_id:{$nin:hidden},'owner.active':{$ne:false}};
 const places=domain.placeCriteria(c.city);if(places)q.place_keys={$in:places};
 if(c.category!=='all')q.category=c.category;
 if(c.works.length)q.work_items={$in:c.works};
 if(c.min!==null||c.max!==null)q.price={...(c.min===null?{}:{$gte:c.min}),...(c.max===null?{}:{$lte:c.max})};
 if(c.unit)q.unit=c.unit;
 if(c.urgency!=='any')q.urgency=c.urgency;
 if(c.provider!=='any')q['owner.type']=c.provider==='team'?'team':{$ne:'team'};
 const has=extra=>c.extras.includes(extra);
 if(has('photos'))q['images.0']={$exists:true};
 if(has('priced'))q.priced=true;
 if(has('fresh'))q.created_at={$gte:new Date(now-domain.FRESH_MS)};
 if(has('available'))q['owner.busy']={$ne:true};
 if(has('experienced'))q['owner.years']={$gte:domain.EXPERIENCED_YEARS};
 if(has('rated'))q['owner.rating']={$gte:domain.GOOD_RATING};
 const words=wordsQuery(c);if(words.length)q.$and=words;
 return q;
}
const reasonsOf=rows=>Object.fromEntries(rows.filter(r=>r.reasons.length).map(r=>[r.item._id,r.reasons]));
const ownerProfile=l=>({id:l.owner_id,rating:l.owner?.rating,reviews:l.owner?.reviews,experience_years:l.owner?.years,availability:l.owner?.busy?'busy':'available'});
const withoutTerms='-terms -place_keys';

async function listings(c,page,viewer,hidden,now,uid){
 const query=listingQuery(c,hidden,now),total=await m.Listing.countDocuments(query);
 let rows=[];
 if(page.limit&&total){
  const find=(skip,limit)=>m.Listing.find(query).sort(c.sort==='recommended'?newest:sorts[c.sort]).skip(skip).limit(limit);
  if(c.sort==='recommended'){
   const stems=domain.queryStems(c.query),pool=await find(0,POOL).select(stems.length?'-place_keys':withoutTerms).lean();
   const ranked=domain.rankItems(pool,l=>({owner:ownerProfile(l),offers:[{...l,price:l.price??null,images:l.images||[]}],relevance:domain.listingRelevance(l,stems,l.terms||[])}),viewer,now)
    .sort((a,b)=>b.score-a.score||b.item.created_at-a.item.created_at||(a.item._id<b.item._id?-1:1));
   rows=ranked.slice(page.offset,page.offset+page.limit);
   const rest=page.limit-rows.length;
   if(rest&&total>POOL)rows.push(...(await find(Math.max(page.offset,POOL),rest).select(withoutTerms).lean()).map(item=>({item,reasons:[]})));
  }else rows=(await find(page.offset,page.limit).select(withoutTerms).lean()).map(item=>({item,reasons:[]}));
 }
 const owners=[...new Set(rows.map(r=>r.item.owner_id))];
 const profiles=owners.length?await m.User.find({_id:{$in:owners},deleting:false}).select('profile stats trusted_at').lean():[];
 const facets={},count=async(changes,...steps)=>m.Listing.aggregate([{$match:listingQuery({...c,...changes},hidden,now)},...steps]);
 const anyKind={category:'all',works:[]};
 if(page.facets.includes('category')){
  const groups=await count(anyKind,{$group:{_id:'$category',n:{$sum:1}}});
  facets.category={all:groups.reduce((sum,g)=>sum+g.n,0),...Object.fromEntries(groups.map(g=>[g._id,g.n]))};
 }
 if(page.facets.includes('work')){
  const groups=await count(anyKind,{$project:{category:1,work_items:{$setUnion:['$work_items',[]]}}},{$unwind:'$work_items'},{$group:{_id:{category:'$category',work:'$work_items'},n:{$sum:1}}});
  facets.work=Object.fromEntries(groups.filter(g=>domain.workItems[g._id.category]?.includes(g._id.work)).map(g=>[g._id.work,g.n]));
 }
 if(page.facets.includes('city'))facets.city=(await count({city:''},{$group:{_id:'$city',n:{$sum:1}}})).map(g=>[[g._id],g.n]);
 return {total,anyWord:c.anyWord,items:rows.map(r=>wireListing(r.item,uid)),masters:[],profiles:profiles.map(publicProfile),reasons:reasonsOf(rows),facets};
}

/** Masters are matched by the shared rules in memory: one person combines a profile and many services. */
async function masters(c,page,viewer,hidden,now){
 const owners=await m.Listing.distinct('owner_id',{kind:'service',...published,owner_id:{$nin:hidden}});
 const users=await m.User.find({verified:true,deleting:false,banned_at:null,_id:{$nin:hidden},$and:[{$or:[{_id:{$in:owners}},{'profile.role':'professional','profile.specialties.0':{$exists:true}}]},...wordsQuery(c)]})
  .select('profile stats trusted_at'+(c.query?' terms':'')).sort({_id:1}).limit(MASTERS).lean();
 const services=new Map(users.map(u=>[u._id,[]]));
 for(const l of await m.Listing.find({kind:'service',...published,owner_id:{$in:[...services.keys()]}}).select('owner_id kind category city price unit images work_items title team_name created_at').sort(newest).lean())services.get(l.owner_id)?.push(asListing(l));
 return domain.searchMasters(users.map(u=>({profile:{bio:'',city:'',...publicProfile(u)},services:services.get(u._id),terms:u.terms})),c,page,viewer,now);
}

async function search(c,page,{viewer=null,hidden=[],uid='',now=Date.now()}={}){
 const run=criteria=>criteria.kind==='master'?masters(criteria,page,viewer,hidden,now):listings(criteria,page,viewer,hidden,now,uid);
 const exact=await run(c);
 // Усіх слів разом немає ніде: показуємо те, де є хоча б частина, і позначаємо це у відповіді.
 return exact.total||c.anyWord||domain.queryStems(c.query).length<2?exact:run({...c,anyWord:true});
}

/** Whether a customer may invite this person: an available account that is found in the search of masters. */
async function isOpenMaster(id){
 const u=await m.User.findOne({_id:id,verified:true,deleting:false,banned_at:null}).lean();
 return Boolean(u)&&(Boolean(await m.Listing.exists({owner_id:id,kind:'service',...published}))||domain.isMaster({profile:{city:'',...publicProfile(u)},services:[]}));
}

function criteriaInput(b){
 const amount=v=>{if(v===undefined||v===null)return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>100000000)fail(400,'Перевірте ціну.');return v;};
 const list=v=>{if(v===undefined)return [];if(!Array.isArray(v)||v.length>60||v.some(x=>typeof x!=='string'||x.length>180))fail(400,'Перевірте фільтри пошуку.');return [...new Set(v)];};
 return domain.normalizeCriteria({
  kind:choice(b.kind,['service','request','master']),query:text(b.query??'',0,120),city:text(b.city??'',0,80),category:choice(b.category??'all',['all',...domain.categories.map(x=>x.id)]),
  works:list(b.works),min:amount(b.min),max:amount(b.max),unit:text(b.unit??'',0,30),urgency:choice(b.urgency??'any',['any','urgent','week','month']),provider:choice(b.provider??'any',['any','master','team']),
  extras:list(b.extras),sort:typeof b.sort==='string'?b.sort:'recommended',anyWord:b.anyWord===true,
 });
}
function pageInput(b){
 const whole=(v,fallback,max)=>{if(v===undefined)return fallback;if(!Number.isInteger(v)||v<0||v>max)fail(400,'Перевірте сторінку пошуку.');return v;};
 const facets=b.facets===undefined?[]:b.facets;if(!Array.isArray(facets)||facets.some(f=>!['category','work','city'].includes(f)))fail(400,'Перевірте лічильники пошуку.');
 return {offset:whole(b.offset,0,20000),limit:whole(b.limit,20,PAGE),facets};
}

function registerSearch(app,{auth,limit,isBlocked}){
 const hiddenFor=async uid=>(await m.Block.find({$or:[{blocker_id:uid},{blocked_id:uid}]}).lean()).map(b=>b.blocker_id===uid?b.blocked_id:b.blocker_id);
 async function viewerFor(user){
  const [own,saved]=await Promise.all([
   m.Listing.find({owner_id:user._id,status:'active'}).select('kind status moderation_status title category city created_at').sort(newest).limit(50).lean(),
   m.Favorite.find({user_id:user._id}).limit(100).lean(),
  ]);
  const liked=saved.length?await m.Listing.find({_id:{$in:saved.map(f=>f.listing_id)}}).select('category').lean():[];
  return {own:own.map(asListing),viewer:domain.viewerOf({specialties:[],city:'',...publicProfile(user)},own,liked)};
 }
 app.post('/api/search',auth,async(req,res)=>{
  await limit('search:'+req.user._id,300,60000);
  const c=criteriaInput(req.body),page=pageInput(req.body),hidden=await hiddenFor(req.user._id);
  const viewer=page.limit&&c.sort==='recommended'?(await viewerFor(req.user)).viewer:null;
  res.json(await search(c,page,{viewer,hidden,uid:req.user._id}));
 });
 app.get('/api/recommendations',auth,async(req,res)=>{
  await limit('search:'+req.user._id,300,60000);
  const hidden=await hiddenFor(req.user._id),{viewer,own}=await viewerFor(req.user);
  res.json({picks:await domain.collectPicks(viewer,own,(c,page)=>search(c,page,{viewer,hidden,uid:req.user._id}))});
 });
 app.get('/api/listings/:id',auth,async(req,res)=>{
  const uid=req.user._id,l=await m.Listing.findById(text(req.params.id,1,80)).lean();if(!l)fail(404,'Оголошення недоступне.');
  const open=l.status==='active'&&l.moderation_status==='approved'&&l.owner?.active!==false;
  const involved=l.owner_id===uid||await m.Order.exists({request_id:l._id,$or:[{customer_id:uid},{provider_id:uid}]})||await m.Offer.exists({request_id:l._id,provider_id:uid});
  if(!involved&&(!open||await isBlocked(uid,l.owner_id)))fail(404,'Оголошення недоступне.');
  const owner=await m.User.findOne({_id:l.owner_id,deleting:false}).select('profile stats trusted_at').lean();
  res.json({listing:wireListing(l,uid),profiles:owner?[publicProfile(owner)]:[]});
 });
 app.get('/api/members/:id',auth,async(req,res)=>{
  const uid=req.user._id,id=text(req.params.id,1,80),u=await m.User.findOne({_id:id,verified:true,deleting:false}).lean();
  if(!u||id!==uid&&(u.banned_at||await isBlocked(uid,id)))fail(404,'Профіль недоступний.');
  const rows=await m.Listing.find({owner_id:id,...published}).select(withoutTerms).sort(newest).limit(60).lean(),profile=publicProfile(u);
  const pair={$or:[{customer_id:uid,provider_id:id},{customer_id:id,provider_id:uid}]};
  // Профіль відкритий, якщо людина пропонує послуги, має оголошення або вже спілкується з вами.
  const known=id===uid||rows.length||domain.isMaster({profile:{city:'',...profile},services:[]})||await m.Conversation.exists({$or:[{participant_a:uid,participant_b:id},{participant_a:id,participant_b:uid}]})||await m.Order.exists(pair)||
   await m.Offer.exists({provider_id:id,request_id:{$in:(await m.Listing.find({owner_id:uid,kind:'request'}).select('_id').lean()).map(l=>l._id)}});
  if(!known)fail(404,'Профіль недоступний.');
  const reviews=await m.Review.find({provider_id:id,status:'published'}).sort({created_at:-1}).limit(50).lean();
  const authors=new Map((await m.User.find({_id:{$in:reviews.map(r=>r.author_id)}}).select('profile').lean()).map(a=>[a._id,a.profile]));
  res.json({profile,listings:rows.map(l=>wireListing(l,uid)),reviews:reviews.map(r=>({id:r._id,rating:r.rating,text:r.text,category:r.category,created_at:r.created_at,author:authors.get(r.author_id)?.name||'Замовник',author_city:authors.get(r.author_id)?.city||''}))});
 });
}
module.exports={registerSearch,isOpenMaster};
