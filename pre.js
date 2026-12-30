/* pre.js – lastes i <head> før CSS tegnes: setter lagret tema (Sollys) så siden ikke blinker. Eier: agent 8. */
try{if(localStorage.getItem('kob-theme')==='lys')document.documentElement.dataset.theme='lys'}catch(e){}
