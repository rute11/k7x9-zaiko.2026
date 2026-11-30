'use strict';
const CATS=['豆菓子','蓋','包材','試食'];
const S={items:[],lots:[],screen:'list',cat:'豆菓子',q:'',size:'',rows:[{}],ship:{},msg:null};
const $=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let DB;
const open=()=>new Promise((ok,ng)=>{const r=indexedDB.open('zaiko',1);r.onupgradeneeded=()=>{for(const s of['items','lots','history'])r.result.createObjectStore(s,{keyPath:'id',autoIncrement:true})};r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});
const getAll=s=>new Promise((ok,ng)=>{const r=DB.transaction(s).objectStore(s).getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});
const save=ops=>new Promise((ok,ng)=>{const t=DB.transaction([...new Set(ops.map(o=>o[0]))],'readwrite');for(const[s,k,v]of ops){const st=t.objectStore(s);k==='del'?st.delete(v):st.put(v)}t.oncomplete=ok;t.onerror=t.onabort=()=>ng(t.error)});
const load=async()=>{S.items=(await getAll('items')).filter(i=>!i.deleted);S.lots=await getAll('lots')};
const stock=i=>S.lots.filter(l=>l.itemId===i.id).reduce((a,l)=>a+l.qty,0);
const low=i=>i.threshold>0&&stock(i)<i.threshold;
const byName=(a,b)=>a.name.localeCompare(b.name,'ja');
const lotsOf=i=>S.lots.filter(l=>l.itemId===i.id&&l.qty>0).sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'));
const hist=(type,it,qty,memo)=>['history','put',{ts:new Date().toISOString(),type,itemId:it.id,name:it.name,cat:it.cat,qty,memo:memo||''}];
const msg=(type,text)=>{S.msg={type,text};render()};
const go=s=>{S.screen=s;S.msg=null;render()};
const opts=sel=>'<option value="">商品を選んでください</option>'+CATS.map(c=>`<optgroup label="${c}">${S.items.filter(i=>i.cat===c).sort(byName).map(i=>`<option value="${i.id}" ${i.id===sel?'selected':''}>${e(i.name)}${i.size?'('+e(i.size)+')':''}</option>`).join('')}</optgroup>`).join('');

const views={
list(){
 const sizes=[...new Set(S.items.filter(i=>i.cat==='包材'&&i.size).map(i=>i.size))].sort();
 return`<div class="tabs">${CATS.map(c=>`<button class="tab ${c===S.cat?'on':''}" data-act="cat" data-v="${c}">${c}</button>`).join('')}</div>
 <input id="q" type="search" placeholder="商品名で探す" value="${e(S.q)}">
 ${S.cat==='包材'?`<select id="size" style="margin-top:6px"><option value="">すべてのサイズ</option>${sizes.map(s=>`<option ${s===S.size?'selected':''}>${e(s)}</option>`).join('')}</select>`:''}
 <div id="rows"></div>`},
in(){return`<h2>入庫する</h2>${S.rows.map((r,n)=>{const it=S.items.find(i=>i.id===r.itemId);return`<div class="card" data-n="${n}">
 <label>商品<select data-f="itemId">${opts(r.itemId)}</select></label>
 <label>数量(個)<input data-f="qty" type="number" inputmode="numeric" min="1" value="${e(r.qty)}"></label>
 ${it&&it.cat==='豆菓子'?`<label>賞味期限<input data-f="expiry" type="date" value="${e(r.expiry)}"></label>`:''}
 ${S.rows.length>1?`<button data-act="rmrow" data-v="${n}">この行を消す</button>`:''}</div>`}).join('')}
 <button data-act="addrow">品目を追加する</button><button class="primary" data-act="doIn">入庫する</button>`},
out(){const s=S.ship,it=S.items.find(i=>i.id===s.itemId);return`<h2>出庫する</h2><div class="card">
 <label>商品<select data-s="itemId">${opts(s.itemId)}</select></label>
 <label>数量(個)<input data-s="qty" type="number" inputmode="numeric" min="1" value="${e(s.qty)}"></label>
 ${it&&it.cat==='豆菓子'?`<label>どのロットから出すか<select data-s="lot"><option value="">賞味期限が近いものから自動で出す</option>${lotsOf(it).map(l=>`<option value="${l.id}" ${String(l.id)===s.lot?'selected':''}>期限 ${e(l.expiry)}(${l.qty}個)</option>`).join('')}</select></label>`:''}
 ${it?`<p>現在の在庫: <b>${stock(it)}個</b></p>`:''}</div><button class="primary" data-act="doOut">出庫する</button>`},
order(){const L=S.items.filter(low).sort((a,b)=>CATS.indexOf(a.cat)-CATS.indexOf(b.cat)||byName(a,b));
 return`<h2>発注が必要な一覧</h2>${L.length?L.map(i=>`<div class="row low"><div><b>${e(i.name)}</b> ${e(i.size)} <span class="badge">⚠ 少ない</span><br>${i.cat}</div><div style="text-align:right">現在 ${stock(i)}個 / 基準 ${i.threshold}個<br><b style="color:var(--warn);font-size:24px">不足 ${i.threshold-stock(i)}個</b></div></div>`).join(''):'<div class="msg ok">✔ 少ない商品はありません。</div>'}`},
manage(){return`<h2>商品の管理</h2><button class="primary" data-act="edit" data-v="">商品を追加する</button>${CATS.map(c=>`<h3>${c}</h3>${S.items.filter(i=>i.cat===c).sort(byName).map(i=>`<div class="row"><div><b>${e(i.name)}</b> ${e(i.size)}<br>基準数: ${i.threshold>0?i.threshold+'個':'未設定'}</div><button data-act="edit" data-v="${i.id}">変更する</button></div>`).join('')||'<p>まだありません。</p>'}`).join('')}`}
};
function rowsHtml(){
 const q=S.q.trim();
 return S.items.filter(i=>i.cat===S.cat&&(!q||i.name.includes(q))&&(!S.size||i.size===S.size)).sort(byName).map(i=>{
  const n=stock(i),l=low(i),tag=l?'<span class="badge">⚠ 少ない</span>':'';
  const head=`<div><b>${e(i.name)}</b> ${e(i.size)}${tag}</div><div class="num">${n}<small>個</small></div>`;
  return i.cat==='豆菓子'?`<details class="${l?'low':''}"><summary class="row ${l?'low':''}" style="margin:0">${head}</summary>${lotsOf(i).map(x=>`<div class="lot"><span>賞味期限 ${e(x.expiry)}</span><b>${x.qty}個</b></div>`).join('')||'<div class="lot">在庫なし</div>'}</details>`:`<div class="row ${l?'low':''}">${head}</div>`}).join('')||'<p>該当する商品がありません。</p>';
}
function render(){
 const cnt=S.items.filter(low).length;
 $('#nav').innerHTML=[['list','在庫を見る'],['in','入庫する'],['out','出庫する'],['order','発注が必要な一覧'+(cnt?`<span class="cnt">${cnt}</span>`:'')],['manage','商品の管理']].map(([k,t])=>`<button class="${k===S.screen?'on':''}" data-act="go" data-v="${k}">${t}</button>`).join('');
 $('#main').innerHTML=(S.msg?`<div class="msg ${S.msg.type}" role="alert">${S.msg.type==='ok'?'✔ ':'⚠ '}${e(S.msg.text)}</div>`:'')+views[S.screen]();
 if(S.screen==='list')$('#rows').innerHTML=rowsHtml();
}
async function doIn(){
 const lots=S.lots.map(l=>({...l})),touched=new Set(),ops=[];
 for(const[n,r]of S.rows.entries()){
  const it=S.items.find(i=>i.id===r.itemId),q=Number(r.qty),at=S.rows.length>1?`${n+1}行目: `:'';
  if(!it)return msg('err',at+'商品を選んでください。');
  if(!Number.isInteger(q)||q<1)return msg('err',at+'数量は1以上の整数で入力してください。');
  const ex=it.cat==='豆菓子'?(r.expiry||''):'';
  if(it.cat==='豆菓子'&&!ex)return msg('err',at+'賞味期限を入力してください。');
  let l=lots.find(x=>x.itemId===it.id&&(x.expiry||'')===ex);
  if(l)l.qty+=q;else{l={itemId:it.id,expiry:ex,qty:q};lots.push(l)}
  touched.add(l);ops.push(hist('in',it,q,ex?'賞味期限 '+ex:''));
 }
 for(const l of touched)ops.push(['lots','put',l]);
 await save(ops);await load();S.rows=[{}];msg('ok',`${ops.length-touched.size}件を入庫しました。`);
}
async function doOut(){
 const s=S.ship,it=S.items.find(i=>i.id===s.itemId),q=Number(s.qty);
 if(!it)return msg('err','商品を選んでください。');
 if(!Number.isInteger(q)||q<1)return msg('err','数量は1以上の整数で入力してください。');
 const all=lotsOf(it),total=all.reduce((a,l)=>a+l.qty,0),pick=s.lot?all.find(l=>l.id===+s.lot):null;
 if(pick&&q>pick.qty)return msg('err',`このロットの在庫は${pick.qty}個です。数量を${pick.qty}個以下にするか、別のロットを選んでください。`);
 if(!pick&&q>total)return msg('err',`${it.name}の在庫は${total}個です。数量を${total}個以下にしてください。`);
 let left=q;const ops=[],memo=[];
 for(const l of pick?[pick]:all){const t=Math.min(l.qty,left);left-=t;if(l.expiry)memo.push(`${l.expiry}×${t}`);ops.push(l.qty-t?['lots','put',{...l,qty:l.qty-t}]:['lots','del',l.id]);if(!left)break}
 ops.push(hist('out',it,q,memo.join(' ')));
 await save(ops);await load();S.ship={itemId:it.id};
 msg('ok',`${it.name}を${q}個出庫しました。残りは${stock(it)}個です。`);
}
function edit(id){
 const it=S.items.find(i=>i.id===id)||{cat:S.cat,name:'',size:'',threshold:''};S.editing=it;
 const sizes=[...new Set(S.items.map(i=>i.size).filter(Boolean))];
 $('#dlg').innerHTML=`<h2>${it.id?'商品を変更する':'商品を追加する'}</h2><div id="dmsg"></div>
 <label>商品名<input id="f-name" value="${e(it.name)}"></label>
 <label>区分<select id="f-cat">${CATS.map(c=>`<option ${c===it.cat?'selected':''}>${c}</option>`).join('')}</select></label>
 <label>サイズ区分(包材のみ。自由に入力できます)<input id="f-size" list="sz" value="${e(it.size)}"><datalist id="sz">${sizes.map(s=>`<option value="${e(s)}">`).join('')}</datalist></label>
 <label>基準数(この数を下回ると「少ない」になります)<input id="f-th" type="number" inputmode="numeric" min="0" value="${e(it.threshold)}"></label>
 <button class="primary" data-act="saveItem">保存する</button><button data-act="closeDlg">やめる</button>
 ${it.id?'<button class="danger" data-act="delItem">この商品を削除する</button>':''}`;
 $('#dlg').showModal();
}
async function saveItem(){
 const name=$('#f-name').value.trim(),cat=$('#f-cat').value,th=$('#f-th').value===''?0:Number($('#f-th').value);
 const err=t=>$('#dmsg').innerHTML=`<div class="msg err">⚠ ${t}</div>`;
 if(!name)return err('商品名を入力してください。');
 if(!Number.isInteger(th)||th<0)return err('基準数は0以上の整数で入力してください。');
 const it={...S.editing,name,cat,size:cat==='包材'?$('#f-size').value.trim():'',threshold:th};
 await save([['items','put',it]]);await load();$('#dlg').close();msg('ok',`${name}を保存しました。`);
}
async function delItem(){
 const it=S.editing;if(!confirm(`「${it.name}」を削除します。よろしいですか?\n在庫数は消えますが、過去の履歴は残ります。`))return;
 await save([['items','put',{...it,deleted:true}],...S.lots.filter(l=>l.itemId===it.id).map(l=>['lots','del',l.id])]);
 await load();$('#dlg').close();msg('ok',`${it.name}を削除しました。`);
}
const acts={
 go:v=>go(v),cat:v=>{S.cat=v;S.size='';render()},addrow:()=>{S.rows.push({});render()},rmrow:v=>{S.rows.splice(+v,1);render()},
 doIn,doOut,edit:v=>edit(+v),saveItem,delItem,closeDlg:()=>$('#dlg').close()
};
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-act]');if(b)Promise.resolve(acts[b.dataset.act](b.dataset.v)).catch(x=>msg('err','保存に失敗しました。ページを開き直してもう一度操作してください。'));});
document.addEventListener('input',ev=>{
 const t=ev.target;
 if(t.id==='q'){S.q=t.value;$('#rows').innerHTML=rowsHtml();return}
 if(t.id==='size'){S.size=t.value;$('#rows').innerHTML=rowsHtml();return}
 const card=t.closest('[data-n]');
 if(card&&t.dataset.f){const v=t.dataset.f==='itemId'?(t.value?+t.value:undefined):t.value;S.rows[+card.dataset.n][t.dataset.f]=v;if(t.dataset.f==='itemId'&&ev.type==='change')render()}
 else if(t.dataset.s){const k=t.dataset.s;S.ship[k]=k==='itemId'?(t.value?+t.value:undefined):t.value;if(k==='itemId'){S.ship.lot='';if(ev.type==='change')render()}}
});
document.addEventListener('change',ev=>{const t=ev.target;if(t.tagName==='SELECT'&&(t.dataset.f==='itemId'||t.dataset.s==='itemId'||t.dataset.s==='lot')){
 const card=t.closest('[data-n]');
 if(card)S.rows[+card.dataset.n].itemId=t.value?+t.value:undefined;else{S.ship[t.dataset.s]=t.dataset.s==='itemId'?(t.value?+t.value:undefined):t.value;if(t.dataset.s==='itemId')S.ship.lot=''}
 if(t.dataset.s!=='lot')render()}});
(async()=>{
 DB=await open();await load();render();
 navigator.storage?.persist?.();
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
})();
