(function(){var el=document.getElementById('treeHome');if(!el)return;var total=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i)||'';if(/focus|minute|session|stage|progress|timer/i.test(k)){var v=parseFloat(localStorage.getItem(k));if(isFinite(v)&&v>0&&v<100000)total+=v;}}}catch(e){}
el.dataset.stage=total>=300?'3':total>=60?'2':'1';})();
