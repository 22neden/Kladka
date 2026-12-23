// Резервна копія бази: npm.cmd run backup. Базу лише читає. Інструкція: docs/BACKUP_UA.md.
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const {createHash}=require('node:crypto');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const {MongoClient,BSON}=require('mongodb');
const {FORMAT,VERSION,UserError,encode,verifyFile,total,explain}=require('./backup-file');

const ROOT=path.resolve(__dirname,'..','..','..');
const KEEP=14;
// Тимчасові дані входу: після відновлення люди просто увійдуть знову.
const SKIP=new Set(['session','challenge','ticket','oauth','rate'].map(x=>'kladka_'+x));
const OURS=/^kladka-\d{4}-\d{2}-\d{2}-\d{6}Z\.ejson\.gz$/;
const PARTIAL=/^kladka-\d{4}-\d{2}-\d{2}-\d{6}Z\.ejson\.gz\.partial$/;

function inside(parent,child) {const r=path.relative(parent,child);return r===''||(r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r));}
function prepareDir(dir) {
 if(!dir)throw new UserError('Додайте BACKUP_DIR в apps/backend/.env: повний шлях до папки для копій.');
 if(!path.isAbsolute(dir))throw new UserError('BACKUP_DIR має бути повним шляхом, наприклад D:\\KLADKA-backups.');
 const refuse=()=>{throw new UserError('BACKUP_DIR лежить у папці проєкту. Репозиторій публічний, тому виберіть папку поза ним.');};
 if(inside(ROOT,path.resolve(dir)))refuse();
 fs.mkdirSync(dir,{recursive:true});
 // Друга перевірка ловить посилання (junction), які ведуть у репозиторій.
 const real=fs.realpathSync.native(dir);
 if(inside(fs.realpathSync.native(ROOT),real))refuse();
 return real;
}

/** Документ беремо в сирому BSON і перевіряємо, що з EJSON він відновлюється байт у байт. */
function toRecord(raw) {
 const document=BSON.deserialize(raw,{promoteValues:false,promoteLongs:false,promoteBuffers:false,bsonRegExp:true});
 const line=encode({document});
 const back=BSON.EJSON.parse(line.toString('utf8'),{relaxed:false}).document;
 if(!Buffer.from(BSON.serialize(back,{ignoreUndefined:false})).equals(raw))throw new UserError('Один із документів не вдалося зберегти без втрат. Копію не створено.');
 return line;
}

async function* content(db,session,collections,now) {
 const sha=createHash('sha256'),counts={};
 const add=line=>{sha.update(line);return line;};
 yield add(encode({header:{format:FORMAT,version:VERSION,created:now.toISOString()}}));
 for(const {name,indexes} of collections) {
  counts[name]=0;yield add(encode({collection:{name,indexes}}));
  for await(const raw of db.collection(name).find({},{raw:true,session})){counts[name]++;yield add(toRecord(raw));}
 }
 if(!total(counts))throw new UserError('У базі немає документів Kladka. Перевірте назву бази в MONGODB_URI. Старі копії не змінено.');
 yield encode({footer:{counts,sha256:sha.digest('hex')}});
}

function rotate(dir,fresh,now) {
 const names=fs.readdirSync(dir);
 const old=names.filter(n=>OURS.test(n)&&n!==fresh).sort().reverse().slice(KEEP-1);
 // Недописані файли лишаються, якщо комп’ютер вимкнули під час копіювання.
 const stale=names.filter(n=>PARTIAL.test(n)&&now-fs.statSync(path.join(dir,n)).mtimeMs>86400000);
 for(const name of [...old,...stale])fs.unlinkSync(path.join(dir,name));
 return old.length;
}

async function backup({uri,dir,now=new Date()}) {
 if(!uri)throw new UserError('Додайте MONGODB_URI в apps/backend/.env.');
 const folder=prepareDir(dir);
 const name=`kladka-${now.toISOString().slice(0,19).replace('T','-').replaceAll(':','')}Z.ejson.gz`,file=path.join(folder,name),partial=file+'.partial';
 if(fs.existsSync(file))throw new UserError('Копія з таким часом уже є. Повторіть за секунду.');
 const client=new MongoClient(uri,{serverSelectionTimeoutMS:15000,readPreference:'primary'});
 let counts,mine=false;
 try {
  await client.connect();
  const db=client.db();
  const names=(await db.listCollections({type:'collection'},{nameOnly:true}).toArray()).map(x=>x.name).filter(n=>n.startsWith('kladka_')&&!SKIP.has(n)).sort();
  const collections=[];
  for(const n of names)collections.push({name:n,indexes:(await db.collection(n).listIndexes().toArray()).filter(i=>i.name!=='_id_').map(({v,ns,...index})=>index)});
  // Один знімок на всі колекції: копія не міститиме замовлення без пропозиції чи повідомлення без чату.
  const session=client.startSession({snapshot:true});
  try {
   const out=fs.createWriteStream(partial,{flags:'wx',mode:0o600,flush:true});out.once('open',()=>{mine=true;});
   await pipeline(Readable.from(content(db,session,collections,now)),zlib.createGzip(),out);
  } finally {await session.endSession();}
  counts=await verifyFile(partial);
  fs.renameSync(partial,file);
 } catch(e) {if(mine)fs.rmSync(partial,{force:true});throw e;}
 finally {await client.close();}
 let removed;
 try{removed=rotate(folder,name,now);}catch{throw new UserError(`Копію ${name} збережено, але старі копії не вдалося видалити. Закрийте програми, які їх використовують.`);}
 return {file,counts,removed};
}

async function main() {
 require('dotenv').config({path:path.join(__dirname,'..','.env'),quiet:true});
 const {file,counts,removed}=await backup({uri:process.env.MONGODB_URI,dir:process.env.BACKUP_DIR});
 console.log(`Копію створено й перевірено: ${file}`);
 console.log(`Документів: ${total(counts)}, розмір: ${(fs.statSync(file).size/1048576).toFixed(2)} МБ. Видалено старих копій: ${removed}.`);
}
if(require.main===module)main().catch(e=>{console.error('Резервне копіювання не завершено. '+explain(e));process.exitCode=1;});
module.exports={backup,KEEP};
