function config(env=process.env) {
 const production=env.NODE_ENV==='production';
 const c={ production, uri:env.MONGODB_URI, port:Number(env.PORT||3000), secret:env.AUTH_SECRET||'', publicUrl:(env.PUBLIC_API_URL||env.RENDER_EXTERNAL_URL||'http://localhost:3000').replace(/\/$/,''), origins:(env.APP_ORIGINS||'http://localhost:8081,http://localhost:3000').split(',').map(s=>s.trim()), redirects:(env.OAUTH_REDIRECTS||'http://localhost:8081/auth/callback,onlyconstructions://auth/callback').split(',').map(s=>s.trim()), mailMode:env.MAIL_MODE||'resend', mailKey:env.RESEND_API_KEY||'', mailFrom:env.MAIL_FROM||'', gmailUrl:(env.GMAIL_SCRIPT_URL||'').trim(), gmailKey:(env.GMAIL_SCRIPT_KEY||'').trim(), terms:env.TERMS_URL||'', termsVersion:env.TERMS_VERSION||'2026-11-15', moderation:env.MODERATION_MODE||'manual', googleId:env.GOOGLE_CLIENT_ID||'', googleSecret:env.GOOGLE_CLIENT_SECRET||'', facebookId:env.FACEBOOK_APP_ID||'', facebookSecret:env.FACEBOOK_APP_SECRET||'', facebookVersion:env.FACEBOOK_GRAPH_VERSION||'', mediaLimit:Number(env.MEDIA_USER_LIMIT_MB||20)*1024*1024, admins:(env.ADMIN_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean), support:env.SUPPORT_EMAIL||'', notifyDaily:Number(env.NOTIFY_DAILY_LIMIT||40) };
 if(!c.uri) throw new Error('Додайте MONGODB_URI у apps/backend/.env або налаштування хостингу.');
 if(c.secret.length<32) throw new Error('AUTH_SECRET має містити мінімум 32 випадкових символи.');
 if(production && (!c.publicUrl.startsWith('https://')||c.mailMode==='console')) throw new Error('Production вимагає HTTPS PUBLIC_API_URL і реальну доставку листів.');
 if(!Number.isInteger(c.notifyDaily)||c.notifyDaily<0) throw new Error('NOTIFY_DAILY_LIMIT: ціле число від 0.');
 if(!['manual','auto'].includes(c.moderation)) throw new Error('MODERATION_MODE: manual або auto');
 return c;
}
const otp=code=>`Ваш код: ${code}. Діє 10 хвилин. Нікому не повідомляйте його.`;
const money=(price,unit)=>new Intl.NumberFormat('uk-UA',{maximumFractionDigits:0}).format(price)+' ₴'+(unit?' / '+unit:'');
const event=(c,lines,path)=>[...lines,'',`Відкрити: ${c.publicUrl}${path}`,'','Не хочете таких листів? Вимкніть їх у налаштуваннях: '+c.publicUrl+'/settings'].join('\n');
const letters={
 signup:code=>['Код реєстрації Kladka.UA',otp(code)],
 recovery:code=>['Відновлення Kladka.UA',otp(code)],
 admin:code=>['Вхід в адмінпанель Kladka.UA',otp(code)+' Якщо це були не ви, змініть пароль.'],
 offer:({id,title,price,unit},c)=>['Нова пропозиція на вашу заявку',event(c,[`На заявку «${title}» надійшла пропозиція: ${money(price,unit)}.`],'/listing/'+id)],
 chosen:({id,title},c)=>['Вас обрали виконавцем',event(c,[`Замовник прийняв вашу пропозицію: «${title}». Напишіть йому, щоб домовитися про початок робіт.`],'/listing/'+id)],
 message:({id,title},c)=>['Нове повідомлення в Kladka.UA',event(c,[title?`У чаті про «${title}» є непрочитане повідомлення.`:'У вас є непрочитане повідомлення.'],'/chat/'+id)],
 pending:(count,c)=>['Kladka.UA: оголошення чекають на перевірку',`Чекають на перевірку: ${count}. Адмінпанель: ${c.publicUrl}/admin`],
};
// У лог ідуть лише статус і службова назва помилки. Поле message від Resend може містити email, тому його не виводимо.
const safeName=value=>typeof value==='string'&&/^[A-Za-z0-9_]{1,64}$/.test(value)?value:'unknown';
function mailFailed(service,reason) { console.error(`${service}: лист не надіслано, ${reason}`);const e=new Error('Не вдалося надіслати лист. Спробуйте пізніше.');e.status=503;return e; }
function notConfigured() { const e=new Error('Сервіс листів ще не налаштовано.');e.status=503;return e; }
async function post(service,url,headers,payload,seconds) {
 try { return await fetch(url,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(seconds*1000)}); }
 catch(e) { throw mailFailed(service,e?.name==='TimeoutError'?`таймаут ${seconds} с`:`збій мережі, ${safeName(e?.cause?.code)}`); }
}
async function sendResend(c,to,subject,text) {
 if(!c.mailKey||!c.mailFrom) throw notConfigured();
 const response=await post('Resend','https://api.resend.com/emails',{Authorization:`Bearer ${c.mailKey}`},{from:c.mailFrom,to:[to],subject,text},15);
 if(!response.ok) { const body=await response.json().catch(()=>null);throw mailFailed('Resend',`HTTP ${response.status}, ${safeName(body?.name)}`); }
}
// Лист надсилає скрипт у Gmail власника (scripts/gmail-sender.gs). Apps Script не передає скрипту заголовки, тому ключ іде в тілі,
// і завжди відповідає HTTP 200, навіть на відмову, тому успіх визначає лише ok:true у JSON.
const scriptUrl=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
async function sendGmail(c,to,subject,text) {
 if(!scriptUrl.test(c.gmailUrl||'')||!c.gmailKey) throw notConfigured();
 const response=await post('Gmail',c.gmailUrl,{},{key:c.gmailKey,to,subject,text},25);
 const body=await response.json().catch(()=>null);
 if(!response.ok||body?.ok!==true) throw mailFailed('Gmail',`HTTP ${response.status}, ${safeName(body?.error)}`);
}
function mailer(c) { return async (to,code,kind) => {
 if(c.mailMode==='console'&&!c.production) { console.log(`[LOCAL MAIL] ${to} ${kind}: ${typeof code==='string'?code:JSON.stringify(code)}`);return; }
 const [subject,text]=letters[kind](code,c);
 await (c.mailMode==='gmail'?sendGmail:sendResend)(c,to,subject,text);
 }; }
module.exports={config,mailer};
