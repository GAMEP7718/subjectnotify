// subjectnotify - 共通基盤 (全ページ共通) Vanilla JS のみ
// DB: サービス運営者が用意した1つのFirebaseプロジェクトを全ユーザ共通のDBとして使う
// (Firebase Authentication 匿名認証 + Firestore users/{username} / timetables/{username})
// 利用者が自分のFirebaseを接続する仕組みではない。configは運営者が firebase-config.js に1回だけ設定する
// 運営者がconfig未設定の場合はデモモード (localStorage) で全ページ動作する
let NC_DB = null, NC_USE_FIREBASE = false, NC_UID = '';

function ncInitFirebase(){
  const c = window.FIREBASE_CONFIG;
  if(!c || !c.apiKey) return Promise.resolve();
  return new Promise(resolve=>{
    try{
      firebase.initializeApp(c);
      firebase.auth().onAuthStateChanged(async user=>{
        if(user){ NC_UID = user.uid; }
        else { const cred = await firebase.auth().signInAnonymously(); NC_UID = cred.user.uid; }
        NC_DB = firebase.firestore(); NC_USE_FIREBASE = true; resolve();
      });
    }catch(e){ console.warn('Firebase init failed, fallback to localStorage', e); resolve(); }
  });
}
function ncCurrentUsername(){
  return new URLSearchParams(location.search).get('user') || localStorage.getItem('nc_user') || '';
}
function ncSetSession(username){ localStorage.setItem('nc_user', username); }
function ncLogout(){ localStorage.removeItem('nc_user'); location.href = 'index.html'; }
function ncEscapeHtml(s){ return String(s||'').replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function ncValidUsername(u){ return /^[A-Za-z0-9_-]{3,20}$/.test(u||''); }

// ---- プロフィール (ユーザ情報) ----
async function ncLoadProfile(username){
  if(!username) return null;
  if(NC_USE_FIREBASE && NC_DB){
    const doc = await NC_DB.collection('users').doc(username).get();
    return doc.exists ? doc.data() : null;
  }
  const raw = localStorage.getItem('nc_profile_' + username);
  return raw ? JSON.parse(raw) : null;
}
async function ncSaveProfile(profile){
  profile.updatedAt = new Date().toISOString();
  if(NC_USE_FIREBASE && NC_DB){
    await NC_DB.collection('users').doc(profile.username).set(profile, {merge:true});
  } else {
    localStorage.setItem('nc_profile_' + profile.username, JSON.stringify(profile));
    const users = JSON.parse(localStorage.getItem('nc_users') || '[]');
    if(!users.includes(profile.username)){ users.push(profile.username); localStorage.setItem('nc_users', JSON.stringify(users)); }
  }
  return profile;
}
async function ncDeleteAccount(username){
  if(NC_USE_FIREBASE && NC_DB){
    await NC_DB.collection('users').doc(username).delete();
    await NC_DB.collection('timetables').doc(username).delete().catch(()=>{});
  } else {
    localStorage.removeItem('nc_profile_' + username);
    localStorage.removeItem('nc_tt_' + username);
    const users = JSON.parse(localStorage.getItem('nc_users') || '[]').filter(u=>u!==username);
    localStorage.setItem('nc_users', JSON.stringify(users));
  }
  ncLogout();
}
// ---- 時間割 ----
async function ncLoadTimetable(username){
  if(NC_USE_FIREBASE && NC_DB){
    const doc = await NC_DB.collection('timetables').doc(username).get();
    return doc.exists ? (doc.data().classes || []) : [];
  }
  return JSON.parse(localStorage.getItem('nc_tt_' + username) || '[]');
}
async function ncSaveTimetable(username, timetable, notifyBefore){
  if(NC_USE_FIREBASE && NC_DB){
    await NC_DB.collection('timetables').doc(username).set({classes:timetable, notifyBefore:notifyBefore||10, updatedAt:new Date().toISOString()});
  } else {
    localStorage.setItem('nc_tt_' + username, JSON.stringify(timetable));
  }
}
// ---- 時限の時刻設定 (ユーザごとに保存) ----
// 大学ごとに時限の時刻は違うので、固定にせずユーザごとに profile.periods に保存する
function ncDefaultPeriods(){
  return [
    {period:1, start:'09:00', end:'10:30'},
    {period:2, start:'10:40', end:'12:10'},
    {period:3, start:'13:00', end:'14:30'},
    {period:4, start:'14:40', end:'16:10'},
    {period:5, start:'16:20', end:'17:50'},
    {period:6, start:'18:00', end:'19:30'}
  ];
}
function ncGetPeriods(profile){
  const periods = (profile && Array.isArray(profile.periods) && profile.periods.length) ? profile.periods : ncDefaultPeriods();
  return periods.slice().sort((a,b)=>a.period-b.period);
}
function ncPeriodFor(profile, periodNum){
  return ncGetPeriods(profile).find(p=>p.period===Number(periodNum)) || null;
}
function ncPeriodByStart(profile, startTime){
  return ncGetPeriods(profile).find(p=>p.start===startTime) || null;
}
async function ncSavePeriods(profile, periods){
  profile.periods = periods.slice().sort((a,b)=>a.period-b.period);
  await ncSaveProfile(profile);
  return profile.periods;
}
// 時限エディタを container に描画する (timetable.html / settings.html 共通)
// 保存ボタンは各ページ側で ncCollectPeriods(containerId) を呼んで保存する
function ncRenderPeriodEditor(containerId, profile){
  const el = document.getElementById(containerId);
  if(!el) return;
  el.innerHTML = ncGetPeriods(profile).map(p=>`
    <div class="row period-row" data-period="${p.period}">
      <span style="align-self:center;font-weight:700;min-width:44px">${p.period}限</span>
      <input type="time" class="period-start" value="${p.start}">
      <span style="align-self:center">〜</span>
      <input type="time" class="period-end" value="${p.end}">
      <button type="button" class="del period-del">削除</button>
    </div>`).join('')
    + '<div class="row"><button type="button" id="periodAddBtn" class="secondary">＋ 時限を追加</button></div>';
  el.querySelectorAll('.period-del').forEach(btn=>{
    btn.onclick = ()=>{ btn.closest('.period-row').remove(); ncRenumberPeriodRows(el); };
  });
  const add = document.getElementById('periodAddBtn');
  if(add) add.onclick = ()=>{
    const rows = el.querySelectorAll('.period-row');
    const next = rows.length + 1;
    const lastEnd = rows.length ? rows[rows.length-1].querySelector('.period-end').value : '17:50';
    const div = document.createElement('div');
    div.innerHTML = `<div class="row period-row" data-period="${next}">
      <span style="align-self:center;font-weight:700;min-width:44px">${next}限</span>
      <input type="time" class="period-start" value="${lastEnd}">
      <span style="align-self:center">〜</span>
      <input type="time" class="period-end" value="${lastEnd}">
      <button type="button" class="del period-del">削除</button></div>`;
    el.insertBefore(div.firstChild, add.closest('.row'));
    div.remove();
    el.querySelectorAll('.period-del').forEach(b=>{ b.onclick = ()=>{ b.closest('.period-row').remove(); ncRenumberPeriodRows(el); }; });
  };
}
function ncRenumberPeriodRows(el){
  el.querySelectorAll('.period-row').forEach((row,i)=>{
    row.dataset.period = i+1;
    row.querySelector('span').textContent = (i+1) + '限';
  });
}
function ncCollectPeriods(containerId){
  const el = document.getElementById(containerId);
  if(!el) return ncDefaultPeriods();
  const periods = [];
  el.querySelectorAll('.period-row').forEach((row,i)=>{
    const start = row.querySelector('.period-start').value;
    const end = row.querySelector('.period-end').value;
    if(start && end) periods.push({period:i+1, start, end});
  });
  return periods.length ? periods : ncDefaultPeriods();
}

// ---- 共通ヘッダー/ナビ ----
function ncRenderNav(active){
  const u = ncCurrentUsername();
  const links = u
    ? [['dashboard.html','ホーム'],['timetable.html','時間割編集'],['mypage.html','マイページ'],['settings.html','設定']]
    : [['index.html','トップ'],['register.html','新規登録'],['login.html','ログイン']];
  const nav = document.getElementById('globalNav');
  if(nav) nav.innerHTML = links.map(([h,t])=>`<a href="${h}" class="${active===h?'active':''}">${t}</a>`).join('')
    + (u ? `<button id="ncLogoutBtn" class="nav-logout">ログアウト</button>` : '');
  // ヘッダーには接続先DBなどの内部情報は表示しない (利用者には不要なため)
  const badge = document.getElementById('modeBadge');
  if(badge){
    if(u){ badge.textContent = `${u} さん`; }
    else { badge.style.display = 'none'; }
  }
  const btn = document.getElementById('ncLogoutBtn');
  if(btn) btn.onclick = ncLogout;
}
// 未登録ならログインへ誘導 (公開ページ以外)
async function ncRequireUser(){
  const u = ncCurrentUsername();
  if(!u){ location.href = 'login.html'; return null; }
  const p = await ncLoadProfile(u);
  if(!p){ location.href = 'register.html'; return null; }
  return p;
}
