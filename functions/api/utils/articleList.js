export const articleListSelect = `SELECT a.id,a.slug,a.title,a.summary,a.image_url,a.image_alt,a.published_at,a.updated_at,a.is_featured,c.name category_name,c.slug category_slug,CASE WHEN json_valid(a.body_json) AND json_extract(a.body_json,'$.editorial.author_name')='시니어 라이프 뉴스' THEN '시니어 라이프 뉴스' WHEN json_valid(a.body_json) AND json_extract(a.body_json,'$.editorial.author_name')='민성기 연구소장' THEN '민성기 연구소장' ELSE u.name END author_name,(SELECT COUNT(*) FROM article_views v WHERE v.article_id=a.id) views FROM articles a JOIN categories c ON c.id=a.category_id JOIN users u ON u.id=a.author_id`;

import { foundingSlug } from '../../../shared/homeLead.js';

export async function homeArticles(db) {
  const { results } = await db.prepare(`${articleListSelect}
    WHERE a.status='published' AND a.published_at<=CURRENT_TIMESTAMP
    ORDER BY (a.slug=?) DESC, a.published_at DESC, a.id DESC LIMIT 31`).bind(foundingSlug).all();
  return results.slice(0, results[0]?.slug === foundingSlug ? 31 : 30);
}
