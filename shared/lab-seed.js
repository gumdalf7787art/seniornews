const researchItems = [
  { slug: 'healthy-aging-brief', type: '이슈 브리프', category: '건강한 노화', date: '2026.09.01', title: '활력 있는 노후를 만드는 세 가지 생활 습관', summary: '건강수명과 일상 기능을 지키는 데 필요한 신체 활동, 관계, 배움의 조건을 정리했습니다.' },
  { slug: 'digital-inclusion-note', type: '연구 노트', category: '디지털 포용', date: '2026.08.25', title: '시니어 디지털 교육, 무엇부터 달라져야 할까', summary: '기능 중심 교육을 넘어 일상의 목적과 반복 경험을 중심으로 한 교육 방향을 제안합니다.' },
  { slug: 'care-community-brief', type: '정책 브리프', category: '돌봄·자립', date: '2026.08.18', title: '지역 안에서 오래 살기 위한 돌봄의 연결', summary: '의료·복지·주거 정보가 단절되지 않도록 지역에서 만들 수 있는 연결 구조를 살펴봅니다.' },
];

const insights = [
  ['건강수명은 왜 ‘오래 사는 것’보다 중요한가', '건강한 일상을 지속할 수 있는 환경과 선택의 중요성을 짚어봅니다.'],
  ['초고령사회, 시니어의 관계망을 다시 생각하다', '관계와 참여가 삶의 만족도에 미치는 영향을 생활의 언어로 풀어봅니다.'],
  ['시니어 친화적 서비스는 무엇이 달라야 하는가', '접근성, 정보의 명확성, 존중의 경험을 기준으로 살펴봅니다.'],
];


export const sections={home:'연구소 홈',about:'연구소 소개',research:'연구 보고서',insight:'인사이트',contact:'협력 문의'}
const brief='## 연구 배경\n\n시니어의 삶의 질은 건강뿐 아니라 자립, 관계, 사회 참여의 조건과 연결되어 있습니다. 연구소는 일상에서 바로 적용할 수 있는 관점을 찾기 위해 이 주제를 살펴봤습니다.\n\n## 주요 제안\n\n1. 개인의 생활 리듬과 기능을 기준으로 필요한 지원을 살핍니다.\n2. 정보가 필요한 순간에 이해하기 쉬운 언어로 연결합니다.\n3. 지역 안의 관계와 참여 기회를 함께 설계합니다.\n\n본 페이지는 연구소의 초기 공개용 이슈 브리프입니다. 조사 범위와 방법은 정식 연구 발간 시 함께 공개합니다.'
export const original=[
  ...researchItems.map(({date,...r})=>({...r,section:'research',body:brief,published_at:date.replaceAll('.','-')})),
  ...insights.map(([title,summary],i)=>({title,summary,section:'insight',category:'인사이트',type:'인사이트',slug:'insight-'+(i+1),body:summary,published_at:null}))
].map(r=>({...r,author:'시니어 라이프 연구소',status:'published',sources:[],images:[],revision:'original',url:'/lab/'+r.section+'/'+r.slug}))
