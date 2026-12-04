// subjectnotify - ホーム (dashboard.html) 専用ロジック Vanilla JS のみ
let NC_USERNAME = '', NC_TIMETABLE = [], NC_NOTIFIED = new Set(), NC_PROFILE = null;

function ncGetNextClass(){
  const now = new Date(); const candidates = [];
  for(let add=0; add<8; add++){
    const d = new Date(now); d.setDate(now.getDate()+add);
    NC_TIMETABLE.filter(c=>c.day===d.getDay()).forEach(c=>{
      const [h,m]=c.time.split(':').map(Number);
      const dt=new Date(d); dt.setHours(h,m,0,0);
      if(dt>now) candidates.push({...c, date:dt});
    });
    if(candidates.length) break;
  }
  candidates.sort((a,b)=>a.date-b.date);
  return candidates[0] || null;
}
function ncPeriodLabelFor(c){
  const p = (c.period ? ncPeriodFor(NC_PROFILE, c.period) : null) || ncPeriodByStart(NC_PROFILE, c.time);
  return p ? {label:`${p.period}限`, range:`${p.start}〜${p.end}`, end:p.end} : {label:'', range:c.time, end:''};
}
function ncRenderDashboard(){
  const clock = document.getElementById('clock');
  if(clock) clock.textContent = new Date().toLocaleString('ja-JP');
  const now = new Date();
  const today = NC_TIMETABLE.filter(c=>c.day===now.getDay()).sort((a,b)=>a.time.localeCompare(b.time));
  document.getElementById('todayList').innerHTML = today.length ? today.map(c=>{
    const pl = ncPeriodLabelFor(c);
    return `<div class="class-item"><div><b>${pl.label ? pl.label+' ' : ''}${pl.range} ${ncEscapeHtml(c.subject)}</b><br><small>📍 ${ncEscapeHtml(c.room||'-')} / 🔔 ${ncEscapeHtml(c.items||'-')}</small></div></div>`;
  }).join('')
    : '<p>今日の授業はありません。<a href="timetable.html">時間割を登録</a>してください。</p>';
  const next = ncGetNextClass();
  const box = document.getElementById('nextClass');
  if(!next){ box.innerHTML='<p class="next-subject">次の授業はありません</p>'; return; }
  const diffMin = Math.round((next.date-now)/60000);
  const npl = ncPeriodLabelFor(next);
  box.innerHTML = `<p class="next-subject">${ncEscapeHtml(next.subject)} <small>あと ${diffMin}分</small></p>
    <p>🕐 ${next.date.toLocaleDateString('ja-JP')} ${npl.label ? npl.label+' ' : ''}${npl.range}</p>
    <p>📍 場所: ${ncEscapeHtml(next.room||'未設定')}</p>
    <p>🔔 持ち物: ${ncEscapeHtml(next.items||'未設定')}</p>
    ${next.memo?`<p>📝 ${ncEscapeHtml(next.memo)}</p>`:''}`;
  const before = Number(NC_PROFILE && NC_PROFILE.notifyBefore || 10);
  if(diffMin===before && !NC_NOTIFIED.has(next.id+next.date.toDateString())){
    NC_NOTIFIED.add(next.id+next.date.toDateString());
    if('Notification' in window && Notification.permission==='granted')
      new Notification(`次の授業: ${next.subject}`, {body:`${next.time} ${next.room||''} 持ち物: ${next.items||''}`});
  }
}
(async()=>{
  await ncInitFirebase(); ncRenderNav('dashboard.html');
  // 共有リンク ?user= で開かれた場合は閲覧モード (そのユーザの時間割を表示)
  const shared = new URLSearchParams(location.search).get('user');
  NC_USERNAME = shared || ncCurrentUsername();
  if(!NC_USERNAME){ location.href='login.html'; return; }
  NC_PROFILE = await ncLoadProfile(NC_USERNAME);
  if(!NC_PROFILE && !shared){ location.href='register.html'; return; }
  NC_TIMETABLE = await ncLoadTimetable(NC_USERNAME);
  ncRenderDashboard();
  setInterval(ncRenderDashboard, 30000);
})();
