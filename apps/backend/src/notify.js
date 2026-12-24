// Листи про події: нова пропозиція, вибір майстра, непрочитане повідомлення.
// Текст повідомлень та імена в лист не потрапляють: лише назва оголошення й посилання.
const m=require('./models');
const {hash}=require('./security');
const DAY=86400000;
const PER_PERSON=10; // листів одній людині на добу

function createNotifier(c,sendMail,isBlocked){
 const delay=c.notifyDelay??60000,daily=c.notifyDaily??40;
 /** Counts one more letter; false when the limit is already used. */
 async function spend(key,max,ms){
  const slot=Math.floor(Date.now()/ms),_id=hash(`notify:${key}:${slot}`);
  const add=()=>m.Rate.findOneAndUpdate({_id},{$inc:{count:1},$setOnInsert:{expires:new Date((slot+2)*ms)}},{upsert:true,returnDocument:'after'});
  let r;try{r=await add();}catch(e){if(e.code!==11000)throw e;r=await add();}
  return r.count<=max;
 }
 async function deliver(userId,kind,data){
  const u=await m.User.findOne({_id:userId,verified:true,deleting:false,banned_at:null}).lean();
  if(!u||u.email_notifications===false)return false;
  // Gmail дає близько 100 листів на добу разом із кодами входу, тому сповіщення мають власну, меншу межу.
  if(!await spend('person:'+u._id,PER_PERSON,DAY)||!await spend('all',daily,DAY))return false;
  await sendMail(u.email,data,kind);return true;
 }
 // Дію користувача лист не затримує й не скасовує.
 const quietly=run=>{void run().catch(()=>console.error('Сповіщення не надіслано.'));};

 /** Repeated offers from the same master for the same request do not write again within a day. */
 const offer=(request,saved)=>quietly(async()=>{
  if(await isBlocked(request.owner_id,saved.provider_id)||!await spend(`offer:${request._id}:${saved.provider_id}`,1,DAY))return;
  await deliver(request.owner_id,'offer',{id:request._id,title:request.title,price:saved.price,unit:saved.unit});
 });
 const chosen=(request,order)=>quietly(async()=>{await deliver(order.provider_id,'chosen',{id:request._id,title:request.title});});

 /** One letter per chat until it is read. `notified_at` is the mark; opening the chat removes it. */
 async function unread(conversation,to){
  const read=await m.Read.findOne({user_id:to,conversation_id:conversation._id}).lean();
  if(read?.notified_at)return;
  const from=conversation.participant_a===to?conversation.participant_b:conversation.participant_a;
  if(!await m.Message.exists({conversation_id:conversation._id,sender_id:from,...(read?.last_read_at?{created_at:{$gt:read.last_read_at}}:{})})||await isBlocked(to,from))return;
  // Два одночасні повідомлення: унікальний індекс пропускає лише одне з них.
  try{await m.Read.findOneAndUpdate({user_id:to,conversation_id:conversation._id,notified_at:null},{$set:{notified_at:new Date()}},{upsert:true,returnDocument:'after'});}catch(e){if(e.code===11000)return;throw e;}
  const release=()=>m.Read.updateOne({user_id:to,conversation_id:conversation._id},{$set:{notified_at:null}});
  try{
   const listing=await m.Listing.findById(conversation.listing_id).lean();
   if(!await deliver(to,'message',{id:conversation._id,title:listing?.title||''}))await release();
  }catch(e){await release();throw e;}
 }
 // Чекаємо хвилину: хто саме зараз читає чат, листа не отримає.
 const waiting=new Set();
 function message(conversation,sender){
  const to=conversation.participant_a===sender?conversation.participant_b:conversation.participant_a,key=conversation._id+':'+to;
  if(waiting.has(key))return;waiting.add(key);
  setTimeout(()=>{waiting.delete(key);quietly(()=>unread(conversation,to));},delay).unref();
 }
 return {offer,chosen,message};
}
module.exports={createNotifier};
