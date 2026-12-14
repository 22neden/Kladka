// Вигадані люди, оголошення та замовлення для демо-режиму й перевірок у браузері. Лише для тимчасової бази.
const fs=require('node:fs');
const path=require('node:path');
const m=require('../src/models');
const {workItems}=require('../src/domain');
const {passwordHash}=require('../src/security');
const {listingIndex,syncUser}=require('../src/search-index');

const PASSWORD='Demo12345';
const ACCOUNTS={admin:'admin@example.com',customer:'customer@example.com',master:'master@example.com'};
const DAY=86400000;
const ago=days=>new Date(Date.now()-days*DAY);

// Послуга: [категорія, назва, ціна, одиниця, опис, фото, скільком роботам із переліку відповідає]
const professionals=[
 {key:'master',name:'Андрій Мельничук',city:'Рівне',type:'master',years:12,trades:['tile','rough'],bio:'Плиточник із 2013 року. Працюю сам, за раз беру один об’єкт. Показую вузли гідроізоляції до того, як закрити їх плиткою.',services:[
  ['tile','Укладання плитки та керамограніту',850,'м²','Готую основу, роблю гідроізоляцію, вирізаю отвори під сантехніку, затираю шви епоксидною або цементною сумішшю. Виїзд на замір у Рівному безкоштовний.',['bath','kitchen'],5],
  ['rough','Стяжка та гідроізоляція у ванних кімнатах',420,'м²','Роблю стяжку за маяками, гідроізоляцію у два шари з армувальною стрічкою, перевіряю ухил під душ. Даю фото кожного етапу.',['bath'],3]],ratings:[5,5,5,4,5,5]},
 {key:'roof',name:'Рівний дах',city:'Рівне',type:'team',size:6,years:9,trades:['roof'],bio:'Бригада покрівельників. Працюємо по Рівненській і Волинській областях, маємо власні риштування.',services:[
  ['roof','Покрівля під ключ: кроква, утеплення, металочерепиця',950,'м²','Монтуємо кроквяну систему, гідро- та паробар’єр, утеплення, покриття і водостоки. Кошторис складаємо після огляду, гарантія на роботи записана в договорі.',['living'],4]],ratings:[5,4,5]},
 {key:'light',name:'Майстерня «Світло»',city:'Рівне',type:'team',size:4,years:7,trades:['electric'],bio:'Електромонтаж квартир і будинків. Щит збираємо за схемою, яку залишаємо вам.',services:[
  ['electric','Електрика у квартирі: від щита до вимикачів',350,'точка','Штробимо, прокладаємо кабель, збираємо щиток, ставимо розетки та світло. Перевіряємо лінії під навантаженням і передаємо схему щита.',['living','kitchen'],5]],ratings:[5,5,4,5]},
 {key:'plumber',name:'Ігор Савчук',city:'Здолбунів',type:'master',years:15,trades:['plumbing'],bio:'Сантехнік. Опалення, водопостачання, тепла підлога. Приїжджаю в Рівне та громади поруч.',services:[
  ['plumbing','Розведення води й каналізації, інсталяції',1200,'точка','Розводжу труби, ставлю інсталяції, чистову сантехніку та захист від протікання. Після монтажу випробовую систему тиском.',['bath'],4],
  ['plumbing','Тепла водяна підлога',480,'м²','Рахую контури, укладаю трубу, збираю колектор, налаштовую витрату. Працюю з вашими або своїми матеріалами.',[],2]],ratings:[5,4]},
 {key:'paint',name:'Оксана Ткачук',city:'Львів',type:'master',years:8,trades:['painting'],bio:'Малярка. Фарбування, шпалери, декоративна штукатурка. Прибираю після себе щодня.',services:[
  ['painting','Фарбування стін і стель без смуг',220,'м²','Ґрунтую, шпаклюю, шліфую під лампу й фарбую у два шари безповітряним апаратом або валиком. Захищаю підлогу й меблі плівкою.',['living','room'],5]],ratings:[5,5,5]},
 {key:'warm',name:'Теплий дім',city:'Львів',type:'team',size:12,years:14,trades:['building','rough','roof'],bio:'Зводимо будинки та робимо капітальні ремонти. Виконроб на зв’язку щодня.',services:[
  ['building','Будівництво будинку до покрівлі',9500,'м²','Фундамент, стіни, перекриття та армопояси. Працюємо за вашим проєктом, щотижня надсилаємо фотозвіт і акт виконаних робіт.',['living'],5],
  ['rough','Машинна штукатурка стін',260,'м²','Штукатуримо гіпсовими та цементними сумішами за маяками. За день проходимо до 100 м². Приїжджаємо зі своїм обладнанням.',['room'],3]],ratings:[4,4,5,3,5]},
 {key:'floor',name:'Тарас Бондаренко',city:'Київ',type:'master',years:6,trades:['flooring'],bio:'Укладаю паркет, ламінат і кварц-вініл. Перед роботою міряю вологість основи.',services:[
  ['flooring','Укладання ламінату, паркету й кварц-вінілу',280,'м²','Перевіряю рівність і вологість основи, укладаю покриття без порогів, ставлю плінтус. Можу поїхати з вами по матеріали.',['living','room'],4]],ratings:[4,5]},
 {key:'drywall',name:'Сергій Лисенко',city:'Київ',type:'master',years:4,trades:['drywall','painting'],bio:'Перегородки, стелі, ніші та короби з гіпсокартону.',services:[
  ['drywall','Перегородки й стелі з гіпсокартону',390,'м²','Монтую каркас, вкладаю звукоізоляцію, обшиваю в один або два шари, армую стики. Роблю ніші та приховане світло.',['kitchen'],4]],ratings:[]},
 {key:'climate',name:'Свіже повітря',city:'Київ',type:'team',size:3,years:10,busy:true,trades:['ventilation'],bio:'Кондиціонери, рекуперація, вентиляція кухонь і ванних.',services:[
  ['ventilation','Кондиціонери та рекуператори під ключ',4500,'об’єкт','Підбираємо потужність, прокладаємо магістралі, монтуємо блоки й запускаємо систему. Щороку приїжджаємо на обслуговування.',[],4]],ratings:[5]},
 {key:'demo',name:'Чистий старт',city:'Вінниця',type:'team',size:5,years:5,trades:['demolition'],bio:'Демонтаж і вивезення сміття. Працюємо з дозвільними документами на перепланування.',services:[
  ['demolition','Демонтаж стін, стяжки та плитки з вивезенням',180,'м²','Розбираємо перегородки, стяжку, плитку й старі покриття. Зберігаємо комунікації, вивозимо сміття того самого дня.',['room'],5]],ratings:[4]},
 {key:'found',name:'Фундамент Плюс',city:'Луцьк',type:'team',size:8,years:11,trades:['foundation','building'],bio:'Стрічкові, плитні та пальові фундаменти. Своя опалубка й техніка.',services:[
  ['foundation','Фундамент: риття, арматура, бетон',3200,'м.п.','Розмічаємо ділянку, копаємо, ставимо опалубку, в’яжемо арматуру та приймаємо бетон із лабораторним паспортом.',[],5]],ratings:[5,5]},
 {key:'window',name:'Наталія Коваль',city:'Тернопіль',type:'master',years:7,trades:['windows'],bio:'Монтаж вікон і дверей, укоси, підвіконня.',services:[
  ['windows','Вікна, двері та укоси',1400,'об’єкт','Знімаю старі блоки, монтую нові за теплим контуром, ставлю підвіконня й відливи, закриваю укоси того самого дня.',['room'],4]],ratings:[4,5]},
 {key:'garden',name:'Зелений двір',city:'Буча',type:'team',size:7,years:6,trades:['landscape'],bio:'Бруківка, паркани, дренаж. Працюємо в Бучі, Ірпені, Києві.',services:[
  ['landscape','Укладання бруківки та бордюрів',540,'м²','Плануємо ділянку, трамбуємо основу, викладаємо плитку з ухилом для води, ставимо бордюри та зливостоки.',['living'],4]],ratings:[5,4,4]},
 {key:'kitchen',name:'Віктор Поліщук',city:'Дубно',type:'master',years:3,trades:['tile'],bio:'Кухонні фартухи та невеликі ванні. Починаю, тому беру менше.',services:[
  ['tile','Фартух на кухні та невеликі ванні',650,'м²','Викладаю плитку на кухонний фартух, роблю підрізку під 45 градусів, свердлю отвори під розетки. Невеликий об’єм теж беру.',['kitchen'],3]],ratings:[]},
 // Профіль без послуг: у пошуку майстрів його знаходять за фахом і містом.
 {key:'noservice',name:'Юрій Гнатюк',city:'Рівне',type:'master',years:20,trades:['electric','plumbing'],bio:'Дрібний ремонт удома: розетки, крани, світильники. Виїзд того самого дня.',services:[],ratings:[]},
];
const customers=[['customer','Ірина Шевчук','Рівне'],['maria','Марія Данилюк','Рівне'],['petro','Петро Гаврилюк','Львів'],['olena','Олена Мороз','Київ'],['bohdan','Богдан Кравчук','Луцьк']];
// Заявка: [хто, категорія, назва, бюджет, одиниця, терміновість, опис, фото, днів тому]
const requests=[
 ['customer','tile','Покласти плитку у ванній 6 м²',18000,'об’єкт','week','Стіни вирівняні, плитка куплена. Потрібні гідроізоляція, укладання на стіни й підлогу та затирання швів. Ліфт є, шостий поверх.',['bath'],2],
 ['customer','electric','Замінити проводку у двокімнатній квартирі',null,'об’єкт','month','Панельний будинок, алюмінієва проводка. Потрібно провести нові лінії, поставити щиток і близько 35 точок.',[],5],
 ['maria','roof','Перекрити дах будинку 120 м²',140000,'об’єкт','month','Старий шифер зняти, перевірити крокви, утеплити й покласти металочерепицю. Матеріали допоможете порахувати.',['living'],3],
 ['maria','plumbing','Підтікає змішувач і бачок унітаза',1500,'об’єкт','urgent','Потрібно замінити змішувач на кухні та арматуру в бачку. Запчастини можу купити за вашим списком.',[],0],
 ['petro','painting','Пофарбувати стіни у квартирі 54 м²',32000,'об’єкт','week','Три кімнати й коридор, стіни поштукатурені. Потрібно зашпаклювати, пошліфувати й пофарбувати у світлий колір.',['room'],1],
 ['petro','flooring','Укласти ламінат у двох кімнатах',300,'м²','week','Площа 36 м², стяжка готова. Ламінат і підкладка куплені, потрібні укладання та плінтус.',[],6],
 ['olena','rough','Капітальний ремонт кухні 12 м²',200000,'об’єкт','month','Демонтувати старе, вирівняти стіни, перенести розетки, укласти плитку та підлогу. Є план розташування меблів.',['kitchen'],4],
 ['olena','ventilation','Встановити два кондиціонери',12000,'об’єкт','urgent','Спальня і вітальня, зовнішні блоки на балконі. Траси можна ховати: ремонт ще не завершено.',[],1],
 ['bohdan','foundation','Фундамент під будинок 9 × 11 м',null,'об’єкт','month','Є проєкт і геологія. Стрічковий фундамент, потрібна бригада зі своєю опалубкою.',[],8],
 ['bohdan','landscape','Викласти бруківку у дворі 80 м²',45000,'об’єкт','month','Двір рівний, під’їзд для техніки є. Потрібні основа, бордюри та плитка, водовідведення до вулиці.',['living'],10],
];
const reviewTexts=['Зробили все вчасно, після роботи прибрали.','Дуже акуратна робота, раджу.','Пояснював кожен етап, кошторис не змінився.','Добре, але почали на два дні пізніше.','','Другий раз звертаюсь, усе рівно.'];

/** Fills an empty temporary database. Never call it for a real one. */
async function seed({publicUrl}){
 if(await m.User.exists({}))throw new Error('База не порожня: демо-дані можна записати лише в тимчасову базу.');
 const hash=await passwordHash(PASSWORD),people={},photos={};
 const photo=async(owner,name)=>{
  if(!photos[owner+name]){const data=fs.readFileSync(path.join(__dirname,'../../frontend/assets',name+'.jpg')),media=await m.Media.create({owner_id:owner,visibility:'public',mime:'image/jpeg',bytes:data.length,data});photos[owner+name]=`${publicUrl}/api/media/${media._id}`;}
  return photos[owner+name];
 };
 const join=async(key,profile,days)=>{people[key]=(await m.User.create({email:ACCOUNTS[key]||key+'@example.com',passwordHash:hash,verified:true,created_at:ago(days),profile}))._id;return people[key];};
 const publish=async(owner,l,days,review={moderation_status:'approved'})=>{
  const images=[];for(const name of l.images)images.push(await photo(owner,name));
  const input={...l,images,work_items:workItems[l.category].slice(0,l.works??2)};delete input.works;
  return m.Listing.create({...input,...listingIndex(input),...review,owner_id:owner,status:'active',created_at:ago(days)});
 };
 await join('admin',{name:'Адміністратор',city:'Рівне',role:'customer'},40);
 for(const [i,[key,name,city]] of customers.entries())await join(key,{name,city,role:'customer'},24-i*5);
 const services={};
 for(const [i,p] of professionals.entries()){
  const id=await join(p.key,{name:p.name,city:p.city,bio:p.bio,role:'professional',specialties:p.trades,experience_years:p.years,availability:p.busy?'busy':'available',provider_type:p.type,...(p.size?{team_size:p.size}:{})},29-i*1.9);
  for(const [j,[category,title,price,unit,description,images,works]] of p.services.entries())services[p.key+j]=await publish(id,{kind:'service',category,title,price,unit,description,images,works,city:p.city,team_name:p.type==='team'?p.name:''},26-i*1.7+j);
 }
 const open=[];
 for(const [key,category,title,price,unit,urgency,description,images,days] of requests)open.push(await publish(people[key],{kind:'request',category,title,price,unit,urgency,description,images,city:customers.find(c=>c[0]===key)[2],team_name:'',works:2},days));
 // Завершені замовлення дають майстрам роботи, відгуки та рейтинг.
 let turn=0;
 const order=async(customer,provider,category,status,days,rating)=>{
  const request=await publish(people[customer],{kind:'request',category,title:'Виконана робота: '+(services[provider+'0']?.title||'замовлення'),price:15000,unit:'об’єкт',description:'Заявка, за якою замовник і майстер уже домовилися. Вона закрита й у пошуку не показується.',images:[],city:'Рівне',team_name:'',works:1},days+6);
  await m.Listing.updateOne({_id:request._id},{$set:{status:'closed'}});
  const offer=await m.Offer.create({request_id:request._id,provider_id:people[provider],message:'Можу почати наступного тижня.',price:14500,unit:'об’єкт',status:'accepted',created_at:ago(days+5)});
  const saved=await m.Order.create({request_id:request._id,offer_id:offer._id,customer_id:people[customer],provider_id:people[provider],agreed_price:14500,unit:'об’єкт',status,created_at:ago(days+4),updated_at:ago(days),...(status==='completed'?{completed_at:ago(days)}:{})});
  if(rating)await m.Review.create({order_id:saved._id,author_id:people[customer],provider_id:people[provider],category,rating,text:reviewTexts[turn%reviewTexts.length],created_at:ago(days-0.1)});
  turn++;return saved;
 };
 for(const p of professionals)for(const [i,rating] of p.ratings.entries())await order(customers[1+(i%4)][0],p.key,p.trades[0],'completed',1+(turn*7)%24,rating);
 await order('customer','light','electric','completed',1,0);await order('customer','roof','roof','in_progress',2,0);
 for(const [key,price,message] of [['master',17500,'Вільний із понеділка. Гідроізоляцію роблю у два шари, на роботу треба чотири дні.'],['kitchen',15500,'Зроблю за п’ять днів, можу приїхати на замір сьогодні ввечері.']])await m.Offer.create({request_id:open[0]._id,provider_id:people[key],message,price,unit:'об’єкт',created_at:ago(1)});
 const pair=[people.customer,people.master].sort(),chat=await m.Conversation.create({participant_a:pair[0],participant_b:pair[1],listing_id:open[0]._id,created_at:ago(1),updated_at:ago(0.1)});
 for(const [i,[who,body]] of [['master','Добрий день! Бачив вашу заявку. Плитка великого формату?'],['customer','Добрий день. Так, 60 на 120. Основа вже рівна.'],['master','Добре, тоді візьму систему вирівнювання. Зможу подивитися завтра о 18:00.']].entries())await m.Message.create({conversation_id:chat._id,sender_id:people[who],body,client_id:'demo-'+i,created_at:ago(0.5-i*0.1)});
 await m.Favorite.create({user_id:people.customer,listing_id:services.master0._id});
 // Черга для адмінпанелі.
 await publish(people.drywall,{kind:'service',category:'painting',title:'Шпаклювання та фарбування під ключ',price:310,unit:'м²',description:'Готую стіни після гіпсокартону: армую стики, шпаклюю у два шари, шліфую й фарбую. Працюю по Києву та передмістю.',images:['room','living'],city:'Київ',team_name:''},0.3,{moderation_status:'pending'});
 await publish(people.bohdan,{kind:'request',category:'windows',title:'Встановити вхідні двері в будинок',price:8000,unit:'об’єкт',urgency:'week',description:'Двері вже куплені, отвір 2100 на 960. Потрібні монтаж, утеплення та оздоблення укосів.',images:[],city:'Луцьк',team_name:''},0.1,{moderation_status:'pending'});
 await publish(people.kitchen,{kind:'service',category:'tile',title:'Роблю ремонти недорого дзвоніть',price:null,unit:'',description:'Роблю все швидко та недорого, ціни питайте, працюю щодня.',images:[],city:'Дубно',team_name:''},4,{moderation_status:'rejected',moderation_note:'Уточніть, які саме роботи виконуєте, і додайте фото готових об’єктів.',moderated_at:ago(3)});
 await m.Report.create([{reporter_id:people.petro,reported_id:people.warm,listing_id:services.warm1._id,reason:'Домовилися на понеділок, але бригада не приїхала й не відповідає в чаті.',created_at:ago(0.6)},{reporter_id:people.olena,reported_id:people.demo,listing_id:null,reason:'Просить перейти в інший месенджер і надіслати передоплату на картку.',created_at:ago(1.5)},{reporter_id:people.maria,reported_id:people.garden,listing_id:services.garden0._id,reason:'На фото чужі роботи.',status:'resolved',resolution:'Майстер надіслав оригінали фото. Порушення немає.',resolved_at:ago(5),created_at:ago(7)}]);
 for(const id of Object.values(people))await syncUser(id);
 return {people:Object.keys(people).length,listings:await m.Listing.countDocuments({})};
}
module.exports={seed,PASSWORD,ACCOUNTS};
