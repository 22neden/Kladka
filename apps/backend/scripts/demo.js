// Платформа на вашому комп’ютері з вигаданими даними: npm run demo. База тимчасова й зникає після зупинки.
// Файл .env не читається, тому ваша MongoDB, пошта та ключі тут не використовуються.
const mongoose=require('mongoose');
const {randomBytes}=require('node:crypto');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const models=require('../src/models');
const {config}=require('../src/config');
const {createApp}=require('../src/app');
const {seed,PASSWORD,ACCOUNTS}=require('./demo-data');
const port=Number(process.env.DEMO_PORT||3000),publicUrl=process.env.DEMO_URL||`http://localhost:${port}`;

async function main(){
 console.log('Готуємо тимчасову базу. Перший запуск завантажує MongoDB і може тривати кілька хвилин.');
 const repl=await MongoMemoryReplSet.create({binary:{version:process.env.MONGOMS_VERSION||'8.0.17'},replSet:{count:1}});
 const c=config({MONGODB_URI:repl.getUri(),AUTH_SECRET:randomBytes(32).toString('hex'),PORT:String(port),PUBLIC_API_URL:publicUrl,APP_ORIGINS:`${publicUrl},http://localhost:8081`,MAIL_MODE:'console',TERMS_URL:`${publicUrl}/terms`,ADMIN_EMAILS:ACCOUNTS.admin,SUPPORT_EMAIL:'support@example.com'});
 await mongoose.connect(c.uri);await Promise.all(Object.values(models).map(m=>m.init()));
 const {people,listings}=await seed(c);
 // Код із листа показуємо тут: справжніх листів демо не надсилає.
 const sendMail=async(to,code,kind)=>console.log(typeof code!=='string'?`[лист] ${to}: ${kind}, «${code.title}»`:kind==='pending'?`[лист] ${to}: на перевірці ${code}`:`[лист] ${to}: код ${code}`);
 const server=createApp(c,sendMail).listen(port,'0.0.0.0');
 await new Promise((ready,failed)=>{server.once('listening',ready);server.once('error',failed);});
 console.log(`
Демо працює: людей ${people}, оголошень ${listings}. Усе вигадане.
 Сайт           ${publicUrl}
 Адмінпанель    ${publicUrl}/admin
 Замовник       ${ACCOUNTS.customer}
 Майстер        ${ACCOUNTS.master}
 Адміністратор  ${ACCOUNTS.admin} (код для входу з’явиться в цьому вікні)
 Пароль усіх    ${PASSWORD}
Зупинити: Ctrl+C`);
 const stop=async()=>{server.close();server.closeAllConnections();await mongoose.disconnect();await repl.stop();process.exit(0);};
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
 if(process.send)process.on('message',message=>{if(message==='stop')void stop();});
}
main().catch(error=>{console.error(error.code==='EADDRINUSE'?`Порт ${port} зайнятий. Зупиніть інший сервер або задайте DEMO_PORT.`:'Демо не запустилося: '+error.message);process.exit(1);});
