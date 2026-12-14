const getJson = async (fetchImpl, url) => {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'fluke' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

const isWebUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);

/** Every link returned here comes straight from an API response. The LLM is never involved. */
export const sources = {
  async youtube(topic, { fetchImpl, apiKey }) {
    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: '8',
      safeSearch: 'strict',
      relevanceLanguage: 'en',
      q: `${topic} interview preparation`,
      key: apiKey,
    });
    const data = await getJson(fetchImpl, `https://www.googleapis.com/youtube/v3/search?${params}`);
    return (data.items || [])
      .filter((i) => i.id?.videoId)
      .map((i) => ({
        title: i.snippet.title,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(i.id.videoId)}`,
        author: i.snippet.channelTitle,
        thumbnail: i.snippet.thumbnails?.medium?.url,
        source: 'YouTube',
      }));
  },

  async devto(topic, { fetchImpl }) {
    const tag = topic.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!tag) return [];
    const data = await getJson(fetchImpl, `https://dev.to/api/articles?tag=${tag}&top=365&per_page=6`);
    return data
      .filter((a) => isWebUrl(a.url))
      .map((a) => ({ title: a.title, url: a.url, author: a.user?.name, source: 'DEV' }));
  },

  async hackernews(topic, { fetchImpl }) {
    const params = new URLSearchParams({ query: topic, tags: 'story', hitsPerPage: '8' });
    const data = await getJson(fetchImpl, `https://hn.algolia.com/api/v1/search?${params}`);
    return (data.hits || [])
      .filter((h) => isWebUrl(h.url))
      .map((h) => ({ title: h.title, url: h.url, author: h.author, source: 'Hacker News' }));
  },
};

export async function findContent(topic, { fetchImpl = fetch, youtubeApiKey }) {
  const notes = [];
  let complete = true;
  const run = async (name) => {
    try {
      return await sources[name](topic, { fetchImpl, apiKey: youtubeApiKey });
    } catch {
      complete = false;
      notes.push(`${name} is unavailable right now`);
      return [];
    }
  };
  if (!youtubeApiKey) notes.push('Set YOUTUBE_API_KEY to get video recommendations');
  const [videos, devto, hn] = await Promise.all([
    youtubeApiKey ? run('youtube') : [],
    run('devto'),
    run('hackernews'),
  ]);
  return { videos, articles: [...devto, ...hn], notes, complete };
}
