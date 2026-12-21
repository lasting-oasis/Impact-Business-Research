(()=>{
// The directory, search and comparison share a single page and work without network requests.
const root=document.getElementById('impact-guide');
const one=q=>root.querySelector(q),all=q=>Array.from(root.querySelectorAll(q));
const names=['Research','Solutions','Network'];
const catalog = impactCatalog;
const facts=[
 ['48 guides','4 open questions','3 drafts','48 resources','Planned','Concept'],
 ['90 listings','In progress','7 bundles','12 plans','4 steps','15–20 min'],
 ['Members','Connections','Free access','Free to join','3 levels','Planned']
];
const urls=['./',root.dataset.solutions,root.dataset.network];
const intro=[
 ['See how a','business works.','Learn how to price a job, find customers and decide what to automate. Try a worksheet and check the evidence.','Inside Research','Early edition · under review'],
 ['Name the problem.','See the price.','Compare what’s included, what to bring and the starting price. Request a written quote for your job.','Inside Solutions','90 listings · 7 bundles'],
 ['Meet owners.','Share work.','Find local businesses to work with or list yours for free. Ask before sharing a customer’s details.','Inside Network','Free membership · enrollment open']
];
// Card name, summary, expanded title and copy, two label/path pairs and icon index.
const areas=[
 [
 ['Academy','Why quote $162 for a clean with $18 in supplies?','What should Rosa charge?','Rosa counts her time, supplies and a share of monthly bills. Try her fictional numbers below. The Research Academy has 48 guides and a 12-lesson foundation course.','Read the pricing guide','academy/guides/price-a-job.html#worked-example','Browse the Academy','academy/index.html',0],
 ['Research','Do written exclusions reduce disputes?','How would you test that?','Does Dana expect carpet shampooing to be included? First define a dispute. Compare similar jobs quoted with and without written exclusions over the same period. This is an open question. No results have been published.','Read the question','research/index.html#q2','See the research method','research/index.html',1],
 ['Blueprints','When should an invoice reminder stop?','Build a financial system','Stop reminders after payment and pause them during a dispute. Test the routine before using it with customers. The three draft blueprints are available to read and still need testing in a real business.','Follow the money','blueprints/financial-system.html','All blueprints','blueprints/index.html',2],
 ['Resource Library','Can I cover my bills if a customer pays late?','Will there be enough cash next month?','Enter your opening balance, when customers will pay and when bills are due. The cash-flow sheet flags weeks below a minimum you choose. A late payment can change the forecast.','Get the cash-flow sheet','library/index.html#twelve-week-cash-flow','All resources','library/index.html',3],
 ['Build Log','How will we know if a lesson is clear?','Could readers explain the $162 quote?','A proposed test asks five first-time owners to explain the cost, target and quote without hints. No test results or log entries have been published.','Read the proposed test','build-log/index.html#reader-test','Open the Build Log','build-log/index.html',4],
 ['Certification','Could you price an unfamiliar job and explain it?','How could someone show their skills?','The proposal distinguishes finishing a lesson from demonstrating a skill in an unfamiliar situation. No assessments or credentials are offered.','Compare the four levels','certification/index.html#four-different-things-that-can-be-confused','Read the proposal','certification/index.html',5]
 ],
 [
 ['Services','Browse prices and deliverables for 90 services.','Start with the work you need','Find a service by business area. For example, a website project lists what to bring and what you receive before you request a quote.','Browse services','#services','See website work','#website',3],
 ['AI systems','Preview the seven AI services in development.','Start with one task','Compare assistant setup with organizing the business information an assistant needs. These services are in development. The published ranges are indicative only.','See AI systems','#ai','See assistant setup','#s72',2],
 ['Bundles','Combine booking, missed-call replies and reminders.','Get Booked','A booking page gives customers a way to reserve a slot. A text reply can point missed callers to it, and a reminder can follow before the appointment.','View this bundle','#b3','Compare all bundles','#bundles',0],
 ['Monthly plans','Keep a website updated, backed up and checked.','What needs regular care?','The website care plan covers updates, backups, security, an uptime check and an hour of edits. Compare the monthly work with a one-time change.','See website care','#m1','Compare plans','#plans',4],
 ['How it works','Follow the process from the first call to delivery.','Read the quote before starting','Check what is included, how long it will take and what the deposit covers. Confirm what you pay upfront and when the balance is due.','Read the process','#how-it-works','See the services','#services',5],
 ['Request a call','Bring one task that slows down your business.','What would you like to change?','Write down the task, who does it and the part that takes longest. Bring that example to a 15–20 minute introductory call.','Open the request form','#book','Review the process','#how-it-works',6]
 ],
 [
 ['Directory','Find another business for a job you can share.','Who can take the other part of a job?','If your customer needs work outside your trade, check the member directory for a business that covers the area. Confirm the scope together.','Browse the directory','directory.html','See member benefits','#network',1],
 ['Referrals','Send a customer to a business you trust.','Share a real introduction','Agree on what the customer needs and get permission before sharing their details. A referral is an introduction. The customer still decides whom to hire.','Explore referrals','#network','Find a business','directory.html',7],
 ['Free guides','Use draft guides and tools even before you join.','Learn at your own pace','The Network Academy has 46 draft guides. The separate Research edition offers 48 guides. Check the review status of each guide before acting on it.','Browse the guides','#learn','Visit the Academy','academy/',0],
 ['Membership','List a business and choose how to participate.','Join for free','Members can request a directory listing and take part in referrals. Listings are reviewed before they appear. A paid service is optional.','See the form','#join','How it stays free','#free',5],
 ['Levels of help','Compare Found, Growing and Run.','How much do you want to manage?','Found is free. Growing is for systems you operate, while Run offers managed workflows. The paid options require a quote for your business.','Compare levels','#levels','See request options','#ask-form',3],
 ['Referral records','See the proposed rules for counting referrals.','A lead and a payment are different','The planned method distinguishes a confirmed lead, a completed job, a verified payment and self-reported revenue. The detailed counting system is marked coming soon.','Read the proposed rules','#count','What is available now','#network',4]
 ]
];
// Each row offers a self-service, paid and referral route for the same decision.
const problems=[
 [
  ['Write your own quote','Put the scope, exclusions and price in one reusable document.','Get the quote template','library/index.html#quote-template'],
  ['Have templates made','Get a branded quote, a price sheet and e-signature setup.','See service 37','#s37'],
  ['Find a trade partner','If part of the job falls outside your trade, find a member who can quote that part.','Search the directory','directory.html']
 ],
 [
  ['Plan a reply','Choose a missed-call reply and decide when you need to follow up yourself.','See sample replies','library/index.html#missed-call-replies'],
  ['Set up a text-back','Have missed calls trigger a text with your booking link.','See service 36','#s36'],
  ['Pass on work','When you are fully booked, ask the caller if you can introduce them to another member.','Explore referrals','#network']
 ],
 [
  ['Check your listings','Keep one reliable set of hours, contact details and service areas for every listing.','Use the facts sheet','library/index.html#profile-facts-sheet'],
  ['Improve your profile','Get a Google Business Profile with service details, photos and four posts.','See service 23','#s23'],
  ['Get listed locally','Join for free and submit your business for review in the member directory.','See how to join','#join']
 ],
 [
  ['Set ground rules','Agree with another owner on who makes the introduction, when to ask permission and what to record.','Use the referral note','library/index.html#referral-note'],
  ['Build a program','Get program rules, cards or codes and a launch post.','See service 40','#s40'],
  ['Meet a partner','Look for a business serving the same customers in a different trade. Discuss one introduction you can make.','Browse the directory','directory.html']
 ]
];
// Informal, formal, measured and automated examples for each problem above.
const cases=[
 [
 ['“Quotes take forever.”','You remember two customers calling back for a price. How long did they actually wait?'],
 ['Log each request and reply.','For every request, note when the details were complete and when the quote went out. Record which trades were involved.'],
 ['Look for a pattern.','In five fictional jobs, the two that needed another trade took three days each. The others took one day. Check how long it took to get the second price.'],
 ['Try a follow-up reminder.','Flag missing prices after a day. A person decides whether to call. Compare turnaround times and time spent checking reminders.']
 ],
 [
 ['“I keep missing work.”','A missed call might be a new customer, an existing one or a wrong number. Which calls need a reply?'],
 ['Keep a callback log.','Record when each call arrived, when someone responded and whether the customer booked.'],
 ['Count the calls.','In a fictional week, six calls needed a reply and four got one that day. Check what happened to the remaining two.'],
 ['Test a callback queue.','Flag calls still awaiting a response at closing time. Check for duplicate calls and track how much staff time the queue takes.']
 ],
 [
 ['“Nobody nearby finds us.”','Ask new customers where they heard about the business. Some may remember a neighbor rather than a listing.'],
 ['Use consistent labels.','Record the first source each customer mentions. Include an unknown option and keep inquiries separate from paid jobs.'],
 ['Compare sources.','In a fictional sample of ten inquiries, four came from search, three from referrals and three were unknown. Check which became jobs.'],
  ['Schedule a weekly tally.','Group the records by source automatically. Review missing entries before deciding where to spend more time.']
 ],
 [
  ['“We send work back and forth.”','Two owners remember making introductions. Neither knows which customers actually reached the other business.'],
  ['Agree on a record.','With permission, record the date, who made the introduction and whether the customer got in touch. Avoid sharing private details without consent.'],
  ['Check what followed.','In a fictional month, eight introductions led to five conversations and two jobs. Count those outcomes separately.'],
  ['Schedule a review.','Set a monthly reminder to reconcile introductions with confirmed outcomes. Ask each owner to check the record before sharing totals.']
 ]
];
const logo=i=>'<svg viewBox="0 0 42 38" aria-hidden="true" fill="currentColor"><circle cx="16" cy="18" r="12" fill="none" stroke="currentColor" stroke-width="3.5"/><circle cx="16" cy="18" r="5"/>'+[
 '<path d="M25 27L34 36" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>',
 '',
 '<circle cx="30" cy="10" r="1.3"/><circle cx="33" cy="8" r="1.3"/><circle cx="38" cy="5" r="3.6"/>'
][i]+'</svg>';
const icon=i=>'<svg class="ipic" viewBox="0 0 54 45" fill="none" stroke="#08080c" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+[
 '<path d="M3 9h46v31H4Z" fill="#1838b4"/><path d="M26 38Q17 32 5 35V5Q18 3 26 9Q37 3 48 5V35Q37 32 26 38Z" fill="white"/><path d="M26 9V38M10 13Q16 12 21 15M10 19Q16 18 21 21M10 25Q16 24 21 27M31 25Q36 22 42 23"/><path d="M33 6V20L38 16L42 18V5Z" fill="#ffdb1f"/>',
 '<circle cx="21" cy="19" r="16" fill="white"/><path d="M32 30L44 42L49 37L36 26Z" fill="#ffdb1f"/><path d="M12 24L18 17L23 21L30 13" stroke="#1838b4" stroke-width="3.3"/><circle cx="30" cy="13" r="2.7" fill="#ffdb1f"/>',
 '<path d="M4 29L26 18L49 29L26 41Z" fill="#1838b4"/><path d="M4 21L26 10L49 21L26 33Z" fill="white"/><path d="M4 13L26 2L49 13L26 25Z" fill="#ffdb1f"/><path d="M16 14L26 9L35 13L25 18Z"/>',
 '<path d="M4 37V7H21L25 12H47V37Z" fill="#1838b4"/><path d="M12 6H37L43 12V36H12Z" fill="white"/><path d="M17 13H30M17 18H26"/><path d="M4 38L9 21H52L46 38Z" fill="#ffdb1f"/>',
 '<rect x="7" y="5" width="32" height="36" rx="3" fill="#1838b4"/><rect x="11" y="3" width="31" height="35" rx="3" fill="white"/><path d="M6 10H14M6 18H14M6 26H14M19 11H33M19 17H27"/><path d="M23 35L25 28L44 9L50 15L31 34Z" fill="#ffdb1f"/><path d="M25 28L31 34M40 13L46 19"/>',
 '<path d="M18 23L12 41L21 37L25 42L30 25M34 23L40 41L32 37L28 42L23 25" fill="#1838b4"/><circle cx="26" cy="17" r="14" fill="#ffdb1f"/><path d="M26 9L29 14L35 15L30 20L31 25L26 22L20 25L21 19L17 15L23 14Z" fill="white"/>',
 '<path d="M6 8Q11 3 17 4L23 15L18 20Q22 29 31 30L36 25L47 31Q48 39 41 42Q10 42 6 8Z" fill="#ffdb1f"/><path d="M29 5Q45 5 46 21M29 11Q39 11 40 21M29 17Q34 17 34 21" stroke="#1838b4" stroke-width="3"/>',
 '<path d="M10 23L41 9M10 23L41 35" stroke-width="3.5"/><circle cx="10" cy="23" r="8" fill="#ffdb1f"/><circle cx="41" cy="9" r="7" fill="#1838b4"/><circle cx="41" cy="35" r="7" fill="white"/>'
][i]+'</svg>';
const arrow='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M4 16L16 4M5 4H16V15"/></svg>';
const plus='<svg class="iplus" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 10H18M10 2V18"/></svg>';
const link=(site,path,txt)=>'<a class="ilink" target="_blank" rel="noopener noreferrer" href="'+urls[site]+path+'">'+txt+arrow+'</a>';
const menu=all('.isites button'),topics=all('.ipicks button'),stages=all('.isteps button');
const hero=one('.ihero'),canvas=one('.ifield'),grid=one('.igrid'),panel=one('.istudy'),quick=one('.iquick button');
let site=0,topic=0,stage=0,open=-1;
const results=one('.iresults'),search=one('.isearchbox input'),home=one('.iinside');
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const browseNames=['Guide','Open question','Blueprint','Resource','Service','In development','Bundle','Monthly plan'];
const labelKinds=['Academy guides','Open questions','Blueprints','Resource Library','Services','AI systems in development','Bundles','Monthly plans'];
const clean=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
const normal={
  pricing:'price',prices:'price',priced:'price',charge:'price',charging:'price',costs:'cost',invoicing:'invoice',payment:'pay',paid:'pay',payments:'pay',
  clients:'customer',customers:'customer',client:'customer',calls:'call',calling:'call',unanswered:'missed',missing:'missed',phonecalls:'call',
  bookkeeper:'bookkeeping',books:'bookkeeping',bookings:'booking',appointments:'appointment',agreements:'contract',contracts:'contract',
  partners:'partner',referrals:'referral',estimates:'estimate',quoting:'quote',leads:'lead',quotes:'quote',invoices:'invoice',
  reviews:'review',sites:'website',site:'website',websites:'website',cashflow:'cash flow',inventory:'stock',automation:'automate',
  automated:'automate',templates:'template',emails:'email',guides:'guide',join:'membership',networking:'network',jobs:'job',services:'service'
};
const ignore=new Set('the how can i my a for to in do have an of me need what is get getting help with are on when you about want am we who where should could would more much please keeps send new'.split(' '));
function tokens(s){
 return clean(s).split(' ').flatMap(v=>(Object.hasOwn(normal,v)?normal[v]:v).split(' ')).filter(v=>v&&!ignore.has(v));
}
const synonyms={price:['quote','estimate'],quote:['estimate'],estimate:['quote'],pay:['invoice','receivable'],invoice:['pay'],unpaid:['invoice','pay'],cash:['money'],find:['local','directory'],partner:['referral','directory'],referral:['partner'],website:['web'],booking:['appointment'],appointment:['booking'],customer:['client'],lead:['customer'],marketing:['social','listing'],local:['listing'],directory:['listing'],phone:['call'],call:['phone'],late:['overdue','invoice'],payroll:['bookkeeping'],tool:['resource'],starting:['start','register'],start:['register','launch'],hire:['helper','staff']};
const indexed=catalog.map((d,id)=>({id,d,title:new Set(tokens(d[2])),body:new Set(tokens([d[1],d[3],d[5],d[4].replace('#',''),names[d[0]]].join(' ')))}));
const recommendations=[
 ['found',['academy/paths/get-found-nearby.html','#b2','#join','library/index.html#profile-facts-sheet']],
 ['price',['academy/guides/price-a-job.html','#s56','library/index.html#price-sheet','research/index.html#q1']],
 ['quote',['academy/guides/quote-template.html','#s37','library/index.html#quote-template','academy/guides/follow-up-quotes.html']],
 ['referral',['#network','academy/guides/referral-arrangement.html','#s40','library/index.html#referral-note']],
 ['customer',['academy/paths/get-found-nearby.html','#join','#s23','library/index.html#profile-facts-sheet']],
 ['lead',['#network','academy/paths/get-found-nearby.html','#s30','library/index.html#inquiry-form-sheet']],
 ['pay',['academy/paths/get-paid-on-time.html','#s46','library/index.html#who-owes-me','academy/guides/invoices-that-get-paid.html']],
 ['invoice',['academy/guides/invoices-that-get-paid.html','#s46','library/index.html#who-owes-me','#s57']],
 ['missed',['academy/guides/text-back-missed-calls.html','#s36','library/index.html#missed-call-replies','#b3']],
 ['local',['academy/paths/get-found-nearby.html','#join','#s23','library/index.html#profile-facts-sheet']],
 ['partner',['directory.html','academy/guides/referral-arrangement.html','#s30']],
 ['cash',['library/index.html#twelve-week-cash-flow','#s55','academy/guides/twelve-week-cash-flow.html']],
 ['booking',['academy/guides/booking-page.html','#s3','library/index.html#booking-page-settings']],
 ['stock',['academy/guides/track-stock-and-reorder.html','#s50','library/index.html#stock-sheet']]
];
let term='',kind=-1,filter=-1,page=0,matched=[];
function findRecords(q,k){
 const words=[...new Set(tokens(q))];
 const preferred=recommendations.find(([key])=>words.includes(key))?.[1]||[];
 const direct=clean(q).replace('service ','s').replace('bundle ','b');
 const scored=[];
 for(const row of indexed){
  let points=0,hits=0;
  if(k>=0){
   const bundle=row.d[0]===1&&/^#b[0-9]+$/.test(row.d[4]);
   if(k===4){if(row.d[0]!==1||bundle)continue}
   else if(k===6){if(!bundle)continue}
   else if(bundle||row.d[1]!==browseNames[k])continue;
  }else if(q){
   if(!words.length)continue;
   if(/^[smb][0-9]+$/.test(direct)&&row.d[4]!=='#'+direct)continue;
   for(const w of words){
    let p=row.title.has(w)?12:row.body.has(w)?5:0;
    if(!p&&w.length>=3&&[...row.title].some(s=>s.startsWith(w)))p=8;
    if(!p&&Object.hasOwn(synonyms,w)&&synonyms[w].some(s=>row.title.has(s)||row.body.has(s)))p=2;
    if(p){points+=p;hits++}
   }
   const pick=preferred.indexOf(row.d[4]);
   const pin=pick>=0&&(words.length===1||words.every(v=>['customer','lead','local','missed','call','invoice','unpaid','cash','flow','price','job','quote','referral','partner'].includes(v)));
   if(pin)points=90-pick*7;
   if(row.d[4]==='#'+direct)points=150;
   if(!pin&&points!==150&&(!hits||hits<Math.ceil(words.length*.57)))continue;
   if(row.d[0]===2&&!pin&&!row.title.has(words[0])&&!words.some(v=>['local','listing','membership','partner','network','directory','referral'].includes(v)))continue;
   if(row.d[4]==='#levels'&&words.length===1&&words[0]==='found')continue;
   if(hits===words.length)points+=10;
   if(clean(row.d[2]).includes(clean(q))&&!pin)points+=12;
   if(row.d[4]==='#'+q.toLowerCase())points+=24;
  }
  scored.push({...row,points});
 }
 scored.sort((a,b)=>b.points-a.points||a.id-b.id);
 if(k>=0||!q)return scored;
 const best=[];
 for(const row of scored){
  if(best.every(x=>x.d[0]!==row.d[0]))best.push(row);
 }
 return best.concat(scored.filter(row=>!best.includes(row)));
}
function showMatches(){
 const a=filter===-1?matched:matched.filter(row=>row.d[0]===filter);
 const count=a.length;
 const batch=5;
 page=Math.max(0,Math.min(page,Math.ceil(count/batch)-1));
 const label=kind>=0?labelKinds[kind]:term?'“'+term+'”':'All of Impact';
 one('.iresults h2').textContent=label;
 const filters=one('.ifilters');
 filters.hidden=kind>=0;
 filters.innerHTML=['All',...names].map((name,i)=>{
  const size=i===0?matched.length:matched.filter(v=>v.d[0]===i-1).length;
  return '<button type="button" class="cursor-interaction" aria-pressed="'+(filter===i-1)+'" '+(!size?'disabled':'')+'>'+name+' ('+size+')</button>'
 }).join('');
 all('.ifilters button').forEach((b,i)=>b.onclick=()=>{filter=i-1;page=0;showMatches();all('.ifilters button')[i].focus({preventScroll:true})});
 const crossTopic=relatedTopic();
 if(kind<0&&crossTopic>=0&&count){
  const cross=document.createElement('button');
  cross.className='icross cursor-interaction';cross.type='button';cross.textContent='Compare three paths →';
  cross.onclick=()=>showBridge(true);
  filters.append(cross);
 }
 one('.imatches').innerHTML=a.slice(page*batch,(page+1)*batch).map(row=>{
  const [i,category,title,desc,path,tag]=row.d;
  const more=category==='Guide'?'Related resource · '+tag:desc;
  const stage=category==='In development'?'dev':'';
  const detail=stage?'In development':category==='Service'?'Service '+tag:category==='Network'?'Member information':category;
  return '<a class="imatch" href="'+urls[i]+path+'" target="_blank" rel="noopener noreferrer"><div><strong class="'+['res','sol','net'][i]+'">'+logo(i)+names[i]+'</strong><i>'+safe(detail)+'</i></div><div><b>'+safe(title)+' '+arrow+'</b>'+(more?'<small class="'+stage+'">'+safe(more)+'</small>':'')+'</div><aside>'+(i===1&&!stage?'See price →':'')+'</aside></a>';
 }).join('')||'<div class="inone">No matches yet. Try “quote”, “bookkeeping” or “local customers”.</div>';
 all('.imatch').forEach(a => {
   if (a.hash && a.getAttribute('href').startsWith('./#')) {
     a.removeAttribute('target');
     a.onclick = e => {
       e.preventDefault();
       clearSearch();
       openStory(a.hash.slice(1));
     };
   }
 });
 const nav=one('.ipages');
 nav.innerHTML=count?'<span aria-live="polite">'+(page*batch+1)+'–'+Math.min(count,(page+1)*batch)+' of '+count+' results</span><div class="ipair">'+(page>0?'<button class="cursor-interaction" data-back>← Previous</button>':'')+(count>(page+1)*batch?'<button class="cursor-interaction" data-ahead>Next →</button>':'')+'</div>':'';
 nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  page+=b.hasAttribute('data-ahead')?1:-1;showMatches();
  one('.imatch').focus({preventScroll:true});results.scrollIntoView({block:'start'})
 });
 one('.iclose').textContent=kind>=0?'Back to '+names[site]+' ×':'Clear search ×';
}
const bridge=one('.ibridge'),backToSections=one('.iret');
let fromSearch=null;
function relatedTopic(){
 const keys=tokens(term);
 const groups=[['quote','estimate'],['missed','call','callback'],['local','listing','customer','found','lead'],['referral','partner']];
 if(groups[3].some(w=>keys.includes(w)))return 3;
 return groups.findIndex(group=>group.some(w=>keys.includes(w)));
}
function setBridge(first){
 if(first)home.before(bridge);else one('.casebook').after(bridge);
 if(!first)fromSearch=null;
 backToSections.hidden=!first;
}
function showBridge(returnToResults=false){
 fromSearch=returnToResults?{term,filter,page}:null;
 backToSections.textContent=fromSearch?'Back to results ↑':'Back to sections ↑';
 const next=returnToResults?relatedTopic():-1;
 if(next>=0&&next!==topic){chooseTopic(next);study(false)}
 clearSearch();setBridge(true);
 bridge.scrollIntoView({block:'start'});topics[topic].focus({preventScroll:true});
}
function runSearch(q,k=-1){
 setBridge(false);
 term=q.trim().slice(0,80);kind=k;page=0;filter=-1;
 search.value=term;
 matched=findRecords(term,k);
 results.hidden=false;home.hidden=true;root.classList.add('finding');
 showMatches();
 one('.iclose').focus({preventScroll:true});
 root.scrollIntoView({block:'start'});
}
function clearSearch(focus=false){
 const wasBrowsing=kind>=0;
 results.hidden=true;home.hidden=false;root.classList.remove('finding');search.value='';
 term='';kind=-1;page=0;filter=-1;
 if(focus&&wasBrowsing&&open!==-1){
  const launch=one('.imake:not(.practice-link)');
  if(launch){launch.focus({preventScroll:true});launch.scrollIntoView({block:'center'});return}
 }
 if(focus){search.focus({preventScroll:true});root.scrollIntoView({block:'start'})}
}
one('.isearchbox button').onclick=()=>runSearch(search.value);
search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();runSearch(search.value)}};
one('.iclose').onclick=()=>clearSearch(true);
search.addEventListener('input',()=>{if(!search.value&&term)clearSearch()});
all('.isuggest button:not([data-problem])').forEach(b=>b.onclick=()=>runSearch(b.textContent));
const dollar=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2});
function makeLab(t,n){
 const descriptions=[
  ['What does one job cost?',['Hours','Pay per hour','Other costs'],[3,30,36],([h,p,c])=>dollar(h*p+c)+' in job costs','Fictional example in USD. Other costs include $18 in supplies and $18 in overhead. The total is before profit, fees and applicable taxes.'],
  ['What happens in one week?',['Starting cash','Cash in','Cash out'],[750,600,950],([b,i,o])=>dollar(b+i-o)+(b+i-o<0?' · shortfall':' · closing cash'),'Example in USD. Change the cash you expect to collect and check the result.']
 ];
 if(site===0&&(n===0||n===3)){
  const [ttl,labels,amounts,compute,caption]=descriptions[n===0?0:1];
  t.innerHTML='<strong>'+ttl+'</strong><div class="inum">'+labels.map((s,i)=>'<label>'+s+'<input type="number" min="0" max="1000000" step="any" inputmode="decimal" value="'+amounts[i]+'"></label>').join('')+'</div><output aria-live="polite"></output><small>'+caption+'</small>';
  function update(){
   const vals=Array.from(t.querySelectorAll('input'),a=>a.valueAsNumber);
   if(!vals.every(v=>Number.isFinite(v)&&v>=0&&v<=1000000)){t.querySelector('output').textContent='Use amounts from 0 to 1,000,000.';return}
   if(n===3){
    const cents=vals.map(v=>Math.round((v+Number.EPSILON)*100));
    const total=cents[0]+cents[1]-cents[2];
    t.querySelector('output').textContent=dollar(total/100)+(total<0?' · shortfall':' · closing cash');
   }else t.querySelector('output').textContent=compute(vals);
  }
  t.oninput=update;update();return;
 }
 if(site===0&&n===1){
  t.innerHTML='<strong>Try a fictional comparison</strong><p>Three of 20 jobs without written exclusions led to disputes. Compare 20 jobs with exclusions.</p><label>Disputes with exclusions <input type="range" min="0" max="20" value="2" step="1"></label><div class="ireadout"><span>Without</span>3 of 20 · 15%</div><div class="ichart" aria-hidden="true"><span style="width:15%"></span></div><div class="ireadout" aria-live="polite"><span>With</span><b></b></div><div class="ichart" aria-hidden="true"><span data-sample></span></div><small>These sample counts cannot tell us whether the wording caused the difference.</small>';
  const r=t.querySelector('input');
  function update(){const v=r.valueAsNumber;t.querySelector('b').textContent=v+' of 20 · '+(v*5)+'%';t.querySelector('[data-sample]').style.width=(v*5)+'%'}
  t.oninput=update;update();return;
 }
 const sets=[
  [null,null,
   ['Follow Rosa’s fictional job',[['Quote','Dana accepts quote 0012 for $162. No cash has moved.'],['Invoice','The work is complete. Invoice 0007 for $162 is due March 17.'],['Payment','Dana pays $60. Record the payment and leave $102 open.']]],
   null,
   ['Reader test · proposed',[['Ask','Ask permission before recording an answer.'],['Measure','Note each step readers miss and how long it takes.'],['Revisit','Report counts, limits and edits, including changes that did not help.']]],
   ['Which shows practical skill?',[['Read a guide','Reading shows completion. To assess skill, ask the reader to do the task.'],['Prepare a quote','A new job gives someone a chance to choose costs, explain the price and defend assumptions.']]]],
  [
   ['Compare a starting point',[['Website','Gather your page list, photos and copy before asking for a website quote.'],['Booking','Bring your availability, calendar and appointment length.']]],
   ['Before using an assistant',[['Scope','Start with a draft reply to a common question. Keep sending under human control.'],['Access','Give access only to approved answers. Check the sources used in each draft.']]],
   ['Get Booked · compare scope',[['Bundle','Compare booking, missed-call replies and reminders as one setup.'],['Separately','If you already have a booking page, ask for a quote for replies and reminders alone.']]],
   ['Compare monthly services',[['Website','Check how much editing time your site needs each month.'],['Visibility','Decide how often you need new posts or updates to your business profile.']]],
   ['Check your written quote',[['To start','Confirm the deposit, scope and delivery date.'],['On delivery','Check the work against the scope and confirm the remaining balance.']]],
   ['Plan your call',[['Problem','“We miss calls on jobs and don’t always remember to call back.”'],['Goal','“Every unanswered call should have a clear next step by closing time.”']]]],
  [
   ['What to check',[['Service area','Check whether the business covers the customer’s location.'],['Scope','Confirm availability and agree who will contact the customer.']]],
   ['Practice an introduction',[['Ask first','“We are booked this week. May I introduce you to another local team?”'],['Introduce','“With your permission, I’ll share your contact information and what you need.”']]],
   ['Choose a starting point',[['New owner','Start by listing what you offer, who buys it and how much it costs to deliver.'],['Growing team','Write down a recurring job so someone else can follow the steps.']]],
   ['Before you join',[['Listing','Prepare your business name, service area and a short description of your work.'],['Referrals','Decide whether you want to receive referrals from members.']]],
   ['Compare roles',[['Found','Learn independently with free membership and resources.'],['Growing','Request a system configured for you to operate. Price on request.'],['Run','Ask about managed workflows. Price on request.']]],
   ['What counts as evidence?',[['Inquiry','A tracked call may show a lead. It says nothing about payment.'],['Payment','A paid transaction record can support an amount received.']]]]
 ];
 const [heading,choices]=sets[site][n];
 t.innerHTML='<strong>'+heading+'</strong><div class="ipair" role="group" aria-label="'+heading+'">'+choices.map(c=>'<button class="cursor-interaction">'+c[0]+'</button>').join('')+'</div><p aria-live="polite"></p>';
 const buttons=Array.from(t.querySelectorAll('button'));
 const pick=i=>{mark(buttons,i);t.querySelector('p').textContent=choices[i][1]};
 buttons.forEach((b,i)=>b.onclick=()=>pick(i));pick(0);
}
const mark=(buttons,n)=>buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===n)));
let ripple=null,anim=0;
function pulse(ev){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||ev.target.closest('button,a,input,form'))return;
 const bounds=hero.getBoundingClientRect();
 ripple=[ev.clientX-bounds.left,ev.clientY-bounds.top,performance.now()];
 if(!anim)anim=requestAnimationFrame(dots);
}
hero.addEventListener('pointerdown',pulse);
function dots(){
 if(anim){cancelAnimationFrame(anim);anim=0}
 const age=ripple?(performance.now()-ripple[2])/930:1;
 if(age>=1)ripple=null;
 const w=hero.clientWidth,h=hero.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const g=canvas.getContext('2d');if(!g)return;
 g.scale(scale,scale);
 const mobile=w<=675;
 const col=site===0?'#2147e5':'#000';
 const pitch=Math.max(w/58,11);
 for(let j=0;j<=33;j++){
  const z=j/33,depth=Math.pow(z,2.65);
  const step=pitch*(.15+1.13*depth);
  const start=w*.56+Math.sin(z*7)*w*.032;
  g.beginPath();
  for(let k=-Math.ceil(start/step)-1;k<Math.ceil((w-start)/step)+2;k++){
   const x=start+k*step,v=x/w;
   const turn=1/(1+Math.exp(-16*(v-.65)));
   const crest=mobile?.21+.13*Math.sin(6*v):.12+.63*turn;
   const horizon=h*(1-crest);
   const wave=Math.sin(v*8.4+z*3.7)*h*.056+Math.cos(v*12-z*6)*h*.022;
   let y=horizon+(h*1.05-horizon)*depth+wave*(.2+z*.8);
   if(ripple){
    const dist=Math.hypot(x-ripple[0],y-ripple[1])-age*w*.68;
    y-=Math.cos(dist*.07)*Math.exp(-dist*dist/4300)*24*(1-age);
   }
   const r=Math.max(.18,step*(.13+.265*z)*(.32+.68*(mobile?1:turn)))*(mobile?1:.95);
   if(!mobile&&v<.54&&y<h*.84)continue;
   g.moveTo(x+r,y);g.arc(x,y,r,0,Math.PI*2);
  }
  g.fillStyle=col;g.globalAlpha=.27+.73*z;g.fill();
 }
 if(ripple)anim=requestAnimationFrame(dots);
}
function place(){
 const detail=one('.ideep');if(!detail||open<0)return;
 const items=all('.itile'),cols=root.clientWidth<=675?2:3;
 const end=Math.min(items.length-1,Math.floor(open/cols)*cols+cols-1);
 if(items[end].nextElementSibling!==detail)items[end].after(detail);
}
function openStory(id){
 const story=document.getElementById(id);
 if(!story || !story.closest('.casebook'))return;
 story.open=true;
 story.scrollIntoView({block:'start'});
 story.querySelector('summary').focus({preventScroll:true});
}
function expand(n,scroll=false){
 one('.ideep')?.remove();open=n;
 const items=all('.itile');
 items.forEach((el,i)=>{el.setAttribute('aria-expanded',String(n===i));el.removeAttribute('aria-controls')});
 if(open<0)return;
 const d=areas[site][n],box=document.createElement('div');
 box.className='ideep';box.id='impact-area-detail';
 const cat=site===0&&n<4?n:site===1&&n<4?n+4:-1;
 box.innerHTML='<button class="ix cursor-interaction" aria-label="Close detail">×</button><div class="itry"><div><h3>'+d[2]+'</h3><p>'+d[3]+'</p><div class="ipair">'+(cat<0?'':'<button type="button" class="imake cursor-interaction">Browse '+facts[site][n].replace('In progress','7 concepts')+' →</button>')+link(site,d[5],d[4])+link(site,d[7],d[6])+'</div></div><div class="itest"></div></div>';
 makeLab(box.querySelector('.itest'),n);
 if(site===0){
   const [id,text]=[['pricing','Try Rosa’s quote'],['intro','Check Dana’s scope'],['payment','Test a reminder'],['payment','Track a payment'],['pricing','Try the example'],['bakery','Try a new case']][n];
   const launch=document.createElement('button');
   launch.className='imake practice-link cursor-interaction';
   launch.textContent=text+' ↓';
   launch.onclick=()=>openStory(id);
   box.querySelector('.ipair').append(launch);
 }
 if(cat>=0)box.querySelector('.imake').onclick=()=>runSearch('',cat);
 grid.append(box);items[n].setAttribute('aria-controls',box.id);place();
 box.querySelector('.ix').onclick=()=>{expand(-1);items[n].focus({preventScroll:true})};
 if(scroll){box.scrollIntoView({block:'nearest'});box.querySelector('.ix').focus({preventScroll:true})}
}
function selectSite(n,area=-1){
 site=n;root.dataset.site=String(site);
 mark(menu,n);
 one('[data-logo]').innerHTML=logo(n);one('[data-brand]').textContent='Business '+names[n];
 one('[data-es]').href=urls[n]+'es/';
 all('[data-scene]').forEach((scene,i)=>{scene.style.display=i===n?'inline':'none';scene.removeAttribute('hidden')});
 const d=intro[n];
 one('h1').innerHTML='<span>'+d[0]+'</span>'+d[1];one('.icopy p').textContent=d[2];
 one('.iinside h2').textContent=d[3];one('.istatus').textContent=d[4];
 grid.innerHTML=areas[n].map((a,i)=>'<button type="button" class="itile cursor-interaction" aria-expanded="false"><span class="icategory">'+icon(a[8])+'<small>'+facts[n][i]+'</small></span>'+plus+'<b>'+a[0]+'</b><span>'+a[1]+'</span></button>').join('');
 all('.itile').forEach((b,i)=>b.onclick=()=>{expand(open===i?-1:i,true)});

 expand(area);dots()
}
function chooseStage(n){
 stage=n;mark(stages,n);
 const note=cases[topic][n];
 one('.iexample').innerHTML=icon([0,4,1,2][n])+'<div><h3>'+note[0]+'</h3><p>'+note[1]+'</p></div>';
}
function chooseTopic(n){
 topic=n;mark(topics,n);
 one('.iroutes').innerHTML=problems[n].map((r,i)=>'<article><div class="itag">'+logo(i)+names[i]+'</div><h3>'+r[0]+'</h3><p>'+r[1]+'</p>'+link(i,r[3],r[2])+'</article>').join('');
 chooseStage(stage)
}
function study(expanded){
 panel.hidden=!expanded;
 quick.setAttribute('aria-expanded',String(expanded));
 quick.textContent=expanded?'Hide the four stages ↑':'Try the four stages ↓';
}
menu.forEach((b,n)=>b.onclick=()=>{if(!results.hidden)clearSearch();setBridge(false);if(site!==n){selectSite(n)}});
topics.forEach((b,n)=>b.onclick=()=>{chooseTopic(n)});
stages.forEach((b,n)=>b.onclick=()=>{chooseStage(n)});
quick.onclick=()=>{study(panel.hidden);if(!panel.hidden)panel.scrollIntoView({block:'nearest'})};
one('[data-problem]').onclick=()=>showBridge(!results.hidden&&kind<0);
backToSections.onclick=()=>{
 const state=fromSearch;
 setBridge(false);
 if(state){
  runSearch(state.term);filter=state.filter;page=state.page;showMatches();
  return;
 }
 home.scrollIntoView({block:'start'});one('.itile').focus({preventScroll:true})
};
root.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!results.hidden)clearSearch(true);else if(!backToSections.hidden)backToSections.click();else if(open>=0)one('.ix').click()}});
selectSite(0);
chooseTopic(0);
study(false);
new ResizeObserver(()=>{dots();place()}).observe(hero);
})();
