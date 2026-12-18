(function(){
  var calc=document.getElementById('calc');
  if(calc){
    var num=function(id){var v=parseFloat(document.getElementById(id).value);return isFinite(v)?v:NaN;};
    var usd=function(n){return '$'+n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,',');};
    var out=function(id,t){document.getElementById(id).textContent=t;};
    var run=function(){
      var mat=num('c-mat'),hrs=num('c-hrs'),rate=num('c-rate'),bills=num('c-bills'),bill=num('c-bill'),
          m=num('c-margin')/100,fee=num('c-fee')/100,fix=num('c-fix');
      var bad=[mat,hrs,rate,bills,bill,m,fee,fix].some(function(v){return isNaN(v)||v<0;})||bill<=0||m>=1||fee>=1;
      if(bad){['c-cost','c-price','c-final','c-markup'].forEach(function(i){out(i,'–');});
        out('c-msg','Complete todos los campos. Las horas facturables deben ser más de cero, y el margen y la tasa de comisión menos de 100.');return;}
      var cost=mat+hrs*rate+hrs*(bills/bill),price=cost/(1-m),fin=(price+fix)/(1-fee),marked=cost*(1+m);
      out('c-cost',usd(cost));out('c-price',usd(price));out('c-final',usd(fin));
      out('c-markup',usd(marked)+' (a '+(marked>0?((marked-cost)/marked*100).toFixed(1):'0.0')+'% margin)');
      out('c-msg','Los gastos generales son '+usd(bills/bill)+' por hora. La comisión de tarjeta sobre el último precio es '+usd(fin*fee+fix)+'.');
    };
    [].slice.call(calc.querySelectorAll('input')).forEach(function(i){i.addEventListener('input',run);});run();
  }
})();
