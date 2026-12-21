import {sections,original} from './lab-seed.js'
import {sha256,validReview} from './automation.js'
import {audit,json} from '../functions/api/utils/auth.js'
import {PUBLIC_SITE_ORIGIN as site} from '../functions/api/utils/site.js'
export const director='민성기 연구소장'
export const directorScope='lab:director'
const table="CREATE TABLE IF NOT EXISTS lab_entries (slug TEXT PRIMARY KEY,revision TEXT NOT NULL,owner INTEGER NOT NULL,status TEXT NOT NULL,doc TEXT NOT NULL)"
const ensure=db=>db.prepare(table).run()
const invalid=(message,status=400)=>json({message},status)
const goodSlug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{2,79}$/.test(s)
const text=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n
const link=v=>typeof v==='string'&&/^https?:\/\/[^\s]+$/.test(v)&&URL.canParse(v)
const unpack=row=>({...JSON.parse(row.doc),revision:row.revision,status:row.status})
async function lookup(db,slug){
  const row=await db.prepare('SELECT * FROM lab_entries WHERE slug=?').bind(slug).first()
  return row?{entry:unpack(row),owner:row.owner}:{entry:original.find(e=>e.slug===slug)}
}
export async function labList(db,owner=null){
  await ensure(db)
  const rows=await db.prepare("SELECT slug,status,owner,revision,json_remove(doc,'$.body','$.images','$.sources') doc FROM lab_entries").all()
  const stored=new Set(rows.results.map(r=>r.slug))
  return [...rows.results.filter(r=>r.status==='published'||(owner===r.owner&&r.status!=='deleted')).map(unpack),
    ...original.filter(e=>!stored.has(e.slug)).map(({body,images,sources,...rest})=>rest)]
    .sort((a,b)=>(b.published_at||'').localeCompare(a.published_at||''))
}
function publicEntry({revision,hero,images,...post}){
  const picture=({url,caption,alt,after})=>({url,caption,alt,after})
  return {...post,hero:hero?picture(hero):null,images:images?.map(picture)}
}
export async function publicLab(db,slug){
  if(!slug)return {items:(await labList(db)).map(publicEntry)}
  await ensure(db)
  const {entry}=await lookup(db,slug)
  return entry?.status==='published'?{item:publicEntry(entry)}:null
}
async function storePdf(ctx,key){
  const {env,request}=ctx
  const data=await request.json()
  if(!text(data.base64,13981016))return invalid('PDF 10MiB 이하')
  const raw=atob(data.base64)
  if(!raw.startsWith('%PDF-')||!raw.slice(-1024).includes('%%EOF')||raw.length>10485760)return invalid('PDF 형식 오류')
  const bytes=new Uint8Array(raw.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
  const hash=await sha256(bytes)
  const path='lab/'+key.approved_by+'/'+hash+'.pdf'
  const url=env.PUBLIC_MEDIA_URL.replace(/\/$/,'')+'/'+path
  await env.BUCKET.put(path,bytes,{httpMetadata:{contentType:'application/pdf',contentDisposition:'attachment; filename="report.pdf"'}})
  await env.DB.prepare('INSERT OR IGNORE INTO media(uploader_id,object_key,url,alt_text,mime_type,size_bytes) VALUES(?,?,?,?,?,?)').bind(key.approved_by,path,url,'연구보고서','application/pdf',bytes.length).run()
  return json({url})
}
export async function labApi(ctx,key,path){
  const {request,env}=ctx,db=env.DB,owner=key.approved_by
  if(!key.scopes.split(' ').includes(directorScope))return invalid('연구소장 전용 연결 승인 필요',403)
  if(path[1]==='pdf'&&request.method==='POST')return storePdf(ctx,key)
  if(!path[1]&&request.method==='GET')return json({sections,items:await labList(db,owner)})
  const slug=path[1]
  if(!goodSlug(slug))return invalid('영문 소문자, 숫자, 하이픈 3~80자')
  await ensure(db)
  const found=await lookup(db,slug),old=found.entry
  if(found.owner&&found.owner!==owner)return invalid('다른 계정의 글입니다',403)
  if(old?.status==='deleted')return invalid('삭제된 주소입니다',410)
  if(request.method==='GET')return old?json(old):invalid('글 없음',404)
  if(request.method!=='POST')return invalid('POST 필요',405)
  const d=await request.json()
  if(old?old.revision!==d.revision:d.revision||d.action!=='save')return invalid('최신 글을 조회하세요',409)
  const now=new Date().toISOString()
  let doc={...old,updated_at:now,revision:crypto.randomUUID()}
  if(d.action==='save'){
    if(old?.status==='archived'||(old?.status==='published'&&d.confirm_live!==true))return invalid('복원 또는 공개 수정 확인 필요')
    const p=d.fields
    if(!p||!Object.keys(p).length||Object.keys(p).some(k=>!['section','title','summary','body','type','category','sources','hero','images','pdf'].includes(k)))return invalid('필드 확인 필요')
    const section=old?.section||p.section
    if(!Object.hasOwn(sections,section)||(p.section&&p.section!==section))return invalid('섹션 확인 필요')
    doc={type:sections[section],category:sections[section],sources:[],images:[],...doc,...p,section,slug,
      author:old?.author||director,status:old?.status||'draft',url:'/lab/'+section+'/'+slug}
    if(!text(doc.title,300)||!text(doc.summary,3000)||!text(doc.body,150000)||!text(doc.category,80)||!text(doc.type,80))return invalid('제목·요약·본문·분류·유형 필요')
    if(!Array.isArray(doc.sources)||doc.sources.length>50||!doc.sources.every(link))return invalid('원자료 URL 확인 필요')
    const mine=async(url,prefix)=>typeof url==='string'&&await db.prepare('SELECT id FROM media WHERE uploader_id=? AND url=? AND mime_type LIKE ?').bind(owner,url,prefix).first()
    if(doc.pdf!=null&&!await mine(doc.pdf,'application/pdf'))return invalid('업로드한 PDF 주소 필요')
    if(!Array.isArray(doc.images)||doc.images.length>20)return invalid('사진 최대 20개')
    const count=doc.body.trim().split(/\r?\n\s*\r?\n/).length
    for(const im of [...doc.images,...(doc.hero!=null?[doc.hero]:[])]){
      if(!text(im?.alt,1000)||!text(im.caption,3000)||!await mine(im.url,'image/%'))return invalid('사진 소유권·설명·캡션 확인 필요')
      if(im!==doc.hero&&(!Number.isInteger(im.after)||im.after<0||im.after>count))return invalid('사진 위치는 본문 시작 0부터 '+count+'까지')
      if(im.kind==='ai'?!/AI (생성|제작) 이미지/.test(im.caption):im.kind!=='photo'||!text(im.license,500)||!text(im.attribution,500)||!link(im.license_evidence_url)||im.commercial_use_confirmed!==true)return invalid('사진 출처·이용권 또는 AI 표시 확인 필요')
    }
  }else if(d.action==='publish'&&old.status==='draft'&&d.confirm_publication===true){
    if(!validReview(d.review)||(['research','insight'].includes(old.section)&&!old.sources.length))return invalid('검수 기록 및 연구 원자료 확인 필요')
    doc.status='published';doc.published_at=now
  }else if(d.action==='archive'&&old.status!=='archived'&&d.confirm_slug===slug)doc.status='archived'
  else if(d.action==='restore'&&old.status==='archived')doc.status='draft'
  else if(d.action==='delete'&&old.status==='archived'&&d.confirm_slug===slug&&d.confirm_permanent===true&&key.scopes.includes('articles:delete'))doc={slug,status:'deleted',revision:doc.revision}
  else return invalid('상태·확인값·삭제 권한 확인 필요',403)
  const args=[doc.revision,owner,doc.status,JSON.stringify(doc),slug]
  const result=found.owner?await db.prepare('UPDATE lab_entries SET revision=?,owner=?,status=?,doc=? WHERE slug=? AND revision=? AND owner=?').bind(...args,old.revision,owner).run():
    await db.prepare('INSERT OR IGNORE INTO lab_entries(revision,owner,status,doc,slug) VALUES(?,?,?,?,?)').bind(...args).run()
  if(!result.meta.changes)return invalid('동시 변경 감지',409)
  await audit(env,owner,'lab_'+d.action,'lab',slug,{key_id:key.id,revision:doc.revision,review:d.review})
  return json({...doc,public_url:doc.status==='published'?site+doc.url:null})
}
