// Відновлення копії в ПОРОЖНЮ базу: npm.cmd run restore -- "шлях до копії". Інструкція: docs/BACKUP_UA.md.
// Адреса лише з RESTORE_URI у змінних середовища. Файл .env не читається, щоб випадково не взяти робочу базу.
const path=require('node:path');
const {MongoClient}=require('mongodb');
const {UserError,records,verifyFile,total,explain}=require('./backup-file');
const BATCH_DOCS=500,BATCH_BYTES=8*1024*1024;

async function restore({uri,file}) {
 if(!uri)throw new UserError('Задайте RESTORE_URI: адресу порожньої бази. MONGODB_URI тут не використовується.');
 if(!/^mongodb(\+srv)?:\/\/[^/?]+\/[^/?]+/.test(uri))throw new UserError('RESTORE_URI має містити назву бази після адреси сервера.');
 if(!file)throw new UserError('Вкажіть файл: npm.cmd run restore -- "D:\\KLADKA-backups\\kladka-….ejson.gz"');
 const counts=await verifyFile(file);
 const client=new MongoClient(uri,{serverSelectionTimeoutMS:15000,writeConcern:{w:'majority'}});
 let writing=false;
 try {
  await client.connect();
  const db=client.db();
  if((await db.listCollections({},{nameOnly:true}).toArray()).length)throw new UserError('База в RESTORE_URI не порожня. Нічого не змінено. Вкажіть нову назву бази.');
  writing=true;
  const indexes=[];let batch=[],bytes=0,target=null;
  const flush=async()=>{if(batch.length)await db.collection(target).insertMany(batch);batch=[];bytes=0;};
  for await(const record of records(file)) {
   if(record.collection){await flush();target=record.name;await db.createCollection(target);indexes.push([target,record.collection.indexes]);}
   else if(record.document){batch.push(record.document);bytes+=record.size;if(batch.length>=BATCH_DOCS||bytes>=BATCH_BYTES)await flush();}
  }
  await flush();
  for(const [name,list] of indexes)if(list.length)await db.collection(name).createIndexes(list);
  for(const [name,count] of Object.entries(counts))if(await db.collection(name).countDocuments({})!==count)throw new UserError(`Кількість документів у ${name} не збігається з копією.`);
  return {counts};
 } catch(e) {
  if(writing)throw new UserError(explain(e)+' База могла заповнитися частково: видаліть її та повторіть або вкажіть нову назву бази.');
  throw e;
 } finally {await client.close();}
}

async function main() {
 const given=process.argv[2],file=given&&path.resolve(process.env.INIT_CWD||process.cwd(),given);
 const {counts}=await restore({uri:process.env.RESTORE_URI,file});
 console.log(`Відновлено й перевірено. Колекцій: ${Object.keys(counts).length}, документів: ${total(counts)}.`);
}
if(require.main===module)main().catch(e=>{console.error('Відновлення не завершено. '+explain(e));process.exitCode=1;});
module.exports={restore};
