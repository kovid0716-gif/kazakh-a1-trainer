// The Android app. Inside it window.KzApp is the bridge to the updater: version() and check().
// Installed apps of any age use window.KzPage: ready (set after the first render), back() and home() must keep working.
const APK='https://github.com/kovid0716-gif/kazakh-a1-trainer/releases/latest/download/kazakh-a1.apk';
function appBox(){
 return`<section class="sheet sec">${window.KzApp
  ?`<h2>Приложение</h2><p class="lead2">Версия ${esc(KzApp.version())}. Новые вопросы загружаются сами, когда есть интернет.</p><button class="btn" data-a="update">Проверить обновления</button>`
  :`<h2>Приложение для Android</h2><p class="lead2">Работает без интернета и само загружает новые вопросы. Прогресс в приложении отдельный, ответы с сайта туда не переходят.</p><a class="btn" href="${APK}">Скачать приложение</a>`}</section>`;
}
A.update=()=>KzApp.check();
window.KzPage={
 // Back: closes what is open on top of the page, otherwise says where the user is
 back(){
  const m=$('#dlg');
  if(m.open){m.close();return'closed'}
  if(bot.open){botShow(false);return'closed'}
  return view()==='home'?'home':'page';
 },
 home(){go('home')}
};
