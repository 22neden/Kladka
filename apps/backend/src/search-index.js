// Похідні поля для пошуку: слова, місця, дані виконавця, рейтинг. Їх рахує лише цей файл.
const m=require('./models');
const domain=require('./domain');
const {publicProfile,wire}=require('./security');
// Збільште, коли змінюються правила в apps/frontend/src/domain: сервер на старті перерахує старі документи.
const VERSION=1;
const published={status:'active',moderation_status:'approved'};
const listingIndex=l=>({terms:domain.listingTerms(l),place_keys:domain.placeKeys(l.city),priced:typeof l.price==='number',indexed:VERSION});
/** Documents as the shared rules expect them. */
const asListing=l=>({...wire(l),price:l.price??null,images:l.images||[],work_items:l.work_items||[]});
function ownerFacts(u){
 const p=u.profile||{},{rating=0,reviews=0}=u.stats||{};
 return {active:Boolean(u.verified&&!u.deleting&&!u.banned_at),type:p.provider_type==='team'?'team':'master',busy:p.availability==='busy',years:p.experience_years||0,rating,reviews,rank:domain.ratingRank(rating,reviews)};
}
/** Recounts the rating and the search words of a person, then copies them to the listings. Run after any change of the profile, listings, reviews or access. */
async function syncUser(id){
 const u=await m.User.findById(id).lean();if(!u)return;
 const [services,reviews,jobs]=await Promise.all([
  m.Listing.find({owner_id:id,kind:'service',...published}).sort({created_at:-1}).limit(100).lean(),
  m.Review.find({provider_id:id,status:'published'}).select('rating').lean(),
  m.Order.countDocuments({provider_id:id,status:'completed'}),
 ]);
 const rating=reviews.length?Math.round(reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length*10)/10:0;
 u.stats={rating,reviews:reviews.length,jobs};
 const terms=domain.masterTerms({profile:{bio:'',city:'',...publicProfile(u)},services:services.map(asListing)});
 await m.User.updateOne({_id:id},{$set:{stats:u.stats,terms,indexed:VERSION}});
 await m.Listing.updateMany({owner_id:id},{$set:{owner:ownerFacts(u)}});
}
async function indexListing(l){await m.Listing.updateOne({_id:l._id},{$set:listingIndex(asListing(l))});}
/** Brings documents written by an older version up to date. Safe to repeat: ready ones are skipped. */
async function reindex(){
 const stale={indexed:{$ne:VERSION}};
 const listings=await m.Listing.find(stale).lean();for(const l of listings)await indexListing(l);
 const users=await m.User.find(stale).select('_id').lean();for(const u of users)await syncUser(u._id);
 return {listings:listings.length,users:users.length};
}
/** Listings that waited for the first review under the old rule are published too. Ones an administrator has already decided on stay as they are. */
async function publishWaiting(){
 const waiting={moderation_status:'pending',moderated_at:null};
 const owners=await m.Listing.distinct('owner_id',waiting);
 const {modifiedCount}=await m.Listing.updateMany(waiting,{$set:{moderation_status:'approved'}});
 for(const id of owners)await syncUser(id);
 return modifiedCount;
}
/** One path for the admin panel and the command line. */
async function moderateListing(id,status,note=''){
 const l=await m.Listing.findOneAndUpdate({_id:id},{$set:{moderation_status:status,moderation_note:status==='rejected'?note:'',moderated_at:new Date()}},{returnDocument:'after'});
 if(l){await indexListing(l);await syncUser(l.owner_id);}
 return l;
}
module.exports={published,listingIndex,asListing,syncUser,reindex,publishWaiting,moderateListing};
