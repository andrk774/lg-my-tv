'use strict';
(function(){
var choices=[['aurora','Северное сияние'],['ocean','Океан'],['sunset','Закат'],['space','Космос'],['light','Светлый'],['plain','Тёмный']];
var current='aurora';
try{var stored=localStorage.getItem('background');if(choices.some(function(x){return x[0]===stored;}))current=stored;}catch(e){}
function apply(key){current=key;var photo=document.body.classList.contains('photo-wall');document.body.className=key+(photo?' photo-wall':'');}
apply(current);
var original=settings;
settings=function(){
var panel=document.createElement('div');panel.className='appearance';var title=document.createElement('h3');title.textContent='Оформление экрана';panel.appendChild(title);
var note=document.createElement('p');note.textContent='Выберите фон. Он сохранится для следующего запуска.';panel.appendChild(note);
choices.forEach(function(choice){var b=button(choice[1],function(){apply(choice[0]);try{localStorage.setItem('background',current);statusNode.textContent='Фон сохранён: '+choice[1];}catch(e){statusNode.textContent='Фон изменён, но сохранить его не удалось.';}var buttons=panel.querySelectorAll('button');for(var i=0;i<buttons.length;i++)buttons[i].setAttribute('aria-pressed',choices[i][0]===current?'true':'false');},panel);b.setAttribute('aria-pressed',choice[0]===current?'true':'false');});
view.appendChild(panel);original();
// The preset picker replaces the earlier two-state theme switch.
var buttons=view.querySelectorAll('button');var last=buttons[buttons.length-1];if(last&&last.textContent==='Светлая / тёмная тема')last.parentNode.removeChild(last);
};
})();
