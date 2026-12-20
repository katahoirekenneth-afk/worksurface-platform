'use strict';
// For a server operator creating additional organizations without exposing a public signup endpoint.
const fs=require('node:fs'),path=require('node:path'),{createStore}=require('./store.cjs');
const dbFile=path.resolve(process.env.WS_DB||path.join(__dirname,'../data/worksurface.sqlite'));
process.umask(0o077);fs.mkdirSync(path.dirname(dbFile),{recursive:true,mode:0o700});
const s=createStore(dbFile);
try{const org=s.provision({slug:process.env.WS_ORG_CODE,orgName:process.env.WS_ORG_NAME,name:process.env.WS_OWNER_NAME,email:process.env.WS_OWNER_EMAIL,password:process.env.WS_OWNER_PASSWORD});console.log('Created workspace:',org.slug)}
catch(e){console.error(e.status?e.message:'Provisioning failed');process.exitCode=1}finally{s.close()}
