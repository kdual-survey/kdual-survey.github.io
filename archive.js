/* 관리자용 통합 조회. 기존 설문과 과거 설문은 다른 문항 사전으로 계산한다. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const OLD=[['직무연수 교육 내용',[
['1-1','교육 내용은 유익하였는가?'],['1-2','교육 시기와 시간은 적절하였는가?'],['1-3','교육을 통해 만족할 만한 성과를 이루었는가?'],['1-4','교육에 활용된 교재는 적절하였는가?'],['1-5','교육을 진행한 강사는 만족스러웠는가?(전문성, 교육방법 등)'],['1-6','참석자 간 정보교류는 원만하게 이루어졌는가?'],['1-7','궁금한 사항에 대한 질의응답 시간은 적절하게 배분되었는가?'],['1-8','전체적인 교육의 진행은 만족스러웠는가?']]],['시설 관련 만족도',[['3-1','교육 장소의 시설 상태는 만족스러웠는가?'],['3-2','교육 장소의 위치는 적절하였는가?'],['3-3','제공된 식사는 만족스러웠는가?']]]];
let legacy=[],live=[],notes=[],key='',pending=null,selected=null,ready=false,preview=false;
const cats=v=>v==='legacy'?OLD:window.CATS;
const ids=v=>cats(v).flatMap(c=>c[1].map(q=>q[0]));
const good=v=>Number.isInteger(v)&&v>=1&&v<=5;
const mean=v=>v.length?v.reduce((a,b)=>a+b,0)/v.length:null;
const points=(cs,qids)=>cs.flatMap(c=>c.scores.flatMap(r=>qids.map(i=>r[i]).filter(good)));
const stat=(cs,qs)=>{const a=points(cs,qs);return{avg:mean(a),positive:a.length?100*a.filter(v=>v>=4).length/a.length:null,count:a.length}};
const f=(x,n=2)=>x===null||!Number.isFinite(x)?'—':x.toFixed(n);
const percent=x=>x===null?'—':f(x,1)+'%';
const ratio=(a,b)=>b>0?100*a/b:null;
const dated=s=>{const x=String(s||'').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);return x?x[1]+x[2].padStart(2,'0')+x[3].padStart(2,'0'):''};
const label=v=>v==='legacy'?'변경 전 (11문항)':'변경 후 (8문항)';
const total=cs=>cs.reduce((a,c)=>a+c.scores.length,0);
function getList(){let a=[...legacy,...live];const v=$('aVersion').value,y=$('aYear').value;return a.filter(c=>(v==='all'||c.version===v)&&(y==='all'||dated(c.date).startsWith(y))).sort((a,b)=>dated(a.date).localeCompare(dated(b.date)));}
function setYears(){const el=$('aYear'),prev=el.value;el.innerHTML='<option value="all">전체 연도</option>'+[...new Set([...legacy,...live].map(c=>dated(c.date).slice(0,4)).filter(Boolean))].sort().reverse().map(x=>'<option value="'+E(x)+'">'+E(x)+'년</option>').join('');if([...el.options].some(x=>x.value===prev))el.value=prev;}
function groupLive(j){const m=new Map();(j.responses||[]).forEach(r=>{const k=(r.course||'(과정 미지정)')+'|'+(r.date||'');if(!m.has(k))m.set(k,{id:'live-'+k,version:'current',title:r.course||'(과정 미지정)',date:r.date||'',instr:'',n:null,scores:[],benefits:[],other:[],key:k});const c=m.get(k);c.scores.push(r.sc||{});if(String(r.c1||'').trim())c.benefits.push(String(r.c1));if(String(r.c2||'').trim())c.other.push(String(r.c2));if(Number(r.n)>0)c.n=Math.max(c.n||0,Number(r.n));});return [...m.values()];}
window.ArchiveActive=j=>{live=groupLive(j);notes=j.notes||[];if(ready){setYears();render();}};
async function req(action,payload){
 const opt=payload?{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,key,payload})}:undefined;
 const url=payload?SURVEY_API:SURVEY_API+'?action='+encodeURIComponent(action)+'&key='+encodeURIComponent(key);
 const r=await fetch(url,opt),j=await r.json();if(!j.ok)throw Error(j.error||'인증 또는 서버 배포 상태를 확인해 주세요.');return j;
}
function validate(j){if(!j||j.schema!=='kdual-legacy-v1'||!Array.isArray(j.courses)||!j.courses.length)throw Error('기존 양식 등록용 JSON 파일이 아닙니다.');const set=new Set();j.courses.forEach(c=>{if(c.version!=='legacy'||!c.title||!c.id||set.has(c.id)||!Array.isArray(c.scores)||!c.scores.length||c.scores.some(r=>ids('legacy').some(k=>!Object.hasOwn(r,k)||(r[k]!==null&&!good(r[k]))))||!Array.isArray(c.benefits)||!Array.isArray(c.other))throw Error('등록 파일에 잘못된 자료가 있습니다.');set.add(c.id);});return j;}
const card=(t,v,sub='')=>'<div class="kpi-card"><div class="kl">'+E(t)+'</div><div class="kv">'+E(v)+'</div><div class="ks">'+E(sub)+'</div></div>';
function render(){const list=getList(),v=$('aVersion').value,known=list.filter(c=>c.n!==null&&c.n>0),cap=known.reduce((a,c)=>a+c.n,0);
 $('aKpi').innerHTML=card('운영 회차',list.length+'회','회차 단위')+card('누적 응답',total(list)+'건','중복 수강생 포함')+card('응답률',known.length===list.length&&list.length?percent(ratio(total(list),cap)):'—',known.length===list.length?'전체 수강인원 기준':'수강인원 확인 필요 '+(list.length-known.length)+'회');
 const versions=v==='all'?['legacy','current']:[v];
 $('aSummary').innerHTML=versions.map(ver=>{let g=list.filter(c=>c.version===ver);if(!g.length)return '<div class="card"><h2>'+label(ver)+'</h2><p class="mut">등록된 데이터가 없습니다.</p></div>';const x=stat(g,ids(ver));return '<div class="card"><h2>'+label(ver)+' · '+g.length+'회</h2><div class="kpi-grid">'+card('종합 만족도',f(x.avg)+'점','전체 유효 점수 평균')+card('100점 환산',f((x.avg-1)*25,1)+'점')+card('긍정 응답률',percent(x.positive),'4·5점 비율')+'</div>'+cats(ver).map(([t,q])=>{let y=stat(g,q.map(x=>x[0]));return '<div class="ib"><span class="lb">'+E(t)+'</span><span class="tr"><i style="width:'+Math.max(0,(y.avg||0)/5*100)+'%;background:#3379b7"></i></span><b>'+f(y.avg)+'</b></div>';}).join('')+'</div>';}).join('');
 $('aTrend').innerHTML=list.length?list.map(c=>{const m=stat([c],ids(c.version)).avg;return '<div class="ib"><span class="lb">'+E(c.date)+' · '+E(c.title)+'</span><span class="tr"><i style="width:'+((m||0)/5*100)+'%;background:'+(c.version==='legacy'?'#758ea5':'#3379b7')+'"></i></span><b>'+f(m)+'</b></div>';}).join(''):'<p class="mut">조회할 자료가 없습니다.</p>';
 $('aTable').innerHTML='<tr><th>연수일자</th><th class="l">과정명</th><th>양식</th><th>수강</th><th>응답</th><th>응답률</th><th>종합 만족도</th><th>상세</th></tr>'+list.map((c,i)=>'<tr><td>'+E(c.date)+'</td><td class="l">'+E(c.title)+'</td><td>'+E(label(c.version))+'</td><td>'+E(c.n??'—')+'</td><td>'+c.scores.length+'</td><td>'+percent(ratio(c.scores.length,c.n))+'</td><td>'+f(stat([c],ids(c.version)).avg)+'</td><td><button class="btn sec" type="button" data-i="'+i+'">보기</button></td></tr>').join('');
 $('aTable').querySelectorAll('button').forEach(b=>b.onclick=()=>{const c=list[+b.dataset.i];if(c.version==='current'&&window.OpenCourseReport){window.OpenCourseReport(c.key);return;}detail(c);});
 if(selected&&!list.some(x=>x.id===selected.id)){selected=null;$('aDetail').classList.add('hide');}
 performanceRender();
}
function detail(c){selected=c;const s=stat([c],ids(c.version));
 $('aDetail').classList.remove('hide');$('aDetailContent').innerHTML='<h2>직무연수 만족도 조사 결과보고서</h2><h3>'+E(c.title)+'</h3><p>'+E(c.date)+' | 강사: '+E(c.instr||'미확인')+'</p><p>설문 양식: '+label(c.version)+' | 수강 '+E(c.n??'미확인')+'명 / 응답 '+c.scores.length+'명 (응답률 '+percent(ratio(c.scores.length,c.n))+')</p><div class="kpi-grid">'+card('종합 만족도',f(s.avg)+'점')+card('긍정 응답률',percent(s.positive))+card('100점 환산',f((s.avg-1)*25,1)+'점')+'</div><div class="scroll"><table><tr><th>문항</th><th class="l">설문 내용</th><th>평균</th><th>유효 응답</th><th>긍정률</th><th>5~1점 분포</th></tr>'+cats(c.version).map(([t,qs])=>'<tr class="cat"><td colspan="6" class="l">'+E(t)+' · '+f(stat([c],qs.map(q=>q[0])).avg)+'점</td></tr>'+qs.map(([id,txt])=>{let a=points([c],[id]),x=stat([c],[id]);return '<tr><td>'+E(id)+'</td><td class="l">'+E(txt)+'</td><td>'+f(x.avg)+'</td><td>'+x.count+'</td><td>'+percent(x.positive)+'</td><td>'+[5,4,3,2,1].map(v=>a.filter(x=>x===v).length).join(' / ')+'</td></tr>';}).join('')).join('')+'</table></div>'+[['가장 유익했던 점',c.benefits],['기타 의견',c.other]].map(([t,aa])=>'<h3>'+t+'</h3>'+((aa||[]).length?'<ul>'+aa.map(a=>'<li style="white-space:pre-wrap">'+E(a)+'</li>').join('')+'</ul>':'<p class="mut">기록된 의견 없음</p>')).join('')+'<p class="mut">응답 점수와 의견은 개인별 연결 근거가 없어 별도로 보관합니다. 무응답은 평균에서 제외됩니다.</p>';
 const oldNote=notes.find(n=>n.course===c.title&&n.date===c.date);
 const txt=oldNote?oldNote.text:'';
 $('aDetailContent').insertAdjacentHTML('beforeend','<h3>개선점 및 조치사항 (환류)</h3><p id="aSavedNote" style="white-space:pre-wrap">'+E(txt||'작성된 환류 계획이 없습니다.')+'</p><div class="noprint"><textarea id="aNote" maxlength="3000" placeholder="개선점 및 조치사항 입력">'+E(txt)+'</textarea><p><button id="aSaveNote" class="btn sec" type="button" '+(preview?'disabled':'')+'>환류 계획 저장</button> <span id="aNoteStatus" class="mut"></span></p></div>');
 $('aSaveNote').onclick=async()=>{if(preview)return;const text=$('aNote').value.trim();$('aSaveNote').disabled=true;try{const r=await fetch(SURVEY_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'note',key,course:c.title,date:c.date,text})});if(!(await r.json()).ok)throw Error('저장 실패');notes=notes.filter(n=>n.course!==c.title||n.date!==c.date);notes.push({course:c.title,date:c.date,text});$('aSavedNote').textContent=text||'작성된 환류 계획이 없습니다.';$('aNoteStatus').textContent='저장되었습니다.';performanceRender();}catch(e){$('aNoteStatus').textContent=e.message;}finally{$('aSaveNote').disabled=false;}};
 $('aDetail').scrollIntoView({behavior:'smooth',block:'start'});}
function csv(){const q=v=>'"'+String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';const rows=[['연수일자','과정명','설문 양식','수강인원','응답건수','응답률','종합만족도','긍정응답률'],...getList().map(c=>{const s=stat([c],ids(c.version));return[c.date,c.title,label(c.version),c.n,c.scores.length,percent(ratio(c.scores.length,c.n)),f(s.avg),percent(s.positive)]})];const a=document.createElement('a');const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='직무연수_통합현황.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function init(){if(ready)return;ready=true;$('aVersion').onchange=render;$('aYear').onchange=render;$('aCsv').onclick=csv;$('aPrint').onclick=()=>window.print();$('aClose').onclick=()=>{selected=null;$('aDetail').classList.add('hide')};$('aPrintDetail').onclick=()=>{document.body.classList.add('archive-print-detail');window.print();document.body.classList.remove('archive-print-detail')};$('aFile').onchange=async()=>{pending=null;$('aImport').disabled=true;try{let f=$('aFile').files[0];if(!f)return;pending=validate(JSON.parse(await f.text()));$('aStatus').textContent='검증 대상 '+pending.courses.length+'회 / '+total(pending.courses)+'건. '+(preview?'미리보기만 가능합니다.':'등록 버튼을 누르면 관리자 저장소에 추가합니다.');$('aImport').disabled=preview;if(preview){legacy=pending.courses;setYears();render();}}catch(e){$('aStatus').textContent=e.message}};$('aImport').onclick=async()=>{if(!pending||preview)return;if(!confirm('기존 데이터를 변경하지 않고 과거 자료 '+pending.courses.length+'회차를 추가할까요?'))return;$('aImport').disabled=true;try{let j=await req('legacyImport',pending);$('aStatus').textContent='등록 '+j.added+'회 / 기존 동일 자료 '+j.skipped+'회. 완료했습니다.';legacy=(await req('legacyResults')).courses;archiveState='ok';$('aLoadStatus').textContent='과거 자료 '+legacy.length+'회 조회 완료';pending=null;setYears();render();}catch(e){$('aStatus').textContent=e.message;$('aImport').disabled=false;}};}
window.ArchiveStart=async k=>{key=k;init();try{legacy=(await req('legacyResults')).courses;archiveState='ok';$('aStatus').textContent='과거 자료 조회 완료: '+legacy.length+'회';$('aLoadStatus').textContent='과거 자료 '+legacy.length+'회 조회 완료';}catch(e){archiveState='error';$('aStatus').textContent='과거 자료 연결 실패: '+e.message+' (새 Apps Script 버전 배포 필요 가능)';$('aLoadStatus').textContent=legacy.length?'과거 자료 새로고침 실패. 마지막 조회 자료 '+legacy.length+'회와 운영 자료를 표시합니다.':'과거 자료 연결 실패. 기존 운영 데이터만 표시합니다.';}setYears();render();};
window.ArchivePreview=j=>{preview=true;archiveState='preview';init();legacy=validate(j).courses;$('aImport').disabled=true;$('aStatus').textContent='로컬 미리보기: 운영 사이트와 연결되지 않습니다.';$('aLoadStatus').textContent='로컬 자료 '+legacy.length+'회 / 운영 사이트 연결 없음';setYears();render();};
// 성과평가 현황: 인증된 기존 데이터만 읽으며 추가 API·저장·전송을 하지 않는다.
let reportReady=false,reportRows=[],reportText='',reportSections=[],archiveState='loading';
const rMonth=c=>Number(dated(c.date).slice(4,6))||0;
const rQuarter=m=>Math.ceil(m/3);
const rPeriodName={all:'연간',h1:'상반기',h2:'하반기',q1:'1분기',q2:'2분기',q3:'3분기',q4:'4분기'};
const rRate=(cs)=>{let known=cs.filter(c=>Number.isInteger(c.n)&&c.n>0&&c.n>=c.scores.length);let cap=known.reduce((s,c)=>s+c.n,0);return{known,cap,n:total(known),missing:cs.length-known.length,rate:cs.length&&known.length===cs.length?ratio(total(cs),cap):null}};
const rNote=c=>notes.find(n=>n.course===c.title&&n.date===c.date&&String(n.text||'').trim());
const rType=c=>{const m=String(c.title||'').match(/^\s*\[(필수|선택)\]/);return m?m[1]:'미분류'};
function rTable(headers,rows){return '<thead><tr>'+headers.map(t=>'<th>'+E(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>'<td'+(i===1?' class="l"':'')+'>'+E(x)+'</td>').join('')+'</tr>').join('')+'</tbody>';}
function rSelectYears(){const el=$('rYear');if(!el)return;const prev=el.value;const list=[...new Set([...legacy,...live].map(c=>dated(c.date).slice(0,4)).filter(Boolean))].sort().reverse();el.innerHTML='<option value="all">전체 연도</option>'+list.map(y=>'<option value="'+E(y)+'">'+E(y)+'년</option>').join('');el.value=list.includes(prev)?prev:(prev==='all'&&reportReady?'all':list[0]||'all');if(!reportReady&&list.length)el.value=list[0];}
function rGoal(){const b=$('rBasis').value.trim(),t=$('rTarget').value,a=$('rActual').value,n=Number(t),m=Number(a);if(b&&t!==''&&a!==''&&Number.isInteger(n)&&n>0&&Number.isInteger(m)&&m>=0)return{b,n,m,rate:m/n*100};return null;}
const rOfficialFields=[['rGraduates','수료인원(중복 제외)','명'],['rCerts','이수증 발급인원','명'],['rOrgs','참여기관 수','개']];
function rOfficial(){return rOfficialFields.flatMap(([id,t,u])=>{const v=$(id).value,n=Number(v);return v!==''&&Number.isInteger(n)&&n>=0&&n<=1000000?[[t,n,u]]:[];});}
function rResetGoal(){['rBasis','rTarget','rActual',...rOfficialFields.map(x=>x[0])].forEach(id=>{$(id).value='';});}
function performanceRender(){
 if(!$('p7'))return;
 if(!reportReady){rSelectYears();reportReady=true;$('rYear').onchange=()=>{rResetGoal();performanceRender()};$('rPeriod').onchange=()=>{rResetGoal();performanceRender()};['rBasis','rTarget','rActual',...rOfficialFields.map(x=>x[0])].forEach(id=>$(id).oninput=performanceRender);$('rCsv').onclick=performanceCsv;$('rPrint').onclick=()=>window.print();$('rCopy').onclick=async()=>{try{await navigator.clipboard.writeText(reportText);$('rCopyStatus').textContent='복사했습니다.'}catch(e){$('rCopyStatus').textContent='복사할 수 없습니다. 아래 문구를 직접 선택해 복사하세요.';}};}else rSelectYears();
 const year=$('rYear').value,period=$('rPeriod').value,scope=(year==='all'?'전체 연도':year+'년')+' '+rPeriodName[period];
 const all=[...legacy,...live], undated=all.filter(c=>!dated(c.date)||rMonth(c)<1||rMonth(c)>12);
 const rows=all.filter(c=>{const d=dated(c.date),m=rMonth(c);return (year==='all'||d.startsWith(year))&&(period==='all'||(m>=1&&m<=12&&(period==='h1'?m<=6:period==='h2'?m>=7:rQuarter(m)===Number(period.slice(1)))));}).sort((a,b)=>dated(a.date).localeCompare(dated(b.date)));reportRows=rows;
 const rr=rRate(rows),groups=['legacy','current'].map(v=>({v,c:rows.filter(c=>c.version===v)})).filter(g=>g.c.length),n=total(rows),goal=rGoal(),official=rOfficial(),feedback=rows.filter(rNote),unknown=rows.filter(c=>!rr.known.includes(c));
 const individual=rows.flatMap(c=>points([c],ids(c.version))),aggregate=mean(individual);
 const feedOld=rows.filter(c=>c.version==='legacy').reduce((s,c)=>s+(c.benefits||[]).filter(x=>String(x||'').trim()).length+(c.other||[]).filter(x=>String(x||'').trim()).length,0);
 const currentRows=rows.filter(c=>c.version==='current'),feedNew=currentRows.reduce((s,c)=>s+(c.benefits||[]).filter(x=>String(x||'').trim()).length+(c.other||[]).filter(x=>String(x||'').trim()).length,0);
 const kind=['필수','선택','미분류'].map(t=>[t,rows.filter(c=>rType(c)===t).length]);
 $('rTitle').textContent=scope+' 직무연수 운영 현황';
 $('rScope').textContent=archiveState==='ok'?'등록된 설문 데이터 기준 · 회차별 응답 누적':archiveState==='preview'?'로컬 검토용 자료 · 운영 데이터 미연결':'과거 자료 조회 상태를 확인하세요. 현재 화면의 조회 가능한 데이터만 사용합니다.';
 $('rKpi').innerHTML=card('운영 실적',rows.length+'회','등록된 설문 회차')+card('누적 응답',n+'건','중복 수강생 포함')+card('전체 응답률',percent(rr.rate),rr.missing?'수강인원 확인 필요 '+rr.missing+'회':'전체 수강인원 확인')+card('설문 양식별 실적',groups.map(g=>g.c.length+'회').join(' / ')||'—',groups.map(g=>label(g.v)).join(' / '))+card('환류 기록 입력',feedback.length+'회','조치 완료 여부 별도 확인')+card('유효 객관식 점수',individual.length.toLocaleString('ko-KR')+'건','문항별 유효 점수 개수');
 $('rCoverage').textContent='수강인원 확인 '+rr.known.length+'/'+rows.length+'회'+(rr.known.length?' · 확인된 회차의 수강 '+rr.cap+'명 / 응답 '+rr.n+'건 (응답률 '+percent(ratio(rr.n,rr.cap))+')':'')+(rr.missing?' · 전체 응답률 산출 보류':'');
 $('rGoalResult').innerHTML=goal?'<div class="r-summary"><b>'+E(goal.b)+'</b> · 목표 '+goal.n+'회 / 인정 실적 '+goal.m+'회 · 달성률 <b>'+f(goal.rate,2)+'%</b><p class="mut">사용자 입력 실적 (공식 자료 대조 필요)</p></div>':'<p class="mut">평가 기준, 목표 및 인정 실적을 입력하면 달성률이 산출됩니다.</p>';
 $('rOfficialResult').innerHTML=official.length?'<div class="r-summary">'+official.map(([t,n,u])=>E(t)+' <b>'+n.toLocaleString('ko-KR')+u+'</b>').join(' · ')+'<p class="mut">담당자 직접 입력 (설문 집계와 별개)</p></div>':'<p class="mut">별도 확인 실적 미입력</p>';
 const months=Array.from({length:12},(_,i)=>{const m=i+1,g=rows.filter(c=>rMonth(c)===m);return {m,g,n:total(g),r:rRate(g)}});
 const max=Math.max(1,...months.map(x=>x.g.length));
 $('rMonths').innerHTML='<div class="r-chart" aria-label="월별 운영 회차">'+months.map(x=>'<div><span class="r-chart-value">'+x.g.length+'</span><div class="r-track"><div class="r-fill" style="height:'+(x.g.length/max*100)+'%"></div></div><span>'+x.m+'월</span></div>').join('')+'</div>';
 const mh=['기간','운영(회)','응답(건)','수강(명)','응답률','수강인원 미확인(회)'];
 const mr=[...Array.from({length:4},(_,i)=>{const g=rows.filter(c=>rQuarter(rMonth(c))===i+1),q=rRate(g);return[(i+1)+'분기',g.length,total(g),q.missing?'—':q.cap,percent(q.rate),q.missing];}),['합계',rows.length,n,rr.missing?'—':rr.cap,percent(rr.rate),rr.missing]];
 $('rPeriodTable').innerHTML=rTable(mh,mr);
 const sh=['설문 양식 / 영역','회차','응답(건)','5점 평균','100점 환산','긍정률','유효 점수(건)'];
 const sr=[];groups.forEach(g=>{const s=stat(g.c,ids(g.v));sr.push([label(g.v),g.c.length,total(g.c),f(s.avg),s.avg===null?'—':f((s.avg-1)*25,1),percent(s.positive),s.count]);cats(g.v).forEach(([t,qs])=>{const x=stat(g.c,qs.map(q=>q[0]));sr.push(['  '+t,'','',f(x.avg),x.avg===null?'—':f((x.avg-1)*25,1),percent(x.positive),x.count]);});});
 $('rSatisfaction').innerHTML='<div class="scroll"><table>'+rTable(sh,sr)+'</table></div>'+(groups.length>1?'<p class="mut">참고: 전체 유효 점수 통합 평균 '+f(aggregate)+'점 (서로 다른 설문 문항과 응답 수를 함께 계산한 수치로, 공식 종합 만족도 또는 동일 지표 비교 값으로 사용하지 않습니다.)</p>':'');
 const ch=['연수일자','과정명','구분(명칭 표시)','설문 양식','수강(명)','응답(건)','응답률','만족도','긍정률','환류 기록'];
 const cr=rows.map(c=>{const s=stat([c],ids(c.version)),r=rRate([c]);return[c.date,c.title,rType(c),label(c.version),r.missing?'—':r.cap,c.scores.length,percent(r.rate),f(s.avg),percent(s.positive),rNote(c)?'작성':'미작성']});
 $('rCourses').innerHTML=rTable(ch,cr);
 const nh=['연수일자','과정명','설문 양식','환류 기록'];
 const nr=feedback.map(c=>[c.date,c.title,label(c.version),rNote(c).text]);
 $('rFeedback').innerHTML='<div class="r-summary">변경 전 의견 묶음 '+feedOld+'건 · 변경 후 자유 의견 입력 항목 '+feedNew+'건 · 환류 기록 '+feedback.length+'/'+rows.length+'회</div>'+(nr.length?'<div class="scroll"><table>'+rTable(nh,nr)+'</table></div>':'<p class="mut">선택 기간에 저장된 환류 기록이 없습니다.</p>');
 reportText=scope+' 직무연수 만족도조사 운영 현황\n'
 +'○ 직무연수 만족도조사 자료 총 '+rows.length+'회차, 누적 응답 '+n+'건 확보(회차별 응답 건수, 중복 수강생 포함).\n'
 +(goal?'○ '+goal.b+' 목표 '+goal.n+'회 대비 인정 실적 '+goal.m+'회, 달성률 '+f(goal.rate,2)+'%(사용자 입력 기준).\n':'')
 +(official.length?'○ 별도 확인 실적: '+official.map(([t,n,u])=>t+' '+n+u).join(', ')+'(사용자 입력 기준).\n':'')
 +groups.map(g=>{const s=stat(g.c,ids(g.v));return '○ '+label(g.v)+' '+g.c.length+'회, 종합 만족도 '+f(s.avg)+'점, 긍정 응답률 '+percent(s.positive)+'.';}).join('\n')+'\n'
 +(rr.rate!==null?'○ 수강 '+rr.cap+'명 중 '+n+'건 응답, 응답률 '+percent(rr.rate)+'.\n':'○ 전체 응답률은 수강인원 미확인 '+rr.missing+'회차가 있어 산출 보류.'+(rr.known.length?' 확인된 '+rr.known.length+'회차의 응답률 '+percent(ratio(rr.n,rr.cap))+'.':'')+'\n')
 +'○ 환류 기록 '+feedback.length+'회차 확인(조치 완료 여부와 구분).\n'
 +'※ 설문 변경 전·후 평가 문항이 상이하며, 회차별 응답 건수는 중복 제외 수료인원과 다릅니다.';
 $('rText').textContent=reportText;
 $('rQuality').innerHTML='<ul><li>과정명 접두어 기준 필수 '+kind[0][1]+'회, 선택 '+kind[1][1]+'회, 미분류 '+kind[2][1]+'회. 실제 사업상 구분과 일치 여부 확인 필요.</li><li>수강인원 미확인 또는 불일치 '+unknown.length+'회: '+E(unknown.map(c=>c.date+' '+c.title).join(' / ')||'없음')+'</li><li>일자 미확인 자료 '+undated.length+'회(전체 자료 기준). 기간별 집계 확인 필요.</li><li>고유 수료인원, 참여기관 수, 공식 목표·인정 실적은 설문만으로 확정할 수 없습니다.</li></ul>';
 reportSections=[['성과평가 보고서용 운영 현황',scope],['운영회차',rows.length],['누적응답(건, 중복 포함)',n],['전체 응답률',percent(rr.rate)],['수강인원 미확인(회)',rr.missing],['수강인원 확인 회차만의 수강',rr.cap],['수강인원 확인 회차만의 응답',rr.n],['확인 회차 응답률',percent(ratio(rr.n,rr.cap))],['환류 기록(회)',feedback.length],...official.map(([t,n,u])=>['직접 입력 '+t+'('+u+')',n]),...(goal?[['직접 입력 평가 기준',goal.b],['목표',goal.n],['인정 실적',goal.m],['달성률',f(goal.rate,2)+'%']]:[]),[],['분기별 현황'],mh,...mr,[],['양식별 만족도'],sh,...sr,[],['과정별 운영 현황'],ch,...cr,[],['환류 기록'],nh,...nr,[],['보고서 문구'],[reportText]];
}
function performanceCsv(){const q=v=>'"'+String(v??'').replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+reportSections.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='직무연수_성과평가_운영현황.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

})();
