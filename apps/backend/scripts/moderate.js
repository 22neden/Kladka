require('dotenv').config();
const mongoose=require('mongoose');
const {moderateListing}=require('../src/search-index');
(async()=>{
 const [id,status,...note]=process.argv.slice(2);
 if(!id||!['approved','rejected','pending'].includes(status))throw new Error('Використання: npm run moderate -- ID approved|rejected|pending [пояснення для автора]');
 if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI не задано');
 await mongoose.connect(process.env.MONGODB_URI);
 const item=await moderateListing(id,status,note.join(' '));
 if(!item)throw new Error('Оголошення не знайдено');
 console.log(`Оголошення ${item._id}: ${item.moderation_status}`);
})().catch(e=>{console.error(e.message.includes('Використання')?e.message:'Модерація не виконана. Перевірте ID, статус і підключення.');process.exitCode=1;}).finally(()=>mongoose.disconnect());
