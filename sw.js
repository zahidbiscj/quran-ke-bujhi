// keeps what was already seen on the phone, so it opens at once the next time and without a network.
// published files carry ?v=N (texts) or ?i=N (pictures); the page raises N when they change and throws the old set away
const PRE='qkb-';
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
const keep=async(name,req,res)=>{try{await (await caches.open(PRE+name)).put(req,res)}catch(e){}};
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range'))return;
  const m=/^\?([vi]=\d+)$/.exec(u.search);
  if(m)e.respondWith((async()=>{const hit=await caches.open(PRE+m[1]).then(c=>c.match(r.url)).catch(()=>{});if(hit)return hit;
    const res=await fetch(r);if(res.status===200)e.waitUntil(keep(m[1],r.url,res.clone()));return res})());
  // the page itself: always the newest, the kept one only when the network does not answer
  else if(r.mode==='navigate')e.respondWith((async()=>{const key=u.origin+u.pathname,net=fetch(r).then(res=>{if(res.status===200)e.waitUntil(keep('page',key,res.clone()));return res});
    const old=await caches.open(PRE+'page').then(c=>c.match(key)).catch(()=>{});if(!old)return net;
    return Promise.race([net.catch(()=>old),new Promise(ok=>setTimeout(()=>ok(old),4000))])})())});
