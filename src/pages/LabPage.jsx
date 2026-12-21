import { useEffect, useRef, useState } from 'react';
import { sections } from '../../shared/lab-seed.js'
import { Link, NavLink, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Download, FileText, HandHeart, HeartPulse, Laptop, Mail, Users } from 'lucide-react';

const themes = [
  { icon: HeartPulse, title: '건강한 노화와 예방', description: '몸과 마음의 건강을 오래 지키기 위한 생활 습관과 예방의 조건을 살펴봅니다.' },
  { icon: HandHeart, title: '자립 생활과 돌봄', description: '가능한 오래 자기 삶을 결정하며 살아가기 위한 돌봄과 주거의 해법을 연구합니다.' },
  { icon: Users, title: '경제·일자리와 사회참여', description: '안정적인 생활과 관계를 이어가는 일, 배움, 지역 참여의 방식을 탐색합니다.' },
  { icon: Laptop, title: '디지털 포용과 생활 기술', description: '기술이 장벽이 아닌 일상의 도움이 되도록 시니어 친화적 환경을 제안합니다.' },
];

function LabMark() {
  return <div className="lab-mark" aria-label="시니어 라이프 연구소"><span>SENIOR LIFE LAB</span><i aria-hidden="true" /></div>;
}

function LabHeader() {
  return <header className="lab-site-header">
    <div className="lab-header-inner">
      <p className="lab-header-tagline">건강한 삶의 후반전을<br />연구합니다.</p>
      <Link className="lab-header-wordmark" to="/lab" aria-label="시니어 라이프 연구소 홈">
        <strong>시니어 라이프 연구소</strong>
        <span>SENIOR LIFE LAB</span>
        <i aria-hidden="true" />
      </Link>
      <Link className="lab-news-shortcut" to="/">
        <strong>시니어 라이프 뉴스</strong>
        <span>Senior Life News</span>
      </Link>
    </div>
    <LabNav />
  </header>;
}

function LabNav() {
  return <nav className="lab-nav" aria-label="시니어 라이프 연구소 메뉴">
    <NavLink to="/lab" end>연구소 홈</NavLink><NavLink to="/lab/about">연구소 소개</NavLink><NavLink to="/lab/research">연구 보고서</NavLink><NavLink to="/lab/insight">인사이트</NavLink><NavLink to="/lab/contact">협력 문의</NavLink>
  </nav>;
}

function ResearchCard({ item }) {
  return <article className="lab-research-card"><div className="lab-card-meta"><span>{item.type}</span><small>{item.category} · {dateOf(item)}</small></div>{item.hero&&<img className="lab-thumb" loading="lazy" src={item.hero.url} alt={item.hero.alt}/>}<h3>{item.title}</h3><p>{item.summary}</p><Link to={item.url}>{item.section==="research"?"연구 읽기":"자세히 보기"} <ArrowRight size={16} /></Link></article>;
}

function LabHome({researchItems,insights,notices}) {
  const heroRef = useRef(null);
  const [heroVisible, setHeroVisible] = useState(false);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      setHeroVisible(entry.isIntersecting);
    }, { threshold: 0.28 });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return <>
    <section ref={heroRef} className={`lab-hero ${heroVisible ? 'is-visible' : ''}`}>
      <div className="lab-hero-wave lab-hero-wave-left" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <i key={index} />)}</div>
      <div className="lab-hero-wave lab-hero-wave-right" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <i key={index} />)}</div>
      <div className="lab-hero-copy"><p className="lab-kicker">MEDIPROPER · RESEARCH CENTER</p><h1>시니어 라이프 연구소</h1><LabMark /><p className="lab-mission">건강한 삶의 후반전을 연구합니다.</p><p className="lab-intro">시니어의 건강, 자립, 경제, 관계, 디지털 삶을 살피고 더 나은 일상을 위한 실질적인 해법을 제안합니다.</p><div className="lab-hero-actions"><Link className="primary-button" to="/lab/research">최신 연구 보기 <ArrowRight size={18} /></Link><Link className="lab-ghost-button" to="/lab/about">연구소 소개</Link></div></div><figure className="lab-director"><img src="/images/lab-director-min-v3.webp" width="900" height="1260" alt="시니어 라이프 연구소 민성기 연구소장" fetchPriority="high" /><figcaption><span>시니어 라이프 연구소</span><strong>민성기 <small>연구소장</small></strong></figcaption></figure>
    </section>

    <Extra items={notices} />
    <section className="lab-section"><div className="lab-section-heading"><div><p className="lab-kicker">OUR FOCUS</p><h2>우리가 연구하는 삶의 장면</h2></div><p>연구소는 시니어의 삶을 하나의 문제로 보지 않고, 서로 연결된 일상의 조건으로 바라봅니다.</p></div><div className="lab-theme-grid">{themes.map(({ icon: Icon, title, description }) => <article key={title}><Icon aria-hidden="true" size={29} /><h3>{title}</h3><p>{description}</p></article>)}</div></section>

    <section className="lab-section lab-research-feature"><div className="lab-section-heading"><div><p className="lab-kicker">LATEST RESEARCH</p><h2>최신 연구·리포트</h2></div><Link to="/lab/research">연구 보고서 <ArrowRight size={16} /></Link></div><div className="lab-research-grid">{researchItems.slice(0,3).map((item) => <ResearchCard item={item} key={item.slug} />)}</div></section>

    <section className="lab-section lab-insight-section"><div className="lab-section-heading"><div><p className="lab-kicker">LAB INSIGHT</p><h2>연구소 인사이트</h2></div><Link to="/lab/insight">모든 인사이트 <ArrowRight size={16} /></Link></div><div className="lab-insight-list">{insights.slice(0,3).map(({title, summary,url}, index) => <Link to={url} key={url}><span>0{index + 1}</span><div><h3>{title}</h3><p>{summary}</p></div><ArrowRight aria-hidden="true" size={20} /></Link>)}</div></section>

    <section className="lab-collaboration"><div><p className="lab-kicker">COLLABORATION</p><h2>더 나은 시니어 라이프를<br />함께 연구합니다.</h2><p>의료·복지기관, 지역사회, 대학과 연구자, 기업의 제안과 협력을 기다립니다.</p></div><Link className="lab-light-button" to="/lab/contact">협력·연구 문의 <ArrowRight size={18} /></Link></section>
  </>;
}

function LabAbout() { return <section className="lab-detail"><p className="lab-kicker">ABOUT THE LAB</p><h1>시니어 라이프 연구소는<br />삶의 후반전을 더 깊이 연구합니다.</h1><div className="lab-detail-grid"><div><h2>우리의 역할</h2><p>시니어 라이프 연구소는 (주)메디프라퍼 안에서 시니어의 삶과 사회 변화를 연구하는 조직입니다. 시니어 라이프 뉴스가 오늘 필요한 정보를 전한다면, 연구소는 그 정보의 배경이 되는 변화와 해법을 축적합니다.</p><p>우리는 현장의 목소리, 공공 데이터, 전문가 자문을 바탕으로 건강·자립·관계·배움의 조건을 살핍니다.</p></div><div className="lab-principles"><h2>연구 원칙</h2><p><strong>근거</strong><span>확인할 수 있는 자료와 방법을 바탕으로 합니다.</span></p><p><strong>존중</strong><span>시니어를 보호의 대상이 아니라 삶의 주체로 봅니다.</span></p><p><strong>연결</strong><span>연구 결과가 일상의 변화로 이어지도록 공유합니다.</span></p></div></div></section>; }

function dateOf(item){
  return item.published_at?new Date(item.published_at).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}):''
}
function Extra({items}){
  if(!items.length)return null
  return <section className="lab-section"><h2>연구소 소식</h2><div className="lab-research-grid">{items.map(item=><ResearchCard key={item.slug} item={item}/>)}</div></section>
}
function ResearchList({items}) {
  const [filter,setFilter]=useState('')
  return <section className="lab-detail"><p className="lab-kicker">RESEARCH REPORTS</p><h1>연구 보고서</h1><p className="lab-detail-lead">시니어 라이프 연구소가 발간한 이슈 브리프, 연구 노트, 정책 제안을 모아봅니다.</p>
    <div className="lab-filter">{['',...new Set(items.map(i=>i.category))].map(c=><button key={c} className={filter===c?'active':''} aria-pressed={filter===c} onClick={()=>setFilter(c)}>{c||'전체'}</button>)}</div>
    <div className="lab-archive-list">{items.filter(i=>!filter||filter===i.category).map(item=><ResearchCard item={item} key={item.slug}/>)}</div></section>
}
function Picture({image}){
  return image?<figure className="lab-picture"><img src={image.url} alt={image.alt}/><figcaption>{image.caption}</figcaption></figure>:null
}
function Detail({item}){
  const pictures=n=>item.images.filter(i=>i.after===n).map((im,k)=><Picture key={k} image={im}/>)
  return <article className="lab-detail lab-report"><p className="lab-kicker">{item.type}</p>
    <p className="lab-report-meta">{item.category} · {item.author} {dateOf(item)}</p>
    <h1>{item.title}</h1>{item.body!==item.summary&&<p className="lab-detail-lead">{item.summary}</p>}
    <div className="lab-report-actions">{item.pdf&&<a href={item.pdf}><Download size={17}/> PDF 내려받기</a>}<Link to={item.section==='home'?'/lab':'/lab/'+item.section}>{sections[item.section]} 돌아가기</Link></div>
    <hr/><Picture image={item.hero}/>{pictures(0)}
    {item.body.trim().split(/\r?\n\s*\r?\n/).map((p,n)=><div key={n}>{p.startsWith('## ')?<h2>{p.slice(3)}</h2>:<p style={{whiteSpace:'pre-line'}}>{p}</p>}{pictures(n+1)}</div>)}
    {!!item.sources.length&&<aside><h2><FileText size={19}/> 참고 자료</h2>{item.sources.map((u,i)=><p key={i}><a href={u} target="_blank" rel="noopener noreferrer">{u}</a></p>)}</aside>}
  </article>
}
function InsightList({items}){return <section className="lab-detail"><p className="lab-kicker">LAB INSIGHT</p><h1>연구소 인사이트</h1><div className="lab-insight-list lab-insight-page">{items.map((item,index)=><Link key={item.slug} to={item.url}><span>{String(index+1).padStart(2,'0')}</span><div><h2>{item.title}</h2><p>{item.summary}</p></div><BookOpen size={22}/></Link>)}</div></section>}
function LabContact() { return <section className="lab-detail"><p className="lab-kicker">CONTACT & COLLABORATION</p><h1>연구와 협력에 관한<br />이야기를 들려주세요.</h1><p className="lab-detail-lead">연구 제안, 공동 프로젝트, 자문과 강의, 자료 협력에 관한 문의를 받습니다.</p><div className="lab-contact-card"><Mail size={30} aria-hidden="true" /><div><h2>시니어 라이프 연구소</h2><p>연구·협력 문의는 아래 이메일로 보내주세요. 담당자가 확인 후 안내드립니다.</p><a href="mailto:contact@mediproper.com">contact@mediproper.com <ArrowRight size={17} /></a></div></div></section>; }

export default function LabPage() {
  const { section, slug } = useParams();
  const path=window.location.pathname
  const [state,setState]=useState(()=>{
    const node=document.getElementById('lab-initial')
    return node?JSON.parse(node.textContent):null
  })
  useEffect(()=>{
    const ctrl=new AbortController()
    fetch('/api/lab'+(slug?'?slug='+encodeURIComponent(slug):''),{signal:ctrl.signal,cache:'no-store'})
      .then(async r=>{const data=await r.json();if(!ctrl.signal.aborted)setState({path,...data})})
      .catch(()=>{if(!ctrl.signal.aborted)setState({path,message:'자료를 확인할 수 없습니다.'})})
    return ()=>ctrl.abort()
  },[path,slug])
  const data=state?.path===path?state:null
  const items=key=>(data?.items||[]).filter(i=>i.section===key)
  let page
  if(slug)page=data?.item?.section===section?<Detail item={data.item}/>:<p className="lab-detail">{data?'게시글을 찾을 수 없습니다.':'불러오는 중입니다.'}</p>
  else if(section==='about')page=<><LabAbout/><Extra items={items(section)}/></>
  else if(section==='contact')page=<><LabContact/><Extra items={items(section)}/></>
  else if(section==='research')page=<ResearchList items={items(section)}/>
  else if(section==='insight')page=<InsightList items={items(section)}/>
  else page=<LabHome researchItems={items('research')} insights={items('insight')} notices={items('home')}/>
  if(!slug&&data?.message)page=<>{page}<p role="alert">{data.message}</p></>
  return <section className="lab-page"><LabHeader /><div className={`lab-page-content ${!section ? 'lab-page-content-home' : ''}`}>{page}</div><footer className="lab-site-footer"><div className="lab-footer-inner"><Link className="lab-footer-wordmark" to="/lab" aria-label="시니어 라이프 연구소 홈"><strong>시니어 라이프 연구소</strong><span>SENIOR LIFE LAB</span><i aria-hidden="true" /></Link><div className="lab-footer-meta"><p>연구소명: 시니어 라이프 연구소 | 연구소장: 민성기 | 법인명: (주)메디프라퍼</p><p>주소: 서울특별시 동대문구 망우로 60, 6층 (휘경동, 금자탑빌딩)</p><p>대표전화: 02-1234-1234 | 대표이메일: contact@mediproper.com | 팩스: 02-5678-5678</p></div></div></footer></section>;
}
