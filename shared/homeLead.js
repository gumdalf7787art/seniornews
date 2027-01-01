export const foundingSlug = 'newsroom-founding-message-20270101';

export const foundingSummary = '몸이 불편해져도 내 삶의 중요한 결정은 내가 할 수 있어야 합니다. 시니어 라이프 뉴스는 건강과 돌봄, 돈과 일, 가족 관계를 다루며 인생 후반부를 스스로 설계하는 방법을 독자 여러분과 함께 찾겠습니다.';

export function homeLead(articles) {
  return articles.find(item => item.slug === foundingSlug) ||
    articles.find(item => item.is_featured) || articles[0];
}
