import { SITE_SCHEMA } from './_site-schema-data.js';
import { LOCALIZED_IDENTITY, LOCALIZED_TAB_META } from './_localized-copy.js';
import { journalNode, journalPosts } from './_journal.js';

const SITE = 'https://bqurtas.com';
const PERSON = SITE + '/#person';
const LANGUAGES = { en: 'en', ku: 'ckb', kmr: 'ku', ar: 'ar', fr: 'fr', tr: 'tr', sv: 'sv' };
const ROOM_NAMES = { design: 'nav.design', blog: 'nav.blog', bio: 'nav.bio', contact: 'nav.contact', behance: 'nav.behance' };
/* The English menu speaks ("Let's talk."); a breadcrumb in a result names the place. */
const CRUMB_EN = { design: 'Design', blog: 'Journal', bio: 'Biography', contact: 'Contact', behance: 'Behance' };

/* Home › Design › Logos, Home › Journal › the post: the trail above a search
   result, in the page's own language. Home itself needs none. */
function breadcrumb(route, meta, copy, prefix) {
  if (route.key === 'home') return null;
  const room = route.key === 'blogpost' ? 'blog' : route.key === 'behanceproject' ? 'behance'
    : ROOM_NAMES[route.key] ? route.key : 'design';
  const roomName = (route.lang !== 'en' && copy[ROOM_NAMES[room]]) || CRUMB_EN[room];
  const trail = [[copy['a11y.home'] || 'Home', SITE + (prefix || '/')], [roomName, SITE + prefix + '/' + room]];
  if (route.key === 'blogpost' || route.key === 'behanceproject') {
    trail.push([meta.t.replace(/ — (?:Barakat Qurtas|بەرەکات قورتاس|بركات قرطاس)$/, ''), route.canon]);
  } else if (room !== route.key) {
    const tab = LOCALIZED_TAB_META.en[route.key];
    trail.push([(route.lang !== 'en' && copy['tab.' + route.key]) || (tab && tab.title) || route.key, route.canon]);
  }
  return {
    '@type': 'BreadcrumbList',
    '@id': route.canon + '#breadcrumb',
    itemListElement: trail.map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item }))
  };
}

// Global entity IDs stay stable across languages; the page itself describes
// the requested URL, instead of publishing the English homepage on every route.
export function pageSchema(route, meta, copy = {}, { picture = '', notes = [] } = {}) {
  const schema = structuredClone(SITE_SCHEMA);
  const graph = schema['@graph'];
  const page = graph.find(node => node['@type'] === 'ProfilePage');
  const profile = route.key === 'home' || route.key === 'bio';
  const type = profile ? 'ProfilePage' : route.key === 'contact' ? 'ContactPage'
    : route.key === 'blogpost' ? 'WebPage' : route.key === 'behanceproject' ? 'ItemPage' : 'CollectionPage';
  Object.assign(page, {
    '@type': type,
    '@id': route.canon + '#webpage',
    url: route.canon,
    name: meta.t,
    description: meta.d,
    inLanguage: LANGUAGES[route.lang] || 'en'
  });
  delete page.dateModified;
  if (profile) page.mainEntity = { '@id': PERSON };
  else if (route.key === 'blogpost') {
    // An article's page is about its subject, which the article's own data names, and shows its cover.
    page.mainEntity = { '@id': route.canon + '#article' };
    delete page.about;
    if (meta.cover) page.primaryImageOfPage = { '@type': 'ImageObject', url: meta.cover };
    else delete page.primaryImageOfPage;
  }
  else if (route.key === 'behanceproject') page.mainEntity = { '@id': route.canon + '#work' };
  else if (route.key === 'blog') {
    // This page is the journal itself.
    const journal = journalNode(route.lang, copy['nav.blog']), by = { '@id': PERSON };
    page.mainEntity = { '@id': journal['@id'] };
    delete page.about;
    page.primaryImageOfPage = { '@type': 'ImageObject', url: `${SITE}/assets/covers/${route.lang}-blog.jpg?v=10` };
    graph.push({ ...journal, description: meta.d, inLanguage: LANGUAGES[route.lang] || 'en', author: by, publisher: by, isPartOf: { '@id': SITE + '/#website' }, blogPost: journalPosts(route.lang, by, notes) });
  }
  else delete page.mainEntity;
  // A room, a tab or a project shows the picture its link shows; the portrait stays on the pages about him.
  if (picture && (type === 'CollectionPage' || type === 'ItemPage')) page.primaryImageOfPage = { '@type': 'ImageObject', url: picture };
  const prefix = route.lang === 'en' ? '' : '/' + route.lang;
  const trail = breadcrumb(route, meta, copy, prefix);
  if (trail) {
    page.breadcrumb = { '@id': trail['@id'] };
    graph.push(trail);
  }
  const person = graph.find(node => node['@id'] === PERSON);
  // His page is this one when it is a profile, and the biography's address otherwise.
  person.mainEntityOfPage = profile ? { '@id': route.canon + '#webpage' } : SITE + prefix + '/bio';
  const identity = route.lang === 'en' ? null : LOCALIZED_IDENTITY[route.lang];
  if (identity) {
    // One person, one @id: a Sorani or Arabic page names and describes him in its
    // own words. The Latin name stays in alternateName.
    person.name = identity.name;
    person.jobTitle = [identity.role, ...person.jobTitle];
    person.description = identity.about;
  }
  for (const node of graph) {
    if (node['@type'] !== 'SiteNavigationElement') continue;
    const room = new URL(node.url).pathname.slice(1);
    node.url = SITE + prefix + '/' + room;
    node.name = copy[ROOM_NAMES[room]] || node.name;
  }
  return schema;
}

export function rewritePageSchema(rewriter, route, meta, copy, more) {
  const json = JSON.stringify(pageSchema(route, meta, copy, more)).replace(/</g, '\\u003c');
  rewriter.on('#site-schema', { element(el) { el.setInnerContent(json, { html: true }); } });
}
