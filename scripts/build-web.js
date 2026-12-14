// Збирає вебверсію й кладе її в apps/backend/public: сервер віддає сайт, API та адмінпанель з однієї адреси.
// `--check` лише порівнює: CI не пропускає зміни застосунку без оновленої вебверсії.
const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const frontend=path.join(root,'apps/frontend'),built=path.join(frontend,'dist'),target=path.join(root,'apps/backend/public'),stamp='build.txt';
/** Відбиток файлів, з яких зроблено сайт. Однаковий у Windows та Linux. */
function fingerprint(){
 const hash=createHash('sha256');
 const add=file=>{
  if(fs.statSync(file).isDirectory())return fs.readdirSync(file).sort().forEach(name=>add(path.join(file,name)));
  const data=fs.readFileSync(file);
  hash.update(path.relative(frontend,file).replace(/\\/g,'/')).update(/\.(tsx?|json|html|svg)$/.test(file)?data.toString('utf8').replace(/\r\n/g,'\n'):data);
 };
 for(const name of ['src','assets','public','app.json','package-lock.json'])add(path.join(frontend,name));
 return hash.digest('hex');
}
const current=fingerprint();
if(process.argv.includes('--check')){
 const saved=path.join(target,stamp);
 if(!fs.existsSync(saved)||fs.readFileSync(saved,'utf8').trim()!==current){console.error('Вебверсія в apps/backend/public застаріла. Виконайте: npm run build:web');process.exit(1);}
 console.log('Вебверсія в apps/backend/public відповідає коду застосунку.');process.exit(0);
}
// Адреси з локального .env сюди не потрапляють: сайт звертається до того сервера, який його віддав.
const env={...Object.fromEntries(Object.entries(process.env).filter(([name])=>!name.startsWith('EXPO_PUBLIC_')||name==='EXPO_PUBLIC_SUPPORT_EMAIL')),EXPO_NO_DOTENV:'1'};
const result=spawnSync(process.execPath,[path.join(frontend,'node_modules/expo/bin/cli'),'export','--platform','web','--output-dir','dist','--clear'],{cwd:frontend,stdio:'inherit',env});
if(result.status!==0)process.exit(result.status??1);
const scripts=path.join(built,'_expo/static/js/web');
const stray=fs.readdirSync(scripts).filter(name=>/https?:\/\/(192\.168\.|10\.|127\.0\.0\.1:\d)/.test(fs.readFileSync(path.join(scripts,name),'utf8')));
if(stray.length){console.error('У збірку потрапила адреса локальної мережі: '+stray.join(', '));process.exit(1);}
fs.rmSync(target,{recursive:true,force:true});
fs.cpSync(built,target,{recursive:true});
fs.writeFileSync(path.join(target,stamp),current+'\n');
console.log('Готово: apps/backend/public оновлено.');
