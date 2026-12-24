'use strict';
/*
 * Адмінпанель Kladka.UA. Працює без збирання: браузер виконує цей файл як є.
 * Усе, що написали люди, потрапляє на сторінку лише як текст (див. h), тому чужа розмітка не виконується.
 */
const STORE='kladka-admin',PAGE=30;
const app=document.getElementById('app'),toasts=document.getElementById('toasts');
let session=null,counts={},turn=0;
try{session=JSON.parse(sessionStorage.getItem(STORE));}catch{/* зіпсований запис: просто увійдемо знову */}

// ——— Сторінка з частин ———
function h(tag,props,...children){
 const el=document.createElement(tag);
 for(const [name,value] of Object.entries(props||{})){
  if(value===undefined||value===null||value===false)continue;
  if(name.startsWith('on'))el.addEventListener(name.slice(2),value);
  else if(name==='value')el.value=value;
  else el.setAttribute(name,value===true?'':value);
 }
 el.append(...children.flat(Infinity).filter(x=>x!==undefined&&x!==null&&x!==false&&x!=='').map(x=>x instanceof Node?x:String(x)));
 return el;
}
// Контури з apps/frontend/src/icons.ts; збіг перевіряє apps/frontend/tests/icons.test.ts.
const shapes={
 overview:'M5 20v-7M12 20V4M19 20V9',
 listings:'M8.5 5h-2a1 1 0 0 0-1 1v13.25a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9.5 3.75h5a1 1 0 0 1 1 1v1.5h-7v-1.5a1 1 0 0 1 1-1zM9 11h6M9 15h4',
 users:'M9 5a3.25 3.25 0 1 0 0 6.5A3.25 3.25 0 0 0 9 5zM2.75 19c.5-3.1 3-5 6.25-5s5.75 1.9 6.25 5M15.5 5.25a3.25 3.25 0 0 1 0 6M17.25 14.25c2.1.6 3.55 2.25 4 4.75',
 reports:'M6 20.5V4.5M6 5c4-2 7 2 12 0v8.5c-5 2-8-2-12 0',
 reviews:'M12 3.75l2.55 5.2 5.7.8-4.15 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.15-4 5.7-.8z',
 audit:'M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5zM12 7.5V12l3 2',
 exit:'M10 4.25H6a1 1 0 0 0-1 1v13.5a1 1 0 0 0 1 1h4M9.75 12h10M15.75 8l4 4-4 4',
};
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',class:'icon','aria-hidden':'true'}))svg.setAttribute(key,value);
 path.setAttribute('d',shapes[name]);svg.append(path);return svg;
}
const button=(label,onclick,kind='',props={})=>h('button',{type:'button',class:('button '+kind).trim(),onclick,...props},label);
const pill=(label,tone='')=>h('span',{class:('pill '+tone).trim()},label);
const link=(name,params,label,props={})=>h('a',{href:hash(name,params),...props},label);

const number=value=>Number(value||0).toLocaleString('uk-UA');
const plural=(n,one,few,many)=>{const a=n%10,b=n%100;return a===1&&b!==11?one:a>=2&&a<=4&&(b<12||b>14)?few:many;};
const moment=new Intl.DateTimeFormat('uk-UA',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const when=value=>value?moment.format(new Date(value)):'';
const price=l=>l.price===null||l.price===undefined?'Ціна договірна':(l.kind==='service'?'від ':'')+number(l.price)+' ₴'+(l.unit?' / '+l.unit:'');
const dots=(...parts)=>parts.filter(Boolean).join(' · ');

function toast(message,undo){
 const el=h('div',{class:'toast'},h('span',null,message),undo?button('Скасувати',()=>{el.remove();undo();},'plain'):null);
 toasts.append(el);while(toasts.children.length>2)toasts.firstChild.remove();
 setTimeout(()=>el.remove(),undo?8000:5000);
}

// ——— Сервер ———
async function api(path,method='GET',body){
 let response;
 try{response=await fetch('/api/admin/'+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(session?{Authorization:'Bearer '+session.token}:{})},body:body?JSON.stringify(body):undefined});}
 catch{throw new Error('Немає зв’язку із сервером. Перевірте інтернет і повторіть.');}
 const data=await response.json().catch(()=>({}));
 if(response.ok)return data;
 if(session&&data.code==='session_expired'){leave('Сеанс завершився. Увійдіть знову.');throw new Error('');}
 throw new Error(data.error||'Сервер не відповів. Спробуйте ще раз.');
}
const query=params=>{const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!==''&&v!==0)).toString();return q?'?'+q:'';};
const hash=(name,params={})=>'#/'+name+query(params);
function route(){
 const [name,search='']=location.hash.replace(/^#\/?/,'').split('?');
 return {name:sections[name]?name:'overview',params:Object.fromEntries(new URLSearchParams(search))};
}

// ——— Вікна ———
function openDialog(className,title,build){
 return new Promise(resolve=>{
  const dialog=h('dialog',{class:className,'aria-label':title});
  const finish=result=>{dialog.close();dialog.remove();resolve(result);};
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
  dialog.addEventListener('click',e=>{if(e.target===dialog)finish(null);});
  dialog.append(...build(finish));document.body.append(dialog);dialog.showModal();dialog.querySelector('[autofocus]')?.focus();
 });
}
/** Asks for a short explanation. Resolves to the text, or to null when the person changed their mind. */
const ask=({title,text,label,examples=[],confirm,danger,required})=>openDialog('dialog',title,finish=>{
 const field=h('textarea',{id:'ask',rows:4,maxlength:500,autofocus:true}),error=h('p',{class:'error',role:'alert'});
 return [h('form',{onsubmit(e){
   e.preventDefault();const value=field.value.trim();
   if(required&&value.length<3){error.textContent='Напишіть хоча б кілька слів.';field.focus();}else finish(value);
  }},
  h('h2',null,title),h('p',{class:'quiet'},text),
  examples.length?h('div',{class:'examples'},examples.map(example=>button(example,()=>{field.value=example;field.focus();},'small'))):null,
  h('label',{for:'ask'},label),field,error,
  h('div',{class:'row end'},button('Скасувати',()=>finish(null)),h('button',{class:'button '+(danger?'danger':'primary')},confirm)))];
});
function lightbox(images,start){
 void openDialog('lightbox','Фото оголошення',finish=>{
  let index=start;const img=h('img',{alt:''}),place=h('span');
  const show=step=>{index=(index+step+images.length)%images.length;img.src=images[index];place.textContent=`${index+1} з ${images.length}`;};
  show(0);
  return [img,h('div',{class:'row'},images.length>1?[button('Попереднє',()=>show(-1)),place,button('Наступне',()=>show(1))]:null,button('Закрити',()=>finish(null),'',{autofocus:true}))];
 });
}

// ——— Спільні частини розділів ———
/** One row of filters above the list. Changing any of them opens the first page. */
function filters(name,params,groups,search){
 const open=changes=>{location.hash=hash(name,{...params,...changes,offset:''});};
 return h('div',{class:'filters'},
  groups.map(({key,label,options,fallback})=>h('div',{class:'segments',role:'group','aria-label':label},options.map(([value,title])=>{
   const on=(params[key]||fallback)===value;
   return h('button',{type:'button',id:`f-${key}-${value}`,'aria-pressed':String(on),onclick:()=>open({[key]:value===fallback?'':value})},title);
  }))),
  search?h('form',{class:'search',role:'search',onsubmit(e){e.preventDefault();open({q:e.target.elements.q.value.trim()});}},
   h('input',{id:'f-q',name:'q',type:'search',maxlength:120,placeholder:search,'aria-label':search,value:params.q||'',oninput(e){if(!e.target.value&&params.q)open({q:''});}}),h('button',{class:'button'},'Знайти')):null);
}
function pager(name,params,total){
 const offset=Number(params.offset||0);if(total<=PAGE&&!offset)return null;
 const step=(label,to,on)=>on?link(name,{...params,offset:to},label,{class:'button',id:'p-'+label}):h('span',{class:'button off','aria-disabled':'true'},label);
 return h('nav',{class:'pager','aria-label':'Сторінки'},step('Назад',Math.max(0,offset-PAGE),offset>0),h('span',null,`${number(offset+1)}–${number(Math.min(total,offset+PAGE))} з ${number(total)}`),step('Далі',offset+PAGE,offset+PAGE<total));
}
const empty=(title,text)=>h('div',{class:'empty'},h('p',{class:'empty-title'},title),text?h('p',null,text):null);
const person=(p,fallback='Видалений акаунт')=>p?h('span',{class:'person'},link('users',{q:p.id},p.name||p.email),p.name?h('span',{class:'quiet'},' '+p.email):null,p.banned?pill('Заблоковано','bad'):null):h('span',{class:'quiet'},fallback);
const fact=(label,value)=>value?[h('dt',null,label),h('dd',null,value)]:null;
const card=(index,...children)=>h('article',{class:'card item',id:'item-'+index,tabindex:-1},children);

/** Runs a change, reports it and reloads the list without losing the place in it. */
async function act(index,message,run,undo){
 const el=document.getElementById('item-'+index);el?.setAttribute('aria-busy','true');
 try{await run();toast(message,undo&&(()=>act(index,'Дію скасовано.',undo)));await render();void refreshCounts();const items=document.querySelectorAll('[id^="item-"]');(items[Math.min(index,items.length-1)]||document.querySelector('h1'))?.focus();}
 catch(error){el?.removeAttribute('aria-busy');if(error.message)toast(error.message);}
}

const listingStatus={pending:['Чекає на перевірку','wait'],approved:['Опубліковано','good'],rejected:['Відхилено','bad']};
const urgencies={urgent:'Терміново',week:'Протягом тижня',month:'Протягом місяця'};
const setListing=(l,moderation_status,note='')=>()=>api('listings/'+encodeURIComponent(l.id),'PATCH',{moderation_status,note});
async function rejectListing(l,index){
 const note=await ask({title:'Відхилити оголошення?',text:'Автор побачить це пояснення біля свого оголошення і зможе виправити його та надіслати ще раз.',label:'Що виправити',confirm:'Відхилити',danger:true,required:true,
  examples:['Уточніть, які саме роботи виконуєте або замовляєте.','Фото не стосуються робіт. Замініть їх, будь ласка.','Категорія не відповідає опису. Оберіть іншу.','Таке оголошення у вас уже є.']});
 if(note!==null)await act(index,'Оголошення відхилено.',setListing(l,'rejected',note),setListing(l,l.moderation_status,l.moderation_note));
}
function listingCard(l,index){
 const [label,tone]=listingStatus[l.moderation_status],images=l.images||[];
 return card(index,
  h('header',{class:'item-head'},h('div',null,h('h2',null,l.title),h('p',{class:'quiet'},dots(l.kind==='service'?'Послуга':'Заявка',l.category_title,l.city,when(l.created_at)))),
   h('div',{class:'pills'},l.status==='hidden'?pill('Приховано автором'):l.status==='closed'?pill('Закрито автором'):null,pill(label,tone))),
  images.length?h('div',{class:'photos'},images.map((src,i)=>h('button',{type:'button',onclick:()=>lightbox(images,i),'aria-label':`Фото ${i+1} з ${images.length}`},h('img',{src,alt:'',loading:'lazy'})))):null,
  h('p',{class:'body'},l.description),
  l.work_items?.length?h('ul',{class:'works'},l.work_items.map(work=>h('li',null,work))):null,
  h('dl',{class:'facts'},fact('Ціна',price(l)),fact('Назва бригади чи компанії',l.team_name),fact('Коли потрібно',urgencies[l.urgency]),fact('Бажана дата',l.needed_by?.split('-').reverse().join('.')),fact('Фото',images.length?'':'немає'),fact('Автор',person(l.author)),fact('Пояснення для автора',l.moderation_note)),
  h('footer',{class:'row'},
   l.moderation_status!=='approved'?button('Схвалити',()=>act(index,'Оголошення опубліковано.',setListing(l,'approved'),setListing(l,l.moderation_status,l.moderation_note)),'primary'):null,
   l.moderation_status!=='rejected'?button(l.moderation_status==='approved'?'Зняти з публікації…':'Відхилити…',()=>rejectListing(l,index),'danger'):null,
   link('listings',{status:'all',owner:l.owner_id},'Усі оголошення автора',{class:'button plain'})));
}

async function banUser(id,name,index){
 const reason=await ask({title:`Заблокувати: ${name}?`,text:'Людина не зможе увійти, а її оголошення зникнуть з пошуку. Листування й замовлення збережуться. Розблокувати можна будь-коли.',label:'Причина (її бачать лише адміністратори)',confirm:'Заблокувати',danger:true,required:true});
 if(reason!==null)await act(index,'Користувача заблоковано.',()=>api('users/'+encodeURIComponent(id),'PATCH',{banned:true,reason}),()=>api('users/'+encodeURIComponent(id),'PATCH',{banned:false}));
}
async function trustUser(u,name,index){
 const note=await ask({title:`Позначити перевіреним: ${name}?`,text:'Біля профілю з’явиться «Перевірена бригада» або «Перевірений майстер». Спершу поговоріть із людиною телефоном і перегляньте фото її робіт.',label:'Що перевірили (бачать лише адміністратори)',confirm:'Позначити',required:true,
  examples:['Поговорили телефоном, фото об’єктів справжні.','Поговорили телефоном, попередній замовник підтвердив роботу.']});
 if(note!==null)await act(index,'Позначку додано.',setTrust(u,true,note),setTrust(u,false));
}
const setTrust=(u,trusted,note='')=>()=>api(`users/${encodeURIComponent(u.id)}/trust`,'PATCH',{trusted,note});
const roleOf=p=>p.role!=='professional'?'Замовник':p.provider_type==='team'?'Бригада'+(p.team_size?`, ${p.team_size} ${plural(p.team_size,'людина','людини','людей')}`:''):'Майстер';
const cell=(label,...children)=>h('td',{'data-label':label},children);
function userRow(u,index){
 const name=u.profile.name||u.email;
 return h('tr',{id:'item-'+index,tabindex:-1},
  cell('Користувач',h('strong',null,name),h('span',{class:'quiet block'},u.email),h('span',{class:'pills'},u.admin?pill('Адміністратор','good'):null,u.trusted_at?pill('Перевірено','good'):null,u.banned_at?pill('Заблоковано','bad'):null,u.verified?null:pill('Email не підтверджено','wait')),u.banned_at&&u.ban_reason?h('span',{class:'quiet block'},`Причина: ${u.ban_reason}`):null),
  cell('Роль',roleOf(u.profile),u.profile.city?h('span',{class:'quiet block'},u.profile.city):null),
  cell('Рейтинг',u.stats.reviews?`${u.stats.rating.toLocaleString('uk-UA')} з 5 (${number(u.stats.reviews)})`:h('span',{class:'quiet'},'немає')),
  cell('Оголошення',u.listings?link('listings',{status:'all',owner:u.id},number(u.listings)):'0'),
  cell('Скарги',u.reports?h('strong',null,number(u.reports)):'0'),
  cell('Реєстрація',when(u.created_at)),
  cell('',u.trusted_at?button('Зняти позначку',()=>act(index,'Позначку знято.',setTrust(u,false))):u.profile.role==='professional'&&u.verified&&!u.banned_at?button('Перевірено…',()=>trustUser(u,name,index)):null,u.admin?null:u.banned_at?button('Розблокувати',()=>act(index,'Користувача розблоковано.',()=>api('users/'+encodeURIComponent(u.id),'PATCH',{banned:false}))):button('Заблокувати…',()=>banUser(u.id,name,index),'danger')));
}
const table=(label,head,rows)=>h('div',{class:'card table'},h('table',{'aria-label':label},h('thead',null,h('tr',null,head.map(title=>h('th',{scope:'col'},title)))),h('tbody',null,rows)));

function reportCard(r,index){
 const open=r.status!=='resolved',patch=(status,resolution='')=>()=>api('reports/'+encodeURIComponent(r.id),'PATCH',{status,resolution});
 return card(index,
  h('header',{class:'item-head'},h('div',null,h('h2',null,'Скарга на ',r.reported?.name||r.reported?.email||'видалений акаунт'),h('p',{class:'quiet'},when(r.created_at))),open?pill('Відкрита','wait'):pill('Закрита','good')),
  h('p',{class:'body'},r.reason),
  h('dl',{class:'facts'},fact('На кого',person(r.reported)),fact('Від кого',person(r.reporter)),r.listing_id?fact('Оголошення',r.listing_title?link('listings',{status:'all',q:r.listing_id},r.listing_title):'видалено'):null,fact('Рішення',r.resolution),fact('Закрито',when(r.resolved_at))),
  h('footer',{class:'row'},
   open?button('Закрити скаргу…',async()=>{const note=await ask({title:'Закрити скаргу?',text:'Рішення збережеться в журналі. Учасники його не бачать.',label:'Що вирішили (необов’язково)',confirm:'Закрити скаргу'});if(note!==null)await act(index,'Скаргу закрито.',patch('resolved',note),patch('open'));},'primary')
    :button('Відкрити знову',()=>act(index,'Скаргу відкрито знову.',patch('open'))),
   r.reported&&!r.reported.banned?button('Заблокувати користувача…',()=>banUser(r.reported.id,r.reported.name||r.reported.email,index),'danger'):null));
}
function reviewCard(r,index){
 const shown=r.status!=='hidden',patch=(status,note='')=>()=>api('reviews/'+encodeURIComponent(r.id),'PATCH',{status,note});
 return card(index,
  h('header',{class:'item-head'},h('div',null,h('h2',null,`Оцінка ${r.rating} з 5`),h('p',{class:'quiet'},dots(r.category_title,when(r.created_at)))),shown?pill('Видно всім','good'):pill('Приховано','bad')),
  h('p',{class:r.text?'body':'quiet'},r.text||'Без тексту'),
  h('dl',{class:'facts'},fact('Про кого',person(r.provider)),fact('Автор',person(r.author))),
  h('footer',{class:'row'},shown?button('Приховати…',async()=>{const note=await ask({title:'Приховати відгук?',text:'Його не буде видно в профілі, а рейтинг перерахується без нього. Показати знову можна будь-коли.',label:'Причина (лише для журналу)',confirm:'Приховати',danger:true});if(note!==null)await act(index,'Відгук приховано.',patch('hidden',note),patch('published'));},'danger')
   :button('Показати знову',()=>act(index,'Відгук знову видно всім.',patch('published')),'primary')));
}
const auditNames={login:'Вхід в адмінпанель','listing.approved':'Оголошення схвалено','listing.rejected':'Оголошення відхилено','listing.pending':'Оголошення повернуто на перевірку','user.banned':'Користувача заблоковано','user.unbanned':'Користувача розблоковано','user.trusted':'Позначку «Перевірено» додано','user.untrusted':'Позначку «Перевірено» знято','report.resolved':'Скаргу закрито','report.open':'Скаргу відкрито знову','review.hidden':'Відгук приховано','review.published':'Відгук показано'};

let asTable=false;
function overview({counts:c,daily,moderation}){
 const tile=(label,value,note,to)=>h(to?'a':'div',{class:'tile',href:to},h('span',{class:'tile-label'},label),h('span',{class:'tile-value'},number(value)),note?h('span',{class:'tile-note'},note):null);
 const charts=[['Нові користувачі','users'],['Нові оголошення','listings'],['Нові замовлення','orders']].map(([title,key])=>({title,key,total:number(daily.reduce((sum,d)=>sum+d[key],0))+' за 30 днів'}));
 const holder=h('div'),toggle=button('',()=>{asTable=!asTable;fill();},'small');
 function fill(){
  toggle.textContent=asTable?'Показати графіками':'Показати таблицею';
  holder.replaceChildren(asTable
   ?table('Показники за днями',['День','Користувачі','Оголошення','Замовлення'],[...daily].reverse().map(d=>h('tr',null,cell('День',chartDay(d.day)),cell('Користувачі',number(d.users)),cell('Оголошення',number(d.listings)),cell('Замовлення',number(d.orders)))))
   :h('div',{class:'charts'},charts.map(({title,key,total})=>h('div',{class:'card'},columnChart({title,total,points:daily.map(d=>({day:d.day,value:d[key]}))})))));
 }
 fill();
 return [
  moderation==='auto'?h('p',{class:'notice'},'Зняті вами оголошення після правок повертаються без перевірки (MODERATION_MODE=auto). Щоб перевіряти їх тут, поставте на сервері значення manual.'):null,
  h('h2',null,'Потребує уваги'),
  h('div',{class:'tiles'},
   tile('Оголошення чекають на перевірку',c.pending,c.pending?'Відкрити чергу':'Черга порожня',hash('listings')),
   tile('Відкриті скарги',c.reports,c.reports?'Розглянути':'Нових скарг немає',hash('reports'))),
  h('h2',null,'Платформа зараз'),
  h('div',{class:'tiles'},
   tile('Користувачі',c.users,`${number(c.newUsers)} ${plural(c.newUsers,'новий','нові','нових')} за 7 днів`,hash('users')),
   tile('Майстри та бригади',c.professionals,'',hash('users',{filter:'professional'})),
   tile('Послуги в пошуку',c.services,'',hash('listings',{status:'approved',kind:'service'})),
   tile('Заявки в пошуку',c.requests,'',hash('listings',{status:'approved',kind:'request'})),
   tile('Пропозиції майстрів',c.offers),tile('Замовлення в роботі',c.orders),tile('Завершені замовлення',c.completed),
   tile('Відгуки',c.reviews,'',hash('reviews')),tile('Заблоковані',c.banned,'',hash('users',{filter:'banned'}))),
  h('div',{class:'row between'},h('h2',null,'Останні 30 днів'),toggle),holder,
 ];
}

const sections={
 overview:{title:'Огляд',load:()=>api('overview'),view(data){counts=data.counts;badges();return overview(data);}},
 listings:{title:'Оголошення',badge:'pending',load:p=>api('listings'+query(p)),view:(data,p)=>[
  filters('listings',p,[
   {key:'status',label:'Стан',fallback:'pending',options:[['pending','На перевірці'],['approved','Опубліковані'],['rejected','Відхилені'],['all','Усі']]},
   {key:'kind',label:'Вид',fallback:'all',options:[['all','Усі'],['service','Послуги'],['request','Заявки']]},
  ],'Назва, місто або бригада'),
  p.owner?h('p',{class:'notice'},'Показано оголошення одного автора. ',link('listings',{...p,owner:'',offset:''},'Показати всіх')):null,
  data.total?data.items.map(listingCard):(p.status||'pending')==='pending'&&!p.q&&!p.kind&&!p.owner?empty('Черга порожня','Усі оголошення перевірено.'):empty('Нічого не знайдено','Змініть фільтри або запит.'),
  pager('listings',p,data.total),
 ]},
 users:{title:'Користувачі',load:p=>api('users'+query(p)),view:(data,p)=>[
  filters('users',p,[{key:'filter',label:'Хто',fallback:'all',options:[['all','Усі'],['professional','Майстри'],['trusted','Перевірені'],['customer','Замовники'],['banned','Заблоковані'],['unverified','Без підтвердження']]}],'Ім’я, email або місто'),
  data.total?table('Користувачі',['Користувач','Роль','Рейтинг','Оголошення','Скарги','Реєстрація',''],data.items.map(userRow)):empty('Нікого не знайдено','Змініть фільтр або запит.'),
  pager('users',p,data.total),
 ]},
 reports:{title:'Скарги',badge:'reports',load:p=>api('reports'+query(p)),view:(data,p)=>[
  filters('reports',p,[{key:'status',label:'Стан',fallback:'open',options:[['open','Відкриті'],['resolved','Закриті']]}]),
  data.total?data.items.map(reportCard):empty(p.status==='resolved'?'Закритих скарг немає':'Відкритих скарг немає'),
  pager('reports',p,data.total),
 ]},
 reviews:{title:'Відгуки',load:p=>api('reviews'+query(p)),view:(data,p)=>[
  filters('reviews',p,[{key:'status',label:'Стан',fallback:'all',options:[['all','Усі'],['published','Видимі'],['hidden','Приховані']]}]),
  data.total?data.items.map(reviewCard):empty('Відгуків немає','Замовник може залишити відгук після завершеного замовлення.'),
  pager('reviews',p,data.total),
 ]},
 audit:{title:'Журнал дій',load:p=>api('audit'+query(p)),view:(data,p)=>[
  data.total?table('Журнал дій',['Час','Адміністратор','Дія','Об’єкт','Пояснення'],data.items.map(a=>h('tr',null,cell('Час',when(a.created_at)),cell('Адміністратор',a.admin_email),cell('Дія',auditNames[a.action]||a.action),cell('Об’єкт',a.title||'—'),cell('Пояснення',a.note||'—')))):empty('Журнал порожній'),
  pager('audit',p,data.total),
 ]},
};

// ——— Каркас ———
let main=null;
function shell(){
 if(main?.isConnected)return;
 main=h('main',{id:'main'});
 app.replaceChildren(h('a',{class:'skip',href:'#main',onclick(e){e.preventDefault();main.querySelector('h1')?.focus();}},'До вмісту'),h('div',{class:'layout'},
  h('aside',null,
   h('a',{class:'brand',href:'/'},'Kladka',h('b',null,'.UA'),h('span',null,'адмінпанель')),
   h('nav',{'aria-label':'Розділи'},Object.entries(sections).map(([name,{title,badge}])=>h('a',{href:hash(name),'data-section':name},icon(name),h('span',null,title),badge?h('span',{class:'badge','data-badge':badge,hidden:true}):null))),
   h('div',{class:'account'},h('span',{class:'quiet'},session.email),h('button',{type:'button',onclick:async()=>{await api('logout','POST').catch(()=>{});leave();}},icon('exit'),'Вийти'))),
  main));
 void refreshCounts();
}
function badges(){
 for(const el of document.querySelectorAll('[data-badge]')){const n=counts[el.dataset.badge]||0;el.hidden=!n;el.textContent=n>99?'99+':n;el.setAttribute('aria-label',`потребують уваги: ${n}`);}
}
async function refreshCounts(){if(!session||document.hidden)return;try{counts=(await api('overview')).counts;badges();}catch{/* лічильники оновляться наступного разу */}}

async function render(opened=false){
 if(!session){login();return;}
 shell();
 const {name,params}=route(),section=sections[name],mine=++turn;
 for(const a of document.querySelectorAll('[data-section]')){
  if(a.dataset.section!==name){a.removeAttribute('aria-current');continue;}
  a.setAttribute('aria-current','page');
  // На телефоні розділи стоять у рядок, тож прокручуємо до відкритого.
  const list=a.parentElement;list.scrollLeft+=a.getBoundingClientRect().left-list.getBoundingClientRect().left-(list.clientWidth-a.offsetWidth)/2;
 }
 document.title=`${section.title} · Адмінпанель Kladka.UA`;
 // Поки вантажиться, попередній вміст лишається на місці, лише блідне.
 main.setAttribute('aria-busy','true');const focused=document.activeElement?.id;
 let content;
 try{content=section.view(await section.load(params),params);}
 catch(error){if(!session)return;content=[h('div',{class:'empty'},h('p',{class:'empty-title'},'Не вдалося завантажити'),h('p',null,error.message),button('Повторити',()=>render(),'primary'))];}
 if(mine!==turn)return;
 main.removeAttribute('aria-busy');
 main.replaceChildren(h('h1',{tabindex:-1},section.title),...content.flat(Infinity).filter(Boolean));
 if(opened){scrollTo(0,0);const again=focused&&/^[fp]-/.test(focused)&&document.getElementById(focused);(again||main.querySelector('h1')).focus({preventScroll:true});if(again&&again.value)again.setSelectionRange?.(again.value.length,again.value.length);}
}

// ——— Вхід ———
function leave(message=''){session=null;counts={};main=null;turn++;sessionStorage.removeItem(STORE);for(const dialog of document.querySelectorAll('dialog'))dialog.remove();login(message);}
function login(message=''){
 document.title='Вхід · Адмінпанель Kladka.UA';
 const error=h('p',{class:'error',role:'alert'},message);
 const frame=(title,text,form)=>app.replaceChildren(h('main',{class:'login'},h('div',{class:'card'},h('p',{class:'brand'},'Kladka',h('b',null,'.UA'),h('span',null,'адмінпанель')),h('h1',null,title),h('p',{class:'quiet'},text),form)));
 const submit=(form,run)=>form.addEventListener('submit',async e=>{
  e.preventDefault();const send=form.querySelector('.primary');error.textContent='';send.disabled=true;
  try{await run();}catch(problem){error.textContent=problem.message;}finally{send.disabled=false;}
 });
 const address=h('input',{id:'email',type:'email',autocomplete:'username',required:true}),secret=h('input',{id:'password',type:'password',autocomplete:'current-password',required:true});
 const first=h('form',null,h('label',{for:'email'},'Email'),address,h('label',{for:'password'},'Пароль'),secret,error,h('button',{class:'button primary wide'},'Отримати код'));
 const credentials=()=>({email:address.value.trim(),password:secret.value});
 submit(first,async()=>{
  await api('login','POST',credentials());
  const code=h('input',{id:'code',inputmode:'numeric',autocomplete:'one-time-code',pattern:'[0-9]{6}',maxlength:6,required:true});
  const second=h('form',null,h('label',{for:'code'},'Код із листа'),code,error,h('button',{class:'button primary wide'},'Увійти'),
   h('div',{class:'row'},button('Надіслати ще раз',async()=>{error.textContent='';try{await api('login','POST',credentials());toast('Новий код надіслано.');}catch(problem){error.textContent=problem.message;}},'plain'),button('Інша адреса',()=>login(),'plain')));
  submit(second,async()=>{
   session=await api('confirm','POST',{...credentials(),code:code.value.trim()});
   sessionStorage.setItem(STORE,JSON.stringify(session));await render(true);
  });
  frame('Введіть код',`Ми надіслали шість цифр на ${address.value.trim()}. Код діє 10 хвилин.`,second);code.focus();
 });
 frame('Вхід','Увійдіть з адресою та паролем свого акаунта Kladka. Доступ мають лише адміністратори.',first);address.focus();
}

addEventListener('hashchange',()=>render(true));
document.addEventListener('visibilitychange',()=>void refreshCounts());
setInterval(()=>void refreshCounts(),120000);
void render();
