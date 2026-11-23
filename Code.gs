/** 구글 시트에 연결된 Apps Script (확장 프로그램 > Apps Script). README 참고. */
const IDS = ['1-1','1-2','1-3','1-4','2-1','2-2','3-1','3-2'];
const DEFAULT = {title:'가립회계법인 사업회계실무(e나라도움 활용)', date:'2026.11.20.(금)',
  instr:'① 한국재정정보원 수원재정도움센터 김일식 강사(2H)\n② 가립회계법인 권상윤 회계사(4H)', n:0};

function ss_(){ return SpreadsheetApp.getActiveSpreadsheet(); }
function resSheet_(){ let s = ss_().getSheetByName('응답');
  if(!s){ s = ss_().insertSheet('응답'); s.appendRow(['제출시각'].concat(IDS, ['건의사항','희망과정','과정명','연수일자','수강인원'])); s.setFrozenRows(1); }
  if(s.getRange('L1').getValue() === '') s.getRange('L1:M1').setValues([['과정명','연수일자']]);
  if(s.getMaxColumns() < 14) s.insertColumnsAfter(s.getMaxColumns(), 14 - s.getMaxColumns());
  if(s.getRange(1,14).getValue() === '') s.getRange(1,14).setValue('수강인원');
  return s; }
function cfgSheet_(){ let s = ss_().getSheetByName('설정');
  if(!s){ s = ss_().insertSheet('설정'); s.getRange('A1:B4').setValues([['title',DEFAULT.title],['date',DEFAULT.date],['instr',DEFAULT.instr],['n',DEFAULT.n]]); } return s; }
function catSheet_(){ let s = ss_().getSheetByName('과정목록');
  if(!s){ s = ss_().insertSheet('과정목록'); s.appendRow(['과정명','강사']); s.setFrozenRows(1); } return s; }
function noteSheet_(){ let s = ss_().getSheetByName('환류');
  if(!s){ s = ss_().insertSheet('환류'); s.getRange('A:B').setNumberFormat('@'); s.appendRow(['과정명','연수일자','개선점 및 조치사항','수정시각']); s.setFrozenRows(1); } return s; }
function notes_(){ return noteSheet_().getDataRange().getValues().slice(1).filter(r => r[0] || r[1] || r[2]).map(r => ({course:String(r[0]||''), date:String(r[1]||''), text:String(r[2]||''),
  at: r[3] instanceof Date ? Utilities.formatDate(r[3],'Asia/Seoul','yyyy-MM-dd HH:mm') : String(r[3]||'')})); }
function upsertNote_(c, dt, t){ const s = noteSheet_(), v = s.getDataRange().getValues(), now = new Date();
  for(let i=1;i<v.length;i++){ if(String(v[i][0]) === c && String(v[i][1]) === dt){ s.getRange(i+1,3,1,2).setValues([[t, now]]); return; } }
  s.appendRow([c, dt, t, now]); }
// 셀 수식 주입 방지: 선행 = + - @ 앞에 작은따옴표 추가
function safe_(s, max){ s = String(s||'').slice(0, max||1000); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function catalog_(){ return catSheet_().getDataRange().getValues().slice(1).filter(r => r[0]).map(r => ({title:String(r[0]), instr:String(r[1]||'')})); }
function upsertCat_(t, ins){ const s = catSheet_(), v = s.getDataRange().getValues();
  for(let i=1;i<v.length;i++){ if(v[i][0] === t){ s.getRange(i+1,2).setValue(ins); return; } }
  if(t) s.appendRow([t, ins]); }
function course_(){ const o = {}; cfgSheet_().getRange('A1:B4').getValues().forEach(r => o[r[0]] = r[1]); o.n = Number(o.n)||0; return o; }
function isAdmin_(k){ const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY'); return !!key && k === key; }
function json_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e){
  const a = (e.parameter||{}).action;
  if(a === 'course') return json_(course_());
  if(a === 'results'){
    if(!isAdmin_(e.parameter.key)) return json_({ok:false});
    const rows = resSheet_().getDataRange().getValues().slice(1).map(r => {
      const sc = {}; IDS.forEach((id,i) => { if(r[i+1] !== '') sc[id] = Number(r[i+1]); });
      return {at: r[0] instanceof Date ? Utilities.formatDate(r[0],'Asia/Seoul','yyyy-MM-dd HH:mm') : r[0], sc:sc, c1:r[9]||'', c2:r[10]||'', course:String(r[11]||''), date:String(r[12]||''), n:Number(r[13])||0};
    });
    return json_({ok:true, course:course_(), responses:rows, catalog:catalog_(), notes:notes_()});
  }
  return json_({ok:false});
}

function doPost(e){
  let d; try { d = JSON.parse(e.postData.contents); } catch(err){ return json_({ok:false}); }
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if(d.action === 'course'){
      if(!isAdmin_(d.key)) return json_({ok:false});
      cfgSheet_().getRange('B1:B4').setValues([[String(d.title||'')],[String(d.date||'')],[String(d.instr||'')],[Number(d.n)||0]]);
      upsertCat_(String(d.title||'').trim(), String(d.instr||''));
      return json_({ok:true});
    }
    if(d.action === 'note'){
      if(!isAdmin_(d.key)) return json_({ok:false});
      upsertNote_(safe_(d.course,300), safe_(d.date,100), safe_(d.text,3000));
      return json_({ok:true});
    }
    const row = [new Date()];
    for(const id of IDS){ const v = Number(d.sc && d.sc[id]); if(!(v>=1 && v<=5)) return json_({ok:false}); row.push(v); }
    const safe = s => safe_(s);
    const c = course_();
    row.push(safe(d.c1), safe(d.c2), safe(c.title), safe(c.date), Number(c.n)||0);
    resSheet_().appendRow(row);
    return json_({ok:true});
  } finally { lock.releaseLock(); }
}

/** 최초 1회 실행: 시트 준비 + 관리자 키 설정. 아래 문자열을 원하는 키로 바꾼 뒤 실행하세요. */
function setup(){
  resSheet_(); cfgSheet_();
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', '여기에_관리자_키_입력');
}
