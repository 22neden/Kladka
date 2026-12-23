// Формат копії: gzip, у кожному рядку один запис EJSON. Порядок: header, далі collection і її document, наприкінці footer
// з кількістю документів і SHA-256 усіх попередніх рядків. Обірваний або змінений файл перевірку не проходить.
const fs=require('node:fs');
const zlib=require('node:zlib');
const {createHash}=require('node:crypto');
const {BSON:{EJSON}}=require('mongodb');

const FORMAT='kladka-backup',VERSION=1;
/** Помилка з текстом, який безпечно показати: без URI та даних. */
class UserError extends Error {}
const damaged=()=>new UserError('Файл копії пошкоджений або неповний.');
const encode=record=>Buffer.from(EJSON.stringify(record,{relaxed:false})+'\n');

/** Ділить потік на рядки лише за \n: readline ділив би ще й за U+2028, який може бути в тексті оголошення. */
async function* lines(file) {
 const gunzip=zlib.createGunzip(),source=fs.createReadStream(file);
 source.on('error',e=>gunzip.destroy(e));source.pipe(gunzip);
 let parts=[];
 try {
  for await(const chunk of gunzip) {
   let from=0,end;
   while((end=chunk.indexOf(10,from))!==-1){parts.push(chunk.subarray(from,end+1));yield Buffer.concat(parts);parts=[];from=end+1;}
   if(from<chunk.length)parts.push(chunk.subarray(from));
  }
 } catch(e) {
  if(e.code==='ENOENT')throw new UserError('Файл копії не знайдено.');
  if(/^Z_/.test(e.code||''))throw damaged();
  throw e;
 } finally {source.destroy();gunzip.destroy();}
 if(parts.length)throw damaged();
}

/** Читає записи копії. Помилка цілісності може з’явитися лише наприкінці, тому спершу викликайте verifyFile. */
async function* records(file) {
 const sha=createHash('sha256'),counts={};let current=null,started=false,finished=false;
 for await(const line of lines(file)) {
  if(finished)throw damaged();
  let record;try{record=EJSON.parse(line.toString('utf8'),{relaxed:false});}catch{throw damaged();}
  if(!started) {
   if(record?.header?.format!==FORMAT)throw new UserError('Це не копія Kladka.');
   if(Number(record.header.version)!==VERSION)throw new UserError('Цю копію створила інша версія програми.');
   started=true;
  } else if(record.collection) {
   current=record.collection.name;
   if(typeof current!=='string'||Object.hasOwn(counts,current))throw damaged();
   counts[current]=0;
  } else if(record.document) {
   if(!current)throw damaged();
   counts[current]++;
  } else if(record.footer) {
   const saved=Object.entries(record.footer.counts||{});
   if(record.footer.sha256!==sha.digest('hex')||saved.length!==Object.keys(counts).length||saved.some(([name,count])=>counts[name]!==Number(count)))throw damaged();
   finished=true;
  } else throw damaged();
  if(!finished)sha.update(line);
  yield {...record,name:current,size:line.length};
 }
 if(!finished)throw damaged();
}

/** Перечитує весь файл і повертає кількість документів у колекціях. */
async function verifyFile(file) {
 const counts={};
 for await(const record of records(file)) {
  if(record.collection)counts[record.name]=0;
  else if(record.document)counts[record.name]++;
 }
 return counts;
}
const total=counts=>Object.values(counts).reduce((sum,n)=>sum+n,0);

/** Текст помилки драйвера може містити адресу бази, тому показуємо лише її назву та код. */
function explain(e) {
 if(e instanceof UserError)return e.message;
 const code=[e?.name,e?.codeName||e?.code].filter(x=>/^[\w-]{1,60}$/.test(String(x??''))).join(', ')||'невідома';
 if(['MongoParseError','MongoInvalidArgumentError','MongoAPIError'].includes(e?.name))return `Адреса бази має неправильний формат (${code}).`;
 if(e?.code===18||e?.code===8000)return `База відхилила ім’я користувача або пароль (${code}).`;
 if(e?.code===13)return `Користувач бази не має потрібних прав (${code}).`;
 if(e?.code===239||e?.code===246)return `Читання тривало довше, ніж база зберігає знімок. Повторіть за кращого інтернету (${code}).`;
 if(/^Mongo(ServerSelection|Network)/.test(e?.name||'')||['ENOTFOUND','ETIMEOUT','ESERVFAIL','ECONNREFUSED'].includes(e?.code))return `Немає з’єднання з базою. Перевірте інтернет і доступ за IP в Atlas (${code}).`;
 if(e?.code==='ENOSPC')return 'На диску немає місця.';
 if(e?.code==='EACCES'||e?.code==='EPERM')return `Немає доступу до файла або папки (${code}).`;
 return `Технічна помилка: ${code}.`;
}
module.exports={FORMAT,VERSION,UserError,encode,records,verifyFile,total,explain};
