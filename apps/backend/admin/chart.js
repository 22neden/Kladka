'use strict';
/* Стовпчиковий графік одного показника по днях. Значення видно при наведенні, зі стрілок клавіатури та в таблиці поруч. */
(() => {
 const NS='http://www.w3.org/2000/svg';
 const HEIGHT=172,TOP=12,BOTTOM=26,LEFT=30,RIGHT=2;
 const dayLabel=new Intl.DateTimeFormat('uk-UA',{day:'numeric',month:'short'});
 const dayName=new Intl.DateTimeFormat('uk-UA',{weekday:'long',day:'numeric',month:'long'});
 // Полудень, щоб часовий пояс браузера не зсунув дату.
 const toDate=day=>new Date(day+'T12:00:00');
 const svg=(tag,attributes,text)=>{const el=document.createElementNS(NS,tag);for(const [name,value] of Object.entries(attributes))el.setAttribute(name,value);if(text!==undefined)el.textContent=text;return el;};
 const html=(tag,className)=>{const el=document.createElement(tag);if(className)el.className=className;return el;};
 /** A whole step that gives at most four intervals. */
 function stepFor(max){for(let power=1;;power*=10)for(const n of [1,2,5])if(max/(n*power)<=4)return n*power;}
 /** Square at the baseline, rounded at the data end. */
 function column(x,y,width,height){const r=Math.min(4,width/2,height);return `M${x} ${y+height}V${y+r}Q${x} ${y} ${x+r} ${y}H${x+width-r}Q${x+width} ${y} ${x+width} ${y+r}V${y+height}Z`;}

 /** @param {{title:string,points:{day:string,value:number}[],total:string}} data */
 window.columnChart=({title,points,total})=>{
  const figure=html('figure','chart'),caption=html('figcaption'),name=html('span','chart-title'),sum=html('span','chart-total');
  name.textContent=title;sum.textContent=total;caption.append(name,sum);
  const box=html('div','chart-box'),tip=html('div','chart-tip'),strong=html('strong'),when=html('span'),live=html('span','sr-only');
  live.setAttribute('aria-live','polite');tip.append(strong,when);tip.hidden=true;tip.setAttribute('aria-hidden','true');
  const best=points.reduce((a,b)=>b.value>a.value?b:a,points[0]);
  box.tabIndex=0;box.setAttribute('role','group');
  box.setAttribute('aria-label',`${title}, ${points.length} днів. ${total}.${best.value?` Найбільше: ${best.value}, ${dayName.format(toDate(best.day))}.`:''} Стрілки вліво і вправо показують окремі дні.`);
  figure.append(caption,box);
  const max=Math.max(...points.map(p=>p.value)),step=stepFor(max),ceiling=Math.max(step,Math.ceil(max/step)*step);
  let bars=[],band=0,active=-1;
  function draw(){
   const width=box.clientWidth;if(!width)return;
   const plot=width-LEFT-RIGHT,height=HEIGHT-TOP-BOTTOM,y=value=>TOP+height-value/ceiling*height;
   band=plot/points.length;const thick=Math.max(2,Math.min(24,band-2));
   const root=svg('svg',{width,height:HEIGHT,viewBox:`0 0 ${width} ${HEIGHT}`,'aria-hidden':'true'});
   for(let value=0;value<=ceiling;value+=step){
    root.append(svg('line',{class:value?'grid':'base',x1:LEFT,x2:width-RIGHT,y1:Math.round(y(value))+.5,y2:Math.round(y(value))+.5}),svg('text',{class:'tick',x:LEFT-8,y:y(value)+4,'text-anchor':'end'},String(value)));
   }
   bars=points.map((p,i)=>{
    const x=LEFT+band*i+(band-thick)/2,tall=Math.max(p.value?2:0,y(0)-y(p.value)),bar=svg('path',{class:'bar',d:tall?column(x,y(0)-tall,thick,tall):''});
    root.append(bar);return bar;
   });
   // Підписи рахуємо від сьогодні назад, щоб останній день завжди був підписаний.
   const every=Math.max(1,Math.ceil(64/band));
   for(let i=points.length-1;i>=0;i-=every){
    const x=LEFT+band*(i+.5),last=i===points.length-1;
    if(x>=LEFT+18||last)root.append(svg('text',{class:'tick',x:last?width-RIGHT:x,y:HEIGHT-6,'text-anchor':last?'end':'middle'},dayLabel.format(toDate(points[i].day))));
   }
   box.replaceChildren(root,tip,live);if(active>=0)show(active);
  }
  function show(index){
   bars[active]?.classList.remove('on');active=index;const point=points[index];bars[index].classList.add('on');
   strong.textContent=point.value.toLocaleString('uk-UA');when.textContent=dayName.format(toDate(point.day));tip.hidden=false;
   const center=LEFT+band*(index+.5),half=tip.offsetWidth/2;
   tip.style.left=Math.max(half,Math.min(box.clientWidth-half,center))+'px';
  }
  function hide(){bars[active]?.classList.remove('on');active=-1;tip.hidden=true;}
  box.addEventListener('pointermove',e=>{const index=Math.floor((e.clientX-box.getBoundingClientRect().left-LEFT)/band);if(index<0||index>=points.length)hide();else if(index!==active)show(index);});
  box.addEventListener('pointerleave',()=>{if(document.activeElement!==box)hide();});
  box.addEventListener('blur',hide);
  box.addEventListener('keydown',e=>{
   const last=points.length-1,next={ArrowLeft:active<0?last:Math.max(0,active-1),ArrowRight:active<0?0:Math.min(last,active+1),Home:0,End:last}[e.key];
   if(e.key==='Escape')hide();
   if(next===undefined)return;
   e.preventDefault();show(next);live.textContent=`${dayName.format(toDate(points[next].day))}: ${points[next].value}`;
  });
  new ResizeObserver(draw).observe(box);
  return figure;
 };
 window.chartDay=day=>dayLabel.format(toDate(day));
})();
