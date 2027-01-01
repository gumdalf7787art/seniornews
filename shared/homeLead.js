export const foundingSlug = 'newsroom-founding-message-20270101';

export function homeLead(articles) {
  return articles.find(item => item.slug === foundingSlug) ||
    articles.find(item => item.is_featured) || articles[0];
}
