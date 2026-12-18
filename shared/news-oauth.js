import { currentUser, audit, json } from '../functions/api/utils/auth.js'
import { PUBLIC_SITE_ORIGIN as site } from '../functions/api/utils/site.js'
import { SCOPES, approvedKey, sha256 } from './automation.js'
import { schema } from '../functions/api/automation/[[path]].js'

export const resource = site + '/mcp'
const scope = 'newsroom'
const error = (error, status=400) => json({error},status)
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))
const now = () => Math.floor(Date.now()/1000)
const sql = 'CREATE TABLE IF NOT EXISTS news_oauth (id TEXT PRIMARY KEY REFERENCES editorial_api_keys(id), client TEXT NOT NULL, callback TEXT NOT NULL, challenge TEXT NOT NULL, code TEXT UNIQUE, deadline INTEGER, access TEXT UNIQUE, until INTEGER, refresh TEXT UNIQUE)'
const metadata = {
  issuer:site, authorization_endpoint:site+'/news-auth/authorize',token_endpoint:site+'/news-auth/token',
  registration_endpoint:site+'/news-auth/register', response_types_supported:['code'],
  grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],
  token_endpoint_auth_methods_supported:['none'],scopes_supported:[scope,'offline_access'],
  authorization_response_iss_parameter_supported:true
}
export function discovery(path) {
  if (['/.well-known/oauth-protected-resource','/.well-known/oauth-protected-resource/mcp'].includes(path))
    return json({resource,authorization_servers:[site],scopes_supported:[scope],bearer_methods_supported:['header']})
  if (path==='/.well-known/oauth-authorization-server') return json(metadata)
}

function provider(uri) {
  if (uri==='https://claude.ai/api/mcp/auth_callback') return 'Claude'
  if (/^https:\/\/chatgpt\.com\/(connector_platform_oauth_redirect|connector\/oauth\/[a-zA-Z0-9_-]+)$/.test(uri)) return 'ChatGPT'
}
// Stateless registration for public clients. Bind each ID to one exact allowlisted callback.
async function clientId(uri,secret) {
  const enc=new TextEncoder()
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return 'news-'+encode(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('news-dcr:'+uri))))
}
async function consent(ctx,p) {
  const {request,env}=ctx
  const uri=p.get('redirect_uri'), name=provider(uri), client=p.get('client_id')
  if (!name || !client || client!==await clientId(uri,env.JWT_SECRET)) return error('invalid_client')
  if (p.get('response_type')!=='code'||p.get('code_challenge_method')!=='S256'||!/^[\w-]{43}$/.test(p.get('code_challenge')||'')) return error('invalid_request')
  if ((p.get('scope')||'').split(' ').some(s=>s && !metadata.scopes_supported.includes(s))) return error('invalid_scope')
  const user=await currentUser(ctx)
  if (request.method==='GET') {
    const content=user?.role==='admin'
      ? '<p>시니어 라이프 뉴스의 기사 검색, 원고 조회, 초안 저장 및 검수 후 즉시 공개를 허용합니다. 공개하면 누구나 기사를 볼 수 있습니다. 연결은 관리자 화면에서 해제할 수 있습니다.</p><form method="post"><button name="choice" value="approve">연결 승인</button> <button name="choice" value="deny">취소</button></form>'
      : '<p>관리자 로그인이 필요합니다. 이미 로그인했다면 아래에서 다시 확인하세요.</p><a href="">로그인 상태 다시 확인</a> · <a target="_blank" rel="noopener" href="/login">로그인 열기</a>'
    return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>시니어 라이프 뉴스 연결</title><style>body{max-width:32rem;margin:12vh auto;padding:24px;font:18px/1.7 system-ui;color:#17364a}button{font:inherit;padding:8px 18px;border:0;border-radius:8px;cursor:pointer}button:first-child{background:#126755;color:white}</style><strong>시니어 라이프 뉴스</strong><h1>'+name+' 연결</h1>'+content+'</html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",'Referrer-Policy':'same-origin','X-Frame-Options':'DENY'}})
  }
  if (request.method!=='POST'||request.headers.get('Origin')!==site||user?.role!=='admin') return error('access_denied',403)
  const target=new URL(uri)
  target.searchParams.set('iss',site)
  if(p.has('state')) target.searchParams.set('state',p.get('state'))
  if ((await request.formData()).get('choice')==='approve') {
    const code=random(),id=crypto.randomUUID(),date=new Date().toISOString()
    const db=env.DB
    await db.prepare(schema).run()
    await db.prepare(sql).run()
    await db.batch([
      db.prepare('INSERT INTO editorial_api_keys(id,token_hash,name,scopes,requested_at,pair_expires_at,expires_at,approved_by,approved_at,ip_hash) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .bind(id,await sha256(random()),'MCP · '+name,SCOPES,date,date,new Date(Date.now()+300000).toISOString(),user.id,date,await sha256(request.headers.get('CF-Connecting-IP')||'unknown')),
      db.prepare('INSERT INTO news_oauth(id,client,callback,challenge,code,deadline) VALUES(?,?,?,?,?,?)')
        .bind(id,client,uri,p.get('code_challenge'),await sha256(code),now()+300)
    ])
    await audit(env,user.id,'mcp_connection','api_key',id,{name})
    target.searchParams.set('code',code)
  } else target.searchParams.set('error','access_denied')
  return new Response(null,{status:303,headers:{Location:target.href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
}
const join='SELECT k.*,u.role user_role,u.status user_status,o.client,o.callback,o.challenge,o.deadline,o.until FROM news_oauth o JOIN editorial_api_keys k ON k.id=o.id JOIN users u ON u.id=k.approved_by WHERE '
async function exchange(db,p) {
  const grant=p.get('grant_type'), initial=grant==='authorization_code'
  if (!initial && grant!=='refresh_token') return error('unsupported_grant_type')
  const field=initial?'code':'refresh'
  const hash=await sha256(p.get(initial?'code':'refresh_token')||'')
  await db.prepare(schema).run()
  await db.prepare(sql).run()
  const row=await db.prepare(join+'o.'+field+'=?').bind(hash).first()
  if(!approvedKey(row)||row.client!==p.get('client_id')) return error('invalid_grant')
  if(initial) {
    const verifier=p.get('code_verifier')||''
    if(row.deadline<=now()||row.callback!==p.get('redirect_uri')|| !/^[\w.~\-]{43,128}$/.test(verifier)) return error('invalid_grant')
    const proof=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))))
    if(proof!==row.challenge) return error('invalid_grant')
  }
  const access=random(),refresh=random()
  const result=await db.prepare('UPDATE news_oauth SET code=NULL,access=?,until=?,refresh=? WHERE id=? AND '+field+'=?')
    .bind(await sha256(access),now()+3600,await sha256(refresh),row.id,hash).run()
  if(!result.meta.changes) return error('invalid_grant')
  await db.prepare('UPDATE editorial_api_keys SET expires_at=?,last_used_at=? WHERE id=?')
    .bind(new Date(Date.now()+90*86400000).toISOString(),new Date().toISOString(),row.id).run()
  return json({access_token:access,refresh_token:refresh,token_type:'Bearer',expires_in:3600,scope})
}
export async function accessKey(ctx) {
  const token=/^Bearer ([\w-]{43})$/i.exec(ctx.request.headers.get('Authorization')||'')?.[1]
  if(!token) return null
  const row=await ctx.env.DB.prepare(join+'o.access=?').bind(await sha256(token)).first()
  return approvedKey(row)&&row.until>now()?row:null
}
export async function oauth(ctx,url) {
  const {request,env}=ctx
  if(!env.JWT_SECRET||!env.DB) return error('server_error',503)
  if(url.pathname==='/news-auth/register' && request.method==='POST'){
    const d=await request.json()
    const uri=d.redirect_uris?.[0]
    if(!Array.isArray(d.redirect_uris)||d.redirect_uris.length!==1||typeof uri!=='string'||!provider(uri)) return error('invalid_redirect_uri')
    return json({client_id:await clientId(uri,env.JWT_SECRET),redirect_uris:[uri],client_name:provider(uri),token_endpoint_auth_method:'none',grant_types:metadata.grant_types_supported,response_types:['code'],scope},201)
  }
  const p=url.searchParams
  if(url.pathname==='/news-auth/token'&&request.method==='POST'){
    const form=new URLSearchParams(await request.text())
    if(form.getAll('resource').some(v=>v!==resource)) return error('invalid_target')
    return exchange(env.DB,form)
  }
  if(p.getAll('resource').some(v=>v!==resource)) return error('invalid_target')
  if(url.pathname==='/news-auth/authorize') return consent(ctx,p)
  return error('invalid_request')
}
