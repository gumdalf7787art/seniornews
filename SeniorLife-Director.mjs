// Senior Life News · Director Mac · Node.js 22+ · v3
// node SeniorLife-Director.mjs install [absolute path to codex]
// node SeniorLife-Director.mjs status
import fs from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {randomBytes,createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
const site='https://seniorlifenews.co.kr'
const name='senior-life-director'
const folder=join(homedir(),'Library','Application Support','SeniorLifeDirector')
const installed=join(folder,'SeniorLife-Director.mjs')
const uploads=join(homedir(),'SeniorLife-Upload')
const service='kr.co.seniorlifenews.director.v3'
const account='director-mac'
const source=fileURLToPath(import.meta.url)
const options={encoding:'utf8',stdio:['pipe','pipe','pipe'],maxBuffer:4194304}
class Message extends Error {}
function requireThat(value,message){if(!value)throw new Message(message)}
function getKey(){
  try{
    const value=execFileSync('/usr/bin/security',['find-generic-password','-s',service,'-a',account,'-w'],options).trim()
    requireThat(/^sln_[a-zA-Z0-9_-]{43}$/.test(value),'키체인 항목 형식 확인 필요')
    return value
  }catch(e){
    if(e.status===44)return null
    throw new Message('macOS 키체인 접근을 허용하고 재시도하세요.')
  }
}
function setKey(value){
  requireThat(/^sln_[a-zA-Z0-9_-]{43}$/.test(value),'인증 형식 오류')
  execFileSync('/usr/bin/security',['-i'],{...options,input:'add-generic-password -U -a '+account+' -s '+service+' -w '+value+'\n'})
  requireThat(getKey()===value,'키체인 저장 확인 실패')
}
async function send(path,token,data){
  const headers={Accept:'application/json, text/event-stream','Content-Type':'application/json'}
  if(token)headers.Authorization='Bearer '+token
  const r=await fetch(site+path,{method:data?'POST':'GET',body:JSON.stringify(data),headers,redirect:'error',signal:AbortSignal.timeout(60000)})
  if(r.status===202)return null
  requireThat(r.ok,'서버 응답 '+r.status+' — 연결 승인과 네트워크 상태를 확인하세요.')
  return r.json()
}
const rpc=(token,msg)=>send('/mcp',token,msg)
const status=token=>send('/api/automation/status',token)
function register(){
  const cli=process.argv[3]||'codex'
  const run=(...args)=>execFileSync(cli,['mcp',...args],options)
  const existing=JSON.parse(run('list','--json')).find(v=>v.name===name)
  if(existing)requireThat(existing.transport?.args?.[0]===installed&&existing.transport.args[1]==='serve'&&existing.enabled!==false&&fs.existsSync(existing.transport.command),'동일 이름의 설정을 확인하세요. 다른 MCP 설정은 변경하지 않았습니다.')
  fs.mkdirSync(folder,{recursive:true,mode:0o700})
  fs.mkdirSync(uploads,{recursive:true,mode:0o700})
  if(resolve(source)!==resolve(installed)){
    const temp=installed+'.'+randomBytes(8).toString('hex')+'.mjs'
    fs.copyFileSync(source,temp,fs.constants.COPYFILE_EXCL)
    fs.chmodSync(temp,0o600)
    execFileSync(process.execPath,['--check',temp],options)
    if(fs.existsSync(installed))fs.copyFileSync(installed,installed+'.backup-'+Date.now(),fs.constants.COPYFILE_EXCL)
    fs.renameSync(temp,installed)
  }
  if(!existing)run('add',name,'--',process.execPath,installed,'serve')
  requireThat(JSON.parse(run('get',name,'--json')).transport.args[0]===installed,'등록 확인 실패')
  console.log('등록 완료',name,'\n첨부 폴더',uploads)
}
async function setup(install){
  if(install)register()
  let token=getKey()
  if(token){
    const state=await status(token)
    if(state.connected){
      requireThat(state.scopes.split(' ').includes('lab:director'),'연구소장 전용 승인 필요')
      const ask=async(method,params={})=>{
        const r=await rpc(token,{jsonrpc:'2.0',id:1,method,params})
        requireThat(r.result&&!r.result.isError,'읽기 전용 연결 검사 실패')
        return r.result
      }
      const tools=(await ask('tools/list')).tools.map(t=>t.name)
      requireThat(['news_upload','news_draft','news_publish','lab_save','lab_publish','lab_pdf','lab_delete'].every(n=>tools.includes(n)),'도구 갱신 필요')
      const read=async name=>JSON.parse((await ask('tools/call',{name,arguments:{}})).content[0].text)
      console.log('민성기 연구소장 연결 확인. 도구',tools.length,'개. 영구 삭제',state.scopes.includes('articles:delete')?'허용':'꺼짐')
      console.log('뉴스', (await read('news_categories')).categories.map(c=>c.name).join(', '))
      console.log('연구소',Object.values((await read('lab_list')).sections).join(', '))
      return
    }
    if(['expired','revoked'].includes(state.state)){
      requireThat(install,'연결 만료 또는 해제. 다시 install 하세요.')
      token=null
    }
  }
  if(!token){
    requireThat(install,'먼저 install 하세요.')
    token='sln_'+randomBytes(32).toString('base64url')
    setKey(token)
  }
  const r=await send('/api/automation/pair',null,{name:'민성기 연구소장 전용 Mac',profile:'director',token_hash:createHash('sha256').update(token).digest('hex')})
  console.log('관리자 승인 대기. 연결 ID',r.pair_id,'\n만료',new Date(r.pair_expires_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}),'KST\n'+site+'/admin → 브라우저 없는 기사 API 연결 → 연결 요청 확인 → ID 입력 → 연구소장 전용 연결 승인')
}
function attachment(name,args){
  const file=args?.file
  requireThat(typeof file==='string'&&basename(file)===file&&!file.startsWith('.'),'SeniorLife-Upload 폴더의 파일명만 입력하세요.')
  const path=join(uploads,file)
  const info=fs.lstatSync(path)
  requireThat(!fs.lstatSync(uploads).isSymbolicLink()&&info.isFile()&&info.nlink===1&&info.size>0&&info.size<=10485760,'일반 파일만 지원합니다. 최대 10MiB')
  const b=fs.readFileSync(path)
  const ok=name==='lab_pdf'?(/\.pdf$/i.test(file)&&b.toString('ascii',0,5)==='%PDF-'):
    (/\.(jpe?g|png|webp)$/i.test(file)&&(b.toString('hex',0,3)==='ffd8ff'||b.toString('hex',0,8)==='89504e470d0a1a0a'||(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')))
  requireThat(ok,'파일 형식 오류')
  return {base64:b.toString('base64'),...(name==='news_upload'?{alt:args.alt}:{})}
}
async function bridge(token,msg){
  if(msg.id===undefined)return null
  requireThat(['initialize','ping','tools/list','tools/call'].includes(msg.method),'지원하지 않는 메서드')
  if(msg.method==='tools/call'&&['lab_pdf','news_upload'].includes(msg.params?.name)){
    msg.params.arguments=attachment(msg.params.name,msg.params.arguments)
  }
  const r=await rpc(token,msg)
  if(msg.method==='tools/list')for(const t of r.result.tools){
    delete t.securitySchemes
    if(['lab_pdf','news_upload'].includes(t.name)){
      const schema=t.inputSchema
      delete schema.properties.base64
      schema.properties.file={type:'string',description:'~/SeniorLife-Upload 안의 게시용 파일 이름만 입력'}
      schema.required=schema.required.map(k=>k==='base64'?'file':k)
      t.description=t.name==='lab_pdf'?'공개용 PDF 첨부 후 반환 URL을 fields.pdf로 사용. 최대 10MiB':'공개용 JPG/PNG/WebP 업로드. 최대 10MiB. 결과 URL을 news_images 또는 lab_save에서 사용.'
    }
  }
  if(msg.method==='initialize'&&r.result)r.result.instructions+=' 민성기 연구소장 전용. 뉴스와 연구소 대상을 구분하고 연구보고서는 research로 등록하세요. 삭제는 기본 보관, 영구 삭제는 명시적 요청에만 실행하세요.'
  return r
}
async function main(){
  requireThat(process.platform==='darwin'&&parseInt(process.versions.node)>=22,'macOS와 Node.js 22 이상 필요')
  if(['install','status'].includes(process.argv[2]))return setup(process.argv[2]==='install')
  requireThat(process.argv[2]==='serve','install 또는 status를 사용하세요.')
  const token=getKey()
  requireThat(token,'설치 후 관리자 승인 필요')
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
    let msg
    try{
      msg=JSON.parse(line)
      const reply=await bridge(token,msg)
      if(reply)console.log(JSON.stringify(reply))
    }catch(e){
      console.log(JSON.stringify({jsonrpc:'2.0',id:msg?.id??null,error:{code:-32603,message:e instanceof Message?e.message:'입력값, 파일 또는 연결 상태를 확인하세요. 쓰기는 결과 조회 후 재시도하세요.'}}))
    }
  }
}
main().catch(e=>{console.error(e instanceof Message?e.message:'설치 또는 연결 실패. Codex CLI 경로와 키체인·네트워크 권한을 확인하세요.');process.exitCode=1})
