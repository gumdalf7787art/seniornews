import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {onRequest as api} from '../functions/api/automation/[[path]].js'
import {onRequestGet as lab} from '../functions/api/lab.js'
import {onRequest} from '../functions/[[path]].js'
import {signJWT} from '../functions/api/utils/jwt.js'
import {REVIEW_CHECKS} from '../shared/automation.js'

const site='https://seniorlifenews.co.kr'
test('director pairing, attribution, lab lifecycle, attachments and revocation',async()=>{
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

  const token='sln_'+'x'.repeat(43)
  const call=async(path,obj,headers={})=>api({env,request:new Request(site+'/api/automation/'+path,{method:obj?'POST':'GET',headers,body:JSON.stringify(obj)})})
  const pair=await (await call('pair',{profile:'director',name:'director test',token_hash:createHash('sha256').update(token).digest('hex')})).json()
  const id=pair.pair_id
  assert.ok(id)
  const ttl=Date.parse(pair.pair_expires_at)-Date.now()
  assert.ok(ttl>86400000-5000 && ttl<=86400000)
  const other=await (await call('pair',{name:'ordinary',token_hash:'a'.repeat(64)})).json()
  assert.ok(Math.abs(Date.parse(other.pair_expires_at)-Date.now()-1800000)<5000)
  const headers={cookie:'token='+await signJWT({sub:1},env.JWT_SECRET),origin:site,'X-Requested-With':'SeniorNews'}
  const approve={id,confirm_access:true}
  assert.equal((await call('approve',approve,headers)).status,400)
  assert.equal((await call('approve',{...approve,confirm_director:true},headers)).status,200)
  db.prepare("UPDATE editorial_api_keys SET pair_expires_at='2000-01-01' WHERE id=?").run(id)
  const active=await (await call('status',undefined,{Authorization:'Bearer '+token})).json()
  assert.equal(active.connected,true)
  assert.equal(active.expires_at,null)
  const rpc=async(method,params)=>onRequest({env,request:new Request(site+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({id:1,jsonrpc:'2.0',method,params})})})
  const tool=async(name,args={})=>{
    const r=(await (await rpc('tools/call',{name,arguments:args})).json()).result
    if(r.isError)throw Error(r.content[0].text)
    return JSON.parse(r.content[0].text)
  }
  assert.equal((await (await rpc('tools/list')).json()).result.tools.length,22)
  const review={actor:'tester',selection_evidence:'test',confirm_publication:true,checks:Object.fromEntries(REVIEW_CHECKS.map(k=>[k,{passed:true,note:k}]))}
  const fields={title:'연구',summary:'요약',body:'내용'.repeat(800),sources:['https://example.org/']}
  const article=await tool('news_draft',{...fields,external_id:'demo',category:'health'})
  assert.equal(article.author,'민성기 연구소장')
  const published=await tool('news_publish',{...review,id:article.id,expected_hash:article.content_hash})
  const page=async url=>onRequest({env,request:new Request(url),next:async()=>new Response('<html><head></head><body><div id="root"></div></body></html>',{headers:{'Content-Type':'text/html'}}),params:{}})
  assert.match(await (await page(published.url)).text(),/민성기 연구소장/)
  const {url:pdf}=await tool('lab_pdf',{base64:Buffer.from('%PDF-1.4\n%%EOF').toString('base64')})
  const {url}=await tool('news_upload',{base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2QAAAAASUVORK5CYII=',alt:'AI 이미지'})
  const hero={url,alt:'AI 이미지',kind:'ai',caption:'AI 생성 이미지'}
  const list=await tool('lab_list')
  assert.equal(list.items.length,6)
  for(const section of Object.keys(list.sections)){
    const slug='demo-'+section
    const lookup=()=>lab({env,request:new Request(site+'/api/lab?slug='+slug)})
    const first=await tool('lab_save',{slug,fields:{section,...fields,hero,images:[{...hero,after:1}],pdf}})
    assert.equal((await lookup()).status,404)
    const live=await tool('lab_publish',{...review,slug,revision:first.revision})
    assert.equal((await (await lookup()).json()).item.pdf,pdf)
    assert.match(await (await page(live.public_url)).text(),/민성기 연구소장/)
    await assert.rejects(tool('lab_save',{slug,revision:first.revision,fields:{title:'old'},confirm_live:true}))
    const edit=await tool('lab_save',{slug,revision:live.revision,fields:{title:'new'},confirm_live:true})
    assert.equal(edit.images.length,1)
    const archive=await tool('lab_archive',{slug,revision:edit.revision,confirm_slug:slug})
    assert.equal((await lookup()).status,404)
    const restore=await tool('lab_restore',{slug,revision:archive.revision})
    assert.equal(restore.status,'draft')
    const last=await tool('lab_archive',{slug,revision:restore.revision,confirm_slug:slug})
    const deletion={slug,revision:last.revision,confirm_slug:slug,confirm_permanent:true}
    await assert.rejects(tool('lab_delete',deletion))
    await call('enable-delete',approve,headers)
    assert.equal((await tool('lab_delete',deletion)).status,'deleted')
    await call('disable-delete',approve,headers)
  }
  await tool('notice_save',{channel:'briefings',category:'test',message:'test',target_url:site,confirm_live:true})
  assert.equal((await tool('notice_list',{channel:'briefings'})).briefings.length,1)
  await call('revoke',approve,headers)
  assert.equal((await rpc('tools/list')).status,403)
  db.close()
})
