import {flightPicks} from './flight-picks.js';
import {vehicleAsset} from '../fleet.js';
import {programs} from './venues.js';

// The temporary vehicle choice is independent of the modern garage/save file.
export function itinerary(ticket,cars,active){
 const fleet=cars;
 const current=fleet.includes(active)?active:fleet[0];
 const options=[...fleet,{id:'period',brand:'1936',full:'老式轿车'}];
 const starts=[{label:'外滩',event:'沿江漫游'},...programs,
  {label:'乍浦路桥东望',event:'沿水看外白渡桥'},{label:'四川路桥东望',event:'邮政局桥'},
  {label:'礼查饭店',event:'玻璃廊和孔雀厅'},{label:'百老汇大厦',event:'高层露台'},
  {label:'外白渡桥北望',event:'驶入虹口'},{label:'黄浦路转角',event:'饭店与领事馆'},
  {label:'北苏州路东望',event:'沿河街屋'},{label:'苏州路西望',event:'协和礼拜堂与船库'},
  {label:'划船总会',event:'河畔的红砖会所'},{label:'光陆大戏院',event:'博物院路口'},
  {label:'浙江路桥',event:'双轨电车与钢桁架'},{label:'四行仓库',event:'光复路货栈'},
  {label:'上海市商会',event:'议事厅与国货展柜'},{label:'河滨大楼',event:'河畔公寓'},
  {label:'天后宫',event:'天后宫戏楼'},{label:'慎余里',event:'印务铺套印月份牌'},
  {label:'慎余里总弄',event:'步行穿过街楼'},{label:'苏州路北望',event:'隔河望公寓'},
  {label:'江西路桥',event:'自来水木桥'},{label:'河南路桥',event:'北堍街景'},{label:'山西路桥',event:'盆汤弄桥'},
  {label:'老闸桥',event:'七孔木桥'},{label:'西藏路桥',event:'对岸仓栈'},{label:'大英自来火房',event:'沿河气柜'},
  {label:'东门路',event:'小东门 · 华商电车'},{label:'大达码头',event:'写票与候船'},
  {label:'法大马路骑楼',event:'沿着商铺往东'},{label:'法国领事馆',event:'法兰西外滩'},
  {label:'法国邮船公司',event:'三层旧楼'},{label:'十六铺栈房',event:'浦江货船与船栈'},
  {label:'小南门警钟楼',event:'中华路弯道'},{label:'商船会馆',event:'入院看戏台与大殿'},
  {label:'董家渡天主堂',event:'圆钟与中殿'},{label:'王家码头',event:'沿江码头街'},
  {label:'内山书店',event:'选书与茶座'},{label:'大陆新村',event:'一弄九号'},{label:'大陆新村一弄',event:'步行入弄'},
  {label:'公啡咖啡馆',event:'洋货店与二楼咖啡座'},{label:'鸿德堂',event:'重檐钟楼'},{label:'窦乐安路南口',event:'街角远望'},
  {label:'北四川路北望',event:'沿轨道向北'},{label:'虹口公园',event:'江湾路南门'},{label:'公园环路',event:'绕池散步'},
  {label:'虹口公园池桥',event:'池上木桥'},{label:'虹口运动场',event:'草地足球练习'},
  {label:'工部局游泳池',event:'江湾路 · 更衣亭与跳台'},
  {label:'中华艺术大学前院',event:'颐和里 · 旧门厅'},
  {label:'南京路百货街',event:'沿电车轨东行'},{label:'南京路浙江路口',event:'双塔对望'},{label:'浙江路天桥北望',event:'从九江路看连桥'},
  {label:'新新公司',event:'玻璃电台'},{label:'先施公司',event:'屋顶与摩星塔'},
  {label:'永安公司',event:'浙江路天桥'},{label:'永安新厦',event:'七重天'},
  {label:'南京路银楼街',event:'山西路方向'},{label:'佛陀街',event:'商场过街楼'},{label:'南京路河南路口',event:'钟表与绸缎'},{label:'南京路四川路口',event:'福利与惠罗'},{label:'南京路外滩口',event:'两座饭店'},
  {label:'老凤祥银楼',event:'马蹄形柜台'},{label:'王开照相馆',event:'四层拍摄与冲印'},
  {label:'沈大成',event:'糕团 · 汤团 · 馄饨'},{label:'泰昌木器公司',event:'六只陈列橱'},{label:'老闸巡捕房',event:'贵州路门外'},
  {label:'南京路口',event:'静安寺路 · 虞洽卿路'},{label:'新世界北楼',event:'地下金鱼廊'},
  {label:'徐家汇天主堂',event:'双塔与玫瑰窗'},{label:'徐家汇藏书楼',event:'凭函访书'},{label:'徐家汇观象台',event:'测风塔'},
  {label:'徐镇路菜市街',event:'早市与夜市'},
  {label:'跑马总会',event:'钟楼与北门'},{label:'跑马总会门厅',event:'大楼参观'},{label:'跑马总会咖啡室',event:'壁炉旁读报'},{label:'跑马厅会员看台',event:'跟随赛马'},{label:'跑马厅内场',event:'草地运动'},
  {label:'龙华塔',event:'塔前古街'},{label:'龙华寺',event:'寺前桥与中轴'},{label:'龙华庙会',event:'三月游春'},
  {label:'龙华机场',event:'沪粤航线与客舱'},{label:'龙华水上机场',event:'浮码头'},{label:'龙华机库',event:'停机坪'},
  {label:'北京路码头',event:'春北线 · 渡江'},{label:'北京路长渡',event:'沪淞线 · 沿江七站'},
  {label:'上海北站',event:'问事处与月台'},{label:'上海南站',event:'南市 · 车站前路'},
  {label:'上海市图书馆',event:'江湾 · 领证查书'},{label:'上海市体育场',event:'江湾 · 田径场'},
  {label:'上海市政府新厦',event:'市府广场'},{label:'吴淞码头',event:'吴淞镇 · 外马路'},
  {label:'湖心亭',event:'九曲桥 · 宛在轩'},{label:'国泰大戏院',event:'法租界 · 霞飞路'},{label:'百乐门',event:'舞厅 · 回马廊'},
  {label:'静安寺',event:'泉井与三圣殿'},{label:'静安寺救火会',event:'愚园路弯道'},
  {label:'静安寺邮局',event:'愚园路一百八十五号'},{label:'上海电车公司车库',event:'赫德路 · 电车棚'},
  {label:'沧洲饭店',event:'礼堂 · 婚宴'},{label:'大都会花园舞厅',event:'戈登路八角厅'},
  {label:'爱俪园',event:'哈同花园'},{label:'静安寺路公墓',event:'旧墓园与礼拜堂'},
  {label:'迈尔西爱路',event:'驾车从霞飞路往北'},{label:'蒲石路南望',event:'兰心大戏院街角'},
  {label:'法国总会',event:'寄衣处 · 二楼舞会'},{label:'法国总会花园',event:'弧形露台与柱廊'},
  {label:'总会南露台',event:'看拱窗与石栏'},{label:'法国总会网球场',event:'场边看球'},
  {label:'华懋公寓',event:'楼上起居室'},{label:'华懋公寓南园',event:'红褐色的十三层楼'},
  {label:'峻岭公寓',event:'电梯厅和信件格'},{label:'峻岭公寓南园',event:'回望五折立面'},
  {label:'茂名公寓',event:'沿街橱窗'},{label:'迈尔西爱路时装店',event:'打版 · 选料 · 缝纫'},
  {label:'霞飞路商店街',event:'从国泰大戏院往北走'},
  {label:'上海文庙',event:'文庙路 · 民众教育馆'},{label:'文庙泮池',event:'石桥、栏杆与池水'},
  {label:'大成门时事阅览室',event:'报架与儿童读物'},{label:'大成殿',event:'祀孔礼器陈列'},
  {label:'尊经阁图书馆',event:'查目录、递索书单'},{label:'魁星阁',event:'八角楼与东园'},
  {label:'上海市立动物园',event:'文庙路二百号'},{label:'动物园水榭',event:'池岸与水禽'},
  {label:'猛兽棚',event:'动物园西侧'},{label:'动物园标本室',event:'蝶翅、鸟卵与羽毛'},
  {label:'蓬莱市场',event:'横街与国货铺'},{label:'蓬莱大戏院',event:'从市场看戏院门面'},
  {label:'顾家宅公园',event:'华龙路入园'},{label:'顾家宅公园花坛',event:'喷泉与玻璃灯塔'},
  {label:'顾家宅公园水禽池',event:'林荫道东面的鹤与天鹅'},{label:'顾家宅公园荷池',event:'假山与曲溪'},
  {label:'环龙纪念碑',event:'椭圆花坛旁'},{label:'法童学校',event:'门厅彩窗 · 楼上自然课'},
  {label:'圣伯多禄堂',event:'穹顶 · 玫瑰窗 · 唱经楼'},{label:'圣尼古拉堂',event:'木屏与烛光'},
  {label:'义品村',event:'马斯南路花园住宅'},
  {label:'福开森路南口',event:'霞飞路转角'},{label:'诺曼底公寓',event:'骑楼 · 门厅 · 三楼住宅'},
  {label:'诺曼底骑楼',event:'沿拱廊步行'},{label:'霞飞路1803号后园',event:'花园住宅 · 从南面看主楼'},
  {label:'骑楼理发店',event:'长镜与理发椅'},{label:'密丹公寓',event:'居尔典路口'},
  {label:'国富门公寓',event:'初建四层'},{label:'地中海式别墅',event:'白墙与拱廊'},
  {label:'怡和纱厂',event:'华盛路口 · 大工场'},{label:'怡和棉栈',event:'棉包与仓栈'},
  {label:'杨树浦水厂',event:'沿江水厂 · 城堡门楼'},{label:'水厂门楼',event:'从杨树浦路进厂'},
  {label:'水厂慢滤池',event:'北场池道'},{label:'水厂快滤池',event:'三组滤池'},
  {label:'水厂沉淀池',event:'池畔散步'},{label:'水厂引擎间',event:'蒸汽机与大飞轮'},
  {label:'水厂江岸',event:'岸边砖塔和取水房'},{label:'杨树浦发电厂',event:'上海电力公司'},
  {label:'电厂锅炉房',event:'高钢窗与烟囱群'},{label:'电厂值班室',event:'看表盘 · 填交班簿'},
  {label:'电厂煤场',event:'输煤栈桥'},{label:'江边电站码头',event:'桥式卸煤机'},
  {label:'上海电力公司江岸',event:'江边厂牌'},{label:'裕丰纱厂',event:'洞庭路口'},
  {label:'裕丰纱厂北厂',event:'路北新厂房'},{label:'裕丰锯齿屋顶',event:'天窗与山墙'},
  {label:'裕丰织布工场',event:'选色纱 · 取布样'}];
 ticket.innerHTML=`<section class="era-ticket" aria-labelledby="journey-title">
  <header><small>时 空 穿 梭</small><button type="button" aria-label="返回车库" data-cancel>✕</button></header>
  <div class="ticket-grid">
   <div class="ticket-vehicle">
    <h2 id="journey-title">上海 <em>1936</em></h2>
    <div class="ticket-illustration">
     <button aria-label="上一辆" data-trip-step="-1">‹</button>
     <img alt="">
     <svg hidden class="saloon-print" viewBox="0 0 340 160" fill="#152d2e" stroke="#deb981" stroke-width="2.5" aria-label="老式轿车">
      <path d="M17 126V89l24-18 52-8 40-42q39-10 101 1l27 40 43 27 8 42H17Z"/>
      <path d="m103 64 35-34h30v34Zm73 0V30h51l20 34Zm0 3v53M20 95l8-21 8 21M67 83h30M12 135h310"/>
      <circle cx="65" cy="118" r="30"/><circle cx="65" cy="118" r="13"/><circle cx="261" cy="118" r="30"/><circle cx="261" cy="118" r="13"/>
     </svg>
     <button aria-label="下一辆" data-trip-step="1">›</button>
    </div>
    <label><span>选择座驾或飞行装甲</span><output></output></label>
    <select aria-label="选择座驾">${options.map(c=>'<option value="'+c.id+'">'+c.brand+' · '+c.full+'</option>').join('')}</select>
   </div>
   <div class="ticket-route">
    <strong>从哪里出发</strong>
    <div class="ticket-list">${starts.map((v,i)=>'<button type="button" data-stop="'+i+'" aria-pressed="'+(i===0)+'"><span>'+v.label+'</span><small>'+v.event+'</small></button>').join('')}</div>
    <button type="button" class="era-gold" data-depart>驶入 1936 年上海　→</button>
   </div>
  </div>
 </section>`;
 const select=ticket.querySelector('select'),img=ticket.querySelector('img'),drawing=ticket.querySelector('.saloon-print');
 let from=starts[0].label;
 const highlight=flightPicks(select,fleet,update);
 function update(){
  highlight(select.value);
  img.hidden=select.value==='period';drawing.toggleAttribute('hidden',!img.hidden);
  if(!img.hidden){
   img.alt=options[select.selectedIndex].full;
   img.src=vehicleAsset(select.value,'card');
  }
  ticket.querySelector('[data-depart]').textContent=options[select.selectedIndex].armor?'穿戴装甲进入 1936 年　→':'驶入 1936 年上海　→';
  ticket.querySelector('output').textContent=String(select.selectedIndex+1).padStart(2,'0')+' / '+options.length;
 }
 select.value=current.id;update();
 return new Promise(resolve=>{
  const listeners=new AbortController(),opts={signal:listeners.signal};
  function finish(choice=null){listeners.abort();resolve(choice);}
  ticket.addEventListener('cancel',()=>finish(),opts);
  select.addEventListener('change',update,opts);
  ticket.addEventListener('click',e=>{
   e.stopPropagation();
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.tripStep){
    select.selectedIndex=(select.selectedIndex+Number(b.dataset.tripStep)+options.length)%options.length;update();
   }else if(b.hasAttribute('data-stop')){
    from=starts[Number(b.dataset.stop)].label;
    for(const t of ticket.querySelectorAll('[data-stop]'))t.setAttribute('aria-pressed',String(t===b));
   }else if(b.hasAttribute('data-depart')){
    finish({from,vehicle:fleet.find(c=>c.id===select.value)||current,modern:select.value!=='period'});
   }else finish();
  },opts);
  ticket.querySelector('[data-depart]').focus({preventScroll:true});
 });
}
