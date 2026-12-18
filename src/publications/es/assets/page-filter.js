(function(){
  var f=document.getElementById('filters');
  if(f){
    var items=[].slice.call(document.querySelectorAll('[data-item]'));
    var groups=[].slice.call(document.querySelectorAll('[data-group]'));
    var val=function(id){return document.getElementById(id).value;};
    var apply=function(){
      var q=val('f-q').trim().toLowerCase(),fm=val('f-f'),d=val('f-d'),o=val('f-o'),l=val('f-l'),r=document.getElementById('f-r').checked,n=0;
      items.forEach(function(it){
        var ok=(!q||it.getAttribute('data-text').indexOf(q)>=0)&&(!fm||it.getAttribute('data-f')===fm)&&(!d||it.getAttribute('data-d')===d)
          &&(!o||(' '+it.getAttribute('data-o')+' ').indexOf(' '+o+' ')>=0)&&(!l||it.getAttribute('data-l')===l)
          &&(!r||it.getAttribute('data-ready')==='1');
        it.hidden=!ok;if(ok)n++;
      });
      groups.forEach(function(g){g.hidden=!g.querySelector('[data-item]:not([hidden])');});
      document.getElementById('f-count').textContent=n===1?'1 elemento mostrado':n+' elementos mostrados';
    };
    [].slice.call(f.querySelectorAll('input,select')).forEach(function(i){i.addEventListener('input',apply);i.addEventListener('change',apply);});
    apply();
  }
})();
