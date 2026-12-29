window.siteBuild=true;

const $=q=>document.querySelector(q),app=$('#app'),modal=$('#modal'),E=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tags=['数值或事实错误','推理有误','引用不支持','结论过度推断','遗漏条件','答非所问','表述不清','其他']
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3400)}
let docs=[],tickets=[],votes={},papers=[],versions=[],idx=0,pid=0,range=null,scope,started,timer,db,page=0,url='',version='',base='',mode=0,revision=0,busy=false
const open=indexedDB.open('trace-library-'+location.pathname.replace(/[^/]*$/,'')+'research-feedback',1)
open.onupgradeneeded=()=>open.result.createObjectStore('local')
open.onerror=()=>app.textContent='浏览器未允许本地存储，请用普通窗口打开。'

let refNo=0
function initLibrary(){
let tx=db.transaction('local','readwrite'),st=tx.objectStore('local'),flag=st.get('qasper-import-1'),initial=false
flag.onsuccess=()=>{if(flag.result)return;initial=true
let old=st.get('records');old.onsuccess=()=>{
let files=corpus.map((p,i)=>{let key=crypto.randomUUID(),f=new Blob([p.title+' — https://arxiv.org/abs/'+p.id],{type:'text/plain'});return {key,f,p}})
if(old.result){st.put(true,'qasper-import-1');return}
for(let {key,f,p} of files){papers.push({key,name:p.title,pdf:false,arxiv:p.id,questions:p.questions});st.put(f,key)}
revision=(old.result?.revision||0)+1;st.put(snapshot(),'records');st.put(true,'qasper-import-1')
}}
tx.onabort=()=>app.textContent='初始化失败，原记录未更改。请检查浏览器存储空间后重新打开。'
tx.oncomplete=async()=>{let data=await load('records');if(data)apply(data);if(initial)pid=0;else if(!docs.length)pid=Math.max(0,papers.findLastIndex(p=>!p.questions));go(startPage())}
}
function reference(){
let p=papers[pid],qs=p?.questions
if(!qs?.length)return ''
if(!qs[refNo])refNo=0
let x=qs[refNo]
return `<section id="refcard"><div class="stat"><b>参考问答　${refNo+1} / ${qs.length}</b><small>QASPER · 人工标注</small></div><p><select class="wide" aria-label="参考问题" onchange="refNo=this.selectedIndex;refreshRef()">${qs.map((z,i)=>`<option ${i===refNo?'selected':''}>${i+1} · ${E(z.zh)}</option>`).join('')}</select></p><h3>${E(x.q)}</h3><article>${E(x.a)}</article><small>来自数据集的参考答案，不计入模型评测。</small><details><summary>核对原始证据与出处</summary><p class="pre">${E(x.evidence)}</p><a target="_blank" rel="noreferrer" href="https://arxiv.org/abs/${encodeURIComponent(p.arxiv)}">arXiv · ${E(p.arxiv)}</a>　<a target="_blank" rel="noreferrer" href="https://huggingface.co/datasets/allenai/qasper">QASPER v0.3</a><p><small>训练集 · 问题编号 ${E(x.id)}</small></p></details><hr><div class="row"><button class="go" onclick="useQuestion()">用此题录入 AI 回答</button><button onclick="openRef()">标记参考答案</button><button onclick="refNo=(refNo+1)%papers[pid].questions.length;refreshRef()">下一题 →</button></div></section>`}
function refreshRef(){let el=$('#refcard');el.outerHTML=reference()}
function useQuestion(){let x=papers[pid].questions[refNo];custom();$('#q').value=x.q;$('#src').value=x.evidence;$('#a').focus()}
function records(){pop('文献与问答记录','<input id="find" placeholder="搜索论文、问题、版本或答案" oninput="searchRecords()"><div id="matches"></div>');searchRecords()}
function searchRecords(){let q=val('find').toLowerCase(),items=[]
papers.forEach((p,i)=>{if(p.external)return;if(!q||p.name.toLowerCase().includes(q))items.push([i,-1,0,'文献',p.name])
if(q)p.questions?.forEach((x,j)=>{if([x.zh,x.q,x.a].join(' ').toLowerCase().includes(q))items.push([i,-1,j,'参考问答',x.zh])})})
docs.forEach((d,j)=>{if(privateImport(j))return;if(!q||[d.ver,d.q,d.a].join(' ').toLowerCase().includes(q))items.unshift([d.pid,j,0,d.ver,d.q])})
$('#matches').innerHTML='<small>'+items.length+' 条匹配</small>'+items.map(([i,j,k,type,title])=>`<button class="ticket" onclick="pid=${i};idx=${j};refNo=${k};modal.close();read();scrollTo(0,0)"><b>${E(type)}</b>　${E(title.slice(0,100))}</button>`).join('')}

open.onsuccess=()=>{db=open.result;initLibrary()}
function apply(x){({docs,tickets,votes,papers,versions,revision}=x);tickets.forEach(t=>t.uid??=crypto.randomUUID());pid=papers.length-1;idx=Math.max(0,docs.length-1);if(docs.length)pid=docs[idx].pid;version=versions.at(-1)||'';base=docs[idx]?.ver||''}
function load(k){return new Promise((res,rej)=>{let r=db.transaction('local').objectStore('local').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function snapshot(){return {docs,tickets,votes,papers,versions,revision}}
function save(files=[]){return new Promise((resolve,reject)=>{let tx=db.transaction('local','readwrite'),st=tx.objectStore('local'),r=st.get('records')
r.onsuccess=()=>{if((r.result?.revision||0)!==revision)return tx.abort();revision++;files.forEach(([key,f])=>st.put(f,key));st.put(snapshot(),'records')}
tx.oncomplete=()=>{if($('#status'))$('#status').textContent='✓ 已保存在本机';resolve()}
tx.onabort=()=>{alert('未保存。可能是存储空间不足或其他窗口已更新，请刷新后重试。');location.reload();reject(tx.error)}
})}
const entries=['index.html','team.html','confirm.html','metrics.html'],tabs=['错误标记','反馈管理','反馈记录','改进验证'],local=location.protocol==='file:'&&!window.siteBuild
function startPage(){return local?Math.max(0,['#mark','#team','#confirm','#metrics'].indexOf(location.hash)):Math.max(0,entries.findIndex(x=>location.pathname.endsWith('/'+x)))}
function go(i){
 if(i!==startPage()){if(local){location.hash=['mark','team','confirm','metrics'][i];return}location.href=entries[i];return}
 page=i;range=null;if(url)URL.revokeObjectURL(url);url=''
 const product=i===1||i===3
 $('header').className=product?'product':''
 $('header').innerHTML='<div class="brand"><strong><i>∿</i>　循证</strong><span class="navmark">'+(product?'质量管理后台':'科研问答反馈')+'</span></div><nav>'+(product?[1,3]:[0,2]).map(j=>'<button class="'+(i===j?'on':'')+'" onclick="go('+j+')">'+tabs[j]+'</button>').join('')+'</nav><button class="quiet" onclick="storagePanel()">数据管理</button>'
 document.title=tabs[i]+' · 循证'+(product?'质量管理后台':'')
 if(product){filterBy=sessionStorage.getItem('trace.filter')||'';sessionStorage.removeItem('trace.filter');kind=sessionStorage.getItem('trace.kind')||(docs[tickets[0]?.idx]?.qid?'ref':'ai');if(tickets.length&&!tickets.some(t=>!!docs[t.idx]?.qid===(kind==='ref')))kind=docs[tickets[0].idx]?.qid?'ref':'ai';if(i===1){selectedId=Number(sessionStorage.getItem('trace.focus'))||null;sessionStorage.removeItem('trace.focus');team()}else metrics()}
 else if(i===2)inbox()
 else{if(!docs[idx]&&papers[pid])idx=docs.findLastIndex(x=>x.pid===pid);read()}
 scrollTo(0,0)
}
addEventListener('hashchange',()=>{if(local&&db)go(startPage())})
function storagePanel(){pop('数据管理','<p>当前为本机工作区。不同设备不会自动同步，跨设备只传单条反馈文件。文件含问题、回答和评审记录，请勿公开。</p><div class="row"><button onclick="backup()">导出完整备份</button><button onclick="document.getElementById(\'restore\').click()">恢复备份</button></div>')}
function incoming(){return '<button onclick="document.getElementById(\'packet\').click()">导入单条记录</button>'}
function inbox(){
 let mine=tickets.filter(t=>!t.remote),pending=mine.filter(t=>stage(t)==='待用户确认')
 app.innerHTML=`<div class="stat"><h1>反馈记录</h1>${incoming()}</div><aside><b>${pending.length} 条待确认</b>　已提交 ${mine.length} 条 · 已解决 ${mine.filter(t=>stage(t)==='已解决').length} 条<br><small>复测通过后，对照原回答和修正结果再确认。跨设备请导入团队发回的单条记录。</small></aside>`
 if(!mine.length)app.innerHTML+='<section>还没有提交反馈。<p><button class="go" onclick="go(0)">去标记错误</button></p></section>'
 for(let t of [...pending,...mine.filter(x=>!pending.includes(x))]){
 let r=last(t),d=docs[t.idx]
 app.innerHTML+=`<section><details ${pending.includes(t)||mine.length===1?'open':''}><summary>#${Number(t.id)}　${stage(t)}　·　${E(d.q.slice(0,75))}</summary><p class="pre">${E(d.q)}</p><small>原回答 · ${E(d.ver)}</small><article>${original(t,d)}</article><p class="pre">${E(t.note)}</p>${r?.pass?'<b>改进措施</b>　'+E(r.action):''}${myFeedback(t)}<button onclick="packet(${Number(t.id)})">导出单条记录</button></details></section>`
 }}
function packet(id){
 let t=tickets.find(x=>x.id===id),d=docs[t.idx],p=papers[d.pid]
 if(!confirm('将导出当前问题、原回答、标记、补充证据和处理记录。请仅交给相关人员。不会附带 PDF 或其他反馈。'))return
 let data={format:'trace-1',name:p.name,q:d.q,a:d.a,source:d.ver,ref:!!d.qid,record:t}
 let a=document.createElement('a');a.download='trace-'+id+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function importRecord(file){
 $('#packet').value='';if(!file)return
 try{
 let data=JSON.parse(await file.text()),t=data.record
 if(data.format!=='trace-1'||!/^[-a-f0-9]{36}$/.test(t.uid)||![data.name,data.q,data.a,t.text,...t.tags].every(x=>typeof x==='string')||!Array.isArray(t.tags)||!Array.isArray(t.rounds||[])||!Array.isArray(t.checks||[])||![undefined,'成立','不成立','待专业复核'].includes(t.review))throw Error()
 let old=tickets.find(x=>x.uid===t.uid)
 if(old){
 if(docs[old.idx].a!==data.a||docs[old.idx].q!==data.q)throw Error()
 if(page===2&&!old.remote){
 if((old.rounds?.length||0)>(t.rounds?.length||0)||(last(old)?.user!=null&&(old.rounds?.length===t.rounds?.length)))return alert('本机已有更新结果。')
 if(!confirm('用团队返回的记录更新这条反馈？'))return
 for(let k of ['review','basis','rounds'])old[k]=t[k]
 }else if(page===1&&old.remote&&last(old)?.pass&&last(old).user==null&&last(t)?.answer===last(old).answer&&old.rounds.length===t.rounds.length&&typeof last(t).user==='boolean'){
 let {user,reply,userAt}=last(t);Object.assign(last(old),{user,reply,userAt})
 }else return alert('没有可更新的处理结果。')
 }else{
 if(page!==1||t.review||t.rounds?.length)return alert('请在团队页导入新反馈。确认结果必须匹配本机已提交的记录。')
 let i=papers.findIndex(p=>p.name===data.name),files=[]
 if(i<0){i=papers.length;let key=crypto.randomUUID();papers.push({name:data.name,key,pdf:false,external:true});files.push([key,new Blob(['仅收到反馈，未附带论文原件。请向提交人核实证据。'],{type:'text/plain'})])}
 let j=docs.length;docs.push({external:true,pid:i,q:data.q,a:data.a,ver:data.source,ref:data.name,src:'',tests:[],qid:data.ref?t.uid:undefined})
 tickets.unshift({...t,remote:true,id:101+tickets.length,idx:j,created:Date.now(),checks:[],rounds:[]});sessionStorage.setItem('trace.kind',data.ref?'ref':'ai');await save(files);go(1);return
 }
 await save();go(page)
 }catch{alert('无法导入，请使用完整的单条反馈 JSON 文件。')}
}

async function backup(){if(!papers.length)return toast('暂无文献');let handle;if(window.showSaveFilePicker)try{handle=await showSaveFilePicker({suggestedName:'Trace-'+Date.now()+'.json'})}catch(e){if(e.name==='AbortError')return}let blobs=[];for(let x of papers){let f=await load(x.key);blobs.push(await new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)}))}
let blob=new Blob([JSON.stringify({data:snapshot(),blobs})],{type:'application/json'});if(handle)try{let w=await handle.createWritable();await w.write(blob);await w.close();return toast('备份已保存')}catch{}let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='循证-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function restoreFile(f){if(!f)return;$('#restore').value='';if(docs.length||papers.some(p=>!p.questions))return alert('为避免覆盖已有资料，请在仅含初始参考资料的新浏览器配置中恢复。')
try{let {data,blobs}=JSON.parse(await f.text());if(!Array.isArray(data.papers)||!data.papers.length||data.papers.length!==blobs.length||!Array.isArray(data.docs)||!Array.isArray(data.tickets)||!Array.isArray(data.versions))throw Error()
let files=blobs.map((b,i)=>{let p=data.papers[i];p.key=crypto.randomUUID();let bytes=Uint8Array.from(atob(b.split(',')[1]),c=>c.charCodeAt(0));return [p.key,new Blob([bytes],{type:p.pdf?'application/pdf':'text/plain'})]})
data.revision=revision;apply(data);await save(files);go(page)}catch{alert('无法读取备份，请使用本工具导出的原始文件。')}}
async function upload(fs){let files=[...fs];$('#file').value='';if(busy||!files.length)return;busy=true;try{let batch=[]
for(let f of files){let pdf=/\.pdf$/i.test(f.name);if(!f.size||(!pdf&&!/\.(md|txt)$/i.test(f.name))||(pdf&&!(await f.slice(0,5).text()).startsWith('%PDF-'))){alert('无法读取 '+f.name+'，请选择有效的 PDF、TXT 或 Markdown 文件。');continue}
let key=crypto.randomUUID();papers.push({name:f.name,key,pdf});batch.push([key,new Blob([f],{type:pdf?'application/pdf':'text/plain'})])}
if(batch.length){pid=papers.length-1;idx=-1;await save(batch);go(0);toast('已保存 '+batch.length+' 份文献')}}finally{busy=false}}
function selectPaper(i){refNo=0;pid=i;idx=docs.findLastIndex(x=>x.pid===pid);go(0)}
function evidence(d){return '<section class="paper"><b>文献原文</b><p>'+E(papers[d.pid].name)+'</p><div id="source"></div><article class="pre">'+E(d.src)+'</article></section>'}
async function preview(id){let node=$('#source');if(!node)return;let p=papers[id],f=await load(p.key);if(!node.isConnected||!f)return;if(p.arxiv){node.innerHTML='<a target="_blank" rel="noreferrer" href="https://arxiv.org/pdf/'+encodeURIComponent(p.arxiv)+'">查看论文 PDF ↗</a><p>公开版保留论文链接，请上传原件后使用本地检索。</p>';return}if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);node.innerHTML='<a target="_blank" rel="noopener" href="'+url+'">打开原件 ↗</a>　<a download="'+E(p.name)+'" href="'+url+'">下载</a><hr>'+(p.pdf?'<iframe title="PDF 原文" src="'+url+'"></iframe>':'<div class="pre">'+E(await f.text())+'</div>')}
function privateImport(i){return !!docs[i]?.external||tickets.some(t=>t.remote&&t.idx===i)}
function read(){range=null;if(papers[pid]?.external)pid=papers.findIndex(x=>!x.external);if(privateImport(idx))idx=docs.findLastIndex((x,i)=>x.pid===pid&&!privateImport(i));let d=docs[idx],p=papers[pid]
app.innerHTML=`<div class="upload stat" ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="event.preventDefault();this.classList.remove('over');upload(event.dataTransfer.files)"><div><h2>上传文献</h2>拖入 PDF、TXT 或 Markdown，保留原件供核对。<br><small>已保存 ${papers.filter(p=>!p.external).length} 份文献 · ${papers.reduce((n,x)=>n+(x.questions?.length||0),0)} 组参考问答 · ${docs.filter((d,i)=>!d.qid&&!privateImport(i)).length} 组 AI 问答</small></div><button class="go" onclick="document.getElementById('file').click()">＋ 上传文献</button></div>`
if(!p){app.innerHTML+='<section><h3>从一份文献开始</h3>上传文献后，粘贴已有 AI 问答。对照原文标记错误，再用同一道问题的新回答验证改进。<p><small>文献不会发送给模型或第三方。数据为空时不计算质量指标。</small></p></section>';return}
app.innerHTML+=`<div class="row"><select aria-label="文献库" style="max-width:100%;flex:1" onchange="selectPaper(Number(this.value))">${papers.map((x,i)=>x.external?"":`<option value="${i}" ${pid===i?'selected':''}>${i+1} · ${E(x.name)}</option>`).join('')}</select><button onclick="records()">记录与搜索</button><button onclick="custom()">＋ 添加问答</button></div><p></p>`
if(!d&&p.questions?.length){app.innerHTML+='<div class="grid"><div>'+reference()+'</div>'+evidence({pid,src:''})+'</div>';preview(pid);return}
if(!d){app.innerHTML+='<div class="grid"><section><h2>添加已有 AI 问答</h2><p>粘贴已有问答，标记疑点并跟踪修正结果。</p><button class="go" onclick="custom()">粘贴问答</button></section>'+evidence({pid,src:''})+'</div>';preview(pid);return}
app.innerHTML+=`<select aria-label="已有问答" class="wide" onchange="idx=Number(this.value);read()">${docs.map((x,i)=>x.pid===pid&&!privateImport(i)?`<option value="${i}" ${idx===i?'selected':''}>Q${i+1} · ${E(x.ver)} · ${x.qid?'参考问答':'用户反馈'} · ${E(x.q.slice(0,65))}</option>`:'').join('')}</select>
<p></p>${p.questions?.length?'<details><summary>查看本篇参考问答（'+p.questions.length+'）</summary>'+reference()+'</details>':''}<h1>${E(d.q)}</h1><div class="grid"><div><section><div class="stat"><b>${d.qid?'人工参考答案':'✦　已有 AI 回答'}</b><small>${E(d.ver)} · 不生成新回答</small></div><div id="answer" class="pre" tabindex="0">${E(d.a)}</div><small id="hint">拖动或长按选择任意文字，再点下方按钮。</small><div class="row"><button class="go" id="pick" onpointerdown="event.preventDefault()" onclick="feedback('划选')" disabled>反馈选中内容</button><button onclick="feedback('整条')">整条有问题</button><button onclick="feedback('引用')">引用有误</button><button class="${votes[idx]?'on':''}" onclick="votes[idx]=!votes[idx];save();read()">${votes[idx]?'✓ 已标记有帮助':'有帮助'}</button></div><details><summary>不方便划选？输入要定位的原文</summary><input id="search" placeholder="粘贴回答中的文字"><button onclick="locate()">查找下一处</button><p id="found"></p></details></section></div><div>${evidence(d)}</div></div>`;preview(pid)}
function setRange(a,b){range={a,b};$('#pick').disabled=false;$('#hint').textContent='已选 '+(b-a)+' 个字符 · '+docs[idx].a.slice(a,Math.min(b,a+45))}
document.addEventListener('selectionchange',()=>{let el=$('#answer'),s=getSelection();if(!el||modal.open||!s.rangeCount||s.isCollapsed||!el.contains(s.anchorNode)||!el.contains(s.focusNode))return;let r=s.getRangeAt(0);if(r.toString().trim())setRange(r.startOffset,r.endOffset)})
function locate(){let a=docs[idx].a,q=$('#search').value;if(!q.trim())return;let i=a.indexOf(q,range?.b||0);if(i<0)i=a.indexOf(q);if(i<0){range=null;$('#pick').disabled=true;$('#hint').textContent='未找到';$('#found').textContent='请检查原文';return}setRange(i,i+q.length);$('#found').textContent='第 '+(i+1)+' 个字符起 · '+a.slice(Math.max(0,i-12),i+q.length+12)}
function pop(title,html){modal.innerHTML='<div class="stat"><b>'+title+'</b><button aria-label="关闭" onclick="modal.close()">✕</button></div>'+html;modal.showModal();modal.scrollTop=0}
function val(id){return $('#'+id).value.trim()}
function custom(){pop('添加问答',`<form onsubmit="event.preventDefault();add()"><p>${E(papers[pid].name)}</p><label>来源（可选）<input id="ver" placeholder="如 ChatGPT 或其他问答工具"></label><label>问题<input required id="q"></label><label>原回答<textarea required rows="4" id="a"></textarea></label><label>页码、引用或原文片段（可选）<textarea id="src"></textarea></label><button class="go wide">保存问答</button></form>`)}
async function add(){if(!val('q')||!val('a'))return alert('请填写完整');base=val('ver')||'已有问答';mode=0;idx=docs.length;docs.push({pid,q:val('q'),a:val('a'),src:val('src'),ref:papers[pid].name,ver:base,audit:!!mode,tests:[]});modal.close();await save();read()}
function feedback(s){let d=docs[idx];scope=s;let text=s==='划选'?d.a.slice(range.a,range.b):s==='引用'?d.ref||'回答缺少引用':d.a;started=Date.now()
pop('反馈 · '+s,`<article id="fragment">${E(text)}</article><form onsubmit="event.preventDefault();send()"><b>哪里有问题？</b>　<small>可多选，也可以只填说明</small><div class="row">${[...tags,...(s==='引用'?['文献不存在','引用位置错误']:[])].map(x=>`<label class="chip"><input type="checkbox" value="${x}">${x}</label>`).join('')}</div><label>问题说明<textarea id="note" placeholder="描述疑点，不必知道正确答案"></textarea></label><details><summary>补充修正建议、原文或 DOI</summary><textarea id="suggest" placeholder="建议改成…"></textarea><textarea id="proof" placeholder="原文、页码或参考链接"></textarea></details><p><small>提交时附带当前问题、完整回答、版本及来源片段，仅保存在本机。</small></p><p id="err" role="alert"></p><button class="go wide">提交反馈</button></form>`)}
async function send(){let chosen=Array.from(modal.querySelectorAll('input:checked'),x=>x.value),note=val('note'),proof=val('proof'),suggest=val('suggest');if(!chosen.length&&!note&&!suggest&&!proof)return $('#err').textContent='请选择标签或填写说明。'
let t={uid:crypto.randomUUID(),created:Date.now(),id:101+tickets.length,idx,scope,text:$('#fragment').textContent,range:scope==='划选'?range:null,tags:chosen.length?chosen:['自由描述'],note,proof,suggest,seconds:Math.round((Date.now()-started)/1000)}
let old=tickets.find(x=>x.idx===idx&&x.scope===scope&&x.range?.a===t.range?.a&&x.text===t.text&&x.note===note&&x.proof===proof&&x.suggest===suggest&&x.tags.join()===t.tags.join())
if(!old)tickets.unshift(t);sessionStorage.setItem('trace.kind',docs[idx].qid?'ref':'ai');base=docs[idx].ver;mode=+docs[idx].audit;modal.close();await save();pop('反馈已记录','<p>可在「反馈记录」查看处理进度。团队通过复测后，再由你确认是否解决。</p><div class="row"><button class="go" onclick="modal.close();go(2)">查看反馈记录</button><button onclick="modal.close()">继续阅读</button></div>')}
let lib,cacheKey,cache,latestEvidence=''
async function pagesFor(p){
if(cacheKey===p.key&&cache)return cache
let f=await load(p.key),out=[]
if(p.pdf){
if(!lib){lib=await import('./vendor/pdf.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.mjs',location.href).href}
let pdf=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise
try{for(let i=1;i<=pdf.numPages;i++){let page=await pdf.getPage(i),content=await page.getTextContent();out.push(['PDF 第 '+i+' 页',content.items.map(t=>t.str||'').join(' ')]);page.cleanup()}}finally{await pdf.destroy()}
}else out=(await f.text()).split(/\r?\n/).map((s,i)=>['第 '+(i+1)+' 行',s])
cacheKey=p.key;cache=out;return out}
function tokens(s){let words=s.toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?%?|[\u4e00-\u9fff]+/g)||[];return [...new Set(words.flatMap(w=>/^[\u4e00-\u9fff]/.test(w)?Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2)):[w]).filter(w=>!['the','and','for','is','of','to','in','a','了','什么','多少'].includes(w)))]}
function nums(s){return [...new Set(s.match(/[+−-]?\d+(?:\.\d+)?%?/g)||[])]}
async function inspect(){
let box=$('#check');if(!box)return;if(papers[pid]?.arxiv){box.textContent='请打开论文链接核实证据。';return}
let d=docs[idx],answer=stage(current())==='待复测'?last(current()).answer:d.a,query=val('keys')
latestEvidence=''
if(!answer){box.textContent='粘贴新版回答后点击「核对原文」。';return}
box.textContent='正在本机检索…'
let parts=[]
try{parts=await pagesFor(papers[d.pid])}catch{}
if(!box.isConnected)return
if(d.src)parts=[['录入的引用片段（请对照原件）',d.src],...parts]
let q=tokens(query||d.q),a=tokens(answer),hits=[]
for(let [loc,s] of parts){
let units=s.split(/(?<=[。！？!?])|(?<=\.)\s+(?=[A-Z])/)
for(let unit of units)for(let i=0;i<unit.length;i+=240){let text=unit.slice(i,i+300).trim(),t=text.toLowerCase(),terms=new Set(tokens(text)),score=q.reduce((v,w)=>v+(terms.has(w)?4:0),0)+a.reduce((v,w)=>v+(terms.has(w)?1:0),0)
if(query&&t.includes(query.toLowerCase()))score+=100
if(score>0&&text.length>1)hits.push({loc,text,score})}}
hits.sort((a,b)=>b.score-a.score);let best=hits.slice(0,3)
if(!best.length){box.innerHTML='<b>证据不足，暂不判断</b><p>可以输入论文中的原文关键词。扫描件、公式图片或解析失败时请打开原件，必要时留给熟悉该领域的人复核。</p>';return}
let src=best.map(x=>x.text).join(' '),missing=nums(answer).filter(n=>!nums(src).includes(n)),flags=[]
if(missing.length)flags.push('以下数字未在候选片段中找到：'+missing.join('、')+'。请核对单位、换算和表格。')
if(/导致|必然|证明了|causes?\b/i.test(answer)&&/correlat|association|相关|混杂|观察性/i.test(src))flags.push('回答含因果表述，原文提及关联。请检查实验设计是否支持因果。')
if(/无法回答|无法确定|不能判断|not enough information/i.test(answer))flags.push('回答存在拒答表述，请核实原文是否已经给出答案。')
let header=flags.length?'发现待核对的疑点':'已定位候选证据，仍需确认语义'
latestEvidence=best.map(x=>x.loc+' · '+x.text)
box.innerHTML='<b>'+header+'</b><p>'+E(flags.join(' ')||'检查研究对象、数值、单位和适用条件是否一一对应。')+'</p>'+best.map((x,i)=>'<article><small>'+E(x.loc)+'</small><br>'+E(x.text)+'<br><button onclick="cite('+i+')">引用此段作依据</button></article>').join('')}
function cite(i){let el=$('#why')||$('#basis');if(el&&latestEvidence[i]){el.value=(el.value+'\n'+latestEvidence[i]).trim();el.focus()}}
let selectedId=null,kind='ai',filterBy=''
function openRef(){
let q=papers[pid].questions[refNo];idx=docs.findIndex(x=>x.qid===q.id)
if(idx<0){idx=docs.length;docs.push({pid,qid:q.id,ver:'人工参考',ref:papers[pid].name,q:q.q,a:q.a,src:q.evidence,tests:[]});save()}
read()}
const last=t=>t.rounds?.at(-1)
function stage(t){let r=last(t)
if(t.review!=='成立')return t.review||'待核对'
if(!r)return '待改进'
if(r.pass===false||r.user===false)return '需再改进'
if(r.pass==null)return '待复测'
return r.user?'已解决':'待用户确认'}
function myFeedback(t){let r=last(t)
return `<hr><div class="stat"><small>#${E(t.id)} · ${E(t.tags.join(' / '))}</small><span class="tag">${E(stage(t))}</span></div><article class="clip">${E(t.text)}</article><p class="pre">${E(t.basis||t.reason||'已记录，等待核对。')}</p>${r?.pass?`<b>修正回答</b><article>${E(r.answer)}</article>${r.user==null?`<textarea id="reply${Number(t.id)}" placeholder="仍有问题时，可说明还有哪里不准确"></textarea><div class="row"><button class="go" onclick="respond(${Number(t.id)},true)">确认已解决</button><button onclick="respond(${Number(t.id)},false)">仍未解决</button></div>`:E(r.reply)}`:''}`}
async function respond(id,yes){let t=tickets.find(x=>x.id===id),r=last(t);if(!r?.pass||r.user!=null)return
Object.assign(r,{user:yes,reply:val('reply'+id),userAt:Date.now()});await save();inbox();toast(yes?'已确认解决':'已重新列入待改进事项')}
function percent(a,b){return b?Number((a*100/b).toFixed(1))+'%':'—'}
function original(t,d){let r=t.range;return r?E(d.a.slice(0,r.a))+'<mark>'+E(d.a.slice(r.a,r.b))+'</mark>'+E(d.a.slice(r.b)):E(d.a)}
function team(){
let all=tickets.filter(t=>!!docs[t.idx]?.qid===(kind==='ref')),list=all.filter(t=>!filterBy||stage(t)===filterBy),t=list.find(x=>x.id===selectedId)||list[0]
app.innerHTML=`<div class="stat"><h1>反馈管理</h1><button onclick="go(3)">查看改进验证 →</button>${incoming()}${sourceTabs()}</div>${queue(all)}
<div class="row"><select aria-label="按状态筛选" onchange="filterBy=this.value;team()"><option value="">全部状态</option>${['待核对','待专业复核','不成立','待改进','待复测','需再改进','待用户确认','已解决'].map(x=>`<option ${filterBy===x?'selected':''}>${x}</option>`).join('')}</select>${t?`<select aria-label="反馈记录" style="flex:1" onchange="selectedId=Number(this.value);team()">${list.map(x=>`<option value="${Number(x.id)}" ${x===t?'selected':''}>#${Number(x.id)} · ${stage(x)} · ${E(docs[x.idx].q.slice(0,55))}</option>`).join('')}</select>`:''}</div><p></p>`
if(!t){app.innerHTML+='<section><h3>当前范围暂无反馈</h3>同一浏览器内自动读取已提交的反馈。跨设备请导入用户导出的单条记录。<p><button onclick="filterBy=String();team()">清除筛选</button></p></section>';return}
selectedId=t.id;idx=t.idx;let d=docs[idx];pid=d.pid;let r=last(t),state=stage(t),pending=['待核对','待专业复核'].includes(state),retry=['待改进','需再改进'].includes(state)
app.innerHTML+=`<div class="grid"><div><section><div class="stat"><b>#${Number(t.id)} · ${E(t.scope)}</b><span class="tag">${state}</span></div><h2>${E(d.q)}</h2><small>原回答　/　${E(d.ver)}</small><article>${original(t,d)}</article><b>${E(t.tags.join(' · '))}</b><p class="pre">${E([t.scope==='引用'?t.text:'',t.note,t.suggest,t.proof].filter(Boolean).join('\n'))}</p><hr>
${pending?`<h3>反馈成立吗？</h3><textarea id="basis" placeholder="填写证据和判定理由，或引用原文">${E(t.basis||t.reason||d.basis||'')}</textarea><div class="row"><button class="go" onclick="review('成立')">确认成立</button><button onclick="review('不成立')">不成立</button><button onclick="review('待专业复核')">留待专业复核</button></div>`:`<b>反馈${E(t.review)}</b><p class="pre">${E(t.basis)}</p>${!r?'<button onclick="reviewAgain()">重新判断</button>':''}`}
${r?`<hr><b>第 ${t.rounds.length} 次修正 · ${E(r.action)}</b><article>${E(r.answer)}</article><p class="pre">${E(r.note||'')}</p>${r.user!=null?'<p>用户'+(r.user?'确认解决':'仍未解决')+'　'+E(r.reply)+'</p>':''}`:''}
${retry?`<hr><h3>记录改进</h3><input id="action" placeholder="采取了什么措施，如更正引用位置"><textarea id="fix" rows="5" placeholder="填写修正后的完整回答">${E(r?.answer||t.suggest||'')}</textarea><button class="go" onclick="repair()">提交修正，进入复测</button>`:''}
${state==='待复测'?`<h3>复测修正结果</h3><small>核对原疑点是否消除、证据是否匹配、是否引入新错误。</small><textarea id="why" placeholder="记录验证证据和复测结论"></textarea><div class="row"><button class="go" onclick="retest(true)">复测通过</button><button onclick="retest(false)">仍有问题</button></div>`:''}
<hr><button onclick="packet(${Number(t.id)})">导出处理记录</button> ${state==='待用户确认'?'<small>已提交复测结果，等待用户在「反馈记录」中确认。</small>':''}
${t.rounds?.length>1?'<details><summary>历次修正记录</summary>'+t.rounds.slice(0,-1).map(x=>'<article>'+E([x.action,x.answer,x.note,x.reply].join('\n'))+'</article>').join('')+'</details>':''}
${r?.pass!=null?`<details><summary>同类问题抽检（${t.checks?.length||0}）</summary><small>记录另一道同类问题的实际结果。</small><textarea id="follow" placeholder="问题、回答及核对依据"></textarea><div class="row"><button onclick="spot(false)">未复发</button><button onclick="spot(true)">同类错误复发</button></div>${(t.checks||[]).map(x=>'<article>'+(x.repeat?'复发':'未复发')+'　'+E(x.note)+'</article>').join('')}</details>`:''}
</section></div><div>${pending||state==='待复测'?`<aside><b>原文核对 · ${pending?'原回答':'修正回答'}</b><p><small>本地关键词与数字检索，仅提供候选证据。</small></p><input id="keys" placeholder="输入原文关键词"><button onclick="inspect()">核对原文</button><div id="check"></div></aside>`:''}${evidence(d)}</div></div>`
preview(pid);inspect()}
function current(){return tickets.find(t=>t.id===selectedId)}
async function update(){filterBy='';await save();team();toast('记录已保存，指标已更新')}
async function review(s){let basis=val('basis');if(!basis&&s!=='待专业复核')return toast('请填写依据，无法确认时可留待复核');Object.assign(current(),{basis,review:s});await update()}
async function reviewAgain(){current().review='待核对';await update()}
async function repair(){let action=val('action'),answer=val('fix');if(!action||!answer)return toast('请补充改进措施和修正回答');let t=current();(t.rounds??=[]).push({action,answer,at:Date.now()});await update()}
async function retest(pass){let note=val('why');if(!note)return toast('请记录复测依据');Object.assign(last(current()),{pass,note,atTest:Date.now()});await update()}
async function spot(repeat){let note=val('follow');if(!note)return toast('请填写实际抽检记录');let t=current();(t.checks??=[]).push({note,repeat});await update()}

function sourceTabs(){
 return '<div class="row">'+['AI 回答','人工参考问答'].map((title,i)=>{let key=i?'ref':'ai';return '<button class="'+(kind===key?'on':'')+'" onclick="changeSource('+i+')">'+title+' · '+tickets.filter(t=>!!docs[t.idx]?.qid===!!i).length+'</button>'}).join('')+'</div>'
}
function changeSource(i){kind=i?'ref':'ai';sessionStorage.setItem('trace.kind',kind);filterBy='';selectedId=null;page===3?metrics():team()}
function manageStatus(stageName){
 sessionStorage.setItem('trace.filter',stageName);sessionStorage.setItem('trace.kind',kind);go(1)
}
function queue(all){
 let groups=[['待核对','待核对'],['待专业复核','待专业复核'],['待改进','待改进'],['待复测','待复测'],['需再改进','需再改进'],['待用户确认','待用户确认']]
 return '<section class="queues">'+groups.map(([s,k])=>`<button class="${filterBy===k?'on':''}" onclick="filterBy=filterBy==='${k}'?'':'${k}';team()"><small>${s}</small><strong>${all.filter(t=>stage(t)===k).length}</strong></button>`).join('')+'</section>'
}
let horizon=0,drills=[],caseData=[]
function flowData(rows){
 const valid=rows.filter(t=>t.review==='成立'),decided=rows.filter(t=>['成立','不成立'].includes(t.review)),fixed=valid.filter(t=>last(t)),tested=fixed.filter(t=>typeof last(t).pass==='boolean'),passed=tested.filter(t=>last(t).pass),returned=passed.filter(t=>typeof last(t).user==='boolean'),closed=returned.filter(t=>last(t).user),checks=valid.flatMap(t=>(t.checks||[]).map(c=>({t,c})))
 return {rows,valid,decided,fixed,tested,passed,returned,closed,checks}
}
function followTicket(id){
 if(modal.open)modal.close()
 sessionStorage.setItem('trace.focus',String(id));manageStatus('')
}
function showDetails(i){
 const {title,rows,success,desc}=drills[i]
 pop(title,`<p>${E(desc)}</p><small>${rows.length} 条记录 · 点击查看反馈原文与处理过程</small>${rows.map(x=>{let t=x.t||x;return `<button class="ticket" onclick="followTicket(${Number(t.id)})"><div class="stat"><b>#${Number(t.id)} · ${E(stage(t))}</b><span class="tag">${success?success(x)?'计入分子':'仅计入分母':'查看详情'} →</span></div>${E(docs[t.idx].q.slice(0,110))}<br><small>${E(x.c?x.c.note:last(t)?.note||t.basis||t.note||t.text)}</small></button>`}).join('')||'<p>暂无符合条件的记录。</p>'}`)
}
function drill(title,rows,success,desc){return drills.push({title,rows,success,desc})-1}
function card(title,rows,success,desc){
 let n=success?rows.filter(success).length:rows.length
 return `<button class="kpi" onclick="showDetails(${drill(title,rows,success,desc)})">${title} <span>↗</span><strong>${success?percent(n,rows.length):n}</strong><small>${success?n+' / '+rows.length+' · ':''}${desc}</small></button>`
}
function chooseCase(n){
 let t=caseData[n],r=last(t),d=docs[t.idx]
 $('#compare').innerHTML=`<h3>${E(d.q)}</h3><p><span class="tag">${E(stage(t))}</span>　${E(t.tags.join('、'))}</p><div class="grid"><div><b>原始回答</b><article class="clip">${original(t,d)}</article></div><div><b>修正回答</b><article class="clip">${E(r.answer)}</article></div></div><p><b>复核依据</b>　${E(t.basis)}</p><p><b>改进措施</b>　${E(r.action)}</p><p><b>团队复测</b>　${r.pass==null?'待复测':r.pass?'通过':'未通过'}　${E(r.note)}</p><p><b>用户确认</b>　${r.pass?r.user==null?'等待用户回应':r.user?'已解决':'仍未解决':'尚未进入确认'}　${E(r.reply)}</p><button onclick="followTicket(${Number(t.id)})">查看完整处理记录 →</button>`
}
function metrics(){
 document.body.dataset.panel='live';drills=[]
 const subset=tickets.filter(t=>!!docs[t.idx]?.qid===(kind==='ref')),cut=Date.now()-horizon*86400000
 const {rows,valid,decided,fixed,tested,passed,returned,closed,checks}=flowData(subset.filter(t=>!horizon||t.created>=cut))
 const unresolved=valid.filter(t=>stage(t)!=='已解决'),waiting=passed.length-returned.length,failed=unresolved.filter(t=>stage(t)==='需再改进')
 const funnel=[['收到反馈',rows],['确认成立',valid],['提交修正',fixed],['复测通过',passed],['确认解决',closed]]
 const tags=[...new Set(rows.flatMap(t=>t.tags))].map(k=>[k,flowData(rows.filter(t=>t.tags.includes(k)))]).sort((a,b)=>b[1].rows.length-a[1].rows.length)
 const timings=fixed.filter(t=>t.created&&t.rounds[0].at>=t.created)
 let msg=!rows.length?'当前范围暂无反馈，提交后会自动汇总。':!valid.length?'还没有确认成立的反馈。':`已确认 ${valid.length} 条问题，用户确认解决 ${closed.length} 条。另有 ${waiting} 条等待用户确认，${failed.length} 条需再次改进，${valid.length-tested.length} 条尚未完成本轮复测。`
 caseData=fixed
 app.innerHTML=`<div class="stat"><h1>改进验证</h1><button class="quiet" onclick="benchView();scrollTo(0,0)">辅助评测 · 公开题检索 ↗</button></div>
 <div class="stat">${sourceTabs()}<select aria-label="按提交时间" onchange="horizon=+this.value;metrics()">${[0,7,30,90].map(x=>`<option value="${x}" ${horizon===x?'selected':''}>${x?'近 '+x+' 天提交':'全部提交时间'}</option>`).join('')}</select></div>
 <div class="kpis">${card('反馈总量',rows,null,'按反馈记录计数')}${card('有效反馈率',decided,t=>t.review==='成立','成立 / 已判定')}${card('问题修复率',tested,t=>last(t).pass,'通过 / 已复测')}${card('闭环解决率',valid,t=>stage(t)==='已解决','用户确认解决 / 成立')}</div>
 <aside class="message"><b>进展</b>　${msg} <small>点击指标可查看计算记录。</small></aside>
 <div class="grid"><section><h3>反馈处理漏斗</h3>${funnel.map(([s,a],i)=>`<button class="frow" onclick="showDetails(${drill(s,a,null,'对应当前处理阶段，包含已进入后续阶段的反馈。')})"><span>${s}</span><div class="track"><div style="width:${rows.length?100*a.length/rows.length:0}%;background:${['#819bb2','#52989f','#358b89','#1a7a71','#0b574f'][i]}"></div></div><b>${a.length} 条</b><small>${percent(a.length,rows.length)}</small></button>`).join('')}<small>右侧为占全部反馈的比例。暂缓复核和未采纳的记录仅计入第一层。</small></section>
 <section><h3>用户确认与处理效率</h3><div class="pair">${card('用户确认解决率',returned,t=>last(t).user,'解决 / 已回应')}${card('同类错误复发率',checks,x=>x.c.repeat,'复发 / 抽检次数')}${card('修正提交率',valid,t=>!!last(t),'已修正 / 成立')}<button class="kpi" onclick="showDetails(${drill('首次修正耗时',timings,null,'从提交到首次修正，缺少时间的记录不计入平均值。')})">首次修正平均耗时<span>↗</span><strong>${timings.length?Math.round(timings.reduce((s,t)=>s+t.rounds[0].at-t.created,0)/timings.length/6000)/10+' 分钟':'—'}</strong><small>${timings.length} 条有完整时间记录</small></button></div></section></div>
 <section><h3>问题分布与修复效果</h3><table><thead><tr><th>反馈标签</th><th>反馈</th><th>成立</th><th>通过 / 复测</th><th>修复率</th></tr></thead><tbody>${tags.map(([k,x])=>`<tr><td><button class="quiet" onclick="showDetails(${drill(k,x.rows,null,'该标签下的反馈')})">${E(k)} ↗</button></td><td>${x.rows.length}</td><td>${x.valid.length}</td><td>${x.passed.length} / ${x.tested.length}</td><td><button class="quiet" onclick="showDetails(${drill(k+' · 修复率',x.tested,t=>last(t).pass,'该标签下已复测的记录')})">${percent(x.passed.length,x.tested.length)} ↗</button></td></tr>`).join('')||'<tr><td colspan="5">标记问题后可查看标签分布。</td></tr>'}</tbody></table><p><small>同一条记录可能有多个标签，各行不能直接相加。</small></p></section>
 <section><h3>改进前后对比</h3>${fixed.length?`<select aria-label="改进案例" class="wide" onchange="chooseCase(this.selectedIndex)">${fixed.map(t=>`<option>#${Number(t.id)} · ${stage(t)} · ${E(docs[t.idx].q.slice(0,70))}</option>`).join('')}</select><div id="compare"></div>`:'提交修正后可对照原回答、修正内容和用户回复。'}</section>
 <section><h3>待跟进 · ${unresolved.length} 条已确认问题</h3>${unresolved.slice(0,4).map(t=>`<button class="ticket" onclick="followTicket(${Number(t.id)})"><b>#${Number(t.id)} · ${stage(t)}</b>　${E(docs[t.idx].q.slice(0,80))} →</button>`).join('')||'目前没有已确认但尚未解决的问题。'}<p><button onclick="showDetails(${drill('待跟进',unresolved,null,'已确认但用户尚未确认解决的反馈')})">查看全部待跟进</button> <button class="go" onclick="manageStatus('')">反馈管理 →</button></p>
 <details><summary>统计口径</summary>按反馈提交时间筛选，旧记录缺少时间的仅在全部时间展示。反馈成立即采纳，待专业复核不入有效率分母。复测和用户确认按最近一轮计算，再次提交修正后需重新复测。已通过但用户仍不认可的反馈计入团队通过数，不计入闭环解决数。复发率只统计人工记录的其他同类抽检。没有分母时显示 —。公开题检索实验与此页分开。</details></section>`
 if(fixed.length)chooseCase(0)
}
async function syncRecords(){
 if(!db||!$('#app')?.children.length||modal.open)return
 let data=await load('records');if(!data||data.revision===revision)return
 if([...document.querySelectorAll('#app textarea,#app input:not([type=file])')].some(el=>el.value.trim())){toast('其他页面已有更新，请保留草稿并刷新');return}
 if(page===0){toast('反馈有新进展，打开反馈记录查看');return}
 apply(data);if(tickets.length&&!tickets.some(t=>!!docs[t.idx]?.qid===(kind==='ref')))kind=docs[tickets[0].idx]?.qid?'ref':'ai';if(page===1)team();else if(page===2)inbox();else if(document.body.dataset.panel==="live")metrics();else benchView()
}
window.addEventListener('focus',syncRecords)
window.addEventListener('pageshow',e=>{if(e.persisted)syncRecords()})

const runs=[{"id": "1910.03042", "key": "44c7c1fbac80eaea736622913d65fe6453d72828", "gold": [1, 13], "old": [17, 0, 18], "bm": [17, 0, 18], "new": [17, 0, 20], "n": 26, "section": ["Introduction", "Analysis"]}, {"id": "1910.03042", "key": "3e0c9469821cb01a75e1818f2acb668d071fcf40", "gold": [15], "old": [15, 0, 10], "bm": [15, 10, 0], "new": [15, 0, 17], "n": 26, "section": ["Analysis ::: Response Depth: Mean Word Count"]}, {"id": "1910.03042", "key": "a725246bac4625e6fe99ea236a96ccb21b5f30c6", "gold": [2], "old": [0, 1, 2], "bm": [0, 17, 10], "new": [2, 1, 0], "n": 26, "section": ["System Architecture"]}, {"id": "1910.03042", "key": "516626825e51ca1e8a3e0ac896c538c9d8a747c8", "gold": [2], "old": [19, 1, 4], "bm": [19, 13, 5], "new": [19, 1, 13], "n": 26, "section": ["System Architecture"]}, {"id": "1910.03042", "key": "77af93200138f46bb178c02f710944a01ed86481", "gold": [13], "old": [13, 17, 18], "bm": [13, 18, 17], "new": [13, 17, 18], "n": 26, "section": ["Analysis"]}, {"id": "1910.03042", "key": "71538776757a32eee930d297f6667cd0ec2e9231", "gold": [15, 16], "old": [13, 0, 17], "bm": [13, 18, 0], "new": [13, 17, 0], "n": 26, "section": ["Analysis ::: Response Depth: Mean Word Count", "Analysis ::: Response Depth: Mean Word Count"]}, {"id": "1811.00942", "key": "dd155f01f6f4a14f9d25afc97504aefdc6d29c13", "gold": [15], "old": [0, 2, 26], "bm": [26, 2, 0], "new": [0, 26, 2], "n": 31, "section": ["Experimental Setup"]}, {"id": "1811.00942", "key": "a9d530d68fb45b52d9bad9da2cd139db5a4b2f7c", "gold": [5], "old": [0, 2, 3], "bm": [0, 2, 25], "new": [0, 2, 5], "n": 31, "section": ["Introduction"]}, {"id": "1811.00942", "key": "e07df8f613dbd567a35318cd6f6f4cb959f5c82d", "gold": [1], "old": [5, 14, 18], "bm": [18, 19, 14], "new": [5, 14, 18], "n": 31, "section": ["Introduction"]}, {"id": "1909.08402", "key": "f5cf8738e8d211095bb89350ed05ee7f9997eb19", "gold": [49], "old": [6, 46, 0], "bm": [6, 46, 0], "new": [6, 46, 49], "n": 59, "section": ["Conclusions and Future Work"]}, {"id": "1909.08402", "key": "bed527bcb0dd5424e69563fba4ae7e6ea1fca26a", "gold": [2, 8], "old": [6, 2, 4], "bm": [6, 16, 7], "new": [6, 2, 4], "n": 59, "section": ["Introduction", "Dataset and Task"]}, {"id": "1909.08402", "key": "aeab5797b541850e692f11e79167928db80de1ea", "gold": [37, 38], "old": [0, 4, 6], "bm": [0, 4, 7], "new": [0, 4, 6], "n": 59, "section": ["Experiments ::: Model Architecture", "Experiments ::: Model Architecture"]}, {"id": "1909.00694", "key": "753990d0b621d390ed58f20c4d9e4f065f0dc672", "gold": [12], "old": [0, 3, 11], "bm": [40, 14, 15], "new": [12, 0, 3], "n": 63, "section": ["Proposed Method ::: Discourse Relation-Based Event Pairs"]}, {"id": "1909.00694", "key": "9d578ddccc27dd849244d632dd0f6bf27348ad81", "gold": [37, 39, 61, 62], "old": [0, 5, 27], "bm": [5, 43, 62], "new": [43, 27, 0], "n": 63, "section": ["Experiments ::: Model Configurations", "Experiments ::: Model Configurations", "Figure / Table", "Figure / Table"]}, {"id": "1909.00694", "key": "02e4bf719b1a504e385c35c6186742e720bcb281", "gold": [3, 12], "old": [0, 3, 57], "bm": [5, 57, 0], "new": [3, 57, 0], "n": 63, "section": ["Introduction", "Proposed Method ::: Discourse Relation-Based Event Pairs"]}, {"id": "1909.00694", "key": "44c4bd6decc86f1091b5fc0728873d9324cdde4e", "gold": [23, 27, 28, 33, 58, 59], "old": [0, 4, 2], "bm": [4, 0, 56], "new": [0, 4, 28], "n": 63, "section": ["Experiments ::: Dataset ::: AL, CA, and CO", "Experiments ::: Dataset ::: AL, CA, and CO", "Experiments ::: Dataset ::: ACP (ACP Corpus)", "Experiments ::: Dataset ::: ACP (ACP Corpus)", "Figure / Table", "Figure / Table"]}, {"id": "1909.00694", "key": "86abeff85f3db79cf87a8c993e5e5aa61226dc98", "gold": [1], "old": [5, 43, 49], "bm": [5, 59, 49], "new": [5, 43, 49], "n": 63, "section": ["Introduction"]}, {"id": "1909.00694", "key": "c029deb7f99756d2669abad0a349d917428e9c12", "gold": [62], "old": [43, 0, 62], "bm": [62, 43, 0], "new": [43, 0, 62], "n": 63, "section": ["Figure / Table"]}, {"id": "1909.00694", "key": "39f8db10d949c6b477fa4b51e7c184016505884f", "gold": [3], "old": [0, 8, 12], "bm": [12, 0, 8], "new": [0, 12, 8], "n": 63, "section": ["Introduction"]}, {"id": "1909.00694", "key": "d0bc782961567dc1dd7e074b621a6d6be44bb5b4", "gold": [27], "old": [13, 57, 0], "bm": [13, 40, 28], "new": [13, 57, 0], "n": 63, "section": ["Experiments ::: Dataset ::: AL, CA, and CO"]}, {"id": "1909.00694", "key": "a592498ba2fac994cd6fad7372836f0adb37e22a", "gold": [23, 27], "old": [0, 3, 8], "bm": [28, 11, 8], "new": [8, 28, 0], "n": 63, "section": ["Experiments ::: Dataset ::: AL, CA, and CO", "Experiments ::: Dataset ::: AL, CA, and CO"]}, {"id": "1705.09665", "key": "003f884d3893532f8c302431c9f70be6f64d9be8", "gold": [34], "old": [0, 34, 36], "bm": [47, 52, 50], "new": [50, 55, 0], "n": 81, "section": ["Applying the typology to Reddit"]}, {"id": "1705.09665", "key": "bb97537a0a7c8f12a3f65eba73cefa6abcd2f2b2", "gold": [43, 46], "old": [0, 4, 74], "bm": [4, 0, 74], "new": [46, 0, 74], "n": 81, "section": ["Community-type and monthly retention", "Community-type and user tenure"]}, {"id": "1705.09665", "key": "eea089baedc0ce80731c8fdcb064b82f584f483a", "gold": [9, 10], "old": [0, 4, 5], "bm": [4, 0, 5], "new": [0, 9, 10], "n": 81, "section": ["Introduction", "Introduction"]}, {"id": "1705.09665", "key": "edb2d24d6d10af13931b3a47a6543bd469752f0c", "gold": [34], "old": [0, 8, 67], "bm": [0, 8, 19], "new": [34, 0, 55], "n": 81, "section": ["Applying the typology to Reddit"]}, {"id": "1705.09665", "key": "938cf30c4f1d14fa182e82919e16072fdbcf2a82", "gold": [29], "old": [77, 0, 55], "bm": [77, 80, 55], "new": [77, 0, 55], "n": 81, "section": ["Community-level measures"]}, {"id": "1705.09665", "key": "93f4ad6568207c9bd10d712a52f8de25b3ebadd4", "gold": [28], "old": [55, 77, 80], "bm": [80, 77, 55], "new": [55, 77, 80], "n": 81, "section": ["Community-level measures"]}];
function benchView(){
 document.body.dataset.panel="public";
 const hit=(r,k)=>r[k].some(p=>r.gold.includes(p))
 const better=r=>hit(r,'new')&&!hit(r,'old'),worse=r=>!hit(r,'new')&&hit(r,'old')
 const count=fn=>runs.filter(fn).length,n=runs.length,total=k=>count(r=>hit(r,k)),change=(total('new')-total('old'))*100/n
 const names={'1910.03042':'对话机器人','1811.00942':'语言模型','1909.08402':'知识图谱','1909.00694':'情感分析','1705.09665':'社区参与'}
 const pct=k=>(100*total(k)/n).toFixed(1)+'%'
 const bar=(title,k)=>`<div class="brow"><div class="stat"><span>${title}</span><b>${total(k)} / ${n}　${pct(k)}</b></div><div class="track"><div class="${k}" style="width:${pct(k)}"></div></div></div>`
 app.innerHTML=`<div class="stat"><h1>辅助评测</h1><div class="row"><button onclick="metrics()">← 返回改进验证</button></div></div>
 <div class="bench"><div><small>QASPER　/　5 篇论文 · ${n} 道人工标注题</small><h2>加入回答后，更容易找到证据吗？</h2><p>比较前三条检索结果中，至少一条命中人工标注证据的问题占比。</p></div><div><small>前三条证据命中率</small><strong>${pct('old')} → ${pct('new')}</strong><span>提高 ${change.toFixed(1)} 个百分点</span></div></div>
 <div class="grid"><section><h3>相同问题，三种检索方法</h3>${bar('只用问题 · 关键词匹配','old')}${bar('只用问题 · BM25','bm')}${bar('问题 + 人工参考答案 · 加权匹配','new')}<small>检索范围包括摘要、正文和图表说明。每题仅搜索对应论文。</small></section>
 <section><h3>哪些题发生了变化？</h3><div class="stat">${[['新增命中',count(better)],['发生退化',count(worse)],['仍未命中',count(r=>!hit(r,'old')&&!hit(r,'new'))]].map(([k,v])=>`<div><small>${k}</small><strong>${v} 题</strong></div>`).join('')}</div><hr><b>建议保留原问题检索入口</b><p>参考答案含有原文用词，因此加权检索有优势。错误的回答也可能把结果引向无关段落。下一步应使用真实错误回答复测。</p><small>这是证据定位实验，未测量回答准确率、用户满意度或实际耗时。</small></section></div>
 <section><div class="stat"><h3>逐题核对</h3><select id="bucket" aria-label="结果筛选"><option>新增命中</option><option>发生退化</option><option>仍未命中</option><option>持续命中</option><option>全部问题</option></select></div><div id="examples"></div>
 <details><summary>数据来源与计算方法</summary><p>QASPER v0.3 训练集的 5 篇论文，保留所选论文全部 27 题。每道题取第一份人工答案作为辅助检索输入；人工标注的证据编号仅用于评分。比较问题词重合数、BM25 和问题词权重 4、回答词权重 1 的重合分。候选段落相同，得分相同时按原文顺序。图表仅索引标题说明。</p>段落号是本次解析顺序，不是 PDF 页码。结果是本地脚本预计算的配对比较，不随用户反馈变化。样本小，不能推断真实用户收益。</details></section>`
 const show=()=>{let sel=$('#bucket').selectedIndex,rows=runs.filter([better,worse,r=>!hit(r,'old')&&!hit(r,'new'),r=>hit(r,'old')&&hit(r,'new'),()=>true][sel])
 $('#examples').innerHTML='<p><small>'+rows.length+' 道题 · 选择一题查看排名</small></p>'+rows.map((r,i)=>{
 let x=corpus.find(x=>x.id===r.id).questions.find(q=>q.id===r.key)
 let showIds=k=>r[k].map(z=>r.gold.includes(z)?'<mark>§'+z+'</mark>':'§'+z).join('　')
 return `<details ${i?'':'open'}><summary>${names[r.id]}　·　${E(x.zh)}</summary><p>${E(x.q)}</p><article>人工参考答案　${E(x.a)}</article><table><tr><th>检索方式</th><th>前三条段落 · 高亮为命中</th></tr>${[['问题','old'],['BM25','bm'],['问题 + 回答','new']].map(([name,k])=>'<tr><td>'+name+'</td><td>'+showIds(k)+'</td></tr>').join('')}</table><p>标注证据　${showIds('gold')}　<a target="_blank" rel="noreferrer" href="https://arxiv.org/abs/${r.id}">查看论文 ↗</a></p><small>QASPER ID · ${r.key}</small></details>`}).join('')}
 $('#bucket').onchange=show;show()
}
