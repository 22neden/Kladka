// Ті самі тести, але на тимчасовій MongoDB (mongodb-memory-server). MONGODB_URI користувача не використовується.
const {spawnSync}=require('node:child_process');
const result=spawnSync(process.execPath,['--test','tests/api.test.js','tests/platform.test.js'],{stdio:'inherit',env:{...process.env,KLADKA_REAL_MONGO:'1'}});
process.exit(result.status??1);
