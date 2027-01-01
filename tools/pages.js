// makes p/: one plain, readable page per section, group and story, so search engines can find each topic.
// run again after the texts change:  python3 -m http.server 8300 (one folder above the repo), then  node tools/pages.js http://localhost:8300/quran-ke-bujhi/
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'),L=process.argv[2],U='https://zahidbiscj.github.io/quran-ke-bujhi/',S='ধাপে ধাপে ইসলাম';
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const cut=(t,n=155)=>t.length<=n?t:t.slice(0,t.lastIndexOf(' ',n))+'…';
(async()=>{const b=await chromium.launch(),p=await b.newPage();
const H=fs.readFileSync(R+'/index.html','utf8').replace('let cur=null,depth=0','window.X={QZ,ST,CATS,CARDS,PATH,eps,cat,of,steps,capHtml,caption,json,CLUE};let cur=null,depth=0');
await p.route(u=>u.href===L,r=>r.fulfill({body:H,contentType:'text/html'}));await p.goto(L);await p.waitForSelector('.st');
const D=await p.evaluate(async()=>{const {QZ,ST,CATS,CARDS,PATH,eps,cat,of,steps,capHtml,caption,json,CLUE}=X,out=[];
  const clean=h=>{const d=document.createElement('div');d.innerHTML=h;d.querySelectorAll('button,script,img,svg').forEach(x=>x.remove());d.querySelectorAll('p').forEach(x=>{if(/^(⏭️ ?)?আগামীকাল|^গতকালেরটা|^⏭️|^এরপর(ের পর্ব)?:/.test(x.textContent.trim())||!x.textContent.trim())x.remove()});d.querySelectorAll('*').forEach(x=>[...x.attributes].forEach(a=>{if(!['dir','lang','class'].includes(a.name))x.removeAttribute(a.name)}));return d.innerHTML};
  const inP={};PATH.forEach(x=>{const ids=JSON.stringify(x);QZ.forEach(id=>{if(ids.includes('"'+id+'"'))inP[id]??=x[0]})});
  for(const id of QZ){const o={id,clue:CLUE[id]||'',path:inP[id]||'',pages:[]};
    if(ST[id]){o.n=ST[id].n;o.d=ST[id].d||'';for(const e of eps.filter(e=>e.s===id))o.pages.push({t:e.t,g:e.g,items:[{t:'',h:clean((await json(`t/${id}-${e.i}.json`))[e.j]),go:`${id}-${e.n}`}]})}
    else{const c=cat(id),m=CATS[c],S=steps(c),G=m.gs.length?m.gs:[''];o.n=m.n;o.d=m.d||'';
      for(let i=0;i<G.length;i++){const seen=new Set,items=[];for(const k of of(c)){if(m.gs.length&&CARDS[k][4]!==i)continue;const raw=await caption(k);if(seen.has(raw))continue;seen.add(raw);let h;try{h=clean(capHtml(raw))}catch(e){continue}const s=S.indexOf(k);if(h.replace(/<[^>]+>/g,'').trim().length>40)items.push({t:CARDS[k][0],h,go:s>=0?`${id}-${s+1}`:id})}
        if(items.length)o.pages.push({t:G[i],g:'',items})}}
    out.push(o)}return out});
await b.close();
const sizes=new Set(fs.readdirSync(R+'/hq'));
const page=({url,up,title,desc,h1,crumbs,body,img,type='article'})=>{const ld={'@context':'https://schema.org','@graph':[{'@type':type==='article'?'Article':'CollectionPage',[type==='article'?'headline':'name']:h1,description:desc,inLanguage:'bn',url:U+url,...(img?{image:U+img}:{}),isPartOf:{'@type':'WebSite',name:S,url:U},...(type==='article'?{author:{'@type':'Organization',name:S,url:U},publisher:{'@type':'Organization',name:S,url:U}}:{})},{'@type':'BreadcrumbList',itemListElement:crumbs.map(([n,u],i)=>({'@type':'ListItem',position:i+1,name:n,item:U+u}))}]};
return `<!DOCTYPE html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${U+url}"><link rel="icon" href="${up}icon.svg" type="image/svg+xml"><meta name="theme-color" content="#17496b">
<meta property="og:type" content="${type==='article'?'article':'website'}"><meta property="og:site_name" content="${S}"><meta property="og:locale" content="bn_BD"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${U+url}"><meta property="og:image" content="${U+(img||'og.png')}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${up}p/p.css"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script></head>
<body><header><a href="${up}">${S}</a></header><main><nav aria-label="পথ">${crumbs.slice(0,-1).map(([n,u])=>`<a href="${up+u}">${esc(n)}</a>`).join(' › ')}</nav>
<h1>${esc(h1)}</h1>
${body}
</main><footer><p>প্রতিটা হাদিসের পাশে তার মান লেখা আছে: সহীহ, হাসান বা যঈফ।</p><p><a href="${up}">মূল সাইট</a> · <a href="${up}p/">সব বিষয়</a></p></footer></body></html>
`};
fs.rmSync(R+'/p',{recursive:true,force:true});const urls=[''];const put=(u,o)=>{fs.mkdirSync(R+'/'+u,{recursive:true});fs.writeFileSync(R+'/'+u+'index.html',page({url:u,up:'../'.repeat(u.split('/').length-1),...o}));urls.push(u)};
const open=(up,go,t='ছবি, কুইজ আর প্রেজেন্টেশনসহ দেখি')=>`<p><a class="go" href="${up}#${go}">${t}</a></p>`;
for(const o of D){const img=sizes.has(o.id+'.webp')?`hq/${o.id}.webp`:'',base=`p/${o.id}/`,C=[['হোম',''],['সব বিষয়','p/'],[o.n,base]],one=o.pages.length===1;
  const items=(g,up)=>g.items.map(x=>`<section>${x.t?`<h2>${esc(x.t)}</h2>`:''}${x.h}</section>`).join('\n');
  put(base,{title:`${o.n} | ${S}`,desc:cut([o.clue,strip(o.d)].filter(Boolean).join(' ')||strip(o.pages[0].items[0].h)),h1:o.n,crumbs:C,img,type:one?'article':'page',
    body:`${img?`<img src="../../${img}" alt="${esc(o.n)}" width="1200" height="800">`:''}${o.clue?`<p class="lead">${esc(o.clue)}</p>`:''}${o.d?`<p>${esc(strip(o.d))}</p>`:''}${open('../../',o.id)}`+(one?items(o.pages[0]):`<ol>${o.pages.map((g,i)=>`<li><a href="${i+1}/">${esc(g.t)}</a>${g.items.length>1?`<small>${esc(cut(g.items.map(x=>x.t).join(', '),130))}</small>`:''}</li>`).join('')}</ol>`)});
  if(!one)o.pages.forEach((g,i)=>{const h1=g.items.length>1||g.items[0].t?`${o.n}: ${g.t}`:g.t,nx=o.pages[i+1],pv=o.pages[i-1];
    put(`${base}${i+1}/`,{title:`${h1===g.t?`${g.t} | ${o.n}`:h1} | ${S}`,desc:cut(strip(g.items.map(x=>(x.t?x.t+'। ':'')+strip(x.h)).join(' '))),h1,crumbs:[...C,[g.t,`${base}${i+1}/`]],img,
      body:items(g)+open('../../../',g.items[0].go)+`<nav class="pn">${pv?`<a href="../${i}/">‹ ${esc(pv.t)}</a>`:'<span></span>'}${nx?`<a href="../${i+2}/">${esc(nx.t)} ›</a>`:''}</nav>`})})}
const by={};D.forEach(o=>(by[o.path||'আরও']??=[]).push(o));
put('p/',{title:`সব বিষয়: বাংলায় ইসলাম শিক্ষা | ${S}`,desc:'আকীদা, নামাজ, ওযু, দু‘আ, সীরাত, রোযা, যাকাত, হজ, হালাল-হারাম, কিয়ামতের আলামত: সব বিষয় এক পাতায়, কুরআন ও হাদিসের দলিলসহ।',h1:'সব বিষয়',crumbs:[['হোম',''],['সব বিষয়','p/']],type:'page',body:Object.entries(by).map(([k,L])=>`<h2>${esc(k)}</h2><ul>${L.map(o=>`<li><a href="${o.id}/">${esc(o.n)}</a>${o.clue?`<small>${esc(o.clue)}</small>`:''}</li>`).join('')}</ul>`).join('\n')});
fs.writeFileSync(R+'/p/p.css',`:root{color-scheme:light dark;--bg:light-dark(#f2f5f8,#0d192b);--card:light-dark(#fffefb,#15243b);--ink:light-dark(#15263c,#edf3fb);--mut:light-dark(#4c5f75,#a9bbd1);--acc:light-dark(#17587a,#93cdec);--line:light-dark(#d5dfe8,#2c415f)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.8 'Hind Siliguri','Noto Sans Bengali',system-ui,sans-serif;overflow-wrap:anywhere}a{color:var(--acc)}
header{background:#17496b;padding:12px 16px}header a{display:block;max-width:728px;margin:auto;color:#fff;font-weight:700;font-size:20px;text-decoration:none}
main{max-width:760px;margin:14px auto;background:var(--card);border-radius:22px;padding:14px 18px 28px}main>nav:first-child{font-size:15px;color:var(--mut)}h1{font-size:30px;line-height:1.35;margin:10px 0 14px}h2{font-size:22px;line-height:1.4;margin:0 0 8px}
img{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:16px;display:block}.lead{font-size:20px;font-weight:700;color:var(--acc)}section{border-top:1px solid var(--line);padding:18px 0 4px}h1+section{border:0;padding-top:0}
blockquote{margin:14px 0;padding:4px 16px;border-radius:14px;background:color-mix(in srgb,var(--acc) 11%,transparent)}.ps{border:1.5px dashed var(--line);border-radius:14px;padding:10px 14px}[dir=rtl],.ar{font-family:'Scheherazade New','Amiri',serif;font-size:1.5em;line-height:2.1;text-align:center}
li{margin:10px 0}li small{display:block;color:var(--mut);font-size:15px;line-height:1.5}.go{display:inline-block;background:#1c7a4a;color:#fff;font-weight:700;text-decoration:none;border-radius:99px;padding:10px 22px}.pn{display:flex;justify-content:space-between;gap:16px;margin-top:22px}.pn a{display:inline-block;padding:10px 0}.pn a:last-child{text-align:right}footer{max-width:760px;margin:0 auto;padding:4px 18px 30px;color:var(--mut);font-size:15px}table{width:100%;border-collapse:collapse}td,th{border:1px solid var(--line);padding:6px 8px}
`);
fs.writeFileSync(R+'/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`<url><loc>${U+u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log('pages',urls.length)})()
