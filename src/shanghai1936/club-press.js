// A readable, abbreviated edition. Reuse the terminal's schedule rather
// than maintaining a second version of the times in the newspaper.
// https://zh.wikisource.org/zh-hans/申報/1936/11/04
import {southbound} from './airhaven.js';

export const gazette=`
<section class="era-gazette" hidden role="dialog" aria-labelledby="press-date">
 <div class="press-sheet">
  <header><small>上海<br>星期三</small><b>申　報</b>
   <small id="press-date">民國二十五年<br>十一月四日</small></header>
  <div class="press-copy" aria-live="polite">
   <article>
    <h3>全國漫畫展　今日開幕</h3>
    <p>南京路大新公司四樓，今起陳列各地漫畫。十八省送來畫稿七百餘件，選出二百餘件與觀眾見面。</p>
    <p>展期至八日，每日上午九時開門，晚八時閉館。場中可見葉淺予、張光宇等人畫作。</p>
    <aside><b>徐家匯天文臺</b>　昨日下午四時半預告，長江下游及東海雲多有霧，風向東南至西南。</aside>
   </article>
   <article hidden>
    <h3>滬粵航線　明起改期</h3>
    <p>每逢星期二、四、六，客機自上海南下。滬港單程二百圓，往返三百六十圓。</p>
    <table aria-label="南下班期"><thead><tr><th>航站</th><th>抵達</th><th>起飛</th></tr></thead>
     <tbody>${southbound.map(([city,inTime,outTime])=>'<tr><th>'+city+'</th><td>'+inTime+'</td><td>'+outTime+'</td></tr>').join('')}</tbody>
    </table>
    <aside><b>航空郵件</b>　滬港信件，平信五分，另加航空郵資二角五分。</aside>
   </article>
  </div>
  <footer><small>据当日《申报》摘编重排</small><span></span></footer>
  <nav>
   <button data-old="press-place"></button><button data-old="leaf"></button>
   <button data-old="fold">收起</button>
  </nav>
 </div>
</section>`;

export function newspaper(root){
 const el=root.querySelector('.era-gazette'),copy=el.querySelector('.press-copy');
 const leaf=el.querySelector('[data-old=leaf]'),place=el.querySelector('[data-old=press-place]');
 let second=false;
 function page(next){
  second=next;
  copy.children[0].hidden=next;copy.children[1].hidden=!next;
  copy.scrollTop=0;
  el.querySelector('footer span').textContent=next?'交通　2 / 2':'本埠　1 / 2';
  place.textContent=next?'地图看机场':'地图看大新';
  leaf.textContent=next?'上一版':'下一版';
 }
 return {
  page,turn:()=>page(!second),
  place:()=>second?'龙华机场':'大新公司',
  show(on){
   el.hidden=!on;
   if(on){page(false);leaf.focus({preventScroll:true});}
  }
 };
}
