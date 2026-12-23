const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const zlib=require('node:zlib');
const {execFile}=require('node:child_process');
const {MongoClient,Binary,Double,Int32,Long,ObjectId}=require('mongodb');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const m=require('../src/models');
const {backup,KEEP}=require('../scripts/backup');
const {restore}=require('../scripts/restore');
const {explain,verifyFile}=require('../scripts/backup-file');
const ROOT=path.resolve(__dirname,'..','..','..');
const SKIPPED=['session','challenge','ticket','oauth','rate'];

test('резервна копія та відновлення на тимчасовій MongoDB',{timeout:600000},async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kladka backup '));
 let repl,client;
 try {
  repl=await MongoMemoryReplSet.create({binary:{version:process.env.MONGOMS_VERSION||'8.0.17'},replSet:{count:1}});
  const uri=name=>repl.getUri(name);
  client=await new MongoClient(uri('source')).connect();
  const source=client.db('source');
  /** Усі документи в сирому BSON: порівняння бачить навіть різницю між Int32 і Double. */
  const dump=async db=>{const out={};for(const {name} of (await db.listCollections().toArray()).sort((a,b)=>a.name<b.name?-1:1))out[name]=(await db.collection(name).find({},{raw:true}).sort({_id:1}).toArray()).map(b=>Buffer.from(b).toString('hex'));return out;};
  const indexes=async(db,name)=>(await db.collection(name).listIndexes().toArray()).map(i=>JSON.stringify(i)).sort();

  for(const model of Object.values(m)) {
   const name=model.collection.collectionName;await source.createCollection(name);
   for(const [key,options] of model.schema.indexes()){const {background,...rest}=options;await source.collection(name).createIndex(key,rest);}
  }
  const photo=Buffer.from(Array.from({length:300000},(_,i)=>(i*31+7)%256));
  await source.collection('kladka_user').insertOne({_id:'u1',email:'person@example.test',created_at:new Date('2026-03-29T01:02:03.456Z'),banned_at:null,profile:{name:'Оля\u2028\n"Плитка"',specialties:[]}});
  await source.collection('kladka_media').insertMany([{_id:'p1',owner_id:'u1',data:photo,bytes:photo.length},{_id:'p2',owner_id:'u1',data:Buffer.alloc(0)}]);
  await source.collection('kladka_listing').insertMany(Array.from({length:1203},(_,i)=>({_id:'l'+i,owner_id:'u1',kind:'service',price:i,created_at:new Date(1e12+i)})));
  await source.collection('kladka_audit').insertOne({_id:'types',whole:new Double(5),int:new Int32(5),long:Long.fromString('9007199254740993'),before:new Date(-1),oid:new ObjectId(),uuid:new Binary(Buffer.alloc(16,3),4),re:/a.b/i});
  for(const name of SKIPPED)await source.collection('kladka_'+name).insertOne({_id:'temporary',hash:'secret-'+name});
  await source.collection('foreign').insertOne({_id:1});
  const original=await dump(source);
  let saved;

  await t.test('копія відновлюється байт у байт разом з індексами, база-джерело не змінюється',async()=>{
   saved=await backup({uri:uri('source'),dir});
   assert.deepEqual(await dump(source),original);
   assert.deepEqual(fs.readdirSync(dir),[path.basename(saved.file)]);
   assert.deepEqual(await verifyFile(saved.file),saved.counts);
   await restore({uri:uri('target'),file:saved.file});
   const target=client.db('target'),expected={...original};
   for(const name of [...SKIPPED.map(x=>'kladka_'+x),'foreign'])delete expected[name];
   assert.deepEqual(await dump(target),expected);
   for(const name of Object.keys(expected))assert.deepEqual(await indexes(target,name),await indexes(source,name));
   const text=zlib.gunzipSync(fs.readFileSync(saved.file)).toString();
   assert.ok(!text.includes('secret-'));assert.ok(!text.includes('mongodb://'));
  });
  await t.test('непорожня база лишається без змін',async()=>{
   await client.db('busy').collection('other').insertOne({_id:1});const before=await dump(client.db('busy'));
   await assert.rejects(restore({uri:uri('busy'),file:saved.file}),/не порожня/);
   assert.deepEqual(await dump(client.db('busy')),before);
  });
  await t.test('пошкоджений, обрізаний і чужий файл не доходить до бази',async()=>{
   const bytes=fs.readFileSync(saved.file),plain=zlib.gunzipSync(bytes).toString(),bad=path.join(dir,'bad.gz');
   const flipped=Buffer.from(bytes);flipped[Math.floor(bytes.length/2)]^=255;
   const rows=plain.split('\n');
   const cases=[flipped,bytes.subarray(0,bytes.length-20),zlib.gzipSync(plain.replace('person@example.test','fraud1@example.test')),zlib.gzipSync(rows.slice(0,-2).join('\n')+'\n'),zlib.gzipSync('{"a":1}\n'),Buffer.from('not gzip'),Buffer.alloc(0)];
   for(const [i,data] of cases.entries()){fs.writeFileSync(bad,data);await assert.rejects(restore({uri:uri('untouched'),file:bad}),e=>/пошкоджений|не копія/.test(explain(e)),`випадок ${i}`);}
   fs.unlinkSync(bad);
   assert.deepEqual(await client.db('untouched').listCollections().toArray(),[]);
  });
  await t.test(`лишаються ${KEEP} останніх копій, інші файли не змінюються`,async()=>{
   for(const name of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,name));
   fs.writeFileSync(path.join(dir,'notes.txt'),'x');
   for(let day=1;day<=KEEP;day++)fs.writeFileSync(path.join(dir,`kladka-2026-01-${String(day).padStart(2,'0')}-120000Z.ejson.gz`),'x');
   const result=await backup({uri:uri('source'),dir,now:new Date('2026-02-01T10:00:00Z')});
   const names=fs.readdirSync(dir);
   assert.equal(result.removed,1);assert.equal(names.length,KEEP+1);
   assert.ok(names.includes('notes.txt'));assert.ok(!names.includes('kladka-2026-01-01-120000Z.ejson.gz'));assert.ok(names.includes('kladka-2026-02-01-100000Z.ejson.gz'));
  });
  await t.test('порожня база не витісняє старі копії й не лишає недописаних файлів',async()=>{
   const before=fs.readdirSync(dir);
   await assert.rejects(backup({uri:uri('nothing'),dir}),/немає документів/);
   assert.deepEqual(fs.readdirSync(dir),before);
  });
  await t.test('команди: код помилки, шлях із пробілами, без MONGODB_URI і без адреси у виводі',async()=>{
   const file=path.join(dir,'kladka-2026-02-01-100000Z.ejson.gz');
   // Лише асинхронно: spawnSync зупинив би читання логу тимчасової MongoDB, і вона б зависла.
   const run=(script,args,env)=>new Promise(done=>execFile(process.execPath,[path.join(ROOT,'apps/backend/scripts',script),...args],{cwd:ROOT,timeout:60000,env:{...process.env,RESTORE_URI:'',...env}},(e,stdout,stderr)=>done({status:e?e.code:0,output:stdout+stderr})));
   const refused=await run('restore.js',[file],{MONGODB_URI:uri('mustnotexist')});
   assert.equal(refused.status,1);assert.match(refused.output,/RESTORE_URI/);
   assert.deepEqual(await client.db('mustnotexist').listCollections().toArray(),[]);
   const done=await run('restore.js',[file],{RESTORE_URI:uri('fromcommand')});
   assert.equal(done.status,0,done.output);assert.ok(!done.output.includes('mongodb://'));
   const copied=await run('backup.js',[],{MONGODB_URI:uri('source'),BACKUP_DIR:dir});
   assert.equal(copied.status,0,copied.output);assert.ok(!copied.output.includes('mongodb://'));
   const broken=await run('backup.js',[],{MONGODB_URI:'mongodb://name:hidden-password@bad host:port/x',BACKUP_DIR:dir});
   assert.equal(broken.status,1);assert.ok(!/hidden-password|bad host/.test(broken.output));
  });
 } finally {await client?.close();await repl?.stop();fs.rmSync(dir,{recursive:true,force:true});}
});
test('налаштування копіювання перевіряються до підключення',async()=>{
 const uri='mongodb://127.0.0.1:1/x';
 await assert.rejects(backup({dir:os.tmpdir()}),/MONGODB_URI/);
 await assert.rejects(backup({uri}),/BACKUP_DIR/);
 await assert.rejects(backup({uri,dir:'copies'}),/повним шляхом/);
 for(const dir of [ROOT,path.join(ROOT,'copies'),path.join(ROOT,'..copies')])await assert.rejects(backup({uri,dir}),/публічний/);
 assert.ok(!fs.existsSync(path.join(ROOT,'copies')));
 await assert.rejects(restore({file:'x'}),/RESTORE_URI/);
 await assert.rejects(restore({uri:'mongodb://127.0.0.1:1',file:'x'}),/назву бази/);
});
