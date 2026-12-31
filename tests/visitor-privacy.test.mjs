import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { VISITOR_PRIVACY_JS, PRIVACY_COPY, PRIVACY_STYLE } from '../functions/_visitor-privacy.js';
import { APPEARANCE_JS } from '../functions/_appearance.js';

function events() {
  const listeners = new Map();
  return { addEventListener(name, fn) { listeners.set(name,[...(listeners.get(name)||[]),fn]); },
    dispatchEvent(event) { for (const fn of listeners.get(event.type)||[]) fn(event); } };
}
function fixture({ saved, privateBrowser=false, blockedStorage=false, article=false } = {}) {
  let now = 0, timerId = 0;
  const timers = new Map();
  const advance = ms => { now += ms; for (const [id, timer] of timers) { if (timer.at <= now) { timers.delete(id); timer.fn(); } } };
  const storage = new Map([['bq_cookie_ok','1']]); if (saved) storage.set('bq_analytics_consent',saved);
  const choiceButtons = ['denied','allowed'].map(value=>({...events(),dataset:{privacyChoice:value},focus(){},disabled:false}));
  const browserNote={hidden:true}; const labels=Array.from({length:6},(_,i)=>({dataset:{privacyCopy:String(i)},textContent:''}));
  const classes=new Set(); const presence={focus:false,hover:false};
  const card={...events(),hidden:true,inert:true,contains:()=>presence.focus,matches:s=>s===':hover'&&presence.hover,classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)},setAttribute(k,v){this[k]=v;},
    querySelectorAll:s=>s==='[data-privacy-copy]'?labels:choiceButtons,
    querySelector:s=>s.includes('allowed')?choiceButtons[1]:s==='.privacy-browser'?browserNote:choiceButtons[0]};
  const opener={textContent:'',isConnected:true,focus(){this.focused=true;}};
  const document={...events(),readyState:'complete',currentScript:{nonce:'test-nonce'},documentElement:{dataset:{lang:'en'}},activeElement:opener,
    createElement:()=>({}),head:{appendChild(s){assert.equal(s.nonce,'test-nonce');}},getElementById:()=>card,
    querySelector:s=>s==='#reader.is-open'?(article||null):opener,querySelectorAll:()=>[opener]};
  const window={...events()};
  const context={window,document,navigator:{globalPrivacyControl:privateBrowser},localStorage:{getItem:k=>{if(blockedStorage)throw Error();return storage.get(k);},setItem:(k,v)=>{if(blockedStorage)throw Error();storage.set(k,v);}},CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail;}},
    setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,at:now+ms});return id;},clearTimeout:id=>timers.delete(id)};
  vm.runInNewContext(VISITOR_PRIVACY_JS,context);
  return {window,document,card,storage,choiceButtons,opener,labels,browserNote,advance,presence};
}
test('the initial notice hides after 15 seconds without granting consent; reopened settings remain available',()=>{
  const page=fixture();
  page.advance(14999); assert.equal(page.card.hidden,false);
  page.advance(1); assert.equal(page.card.hidden,true); assert.equal(page.card.inert,true);
  assert.equal(page.window.__bqPrivacy.choice(),null);
  assert.equal(page.storage.has('bq_analytics_consent'),false);
  page.window.__bqPrivacy.show(); page.advance(30000); assert.equal(page.card.hidden,false);
  const early=fixture(); early.advance(5000); early.window.__bqPrivacy.show(); early.advance(30000);
  assert.equal(early.card.hidden,false,'opening preferences cancels the original timer');
});
test('under an open article the notice takes no keyboard focus; opened by hand it always does',()=>{
  assert.equal(fixture().card.inert,false);
  const page=fixture({article:true}); assert.equal(page.card.hidden,false); assert.equal(page.card.inert,true);
  page.window.__bqPrivacy.show(); assert.equal(page.card.inert,false);
});
test('the fifteen seconds of the notice begin when the article above it has closed',()=>{
  const page=fixture({article:true});
  page.advance(15000); page.advance(15000); assert.equal(page.card.hidden,false,'nobody has seen it yet');
  page.card.inert=false;   // enhance.js, siteBehind(false)
  page.advance(15000); assert.equal(page.card.hidden,true);
  assert.equal(page.window.__bqPrivacy.choice(),null);
});
test('the initial notice waits while keyboard focus or the pointer is on it, then hides after a quiet 15 seconds',()=>{
  const focused=fixture(); focused.presence.focus=true;
  focused.advance(15000); assert.equal(focused.card.hidden,false,'focus inside the card keeps it');
  focused.advance(15000); assert.equal(focused.card.hidden,false);
  focused.presence.focus=false; focused.advance(14999); assert.equal(focused.card.hidden,false);
  focused.advance(1); assert.equal(focused.card.hidden,true);
  assert.equal(focused.window.__bqPrivacy.choice(),null,'waiting is not permission');
  const hovered=fixture(); hovered.presence.hover=true;
  hovered.advance(15000); assert.equal(hovered.card.hidden,false,'a pointer resting on the card keeps it');
  hovered.presence.hover=false; hovered.advance(15000); assert.equal(hovered.card.hidden,true);
});
test('the legacy notice is not permission; both choices persist and preferences can be reopened',()=>{
  const page=fixture(); assert.equal(page.card.hidden,false); assert.equal(page.window.__bqPrivacy.choice(),null);
  page.choiceButtons[0].dispatchEvent({type:'click'});
  assert.equal(page.window.__bqPrivacy.choice(),'denied'); assert.equal(page.card.hidden,true); assert.equal(page.card.inert,true);
  assert.deepEqual(JSON.parse(page.storage.get('bq_analytics_consent')),{version:2,choice:'denied'});
  page.window.__bqPrivacy.show(); assert.equal(page.card.hidden,false);
  page.choiceButtons[1].dispatchEvent({type:'click'}); assert.equal(page.window.__bqPrivacy.choice(),'allowed'); assert.equal(page.opener.focused,true);
  assert.equal(fixture({saved:'denied'}).card.hidden,true);
});
test('browser privacy overrides permission and no storage still keeps the current choice',()=>{
  const page=fixture({saved:'allowed',privateBrowser:true});
  assert.equal(page.window.__bqPrivacy.choice(),'denied'); assert.equal(page.choiceButtons[1].disabled,true);
  page.window.__bqPrivacy.show(); assert.equal(page.browserNote.hidden,false);
  const restricted=fixture({blockedStorage:true}); restricted.window.__bqPrivacy.choose('denied');
  assert.equal(restricted.window.__bqPrivacy.choice(),'denied'); assert.equal(restricted.card.hidden,true);
});
test('the card lies over the page and under the lists, the assistant and the panel of the bar',async()=>{
  const layer=css=>Number(css.match(/\.cookie-card\s*\{[^}]*?z-index:\s*(\d+)/)[1]);
  const style=await readFile(new URL('../preview_site/css/style.css',import.meta.url),'utf8');
  for (const css of [PRIVACY_STYLE,style]) assert.ok(layer(css)>700&&layer(css)<830,`layer ${layer(css)}`);
});
test('dismissal is not permission and withdrawal in another tab is immediate',()=>{
  const page=fixture(); page.card.dispatchEvent({type:'keydown',key:'Escape'});
  assert.equal(page.window.__bqPrivacy.choice(),null);
  page.window.__bqPrivacy.choose('allowed');
  page.window.dispatchEvent({type:'storage',key:'bq_analytics_consent',newValue:'denied'});
  assert.equal(page.window.__bqPrivacy.choice(),'denied');
  page.document.documentElement.dataset.lang='ku'; page.document.dispatchEvent({type:'bq:language'});
  assert.equal(page.labels[0].textContent,PRIVACY_COPY.ku[0]);
});
test('every supported language includes all privacy choices',()=>{
  for (const lang of ['en','ku','kmr','ar','fr','tr','sv']) {
    assert.equal(PRIVACY_COPY[lang].length,6); assert.ok(PRIVACY_COPY[lang].every(Boolean));
    assert.match(PRIVACY_COPY[lang][1],/Cloudflare/);
    assert.match(PRIVACY_COPY[lang][1],/Umami Cloud/);
  }
});
test('Cloudflare-only permission never silently authorizes Umami; refusals survive policy updates',()=>{
  for (const saved of ['allowed',JSON.stringify({version:1,choice:'allowed'}),JSON.stringify({version:99,choice:'allowed'}),'broken']) {
    const page=fixture({saved});
    assert.equal(page.window.__bqPrivacy.choice(),null);
    assert.equal(page.card.hidden,false,'a new explicit choice is needed');
  }
  for (const saved of ['denied',JSON.stringify({version:1,choice:'denied'})]) {
    const page=fixture({saved});
    assert.equal(page.window.__bqPrivacy.choice(),'denied');
    assert.equal(page.card.hidden,true,'do not ask a visitor who already refused');
  }
  const allowed=fixture({saved:JSON.stringify({version:2,choice:'allowed'})});
  assert.equal(allowed.window.__bqPrivacy.choice(),'allowed');
  assert.equal(allowed.card.hidden,true);
  allowed.window.dispatchEvent({type:'storage',key:'bq_analytics_consent',newValue:'allowed'});
  assert.equal(allowed.window.__bqPrivacy.choice(),null,'an old tab cannot grant broader permission');
});
test('standalone pages are light with every visit and keep a dark choice for that visit only',()=>{
  for (const [stored,session] of [[null,null],['dark',null],['dark','dark'],[null,'light'],['light','unexpected']]) {
    const lasting=new Map(), visit=new Map(); if(stored)lasting.set('bq_theme3',stored); if(session)visit.set('bq_theme3',session);
    const store=(m)=>({getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)});
    const button={...events(),setAttribute(){}}; const root={dataset:{},style:{}};
    const context={document:{documentElement:root,readyState:'complete',querySelector:()=>null,querySelectorAll:()=>[button]},
      localStorage:store(lasting),sessionStorage:store(visit),matchMedia:()=>{throw Error('system theme must not choose the site theme');}};
    vm.runInNewContext(APPEARANCE_JS,context);
    assert.equal(root.dataset.theme,session==='dark'?'dark':'light','a preference from an earlier visit never darkens a new one');
    assert.equal(lasting.has('bq_theme3'),false,'the old lasting preference is dropped');
    assert.equal(visit.get('bq_theme3'),session||undefined,'initial rendering does not invent a choice');
    button.dispatchEvent({type:'click'}); assert.equal(visit.get('bq_theme3'),session==='dark'?'light':'dark');
  }
});
test('main entry is English unless the visitor explicitly opens a translated route',async()=>{
  const html=await readFile(new URL('../preview_site/index.html',import.meta.url),'utf8');
  const boot=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('var langs ='));
  for(const pathname of ['/','/bio','/ku/bio']) {
    const root={dataset:{theme:'light'},style:{},classList:{add(){},toggle(){}}};
    const store=new Map([['bq_lang','ar']]);
    vm.runInNewContext(boot,{document:{documentElement:root,querySelector:()=>null},location:{pathname},window:{matchMedia:()=>({matches:false,addEventListener(){}})},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
    assert.equal(root.dataset.lang,pathname==='/ku/bio'?'ku':'en');
    assert.equal(root.dataset.theme,'light');
  }
});
