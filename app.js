
let allCases=[],filtered=[],page=1,pageSize=30,currentCase=null,graphExpanded=false;
const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}

async function loadData(){
  try{allCases=await fetch('data/cases.json').then(r=>r.json())}
  catch(e){$('#caseRows').innerHTML='<tr><td colspan="8">Run this prototype from a local web server so the data file can load.</td></tr>';return}
  filtered=[...allCases];populateFilters();renderMetrics();renderCases();drawCharts();renderApprovals();renderNotifications();drawGraph();
}
function populateFilters(){
  [...new Set(allCases.map(x=>x.status))].sort().forEach(v=>$('#statusFilter').insertAdjacentHTML('beforeend',`<option>${v}</option>`));
  [...new Set(allCases.map(x=>x.institution))].sort().forEach(v=>$('#institutionFilter').insertAdjacentHTML('beforeend',`<option>${v}</option>`));
}
function renderMetrics(){
 const open=allCases.filter(x=>!['Closed','Archived','Rejected or False Positive'].includes(x.status)).length;
 const critical=allCases.filter(x=>x.risk==='Critical').length;
 const attempted=allCases.reduce((a,b)=>a+b.attempted,0),loss=allCases.reduce((a,b)=>a+b.loss,0),rec=allCases.reduce((a,b)=>a+b.recovered,0);
 const cards=[['Total Cases',allCases.length.toLocaleString(),'Synthetic portfolio'],['Open Cases',open.toLocaleString(),'+4.8% this month'],['Critical Risk',critical.toLocaleString(),'Human review required'],['Attempted',money(attempted),'Across all channels'],['Actual Loss',money(loss),'Under investigation'],['Recovered',money(rec),`${Math.round(rec/loss*100)}% recovery rate`]];
 $('#metrics').innerHTML=cards.map(x=>`<article class="metric"><p>${x[0]}</p><strong>${x[1]}</strong><small>${x[2]}</small></article>`).join('');
}
function renderCases(){
 const start=(page-1)*pageSize,rows=filtered.slice(start,start+pageSize);
 $('#caseRows').innerHTML=rows.map(c=>`<tr data-id="${c.id}"><td><b>${c.id}</b><br><small>${c.date} ${c.time}</small></td><td>${c.fullName}<br><small>${c.location}</small></td><td>${c.fraudType}</td><td><span class="risk ${c.risk}">${c.risk}</span></td><td>${c.status}</td><td>${c.institution}</td><td>${money(c.attempted)}</td><td>${c.investigator}</td></tr>`).join('');
 $('#pageInfo').textContent=`Page ${page} of ${Math.max(1,Math.ceil(filtered.length/pageSize))} • ${filtered.length.toLocaleString()} cases`;
 $$('#caseRows tr').forEach(r=>r.onclick=()=>openCase(r.dataset.id));
}
function applyFilters(){
 const q=$('#caseSearch').value.toLowerCase(),risk=$('#riskFilter').value,status=$('#statusFilter').value,inst=$('#institutionFilter').value;
 filtered=allCases.filter(c=>(!q||Object.values(c).join(' ').toLowerCase().includes(q))&&(!risk||c.risk===risk)&&(!status||c.status===status)&&(!inst||c.institution===inst));
 page=1;renderCases();
}
function setView(name){
 $$('.view').forEach(v=>v.classList.remove('active'));$('#view-'+name).classList.add('active');
 $$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view===name));window.scrollTo({top:0,behavior:'smooth'});
}
function openCase(id){
 currentCase=allCases.find(c=>c.id===id); if(!currentCase)return;
 $('#caseTitle').textContent=currentCase.id;$('#caseSubtitle').textContent=`${currentCase.fraudType} • ${currentCase.institution} • Assigned to ${currentCase.investigator}`;
 const attempts=allCases.filter(c=>c.ip===currentCase.ip||c.deviceId===currentCase.deviceId).slice(0,10);
 $('#caseWorkspace').className='case-workspace';
 $('#caseWorkspace').innerHTML=`
 <div class="panel"><div class="panel-head"><div><h3>Case Summary</h3><p>AI-assisted information with mandatory human review</p></div><span class="risk ${currentCase.risk}">${currentCase.risk}</span></div>
 <div class="info-grid">
  <div class="info"><small>Subject</small><b>${currentCase.fullName}</b></div><div class="info"><small>Status</small><b>${currentCase.status}</b></div><div class="info"><small>Confidence</small><b>${currentCase.confidence}%</b></div>
  <div class="info"><small>Attempted</small><b>${money(currentCase.attempted)}</b></div><div class="info"><small>Loss</small><b>${money(currentCase.loss)}</b></div><div class="info"><small>Recovered</small><b>${money(currentCase.recovered)}</b></div>
  <div class="info"><small>IP Address</small><b>${currentCase.ip}</b></div><div class="info"><small>Device</small><b>${currentCase.device}</b></div><div class="info"><small>Channel</small><b>${currentCase.channel}</b></div>
 </div>
 <h3 style="margin-top:20px">Investigation Timeline</h3><div class="timeline"><div><b>Alert generated</b><small>${currentCase.date} ${currentCase.time} ${currentCase.timezone}</small></div><div><b>Case assigned to ${currentCase.investigator}</b><small>Automated assignment based on workload and expertise</small></div><div><b>Device and IP correlation completed</b><small>Indicators require analyst validation and do not establish attribution.</small></div><div class="muted"><b>Human review pending</b><small>Recommended action: verify customer activity and recipient account.</small></div></div>
 </div>
 <aside><div class="panel"><h3>Person & Contact</h3><p>${currentCase.address}</p><p>${currentCase.phone}<br>${currentCase.email}</p><p><b>Account:</b> ${currentCase.accountRef}</p></div>
 <div class="panel" style="margin-top:15px"><h3>Last Related Attempts</h3>${attempts.length?attempts.map(a=>`<div class="notice"><div><b>${a.id}</b><p>${a.date} • ${a.fraudType}</p></div><span class="risk ${a.risk}">${a.risk}</span></div>`).join(''):'<p>No additional linked attempts found.</p>'}</div></aside>`;
 setView('investigation');
}
function drawCharts(){
 const ctx=$('#trendChart').getContext('2d'),w=900,h=260,months=Array(12).fill(0);
 allCases.forEach(c=>months[new Date(c.date).getMonth()]++);
 ctx.clearRect(0,0,w,h);ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--line');ctx.lineWidth=1;
 for(let i=0;i<6;i++){let y=20+i*40;ctx.beginPath();ctx.moveTo(35,y);ctx.lineTo(w-15,y);ctx.stroke()}
 ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--accent');ctx.lineWidth=3;ctx.beginPath();
 months.forEach((v,i)=>{let x=45+i*(w-80)/11,y=h-25-(v/Math.max(...months))*(h-55);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();
 ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--muted');ctx.font='12px Arial';['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].forEach((m,i)=>ctx.fillText(m,35+i*(w-80)/11,h-7));
 const rc=$('#riskChart').getContext('2d'),counts=['Low','Medium','High','Critical'].map(r=>allCases.filter(c=>c.risk===r).length),colors=['#39d98a','#f6c85f','#ff9b6b','#ff5d73'];
 let total=counts.reduce((a,b)=>a+b),start=-Math.PI/2;rc.clearRect(0,0,360,260);
 counts.forEach((v,i)=>{let end=start+v/total*Math.PI*2;rc.beginPath();rc.arc(180,125,86,start,end);rc.arc(180,125,49,end,start,true);rc.closePath();rc.fillStyle=colors[i];rc.fill();start=end});
 rc.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--text');rc.font='bold 22px Arial';rc.textAlign='center';rc.fillText(total.toLocaleString(),180,126);rc.font='12px Arial';rc.fillText('CASES',180,146);
 const top=[...fraud_types].map(f=>[f,allCases.filter(c=>c.fraudType===f).length]).sort((a,b)=>b[1]-a[1]).slice(0,6),max=top[0][1];
 $('#fraudBars').innerHTML=top.map(x=>`<div class="bar-row"><span>${x[0]}</span><div class="bar-track"><div class="bar-fill" style="width:${x[1]/max*100}%"></div></div><b>${x[1]}</b></div>`).join('');
}
function drawGraph(){
 const c=$('#graphCanvas'),ctx=c.getContext('2d'),W=c.width,H=c.height;
 ctx.clearRect(0,0,W,H);const nodes=[
  {x:600,y:320,r:34,label:'CASE',color:'#8b7cff'},
  {x:390,y:210,r:28,label:'PERSON',color:'#42d8ff'},{x:820,y:200,r:27,label:'DEVICE',color:'#39d98a'},
  {x:845,y:420,r:25,label:'IP',color:'#ff6b7a'},{x:390,y:450,r:27,label:'ACCOUNT',color:'#f6c85f'}
 ];
 if(graphExpanded)nodes.push({x:190,y:130,r:21,label:'EMAIL',color:'#42d8ff'},{x:1010,y:120,r:21,label:'CASE 2',color:'#8b7cff'},{x:1050,y:510,r:21,label:'DEVICE 2',color:'#39d98a'},{x:170,y:520,r:21,label:'PHONE',color:'#f6c85f'});
 ctx.strokeStyle='rgba(130,160,190,.5)';ctx.lineWidth=2;for(let i=1;i<nodes.length;i++){ctx.beginPath();ctx.moveTo(nodes[0].x,nodes[0].y);ctx.lineTo(nodes[i].x,nodes[i].y);ctx.stroke()}
 nodes.forEach(n=>{ctx.beginPath();ctx.arc(n.x,n.y,n.r,0,Math.PI*2);ctx.fillStyle=n.color;ctx.shadowColor=n.color;ctx.shadowBlur=20;ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#06101d';ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.fillText(n.label,n.x,n.y+4)});
}
function renderApprovals(){
 const cs=allCases.filter(c=>c.risk==='Critical').slice(0,7);
 $('#approvalCards').innerHTML=cs.map(c=>`<div class="approval-card"><div><b>${c.id} — ${c.fraudType}</b><p>${c.institution} • ${c.fullName}</p><small>Requires two independent reviewers</small></div><div><button class="secondary">Review</button></div></div>`).join('');
}
function renderNotifications(){
 const notes=[['Critical case assigned','A new critical-risk account takeover case was assigned to you.'],['Approval requested','A referral package is awaiting first-level approval.'],['Evidence uploaded','Three new evidence files were added to an active investigation.'],['Related case detected','The relationship engine identified a shared device across four cases.'],['Customer response received','A verified customer submitted additional transaction details.']];
 $('#notificationsList').innerHTML=notes.map((n,i)=>`<div class="notice"><div><b>${n[0]}</b><p>${n[1]}</p></div><small>${i+2} min ago</small></div>`).join('');
}
$$('.nav-item').forEach(n=>n.onclick=()=>setView(n.dataset.view));
$$('[data-go]').forEach(b=>b.onclick=()=>setView(b.dataset.go));
['caseSearch','riskFilter','statusFilter','institutionFilter'].forEach(id=>$('#'+id).addEventListener('input',applyFilters));
$('#prevPage').onclick=()=>{if(page>1){page--;renderCases()}};$('#nextPage').onclick=()=>{if(page<Math.ceil(filtered.length/pageSize)){page++;renderCases()}};
$('#themeToggle').onclick=()=>{const h=document.documentElement,t=h.dataset.theme==='dark'?'light':'dark';h.dataset.theme=t;localStorage.setItem('aegis-theme',t);$('#themeToggle').textContent=t==='dark'?'☾':'☀';drawCharts();drawGraph()};
document.documentElement.dataset.theme=localStorage.getItem('aegis-theme')||'dark';
$('#openVerify').onclick=$('#startVerification').onclick=()=>$('#verifyDialog').showModal();
$('#verifyBtn').onclick=()=>{setTimeout(()=>toast('Identity verified successfully for this demonstration.'),100)};
$('#globalSearchBtn').onclick=()=>$('#globalSearchDialog').showModal();
$('#globalSearchInput').oninput=e=>{let q=e.target.value.toLowerCase();let r=q?allCases.filter(c=>Object.values(c).join(' ').toLowerCase().includes(q)).slice(0,8):[];$('#globalSearchResults').innerHTML=r.map(c=>`<div class="search-result" data-id="${c.id}"><b>${c.id}</b> — ${c.fullName}<br><small>${c.fraudType} • ${c.ip} • ${c.institution}</small></div>`).join('');$$('.search-result').forEach(x=>x.onclick=()=>{$('#globalSearchDialog').close();openCase(x.dataset.id)})};
$('#expandGraph').onclick=()=>{graphExpanded=!graphExpanded;$('#expandGraph').textContent=graphExpanded?'Collapse Network':'Expand Network';drawGraph()};
$('#newCaseBtn').onclick=()=>toast('New case workflow opened in demonstration mode.');
loadData();
