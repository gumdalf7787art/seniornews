import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {onRequest} from '../functions/[[path]].js'
import {signJWT} from '../functions/api/utils/jwt.js'
import {REVIEW_CHECKS} from '../shared/automation.js'

const site='https://seniorlifenews.co.kr'
for(const redirect_uri of ['https://claude.ai/api/mcp/auth_callback','https://chatgpt.com/connector_platform_oauth_redirect']){
test('MCP OAuth, editorial flow, rotation and revocation '+redirect_uri,async()=>{
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync('schema.sql','utf8'))
  db.exec("INSERT INTO users(email,name,role) VALUES('a@example.org','test','admin')")
  const env={PUBLIC_MEDIA_URL:'https://media.example.org',BUCKET:{put:async()=>{}},JWT_SECRET:'local-fixture',DB:{
    prepare(sql){
      let args=[]
      const q=db.prepare(sql)
      return {bind(...values){args=values;return this},first:()=>q.get(...args),all:()=>({results:q.all(...args)}),
        run(){const r=q.run(...args);return {meta:{changes:r.changes,last_row_id:r.lastInsertRowid}}}}
    },batch:qs=>qs.map(q=>q.run())
  }}
  const request=(path,body,headers={})=>onRequest({env,request:new Request(site+path,{method:body?'POST':'GET',headers,body})})
  const post=(path,obj,headers)=>request(path,JSON.stringify(obj),{'Content-Type':'application/json',...headers})
  assert.equal((await post('/mcp',{})).status,401)
  assert.equal((await post('/news-auth/register',{redirect_uris:[redirect_uri+'.foo']})).status,400)
  const {client_id}=await (await post('/news-auth/register',{redirect_uris:[redirect_uri]})).json()
  const code_verifier='x'.repeat(50)
  const code_challenge=createHash('sha256').update(code_verifier).digest('base64url')
  const path='/news-auth/authorize?'+new URLSearchParams({client_id,redirect_uri,response_type:'code',code_challenge,code_challenge_method:'S256',state:'abc'})
  const form=new URLSearchParams({choice:'approve'})
  const cookie='token='+await signJWT({sub:1},env.JWT_SECRET)
  assert.equal((await request(path,form,{cookie})).status,403)
  assert.equal((await request(path,form,{origin:site})).status,403)
  const response=await request(path,form,{cookie,origin:site})
  assert.equal(response.status,303)
  const params=new URL(response.headers.get('location')).searchParams
  assert.equal(params.get('state'),'abc')
  const grant={grant_type:'authorization_code',client_id,redirect_uri,code_verifier,code:params.get('code')}
  const token=data=>request('/news-auth/token',new URLSearchParams(data))
  assert.equal((await token({...grant,code_verifier:'b'.repeat(50)})).status,400)
  const credentials=await (await token(grant)).json()
  assert.ok(credentials.access_token)
  assert.equal((await token(grant)).status,400)
  let access=credentials.access_token
  const rpc=(method,params)=>post('/mcp',{jsonrpc:'2.0',id:1,method,params},{Authorization:'Bearer '+access})
  const call=async(name,args={})=>{
    const {result}=await (await rpc('tools/call',{name,arguments:args})).json()
    return result.isError?false:JSON.parse(result.content[0].text)
  }
  assert.equal((await (await rpc('tools/list')).json()).result.tools.length,11)
  assert.ok((await call('news_categories')).categories.length)
  const draft={external_id:'demo-123',title:'제목',summary:'요약',body:'자료'.repeat(800),category:'health',sources:['https://example.org']}
  const article=await call('news_draft',draft)
  assert.equal(article.status,'draft')
  const {id,content_hash}=article
  assert.equal((await call('news_draft',draft)).id,id)
  assert.equal((await call('news_search')).length,1)
  const revised=await call('news_draft',{...draft,id,expected_hash:content_hash,title:'수정'})
  assert.equal(revised.title,'수정')
  const publish={id,expected_hash:content_hash,actor:'test',selection_evidence:'test',confirm_publication:true,
    checks:Object.fromEntries(REVIEW_CHECKS.map(k=>[k,{passed:true,note:k}]))}
  assert.equal(await call('news_publish',publish),false)
  publish.expected_hash=revised.content_hash
  assert.equal(await call('news_publish',{...publish,checks:{}}),false)
  assert.equal((await call('news_publish',publish)).url,site+'/article/newsroom-mcp-demo-123')
  assert.equal((await call('news_read',{id})).status,'published')
  assert.equal(await call('news_publish',publish),false)
  const live=await call('news_read',{id})
  const target=r=>({id,expected_hash:r.content_hash,confirm_live:true})
  assert.equal(await call('news_edit',{id,expected_hash:live.content_hash,title:'승인 누락'}),false)
  assert.equal(await call('news_upload',{base64:'YWJj',alt:'invalid'}),false)
  const upload=await call('news_upload',{base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2QAAAAASUVORK5CYII=',alt:'AI 이미지'})
  assert.ok(upload.url)
  const image={url:upload.url,alt:'AI 이미지',caption:'AI 생성 이미지',kind:'ai'}
  const added=await call('news_images',{...target(live),hero:image,operations:[{action:'insert',index:0,image}]})
  assert.equal(added.image_url,image.url)
  assert.equal(added.blocks[0].image.src,image.url)
  assert.equal(await call('news_edit',{...target(live),title:'stale'}),false)
  assert.equal(await call('news_edit',{...target(added),body:'overwrite'}),false)
  const changed=await call('news_edit',{...target(added),title:'정정',paragraphs:[{index:1,text:'정정 본문'}]})
  assert.equal(changed.body_text,'정정 본문')
  assert.equal(changed.status,'published')
  assert.equal(changed.url,live.url)
  assert.equal(changed.blocks[0].image.src,image.url)
  const removed=await call('news_images',{...target(changed),remove_hero:true,operations:[{action:'remove',index:0}]})
  assert.equal(removed.image_url,null)
  assert.equal(removed.blocks.length,1)
  const confirm=r=>({id,expected_hash:r.content_hash,confirm_slug:r.slug})
  const archived=await call('news_archive',confirm(removed))
  assert.equal(archived.status,'archived')
  const restored=await call('news_restore',confirm(archived))
  assert.equal(restored.status,'draft')
  const last=await call('news_archive',confirm(restored))
  const deletion={...confirm(last),confirm_permanent:true}
  assert.equal(await call('news_delete',deletion),false)
  db.exec("UPDATE editorial_api_keys SET scopes=scopes||' articles:delete'")
  assert.equal(await call('news_delete',{...deletion,confirm_slug:'wrong'}),false)
  assert.equal((await call('news_delete',deletion)).status,'deleted')
  assert.equal(await call('news_read',{id}),false)
  const refresh={grant_type:'refresh_token',client_id,refresh_token:credentials.refresh_token}
  const next=await (await token(refresh)).json()
  assert.equal((await token(refresh)).status,400)
  assert.equal((await rpc('ping')).status,401)
  access=next.access_token
  assert.equal((await rpc('ping')).status,200)
  db.exec("UPDATE editorial_api_keys SET revoked_at='revoked'")
  assert.equal((await rpc('ping')).status,401)
  db.close()
})
}
