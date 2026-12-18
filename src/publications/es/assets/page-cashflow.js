(function(){
  var cf=document.getElementById('cf');
  if(cf){
    var v=function(id){var x=parseFloat(document.getElementById(id).value);return isFinite(x)?x:NaN;};
    var usd=function(n){var s=n<0?'−':'';n=Math.abs(n);return s+'$'+n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');};
    var put=function(id,t){document.getElementById(id).textContent=t;};
    var run=function(){
      var bal=v('cf-start'),floor=v('cf-floor'),low=Infinity,lowWeek=0,n=0,tin=0,tout=0,bad=isNaN(bal)||isNaN(floor);
      for(var w=1;w<=12;w++){var a=v('cf-in'+w),b=v('cf-out'+w);if(isNaN(a)||isNaN(b)||a<0||b<0){bad=true;break;}}
      if(bad){for(var k=1;k<=12;k++){put('cf-end'+k,'–');}['cf-low','cf-count','cf-check'].forEach(function(i){put(i,'–');});
        put('cf-msg','Complete todos los campos con un número. Las entradas y salidas de efectivo no pueden ser negativas.');return;}
      var start=bal;
      for(var w2=1;w2<=12;w2++){var i2=v('cf-in'+w2),o2=v('cf-out'+w2);bal=bal+i2-o2;tin+=i2;tout+=o2;
        var cell=document.getElementById('cf-end'+w2);cell.textContent=usd(bal)+(bal<floor?' (por debajo del mínimo)':'');
        cell.className=bal<floor?'low':'';
        if(bal<low){low=bal;lowWeek=w2;}if(bal<floor)n++;}
      put('cf-low',usd(low)+' in week '+lowWeek);put('cf-count',String(n));put('cf-check',usd(start+tin-tout));
      put('cf-msg',n?'Cambie los tiempos antes de la primera semana baja: adelante una compra, facture antes o dé seguimiento a una factura atrasada.':'Ninguna semana termina por debajo de su mínimo.');
    };
    [].slice.call(cf.querySelectorAll('input')).forEach(function(i){i.addEventListener('input',run);});run();
  }
})();
