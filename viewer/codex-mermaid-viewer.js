// Codex Mermaid Viewer 1.1.0 — works from Typora's rendered SVG, offline.
(() => {
  'use strict';
  let modal;
  function diagram(target) {
    const svg = target.closest?.('svg');
    if (!svg || !svg.closest('#write')) return null;
    return svg.closest('[lang="mermaid"],.mermaid-svg') || svg.querySelector('.flowchart-link')
      ? svg : null;
  }

  // Freeze the active theme before leaving #write. Keep fragment references local.
  function snapshot(svg) {
    const copy = svg.cloneNode(true);
    const originals = [svg, ...svg.querySelectorAll('*')];
    const nodes = [copy, ...copy.querySelectorAll('*')];
    const props = ('color fill fill-opacity stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset ' +
      'stroke-linejoin stroke-linecap opacity text-anchor dominant-baseline font-family font-size font-weight ' +
      'font-style letter-spacing line-height white-space text-align background-color border-radius display ' +
      'visibility rx ry overflow margin padding box-sizing marker-start marker-mid marker-end').split(' ');
    nodes.forEach((node, i) => {
      if (node.matches('script,style,iframe,object,embed,link,image,img,video,audio,animate,animateTransform,set')) {
        node.remove();
        return;
      }
      const css = getComputedStyle(originals[i]);
      for (const a of [...node.attributes]) {
        if (/^on/i.test(a.name) || /^(href|src|xlink:href)$/i.test(a.name) && !a.value.startsWith('#')) {
          node.removeAttribute(a.name);
        }
      }
      node.removeAttribute('style');
      for (const key of props) {
        const value = css.getPropertyValue(key).replace(/url\(["']?[^#)]*#([^"')]+)["']?\)/g,'url(#$1)');
        if (value && !/url\((?!#)/.test(value)) node.style.setProperty(key, value);
      }
      if (node.closest('marker') && css.transform !== 'none') {
        for (const key of ['transform','transform-origin','transform-box']) node.style.setProperty(key,css.getPropertyValue(key));
      }
      if (node.namespaceURI === 'http://www.w3.org/1999/xhtml') {
        for (const key of ['width','height','align-items','justify-content','vertical-align','word-break']) {
          node.style.setProperty(key,css.getPropertyValue(key));
        }
      }
    });
    return copy;
  }

  async function show(svg) {
    if (modal) return;
    const vb = svg.viewBox.baseVal;
    const w = vb.width || svg.clientWidth, h = vb.height || svg.clientHeight;
    if (!w || !h) return;
    const art = snapshot(svg);
    art.setAttribute('width', w);
    art.setAttribute('height', h);
    art.style.backgroundColor = getComputedStyle(document.body).backgroundColor;
    const xml = new XMLSerializer().serializeToString(art);
    const previous = document.activeElement;
    const host = document.createElement('dialog');
    host.setAttribute('aria-label','Mermaid 流程图查看器');
    host.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;border:0;margin:0;padding:0;overflow:hidden;background:var(--bg-color,#fff);color:var(--text-color,#222)';
    const root = document.createElement('div');
    host.appendChild(root);
    const shadow = root.attachShadow({mode:'closed'});
    shadow.innerHTML = `<style>
      :host{display:flex;flex-direction:column;height:100vh;font:14px "Segoe UI","Microsoft YaHei",sans-serif}
      header{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;padding:10px;border-bottom:1px solid #8884}
      button,a{border:0;border-radius:7px;padding:7px 12px;background:var(--panel,#eee);color:inherit;cursor:pointer;text-decoration:none;font:inherit}
      button:hover,a:hover{background:var(--blue,#e5f2ff);color:var(--blue-ink,#155da4)}
      output{min-width:60px;text-align:center;font-variant-numeric:tabular-nums}
      main{position:relative;overflow:hidden;flex:1;cursor:grab;touch-action:none;user-select:none}
      main:active{cursor:grabbing} svg{position:absolute;top:0;left:0;transform-origin:0 0;pointer-events:none}
      small{font-size:12px;opacity:.76;text-align:center;padding:7px}
    </style><header>
      <button id="fit">适应窗口</button><button id="real">1:1</button>
      <button id="minus" aria-label="缩小">−</button><output></output><button id="plus" aria-label="放大">＋</button>
      <a download="Mermaid.svg">导出 SVG</a><button id="close">关闭 · Esc</button>
    </header><main></main><small>滚轮缩放 · 左键拖动 · 双击恢复全图</small>`;
    const find = key => shadow.querySelector(key);
    const canvas = find('main');
    canvas.appendChild(art);
    const url = URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));
    find('a').href = url;
    document.body.appendChild(host);
    modal = host;
    const ownScreen = !document.fullscreenElement && document.fullscreenEnabled;
    if (ownScreen) await document.documentElement.requestFullscreen().catch(()=>{ /* window-sized fallback */ });
    host.showModal();
    const screenChanged=()=>{if (!document.fullscreenElement && host.open)host.close();};
    if (ownScreen) document.addEventListener('fullscreenchange',screenChanged);
    let scale, x, y, drag, fitted;
    function draw() {
      art.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      find('output').textContent = (scale*100).toFixed(scale<.1?1:0)+'%';
    }
    function fit() {
      const width=canvas.clientWidth, height=canvas.clientHeight;
      scale=Math.min(1,Math.max(1,width-32)/w,Math.max(1,height-32)/h);
      x=(width-w*scale)/2; y=(height-h*scale)/2; fitted=true; draw();
    }
    // The point under the cursor must stay fixed while zooming.
    function zoom(s, px=canvas.clientWidth/2, py=canvas.clientHeight/2) {
      s=Math.min(16,Math.max(Math.min(.01,scale),s));
      x=px-(px-x)*s/scale; y=py-(py-y)*s/scale; scale=s; fitted=false; draw();
    }
    canvas.onwheel = e => {
      e.preventDefault(); e.stopPropagation();
      const rect=canvas.getBoundingClientRect();
      zoom(scale*Math.exp(-Math.sign(e.deltaY)*.19),e.clientX-rect.left,e.clientY-rect.top);
    };
    canvas.onpointerdown = e => {
      if (e.button!==0) return;
      canvas.setPointerCapture(e.pointerId);
      drag={dx:e.clientX-x,dy:e.clientY-y};
    };
    canvas.onpointermove = e => {
      if (!drag) return;
      x=e.clientX-drag.dx; y=e.clientY-drag.dy; fitted=false; draw();
    };
    canvas.onlostpointercapture = () => {drag=null;};
    canvas.ondblclick = fit;
    find('#fit').onclick=fit;
    find('#real').onclick=()=>zoom(1);
    find('#minus').onclick=()=>zoom(scale/1.25);
    find('#plus').onclick=()=>zoom(scale*1.25);
    find('#close').onclick=()=>host.close();
    const resize=()=>{if(fitted)fit();};
    window.addEventListener('resize',resize);
    host.onclose=()=>{
      window.removeEventListener('resize',resize);
      document.removeEventListener('fullscreenchange',screenChanged);
      if (ownScreen && document.fullscreenElement===document.documentElement) document.exitFullscreen();
      host.remove(); modal=null;
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      previous?.focus?.({preventScroll:true});
    };
    fit();
  }

  window.addEventListener('keydown',e=>{
    if (!modal) return;
    if(e.key==='Escape' && modal.open){e.preventDefault();modal.close();}
    e.stopImmediatePropagation();
  },true);
  // Delay only preview clicks so the first press of a double click does
  // not expand Typora's source editor or shift the viewport.
  let pending;
  function cancelClick(){
    if (pending) clearTimeout(pending.timer);
    pending=null;
  }
  for (const type of ['mousedown','mouseup','click','dblclick']) {
    window.addEventListener(type,e=>{
      if (!e.isTrusted || modal || e.button!==0) return;
      const svg=diagram(e.target);
      if(!svg || e.target.closest('a') || e.ctrlKey || e.altKey || e.shiftKey) {
        if(type==='mousedown') cancelClick();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if(type!=='click')return;
      if (pending && pending.svg===svg && Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<7) {
        cancelClick();
        show(svg);
        return;
      }
      cancelClick();
      const target=e.target;
      const timer=setTimeout(()=>{
        pending=null;
        if(!target.isConnected || modal)return;
        for(const name of ['mousedown','mouseup','click']) {
          target.dispatchEvent(new MouseEvent(name,{bubbles:true,cancelable:true,view:window,
            clientX:e.clientX,clientY:e.clientY,detail:1,buttons:name==='mousedown'?1:0}));
        }
      },400);
      pending={timer,svg,x:e.clientX,y:e.clientY};
    },true);
  }
})();
