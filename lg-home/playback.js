'use strict';
// HTML media features only; older webOS engines may expose no track-selection API.
(function () {
var storageKey='videoHistory.v1',history=[],active=null,oldHome=home,oldSection=openSection,oldClean=clean;
try { var saved=JSON.parse(localStorage.getItem(storageKey)||'[]');
  if(Array.isArray(saved))history=saved.filter(function(x){return x&&typeof x.url==='string'&&valid(x.url)&&typeof x.position==='number'&&isFinite(x.position)&&x.position>0&&typeof x.updated==='number'&&isFinite(x.updated);}).slice(0,100);
}catch(e){}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(history));}catch(e){statusNode.textContent='Продолжение просмотра не сохранено: локальная память недоступна.';}}
function entry(url){return history.filter(function(x){return x.url===url;})[0];}
// Never offer a resume point that loadedmetadata would refuse to seek to.
function resumable(position,duration){return position<duration-2;}
function forget(url){
  if(!entry(url))return;
  history=history.filter(function(x){return x.url!==url;});persist();
}
function remember(session,force){
  var v=session.video,now=Date.now();
  if(session.item.kind!=='Видео'||session.finished||!isFinite(v.duration)||v.duration<=0||!isFinite(v.currentTime)||v.currentTime<=0)return;
  if(!resumable(v.currentTime,v.duration)){
    session.lastSave=0;
    forget(session.item.url);
    return;
  }
  if(!force&&now-session.lastSave<5000)return;
  session.lastSave=now;history=history.filter(function(x){return x.url!==session.item.url;});
  history.unshift({url:session.item.url,position:v.currentTime,updated:now});history=history.slice(0,100);persist();
}
clean=function(){if(active){remember(active,true);active=null;}oldClean();};
function focusSource(url){var buttons=view.querySelectorAll('#list button[data-source]');for(var i=0;i<buttons.length;i++)if(buttons[i].getAttribute('data-source')===url){buttons[i].focus();break;}}
openSection=function(s){oldSection(s);var filtered=items.filter(function(x){return s==='Избранное'?x.favorite:x.kind===s;});var nodes=view.querySelectorAll('#list button');for(var i=0;i<filtered.length;i++)if(nodes[i*3])nodes[i*3].setAttribute('data-source',filtered[i].url);};
home=function(){oldHome();var recent=history.map(function(h){return items.filter(function(x){return x.kind==='Видео'&&x.url===h.url;})[0];}).filter(function(x){return !!x;}).slice(0,5);
  if(recent.length){var panel=document.createElement('section');panel.id='continue-viewing';var title=document.createElement('h2');title.textContent='Продолжить просмотр';panel.appendChild(title);view.appendChild(panel);recent.forEach(function(item){var h=entry(item.url);button(item.name+' · '+Math.floor(h.position/60)+':'+('0'+Math.floor(h.position%60)).slice(-2),function(){section='Видео';play(item);},panel);});}
};
function returnToList(session){openSection(session.section);focusSource(session.item.url);window.scrollTo(0,session.scroll);}
play=function(item){
  if(item.kind==='Сайты'){window.location.href=item.url;return;}
  var previousSection=section||item.kind,previousScroll=window.pageYOffset;
  clean();section=previousSection;
  var title=document.createElement('h2');title.textContent=item.name;
  var v=document.createElement('video');v.controls=true;v.autoplay=true;v.setAttribute('aria-label',item.name);
  var session={video:v,item:item,section:previousSection,scroll:previousScroll,lastSave:0,finished:false};active=session;
  button('← '+previousSection,function(){returnToList(session);});view.appendChild(title);view.appendChild(v);
  var controls=document.createElement('div');controls.className='playback-controls';view.appendChild(controls);
  function current(){return active===session;}
  function message(text){if(current())statusNode.textContent=text;}
  statusNode.textContent='Загрузка видео…';
  var pause=button('Пауза / воспроизведение',function(){if(v.paused){var promise=v.play();if(promise&&promise.catch)promise.catch(function(){message('Воспроизведение недоступно. Нажмите «Повторить».');});}else v.pause();},controls);
  pause.setAttribute('aria-label','Пауза или воспроизведение');
  button('Повторить',function(){remember(session,true);play(item);},controls);
  button('С начала',function(){if(isFinite(v.duration)&&v.duration>0){v.currentTime=0;session.finished=false;session.lastSave=0;forget(item.url);}},controls);
  var tracks=document.createElement('div');tracks.className='media-tracks';view.appendChild(tracks);
  function trackMenu(label,list,audio){
    if(!list||(!audio&&!list.length)||(audio&&list.length<2))return;
    var select=document.createElement('select');select.setAttribute('aria-label',label);
    var caption=document.createElement('label');caption.textContent=label+' ';caption.appendChild(select);tracks.appendChild(caption);
    if(!audio){var off=document.createElement('option');off.value='-1';off.textContent='Выключены';select.appendChild(off);}
    var selected=-1;
    for(var i=0;i<list.length;i++){var t=list[i],option=document.createElement('option');option.value=String(i);option.textContent=t.label||t.language||(label+' '+(i+1));select.appendChild(option);if(audio?t.enabled:t.mode==='showing')selected=i;}
    if(selected>=0||!audio)select.value=String(selected);
    select.onchange=function(){var value=Number(select.value);for(var j=0;j<list.length;j++){if(audio)list[j].enabled=j===value;else list[j].mode=j===value?'showing':'disabled';}};
  }
  function renderTracks(){if(!current())return;tracks.textContent='';trackMenu('Звуковая дорожка',v.audioTracks,true);trackMenu('Субтитры',v.textTracks,false);if(!tracks.children.length){var note=document.createElement('p');note.className='track-note';note.textContent='Дополнительные дорожки не предоставлены источником или браузером телевизора.';tracks.appendChild(note);}}
  [v.audioTracks,v.textTracks].forEach(function(list){if(list&&list.addEventListener){list.addEventListener('addtrack',renderTracks);list.addEventListener('removetrack',renderTracks);}});
  v.addEventListener('loadedmetadata',function(){
    if(!current())return;
    var h=item.kind==='Видео'?entry(item.url):null;
    if(h&&isFinite(v.duration)&&v.duration>0){
      if(resumable(h.position,v.duration)){
        try{v.currentTime=h.position;}catch(e){message('Не удалось восстановить позицию. Можно начать просмотр сначала.');}
      }else forget(item.url);
    }
    renderTracks();
  });
  v.addEventListener('timeupdate',function(){if(current())remember(session,false);});
  v.addEventListener('pause',function(){if(current())remember(session,true);});
  v.addEventListener('waiting',function(){message('Буферизация…');});
  v.addEventListener('stalled',function(){message('Источник не передаёт данные. Подождите или повторите загрузку.');});
  v.addEventListener('playing',function(){message('');});
  v.addEventListener('play',function(){if(current()&&v.currentTime<v.duration){session.finished=false;session.lastSave=0;}});
  v.addEventListener('error',function(){message('Не удалось воспроизвести. Проверьте адрес, доступность и поддержку формата телевизором.');});
  v.addEventListener('ended',function(){if(!current())return;session.finished=true;forget(item.url);message('Просмотр завершён.');});
  v.src=item.url;renderTracks();focusFirst();
};
document.addEventListener('keydown',function(e){if(e.keyCode!==461&&e.keyCode!==27)return;e.preventDefault();e.stopImmediatePropagation();
  if(active){returnToList(active);return;}var previous=section;home();var nodes=view.querySelectorAll('#menu button');for(var i=0;i<nodes.length;i++)if(nodes[i].textContent===previous){nodes[i].focus();break;}
},true);
document.addEventListener('visibilitychange',function(){if(document.hidden&&active){remember(active,true);active.video.pause();}});
window.addEventListener('pagehide',function(){if(active){remember(active,true);active.video.pause();}});
home();
})();
