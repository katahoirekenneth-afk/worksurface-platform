'use strict';
const {randomBytes,scryptSync,timingSafeEqual,createHash,randomUUID}=require('node:crypto');
const id=()=>randomUUID(), token=()=>randomBytes(32).toString('hex'), sha=s=>createHash('sha256').update(s).digest('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
function text(v,name,max=300,min=1){if(typeof v!=='string'||v.trim().length<min||v.length>max)throw fail(400,'Invalid '+name);return v.trim()}
function choice(v,list,name){if(!list.includes(v))throw fail(400,'Invalid '+name);return v}
function number(v,name,min,max,integer=true){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw fail(400,'Invalid '+name);return v}
function email(v){const e=text(v,'email',254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw fail(400,'Invalid email');return e}
function slug(v){const s=text(v,'workspace code',48).toLowerCase();if(!/^[a-z0-9][a-z0-9-]{2,47}$/.test(s))throw fail(400,'Workspace code: 3–48 letters, numbers and hyphens');return s}
function password(v){if(typeof v!=='string'||v.length<12||v.length>128)throw fail(400,'Password must be 12–128 characters');return v}
function hashPassword(v){password(v);const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(v,salt,64).toString('hex')}
function verifyPassword(v,encoded){if(typeof v!=='string'||v.length>128||typeof encoded!=='string')return false;try{const [salt,hash]=encoded.split(':');const a=Buffer.from(hash,'hex'),b=scryptSync(v,salt,64);return a.length===b.length&&timingSafeEqual(a,b)}catch{return false}}
function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v)}
const now=()=>new Date().toISOString();
module.exports={id,token,sha,fail,text,choice,number,email,slug,password,hashPassword,verifyPassword,safeEqual,canonical,now};
