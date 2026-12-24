require('dotenv').config();
const mongoose = require('mongoose');
const { config, mailer } = require('./src/config');
const models = require('./src/models');
const { createApp } = require('./src/app');
const { reindex, publishWaiting } = require('./src/search-index');
async function main() {
 const c=config();
 // Порт відкриваємо одразу: після сну сервера сторінка з’являється, не чекаючи бази. /health відповідає 503, доки бази немає.
 c.ready=mongoose.connect(c.uri,{serverSelectionTimeoutMS:15000,maxPoolSize:10}).then(()=>Promise.all(Object.values(models).map(m=>m.init())));
 c.ready.catch(()=>{});
 const server=createApp(c,mailer(c)).listen(c.port,'0.0.0.0',()=>console.log(`Kladka API: порт ${c.port}`));
 await c.ready;
 console.log('MongoDB підключено.');
 // Обидві роботи йдуть уже після старту, щоб не затримувати перевірку /health.
 void (async()=>{
  try{const n=await publishWaiting();if(n)console.log(`Опубліковано оголошень, що чекали на першу перевірку: ${n}.`);}catch{console.error('Оголошення з черги не опубліковано; повторимо після перезапуску.');}
  // Старі документи отримують поля для пошуку.
  try{const {listings,users}=await reindex();if(listings||users)console.log(`Пошуковий індекс: оголошень ${listings}, користувачів ${users}.`);}catch{console.error('Пошуковий індекс не оновлено; повторимо після перезапуску.');}
 })();
 const stop=()=>server.close(()=>mongoose.disconnect().then(()=>process.exit(0)));
 process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
main().catch(()=>{console.error('Не вдалося запустити сервер. Перевірте MONGODB_URI, доступ Atlas, AUTH_SECRET та production-конфігурацію. Секрети в лог не виводяться.');process.exit(1);});
