import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { excerpt, getPosts, postUrl } from '../lib/posts';

export async function GET(context) {
	const posts = await getPosts();
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		customData: '<language>ko</language>',
		items: posts.map((post) => ({
			title: post.data.title,
			description: excerpt(post, 200),
			pubDate: post.data.date,
			categories: [post.data.category, ...post.data.tags],
			link: postUrl(post),
		})),
	});
}
