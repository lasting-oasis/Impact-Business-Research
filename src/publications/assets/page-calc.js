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
        out('c-msg','Fill in every box. Billable hours must be more than zero, and the margin and fee rate under 100.');return;}
      var cost=mat+hrs*rate+hrs*(bills/bill),price=cost/(1-m),fin=(price+fix)/(1-fee),marked=cost*(1+m);
      out('c-cost',usd(cost));out('c-price',usd(price));out('c-final',usd(fin));
      out('c-markup',usd(marked)+' (a '+(marked>0?((marked-cost)/marked*100).toFixed(1):'0.0')+'% margin)');
      out('c-msg','Overhead is '+usd(bills/bill)+' an hour. The card fee on the last price is '+usd(fin*fee+fix)+'.');
    };
    [].slice.call(calc.querySelectorAll('input')).forEach(function(i){i.addEventListener('input',run);});run();
  }
})();
