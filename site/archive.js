const list = document.querySelector('.entries');
const arrow = document.querySelector('.source .out');
for (const work of [...catalog].sort((a,b)=>a.day-b.day)) {
  const id = pad(work.day);
  const row = document.createElement('a');
  row.className = 'entry';
  if(work.special) row.dataset.newyear = work.part;
  row.id = 'day-'+id;
  row.href = work.url ? work.url+'?from=archive' : 'index.html?from=archive#'+id;
  row.innerHTML = '<small>'+id+'</small><span class="sample">'+image(work.day)+'</span><strong>'+work.name+(work.special?'<em>'+work.special+' · 0'+work.part+' / 03</em>':'')+'</strong>';
  row.append(arrow.cloneNode(true));
  list.append(row);
}
if (/^#day-\d{3}$/.test(location.hash)) {
  document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'nearest'});
}