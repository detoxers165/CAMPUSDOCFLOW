import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { hashPassword, endSessions } from './auth.js';
import { findUserByEmail, insertUserRecord, updateUserPasswordRecord } from './db.js';
const TTL=10*60e3, COOLDOWN=60e3, ATTEMPTS=5, PER_HOUR=5;

// Codes live in memory and only as an HMAC. `now` is injectable for expiry tests.
export function otpStore(secret,now=Date.now){
 const items=new Map();
 const mac=(key,code)=>crypto.createHmac('sha256',secret()).update(`${key}:${code}`).digest();
 return {
  get:key=>{const e=items.get(key);return e&&now()<e.keepUntil?e:undefined;},
  issue(key,data){
   for(const [k,e] of items) if(now()>=e.keepUntil) items.delete(k);
   const old=items.get(key); const sent=(old?.sent||[]).filter(t=>now()-t<3600e3);
   if(sent.length&&(now()-sent.at(-1)<COOLDOWN||sent.length>=PER_HOUR)) return null;
   const code=String(crypto.randomInt(1e6)).padStart(6,'0');
   items.set(key,{data,mac:mac(key,code),expires:now()+TTL,keepUntil:now()+3600e3,tries:0,sent:[...sent,now()]});
   return code;
  },
  check(key,code){
   const e=items.get(key);
   if(!e?.mac||now()>=e.expires||e.tries>=ATTEMPTS) return null;
   e.tries++;
   if(!crypto.timingSafeEqual(e.mac,mac(key,code))) return null;
   e.mac=null; return e.data; // single use
  }
 };
}
const configured=()=>process.env.SMTP_HOST&&process.env.SMTP_FROM&&(process.env.OTP_SECRET||'').length>=16;
function send(to,subject,message,code){
 const host=process.env.SMTP_HOST, secure=process.env.SMTP_SECURE==='true';
 const transport=nodemailer.createTransport({host,port:Number(process.env.SMTP_PORT||587),secure,requireTLS:!secure&&!['127.0.0.1','localhost'].includes(host),
  auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}:undefined});
 const html=`<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;border:1px solid #dbe3f0;border-radius:12px;overflow:hidden"><div style="background:#102344;color:#fff;padding:18px 24px;font-weight:bold">CampusDocFlow</div><div style="padding:24px;color:#172033"><p>${message}</p>${code?`<p style="font-size:30px;letter-spacing:8px;font-weight:bold;color:#356cf6">${code}</p><p>The code expires in 10 minutes. If you did not ask for it, ignore this email.</p>`:''}</div></div>`;
 // Not awaited, so response time does not show whether an account exists. The code is never logged.
 transport.sendMail({from:process.env.SMTP_FROM,to,subject,html,text:`${message}${code?` Your code: ${code} (expires in 10 minutes).`:''}`})
  .catch(e=>console.error('Email delivery failed:',e.code||e.message));
}
const str=(v,max=200)=>String(v??'').trim().slice(0,max);
const bad=(res,error,status=400)=>res.status(status).json({error});
export function accountRoutes(app,dir){
 app.get('/api/auth/status',(_req,res)=>res.json({emailConfigured:Boolean(configured())}));
 const otp=otpStore(()=>process.env.OTP_SECRET), resets=new Map();
 const sentMessage={message:'If this address can be used, a six-digit code has been sent to it.'};
 const route=(url,needsEmail,fn)=>app.post(`/api/auth/${url}`,async(req,res,next)=>{try{
  if(needsEmail&&!configured()) return bad(res,'Email is not set up on this server. Ask the administrator.',503);
  const email=str(req.body?.email).toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res,'Enter a valid email address.');
  await fn(req.body,email,res);
 }catch(e){next(e)}});
 const deliver=async(purpose,email,data)=>{
  const code=otp.issue(`${purpose}:${email}`,data); if(!code) return false;
  const exists=Boolean(await findUserByEmail(dir,email));
  if(purpose==='register') exists?send(email,'Your CampusDocFlow account','You already have an account. Sign in, or use Forgot Password.'):send(email,'Verify your email','Enter this code to verify your email address.',code);
  else if(exists) send(email,'Reset your password','Enter this code to reset your password.',code);
  return true;
 };
 const wait=res=>bad(res,'Please wait before asking for another code.',429);
 route('register',true,async(body,email,res)=>{
  const name=str(body.name,120), institution=str(body.institution,160), password=String(body.password||'');
  if(name.length<2||institution.length<2) return bad(res,'Enter your name and institution.');
  if(password.length<8||password.length>200) return bad(res,'Use a password of 8 to 200 characters.');
  if(!await deliver('register',email,{name,institution,...hashPassword(password)})) return wait(res);
  res.json(sentMessage);
 });
 route('forgot',true,async(_b,email,res)=>await deliver('reset',email,{})?res.json(sentMessage):wait(res));
 route('resend',true,async(body,email,res)=>{
  const purpose=body.purpose==='reset'?'reset':'register', entry=otp.get(`${purpose}:${email}`);
  if(!entry) return bad(res,'Start again to get a new code.');
  return await deliver(purpose,email,entry.data)?res.json(sentMessage):wait(res);
 });
 const wrong='That code is wrong or has expired.';
 route('verify-email',true,async(body,email,res)=>{
  const data=otp.check(`register:${email}`,str(body.code,6)); if(!data) return bad(res,wrong);
  try{
   await insertUserRecord(dir,{email,...data,status:'active'});
  }catch{
   return bad(res,wrong);
  }
  res.json({message:'Email verified. You can sign in now.'});
 });
 route('verify-reset',true,async(body,email,res)=>{
  if(!otp.check(`reset:${email}`,str(body.code,6))||!(await findUserByEmail(dir,email))) return bad(res,wrong);
  const resetToken=crypto.randomBytes(32).toString('hex'); resets.set(email,{resetToken,expires:Date.now()+TTL});
  res.json({resetToken});
 });
 route('reset',false,async(body,email,res)=>{
  const r=resets.get(email), password=String(body.password||'');
  if(!r||Date.now()>=r.expires||r.resetToken!==body.resetToken) return bad(res,'This reset has expired. Start again.');
  if(password.length<8||password.length>200) return bad(res,'Use a password of 8 to 200 characters.');
  resets.delete(email);
  await updateUserPasswordRecord(dir,email,hashPassword(password));
  endSessions(email);
  res.json({message:'Password changed. Sign in with your new password.'});
 });
}
