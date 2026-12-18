(function(){
  var boxes=[].slice.call(document.querySelectorAll('.tick input'));
  if(boxes.length){var line=document.createElement('p');line.className='done-line';line.setAttribute('aria-live','polite');
    boxes[boxes.length-1].closest('ul').insertAdjacentElement('afterend',line);
    var count=function(){var n=boxes.filter(function(b){return b.checked;}).length;
      line.textContent=n===boxes.length?'All '+n+' checked.':n+' of '+boxes.length+' checked. Ticks stay on this page only.';};
    boxes.forEach(function(b){b.addEventListener('change',count);});count();}
})();
