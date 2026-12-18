// Preserve untouched rich blocks, including captions and image positions.
export function revise(article,patch) {
  const doc=JSON.parse(article.body_json)
  const allowed=['title','summary','seo_title','meta_description','body','paragraphs']
  if(!patch||!Object.keys(patch).length||Object.keys(patch).some(k=>!allowed.includes(k))) throw Error('수정할 필드 확인 필요')
  const clean=(s,max)=>{
    if(typeof s!=='string'||!s.trim()||s.length>max) throw Error('빈 문자열 또는 글자 수 초과')
    return s.trim()
  }
  const block=(text,type)=>{
    text=clean(text,150000)
    const html=text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return {type,text,html,...(type==='sectionTitle'?{attrs:{variant:'bar'}}:{})}
  }
  const title=clean(patch.title??article.title,300),summary=clean(patch.summary??article.summary,3000)
  const meta=doc.editorial
  if(!meta||!Array.isArray(doc.content)) throw Error('자동화 문서 형식 필요')
  if(patch.seo_title!==undefined)meta.seo_title=clean(patch.seo_title,300)
  else if(meta.seo_title===article.title)meta.seo_title=title
  if(patch.meta_description!==undefined)meta.meta_description=clean(patch.meta_description,3000)
  else if(meta.meta_description===article.summary)meta.meta_description=summary
  const isText=b=>['paragraph','sectionTitle'].includes(b?.type)
  if(patch.body!==undefined){
    if(patch.paragraphs||!doc.content.every(isText)) throw Error('사진·특수 블록이 있으면 paragraphs로 문단만 수정하세요')
    doc.content=clean(patch.body,150000).split(/\r?\n\s*\r?\n/).map(p=>p.startsWith('## ')?block(p.slice(3),'sectionTitle'):block(p,'paragraph'))
  }
  if(patch.paragraphs!==undefined){
    const seen=new Set()
    if(!Array.isArray(patch.paragraphs)||!patch.paragraphs.length)throw Error('문단 목록 필요')
    for(const {index,text} of patch.paragraphs){
      const b=doc.content[index]
      if(!Number.isInteger(index)||!isText(b)||seen.has(index))throw Error('수정할 문단 번호 확인 필요')
      seen.add(index)
      const updated=block(text,b.type)
      b.text=updated.text
      b.html=updated.html
    }
  }
  const body=patch.body||patch.paragraphs?clean(doc.content.filter(isText).map(b=>b.text).join('\n\n'),150000):article.body_text
  return {title,summary,body,doc:JSON.stringify(doc)}
}
