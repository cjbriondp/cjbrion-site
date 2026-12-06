(function(){
function track(name,props){try{if(window.posthog)posthog.capture(name,props||{});}catch(e){}}
// ---- image optimization: Cloudflare image transformations serve right-sized AVIF/WebP;
// ---- every use has an onload/onerror fallback to the original file, so if transformations
// ---- are ever unavailable the site simply behaves as before.
function optSrc(src,w){
  if(!src)return src;
  var p=String(src).replace(/^\//,'');
  if(p.indexOf('images/')!==0)return src;
  return '/cdn-cgi/image/width='+w+',quality=82,format=auto,fit=scale-down,metadata=none/'+encodeURI(p);
}
function setBg(el,src,w){
  var o=optSrc(src,w);
  if(o===src){el.style.backgroundImage='url("'+encodeURI(src)+'")';return;}
  var im=new Image();
  im.onload=function(){el.style.backgroundImage='url("'+o+'")';};
  im.onerror=function(){el.style.backgroundImage='url("'+encodeURI(src)+'")';};
  im.src=o;
}
function trackSection(section){try{if(window.posthog)posthog.capture('$pageview',{$current_url:location.origin+location.pathname+'#'+section,section:section});}catch(e){}}
function applyTheme(t){
  t=t||{};
  var r=document.documentElement.style;
  if(t.background_color) r.setProperty('--paper', t.background_color);
  if(t.text_color) r.setProperty('--ink', t.text_color);
  if(t.image_opacity!=null && t.image_opacity!==''){
    var v=Math.max(0,Math.min(1, 1 - Number(t.image_opacity)/100));
    if(!isNaN(v)) r.setProperty('--veil', String(v));
  }
  var fonts={
    'Helvetica':"'Helvetica Neue',Helvetica,Arial,sans-serif",
    'Space Grotesk':"'Space Grotesk',sans-serif",
    'Space Mono':"'Space Mono',monospace",
    'Georgia':"Georgia,'Times New Roman',serif"
  };
  if(t.font && fonts[t.font]){
    r.setProperty('--sans', fonts[t.font]);
    if(t.font.indexOf('Space')===0){
      var l=document.createElement('link'); l.rel='stylesheet';
      l.href='https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=Space+Mono&display=swap';
      document.head.appendChild(l);
    }
  }
}

async function load(){
  const [settings,stills,motion,background]=await Promise.all([
    fetch('content/settings.json').then(r=>r.json()),
    fetch('content/stills.json').then(r=>r.json()),
    fetch('content/motion.json').then(r=>r.json()),
    fetch('content/background.json').then(r=>r.ok?r.json():{}).catch(function(){return {};})
  ]);
  applyTheme(settings.theme);
  // background slideshow — dedicated Background list (falls back to the first 8 stills if empty)
  const bg=document.querySelector('.bg');
  var bgImgs=(background&&background.images&&background.images.length)?background.images:(stills.images||[]).slice(0,8);
  bgImgs.forEach((src,i)=>{
    const d=document.createElement('div'); d.className='slide'+(i===0?' on':''); bg.appendChild(d);
    if(i===0)setBg(d,src,1600); // only the visible slide loads now
  });
  if(bgImgs.length>1){ // the other slides load after first paint, before the first 6.5s rotation
    var fillRest=function(){
      var sl=bg.children;
      for(var i=1;i<bgImgs.length;i++){if(sl[i]&&!sl[i].style.backgroundImage)setBg(sl[i],bgImgs[i],1600);}
    };
    if(document.readyState==='complete')setTimeout(fillRest,300);
    else window.addEventListener('load',function(){setTimeout(fillRest,300);});
    setTimeout(fillRest,2500);
  }
  // bio
  const txt=document.querySelector('#bio .txt'); txt.innerHTML='';
  (settings.bio||[]).forEach(p=>{const el=document.createElement('p'); el.textContent=p; txt.appendChild(el);});
  const port=document.querySelector('#bio .port');
  if(settings.portrait){
    var pim=new Image(); pim.alt='C.J. Brion'; pim.loading='lazy'; pim.decoding='async';
    var po=optSrc(settings.portrait,800);
    if(po!==settings.portrait){pim.onerror=function(){this.onerror=null;this.src=settings.portrait;};}
    pim.src=po;
    port.innerHTML=''; port.appendChild(pim);
  }
  // contact
  var mailLink=document.getElementById('mailLink'); if(mailLink){mailLink.textContent=settings.email; mailLink.href='mailto:'+settings.email; mailLink.addEventListener('click',function(){track('email_clicked',{via:'mailto'});});}
  var copyBtn=document.getElementById('copyMail'); if(copyBtn){copyBtn.setAttribute('data-email',settings.email);}
  // socials — render only when a URL is set in the CMS
  function wireSocial(id,url,net){var a=document.getElementById(id); if(a&&url){a.href=url;a.target='_blank';a.rel='noopener';a.style.display='inline-flex';a.addEventListener('click',function(){track('social_clicked',{network:net});});}}
  wireSocial('igLink',settings.instagram,'instagram');
  wireSocial('imdbLink',settings.imdb,'imdb');
  // stills grid
  const brick=document.querySelector('#stills .brick'); brick.innerHTML='';
  (stills.images||[]).forEach(src=>{
    const f=document.createElement('figure'); const im=document.createElement('img'); im.loading='lazy'; im.decoding='async';
    var o8=optSrc(src,800);
    if(o8!==src){
      im.src=o8;
      im.srcset=o8+' 800w, '+optSrc(src,1600)+' 1600w, '+optSrc(src,2400)+' 2400w';
      im.sizes='(max-width:700px) 94vw, (max-width:1024px) 46vw, 21vw';
      im.onerror=function(){this.onerror=null;this.removeAttribute('srcset');this.removeAttribute('sizes');this.src=src;};
    } else im.src=src;
    f.appendChild(im);
    f.addEventListener('click',function(){
      var isOpen=this.classList.contains('open');
      brick.querySelectorAll('figure.open').forEach(function(x){x.classList.remove('open');});
      if(!isOpen){this.classList.add('open'); im.sizes='94vw'; track('still_opened',{src:src}); var self=this; setTimeout(function(){self.scrollIntoView({behavior:'smooth',block:'nearest'});},60);}
    });
    brick.appendChild(f);
  });
  // motion
  const mo=document.getElementById('motion'); mo.innerHTML='';
  (motion.projects||[]).forEach(pr=>{
    const a=document.createElement('a'); a.className='vid'; a.href=pr.video_url||'#'; if(pr.video_url){a.target='_blank';a.rel='noopener';a.addEventListener('click',function(){track('reel_clicked',{title:pr.title||'',client:pr.client||'',role:pr.role||'',url:pr.video_url});});} else {a.onclick=function(){return false;};}
    const th=document.createElement('div'); th.className='vthumb'; if(pr.thumbnail){setBg(th,pr.thumbnail,800);}
    th.innerHTML='<span class="play">▶</span><span class="vt">'+(pr.title||'')+'</span>';
    const mt=document.createElement('div'); mt.className='vmeta'; mt.innerHTML='<span>'+(pr.client||'')+'</span><span>'+(pr.role||'')+'</span>';
    a.appendChild(th); a.appendChild(mt); mo.appendChild(a);
  });
  renderHome(motion,stills);
}

// home: all motion thumbnails 3-wide, then every still at its natural aspect ratio (masonry columns)
function renderHome(motion,stills){
  var hr=document.getElementById('homeReels'); if(!hr)return; hr.innerHTML='';
  (motion.projects||[]).forEach(function(pr){
    var a=document.createElement('a'); a.className='gv';
    if(pr.video_url){a.href=pr.video_url;a.target='_blank';a.rel='noopener';a.addEventListener('click',function(){track('reel_clicked',{title:pr.title||'',client:pr.client||'',role:pr.role||'',url:pr.video_url,via:'home'});});}
    else{a.onclick=function(){return false;};}
    var bg=document.createElement('div'); bg.className='tilebg'; if(pr.thumbnail)setBg(bg,pr.thumbnail,800);
    a.appendChild(bg);
    var pl=document.createElement('span'); pl.className='play'; pl.textContent='▶'; a.appendChild(pl);
    var t=document.createElement('span'); t.className='gt'; t.textContent=pr.title||''; a.appendChild(t);
    hr.appendChild(a);
  });
  var hs=document.getElementById('homeStills'); if(!hs)return; hs.innerHTML='';
  (stills.images||[]).forEach(function(src){
    var a=document.createElement('a'); a.className='gph';
    var im=document.createElement('img'); im.loading='lazy'; im.decoding='async'; im.alt='';
    var o8=optSrc(src,800);
    if(o8!==src){
      im.src=o8;
      im.srcset=o8+' 800w, '+optSrc(src,1600)+' 1600w';
      im.sizes='(max-width:1024px) 46vw, 20vw';
      im.onerror=function(){this.onerror=null;this.removeAttribute('srcset');this.removeAttribute('sizes');this.src=src;};
    } else im.src=src;
    a.appendChild(im);
    a.addEventListener('click',function(){openLightbox(src); track('still_opened',{src:src,via:'home'});});
    hs.appendChild(a);
  });
}
function openLightbox(src){
  var lb=document.getElementById('lightbox'); if(!lb)return;
  var im=document.getElementById('lightboxImg');
  var o=optSrc(src,2400);
  if(o!==src){im.onerror=function(){this.onerror=null;this.src=encodeURI(src);};im.src=o;}
  else im.src=encodeURI(src);
  lb.classList.add('on'); lb.setAttribute('aria-hidden','false');
}
function closeLightbox(){
  var lb=document.getElementById('lightbox'); if(!lb)return;
  lb.classList.remove('on'); lb.setAttribute('aria-hidden','true');
}

var stage,current=null;
const PANELS={home:'home',motion:'motion',stills:'stills',bio:'bio'};
function clearNav(){document.querySelectorAll('.navitem').forEach(n=>n.classList.remove('active'));}
function hideAll(){Object.values(PANELS).forEach(id=>document.getElementById(id).classList.remove('on'));document.getElementById('mailtoWrap').classList.remove('on');}
function showHome(){var p=document.getElementById('home');void p.offsetWidth;p.classList.add('on');stage.classList.add('view');}
window.goHome=function(){current=null;clearNav();hideAll();showHome();trackSection('home');};
window.showView=function(name,el){
  if(current===name){goHome();return;}
  current=name;clearNav();document.querySelectorAll('.navitem[data-view="'+name+'"]').forEach(function(n){n.classList.add('active')});stage.classList.add('view');hideAll();
  var p=document.getElementById(PANELS[name]);void p.offsetWidth;p.classList.add('on');trackSection(name);
  if(window.innerWidth<=862){setTimeout(function(){p.scrollIntoView({behavior:'smooth',block:'start'});},60);}
};
window.showContact=function(el){if(current==='contact'){goHome();return;}current='contact';clearNav();el.classList.add('active');stage.classList.add('view');Object.values(PANELS).forEach(id=>document.getElementById(id).classList.remove('on'));document.getElementById('home').classList.add('on');document.getElementById('mailtoWrap').classList.add('on');trackSection('contact');track('contact_opened');};
window.openCV=function(){track('cv_opened');trackSection('cv');window.open('CJ_Brion_CV.pdf','_blank');};
window.stickyHome=function(){goHome();window.scrollTo({top:0,behavior:'smooth'});};
window.stickyContact=function(){var el=document.querySelector('#contactRow .navitem');if(current!=='contact'){showContact(el);}setTimeout(function(){document.getElementById('contactRow').scrollIntoView({behavior:'smooth',block:'center'});},80);};
window.copyEmail=function(btn){track('email_copied');
  var ml=document.getElementById('mailLink');
  var em=(btn&&btn.getAttribute('data-email'))||(ml?ml.textContent:'');
  var note=document.getElementById('copiedNote');
  function done(){ if(note){note.classList.add('show'); clearTimeout(note._t); note._t=setTimeout(function(){note.classList.remove('show');},1500);} }
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(em).then(done,done);}
  else{try{var t=document.createElement('textarea');t.value=em;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.focus();t.select();document.execCommand('copy');document.body.removeChild(t);}catch(e){}done();}
};

document.addEventListener('DOMContentLoaded',function(){
  stage=document.getElementById('stage');
  showHome();
  var lb=document.getElementById('lightbox');
  if(lb){lb.addEventListener('click',closeLightbox);
    document.addEventListener('keydown',function(e){if(e.key==='Escape')closeLightbox();});}
  // sticky nav: appears once the user scrolls past the menu cluster (stacked layout)
  var sent=document.getElementById('navSentinel'),bar=document.getElementById('stickybar');
  if(sent&&bar&&'IntersectionObserver' in window){
    new IntersectionObserver(function(es){var e=es[0];bar.classList.toggle('on',!e.isIntersecting&&e.boundingClientRect.top<0);}).observe(sent);
  }
  load().then(function(){
    var slides=[].slice.call(document.querySelectorAll('.slide'));var si=0;
    if(slides.length>1){setInterval(function(){slides[si].classList.remove('on');si=(si+1)%slides.length;slides[si].classList.add('on');},6500);}
  });
});
})();
