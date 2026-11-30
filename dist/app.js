(function(){
  'use strict';
  const M=window.PilotageModel;
  const A=window.PilotageAccess;
  const canManage=()=>A.canManage(tables.COLLABORATEURS||[],live&&source==='grist');
  let accessSearch='',accessPage=1,accessSaving=false;
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(v,d=0)=>v==null?'—':Number(v).toLocaleString('fr-FR',{maximumFractionDigits:d});
  const percent=(n,d)=>d?Math.round(n/d*100)+' %':'—';
  const date=v=>{const d=M.date(v);return d?d.toLocaleDateString('fr-FR',{timeZone:'UTC'}):'Non renseignée'};
  const months=['Jan.','Fév.','Mars','Avr.','Mai','Juin','Juil.','Août','Sept.','Oct.','Nov.','Déc.'];
  const types=['Action interne','Démarchage','Prestation','Formation PDFC/PrAF'];
  const colors=['#187d73','#d7b870','#658bb5','#a4bda0','#c27e54','#ad777c','#a1aaa5'];
  const statusColors={'À venir':'#658bb5','En cours':'#187d73','Réalisé':'#8eb498','Reporté':'#d7b870','Annulé':'#b7bdb9','À relancer':'#c27e54'};
  const definitions={
    overview:{label:'Vue d’ensemble',title:'Une vision commune de l’activité.',description:'',icon:'grid'},
    workshops:{label:'Ateliers & programmation',title:'Comprendre les équilibres entre ateliers.',description:'Volumes programmés, répartition dans le temps et personnes mobilisées.',icon:'calendar'},
    partners:{label:'Partenariats',title:'Lire les relations qui se construisent.',description:'Identifier les partenaires mobilisés et les pistes de développement territorial.',icon:'network'},
    themes:{label:'Thématiques & publics',title:'Explorer les sujets et les publics.',description:'Croiser les thématiques, les ateliers et les publics accompagnés.',icon:'layers'},
    access:{label:'Gestion des accès',title:'Gérer les accès de l’équipe.',description:'Rôles, activation et ateliers gérés.',icon:'network'},
    activities:{label:'Toutes les activités',title:'Chaque activité, dans son contexte.',description:'Retrouver une activité et ouvrir sa fiche de suivi en un clic.',icon:'list'}
  };
  const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',calendar:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2',network:'M9 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M2 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M16 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M10 8L6 15 M14 8l4 7',layers:'M3 7l9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5',list:'M8 6h13 M8 12h13 M8 18h13 M3 6h1 M3 12h1 M3 18h1'};
  const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  let tables={},lookups={},loaded=false,source='demo',snapshotAt=null,live=false,simulation=false;
  let state={view:'overview',year:'',workshop:'',scope:'',person:'',type:'',status:'',theme:'',month:'',period:'',alerts:'',search:'',sort:'date',page:1,metric:'hours',overviewMetric:'count',planningYear:String(new Date().getFullYear())};
  let lastFocus=null;
  let alertSort='date',cooperationSort='date',personSearch='';
  const dateSortOptions=selected=>'<option value="date" '+(selected==='date'?'selected':'')+'>Plus anciennes d’abord</option><option value="date-desc" '+(selected==='date-desc'?'selected':'')+'>Plus récentes d’abord</option>';
  const relanceDateLabel=a=>{const d=M.relanceDate(a);return d?date(d.toISOString()):'Non renseignée';};
  let themeChart='profiles';
  let partnerChart='profiles',partnerSearch='',partnerPage=1,partnerSelection='';
  let planningMode='workshop',planningSearch='',planningPage=1,planningSelection='';
  let staffSort='desc',staffSearch='',staffPages={},staffSelection='',staffOthersOpen=false;
  const readRoute=()=>{
    const p=new URLSearchParams(location.hash.slice(1));
    ['view','year','workshop','scope','person','type','status','theme','month','period','alerts','search'].forEach(k=>state[k]=p.get(k)||'');
    if(!definitions[state.view])state.view='overview';
    if(!M.periodWindow(state.year,state.period))state.period='';
    if(state.period)state.month='';
    state.sort=['date','date-desc','title','workshop'].includes(p.get('sort'))?p.get('sort'):'date';
  };
  readRoute();
  function writeRoute(){
    const p=new URLSearchParams();
    ['view','year','workshop','scope','person','type','status','theme','month','period','alerts','search','sort'].forEach(k=>{if(state[k])p.set(k,state[k])});
    history.replaceState(null,'','#'+p.toString());
  }
  const name=(table,id,fallback='Non renseigné')=>{
    const r=lookups[table]?.get(Number(id));
    return r?(r.Site||r.Affichage||r.Libelle||r.Nom_partenaire||r.Etiquette||[r.Prenom,r.Nom].filter(Boolean).join(' ')||r.Code||fallback):fallback;
  };
  const activityEditor=window.PilotageActivityUI.create({tables:()=>tables,admin:people=>people?A.canManage(people,live&&source==='grist'):canManage(),live:()=>live&&source==='grist',esc,name,open:openDrawer,close:closeDrawer,refresh:refreshLive,toast,show:openActivity,columnar:columnarRows});
  const workshopName=id=>name('ATELIERS',id);
  const workshopShort=id=>lookups.ATELIERS?.get(Number(id))?.Code||'Sans atelier';
  const rows=()=>M.filter(tables.ACTIVITES||[],{...state,teamIds:M.teamMembers(tables.COLLABORATEURS||[],state.workshop)});
  const activePeriod=()=>M.periodWindow(state.year,state.period);
  const periodLabel=code=>{const p=M.periodWindow(state.year,code);return p?(code[0]==='t'?'Trimestre ':'Semestre ')+code[1]+' · '+date(p.fromDate)+' — '+date(p.toDate):'';};
  function installData(data){
    tables=data.tables;
    simulation=!!data.simulation;
    Object.keys(tables).forEach(t=>lookups[t]=new Map(tables[t].map(r=>[r.id,r])));
    snapshotAt=data.capturedAt||new Date().toISOString();
    loaded=true;
    populateFilters();render();
  }
  function setOptions(id,options,selected,placeholder){
    if(['filter-workshop','filter-person','filter-type','filter-status'].includes(id)){
      const key=id.slice(7), chosen=selected?selected.split('|'):[];
      const search=key==='person'?'<div class="person-search-bar"><input type="search" id="person-filter-search" aria-label="Rechercher dans les personnes" placeholder="Rechercher un nom ou un atelier…" value="'+esc(personSearch)+'"><button type="button" id="person-search-clear" class="text-button">Effacer la recherche</button></div>':'';
      $(id).innerHTML='<details class="multi-filter"><summary>'+(chosen.length?chosen.length+' sélection(s)':esc(placeholder))+'</summary><div class="multi-options">'+search+'<button type="button" data-filter-clear="'+key+'" class="text-button">Tous / effacer la sélection</button>'+options.map(o=>'<label '+(key==='person'?'data-person-name="'+esc(o.label)+'"':'')+'><input type="checkbox" data-multi="'+key+'" value="'+esc(o.value)+'" '+(chosen.includes(String(o.value))?'checked':'')+'>'+esc(o.label)+'</label>').join('')+(key==='person'?'<p id="person-search-empty" role="status" hidden>Aucun nom correspondant. Les sélections déjà cochées sont conservées.</p>':'')+'<small>Plusieurs choix possibles. Aucun choix : tous.</small></div></details>';
      if(key==='person')filterPersonOptions();
      return;
    }
    $(id).innerHTML='<option value="">'+placeholder+'</option>'+options.map(o=>'<option value="'+esc(o.value)+'">'+esc(o.label)+'</option>').join('');
    $(id).value=selected;
  }
  function filterPersonOptions(){
    const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
    const words=normalize(personSearch).trim().split(/\s+/).filter(Boolean);
    let visible=0;
    $('filter-person').querySelectorAll('[data-person-name]').forEach(label=>{label.hidden=!words.every(word=>normalize(label.dataset.personName).includes(word));if(!label.hidden)visible++;});
    if($('person-search-empty'))$('person-search-empty').hidden=visible>0;
    if($('person-search-clear'))$('person-search-clear').hidden=!personSearch;
  }
  function renderActiveFilters(){
    const chips=[];
    const add=(key,label,value='')=>chips.push({key,label,value});
    if(state.year)add('year',M.yearLabel(state.year));
    const groups=[['workshop','Atelier',workshopShort],['person','Personne',id=>name('COLLABORATEURS',id)],['type','Type',v=>v],['status','État',v=>v]];
    groups.forEach(([key,label,format])=>{if(state[key])state[key].split('|').forEach(value=>add(key,label+' : '+format(value),value))});
    if(state.scope==='team')add('scope','Activités de son équipe');
    if(state.month)add('month','Mois : '+months[Number(state.month)-1]);
    if(state.period)add('period',periodLabel(state.period));
    if(state.theme)add('theme','Thématique : '+name('THEMATIQUES',state.theme));
    if(state.alerts)add('alerts','Activités à relancer');
    if(state.search&&state.view==='activities')add('search','Recherche : '+state.search);
    const box=$('active-filters');
    box.hidden=state.view==='access'||!chips.length;
    box.innerHTML='<strong>Filtres actifs</strong>'+chips.map(c=>'<button type="button" class="filter-chip" data-remove-filter="'+c.key+'" data-filter-value="'+esc(c.value)+'" aria-label="'+esc('Retirer le filtre '+c.label)+'">'+esc(c.label)+' <span aria-hidden="true">×</span></button>').join('');
  }
  function yearOptions(selected,placeholder){
    const choices=M.yearChoices(tables.ACTIVITES||[]);
    const groups=[['Années civiles',choices.civil.map(y=>({value:String(y),label:String(y)}))],['Années scolaires · septembre à août',choices.school.map(y=>({value:'school:'+y,label:y+'–'+(y+1)}))]];
    return (placeholder?'<option value="">'+esc(placeholder)+'</option>':'')+groups.map(([label,items])=>'<optgroup label="'+esc(label)+'">'+items.map(o=>'<option value="'+o.value+'" '+(o.value===String(selected)?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</optgroup>').join('');
  }
  function populateFilters(){
    if(state.period&&!activePeriod())state.period='';
    const single=!!state.workshop&&!state.workshop.includes('|');
    if(!single)state.scope='';
    $('team-scope').hidden=!single;
    $('filter-scope').value=state.scope==='team'?'team':'';
    const years=[...new Set((tables.ACTIVITES||[]).map(M.year).filter(Boolean))].sort();
    const now=new Date().getFullYear();
    if(!years.includes(Number(state.planningYear)))state.planningYear=String(years.includes(now)?now:years.at(-1)||now);
    $('filter-year').innerHTML=yearOptions(state.year,'Toutes les années');
    setOptions('filter-workshop',(tables.ATELIERS||[]).map(a=>({value:a.id,label:a.Libelle||a.Code})),state.workshop,'Tous les ateliers');
    setOptions('filter-person',(tables.COLLABORATEURS||[]).filter(p=>state.scope!=='team'||M.teamMembers([p],state.workshop).length).map(p=>({value:p.id,label:name('COLLABORATEURS',p.id)})),state.person,'Toutes les personnes');
    setOptions('filter-type',types.map(t=>({value:t,label:t})),state.type,'Tous les types');
    const calendar=state.year?M.calendarMonths(state.year):months.map((_,month)=>({month}));
    setOptions('filter-month',calendar.map(m=>({value:m.month+1,label:months[m.month]+(m.year?' '+m.year:'')})),state.month,'Tous les mois');
    $('filter-period').disabled=!state.year;
    $('filter-period').innerHTML='<option value="">'+(state.year?'Année entière':'Choisir d’abord une année')+'</option>'+(state.year?[['Trimestres',4,'t'],['Semestres',2,'s']].map(([label,count,prefix])=>'<optgroup label="'+label+'">'+Array.from({length:count},(_,i)=>{const code=prefix+(i+1);return '<option value="'+code+'" '+(state.period===code?'selected':'')+'>'+periodLabel(code)+'</option>';}).join('')+'</optgroup>').join(''):'');
    const states=[...new Set((tables.ACTIVITES||[]).map(a=>a.Etat_de_l_action).filter(Boolean))];
    setOptions('filter-status',states.map(s=>({value:s,label:s})),state.status,'Tous les états');
  }
  const kpi=(label,value,unit,note,dark=false)=>'<div class="kpi '+(dark?'dark':'')+'"><div class="kpi-label">'+esc(label)+'</div><div class="kpi-value">'+esc(value)+(unit?'<span class="kpi-unit">'+esc(unit)+'</span>':'')+'</div><div class="kpi-note">'+note+'</div></div>';
  const panel=(title,subtitle,body,extra='',foot='')=>'<section class="panel"><div class="panel-head"><div><h2>'+title+'</h2><p>'+subtitle+'</p></div>'+extra+'</div><div class="panel-body">'+body+'</div>'+(foot?'<div class="panel-foot">'+foot+'</div>':'')+'</section>';
  const legend=()=>'<div class="legend">'+types.map((t,i)=>'<span><i class="dot" style="background:'+colors[i]+'"></i>'+esc(t)+'</span>').join('')+'</div>';
  const badge=s=>'<span class="badge '+(s==='Réalisé'?'done':s==='À venir'||s==='En cours'?'planned':s==='Annulé'?'cancelled':s==='À relancer'||s==='Reporté'?'late':'')+'">'+esc(s||'Sans état')+'</span>';
  const empty=(title,description)=>'<div class="empty"><strong>'+esc(title)+'</strong>'+esc(description)+'</div>';
  function workshopBars(data,metric='count'){
    const groups=M.group(data,'Atelier_organisateur').sort((a,b)=>(metric==='hours'?b.plannedHours-a.plannedHours:b.total-a.total));
    const max=Math.max(1,...groups.map(g=>metric==='hours'?g.plannedHours:g.total));
    return groups.length?'<div class="bar-chart">'+groups.map(g=>{
      const total=metric==='hours'?g.plannedHours:g.total;
      const segments=types.map((t,i)=>{
        const r=g.rows.filter(a=>a.Type_d_activite===t&&a.Etat_de_l_action!=='Annulé');
        const v=metric==='hours'?M.sum(r,'Duree_prevue_h'):g.rows.filter(a=>a.Type_d_activite===t).length;
        return '<span class="bar-segment" style="width:'+(v/max*100)+'%;background:'+colors[i]+'" title="'+esc(t)+' : '+fmt(v,1)+(metric==='hours'?' h':'')+'"></span>';
      }).join('');
      return '<button class="bar-row" data-workshop="'+esc(g.key||'')+'" aria-label="Voir '+esc(workshopName(g.key))+'"><span class="bar-label">'+esc(workshopShort(g.key))+'</span><span class="bar-track">'+segments+'</span><span class="bar-value">'+fmt(total,1)+'</span></button>';
    }).join('')+'</div>':'<div class="chart-empty">Aucune activité dans cette sélection.</div>';
  }
  function basicBars(groups){
    const max=Math.max(1,...groups.map(g=>g.value));
    return groups.length?'<div class="bar-chart">'+groups.map((g,i)=>'<div class="bar-row long"><span class="bar-label" title="'+esc(g.label)+'">'+esc(g.label)+'</span><div class="bar-track"><span class="bar-segment" style="width:'+(g.value/max*100)+'%;background:'+colors[i%colors.length]+'"></span></div><span class="bar-value">'+fmt(g.value,1)+'</span></div>').join('')+'</div>':'<div class="chart-empty">Aucune donnée renseignée pour cette sélection.</div>';
  }
  function overview(data){
    const s=M.summary(data);
    const groups=M.group(data,'Etat_de_l_action').sort((a,b)=>b.total-a.total);
    let cursor=0;
    const gradient=groups.map(g=>{const start=cursor;cursor+=g.total/Math.max(1,s.total)*100;return (statusColors[g.key]||colors[6])+' '+start+'% '+cursor+'%'}).join(',')||'#edf2e9 0% 100%';
    const donut='<div class="donut-wrap"><div class="donut" style="background:conic-gradient('+gradient+')" role="img" aria-label="'+s.done+' activités réalisées sur '+s.total+'"><div class="donut-label"><strong>'+percent(s.done,s.total)+'</strong><span>'+s.done+' sur '+s.total+' réalisées</span></div></div><div class="donut-key">'+groups.map(g=>'<div><i class="dot" style="background:'+(statusColors[g.key]||colors[6])+'"></i><span>'+esc(g.key||'Sans état')+'</span><b>'+g.total+'</b></div>').join('')+'</div></div>';
    const top=M.group(data.filter(a=>a.Thematique),'Thematique').sort((a,b)=>b.total-a.total).slice(0,5);
    const alerts=M.sortActivities(data.filter(a=>a.Relance_COQ_a_prevoir||a.Etat_de_l_action==='À relancer'),alertSort==='date-desc'?'desc':'asc','relance');
    const alertTable=alerts.length?'<div class="table-wrap"><table><thead><tr><th>Activité à suivre</th><th>Atelier</th><th>Référent</th><th>Échéance de relance</th><th>Motif de présence</th></tr></thead><tbody>'+alerts.slice(0,5).map(a=>'<tr><td><button class="activity-title" data-activity="'+a.id+'">'+esc(a.Titre_de_l_action||'Sans intitulé')+'</button><span class="sub">'+esc(a.Identifiant_activite)+'</span></td><td>'+esc(workshopShort(a.Atelier_organisateur))+'</td><td>'+esc(name('COLLABORATEURS',a.Referent_de_l_action))+'</td><td>'+esc(relanceDateLabel(a))+'</td><td>'+[a.Etat_de_l_action==='À relancer'?badge('État : À relancer'):'',a.Relance_COQ_a_prevoir?badge('Échéance COQ atteinte'):''].filter(Boolean).join(' ')+'</td></tr>').join('')+'</tbody></table></div>':empty('Aucune relance signalée','Les indicateurs reflètent uniquement les informations renseignées dans Grist.');
    const durationNote=s.missingPlannedDuration?'Total incomplet : '+s.missingPlannedDuration+' activité(s) sans durée prévue.':'Durées prévues renseignées pour toutes les activités non annulées.';
    const chartControls='<div class="inline-controls"><select id="overview-metric" aria-label="Mesure de comparaison des ateliers"><option value="count" '+(state.overviewMetric==='count'?'selected':'')+'>Nombre d’activités</option><option value="hours" '+(state.overviewMetric==='hours'?'selected':'')+'>Heures prévues</option></select><a class="text-button" href="#view=workshops">Explorer ↗</a></div>';
    return '<div class="kpis">'+kpi('Activités enregistrées',fmt(s.total),'','<span class="pill">'+s.active+' en suivi</span>hors réalisées et annulées',true)+kpi('Heures d’activité prévues',fmt(s.plannedHours,1),'h',esc(durationNote)+' <button class="text-button" data-explain="hours">Comprendre ce total</button>')+kpi('Activités réalisées',fmt(s.done),'',s.done+' sur '+s.total+' activités ('+percent(s.done,s.total)+'). <button class="text-button" data-explain="progress">Comment le lire ?</button>')+kpi('Participations réalisées',s.participantsCount?fmt(s.participants):'—','',s.participantsCount+'/'+s.done+' activités réalisées avec effectif')+'</div>'+
      '<div class="grid-two">'+panel('L’activité, atelier par atelier',(state.overviewMetric==='hours'?'Heures prévues · hors activités annulées':'Nombre d’activités')+' · cliquer sur un atelier pour explorer',legend()+workshopBars(data,state.overviewMetric),chartControls,'Attribution à l’atelier organisateur : chaque activité est comptée une seule fois. Les durées ne mesurent pas la charge de travail complète.')+panel('Où en est la programmation ?','Répartition selon l’état renseigné',donut+'<button class="text-button" data-explain="progress">Comprendre la part réalisée</button><div class="callout">'+(s.alerts?'<strong>'+s.alerts+' activité(s) à relancer.</strong> Consulter les dossiers à suivre ci-dessous.':'Les états permettent de suivre l’avancement de la programmation.')+'</div>')+'</div>'+
      '<div class="grid-equal">'+panel('Les thématiques les plus présentes','Nombre d’activités avec une thématique renseignée',basicBars(top.map(g=>({label:name('THEMATIQUES',g.key),value:g.total}))),'<a href="#view=themes" class="text-button">Tout voir ↗</a>',s.withoutTheme+' activité(s) sans thématique.')+panel('La qualité des informations','Repérer ce qui reste à compléter','<div class="quality-grid"><div class="quality-card"><strong>'+s.undated+'</strong>sans date</div><div class="quality-card"><strong>'+s.withoutTheme+'</strong>sans thématique</div><div class="quality-card"><strong>'+s.missingPlannedDuration+'</strong>sans durée prévue</div><div class="quality-card"><strong>'+s.withoutPartner+'</strong>sans partenaire associé</div><div class="quality-card"><strong>'+s.partners+'</strong>partenaire(s) distinct(s)</div><div class="quality-card"><strong>'+fmt(s.actualHours,1)+' h</strong>réalisées et renseignées</div></div>','','L’absence de partenaire peut être normale, notamment pour une action interne.')+'</div>'+
      '<section class="panel"><div class="panel-head"><div><h2>Les activités à relancer</h2><p>État « À relancer » ou indicateur COQ actif · '+alerts.length+' activité(s)</p><p>Date de relance renseignée, sinon échéance COQ · sans date en fin de liste · Jusqu’à 5 activités affichées</p><button class="text-button" data-explain="alerts">Quels sont les critères ?</button></div><div class="inline-controls"><select id="alert-sort" aria-label="Trier les échéances de relance">'+dateSortOptions(alertSort)+'</select><button class="text-button" data-alerts>Ouvrir la liste ↗</button></div></div>'+alertTable+'</section>';
  }
  function selectionDescription(){
    const period=activePeriod();
    const parts=[state.year?M.yearLabel(state.year):'Toutes les années'];
    if(state.month)parts.push(months[Number(state.month)-1]);
    if(period)parts.push(periodLabel(state.period));
    parts.push(state.workshop?state.workshop.split('|').map(workshopShort).join(', '):'Tous les ateliers');
    parts.push(state.type?state.type.split('|').join(', '):'Tous les types');
    if(state.status)parts.push('États : '+state.status.split('|').join(', '));
    if(state.scope==='team')parts.push('Activités de son équipe · tous ateliers organisateurs');
    if(state.person)parts.push('Personnes : '+state.person.split('|').map(id=>name('COLLABORATEURS',id)).join(', '));
    return parts.join(' · ');
  }
  function cooperationPanel(){
    const base=M.filter(tables.ACTIVITES||[],{...state,scope:'',workshop:''});
    const edges=M.cooperations(base,tables.COLLABORATEURS||[]);
    const selected=(tables.ATELIERS||[]).filter(w=>M.matches(w.id,state.workshop));
    const counts=w=>({given:new Set(edges.filter(e=>String(e.from)===String(w.id)).flatMap(e=>e.rows.map(a=>a.id))).size,received:new Set(edges.filter(e=>String(e.to)===String(w.id)).flatMap(e=>e.rows.map(a=>a.id))).size});
    const totals=selected.map(w=>({w,...counts(w)}));
    const max=Math.max(1,...totals.flatMap(v=>[v.given,v.received]));
    const bars=totals.map(v=>'<div class="cooperation-row"><strong>'+esc(v.w.Code)+'</strong><div>'+[['given','Appui apporté'],['received','Appui reçu']].map(([key,label])=>'<button class="cooperation-bar" data-cooperation-workshop="'+v.w.id+'" data-cooperation-direction="'+key+'" aria-label="'+esc(v.w.Code)+' : '+label+', '+v[key]+' activités"><span>'+label+'</span><i style="width:'+v[key]/max*100+'%" class="'+key+'"></i><b>'+v[key]+'</b></button>').join('')+'</div></div>').join('');
    const unknown=base.filter(a=>[a.Referent_de_l_action,...M.list(a.Intervenants)].filter(Boolean).some(id=>!lookups.COLLABORATEURS?.get(Number(id))?.Rattachements)).length;
    return '<div class="section-spacer">'+panel('Coopérations entre ateliers','Nombre d’activités · cliquer sur une barre pour voir les appuis',bars||empty('Aucun atelier','Modifier la sélection.'),'','Appui apporté : un membre de cet atelier participe à une activité organisée ailleurs. Appui reçu : un personnel extérieur participe à une activité de cet atelier. Chaque activité est comptée une fois par atelier, hors annulées. Les filtres de date, type, état et personne sont conservés ; le choix atelier désigne ici les ateliers à observer. '+unknown+' activité(s) avec au moins un rattachement absent. Les projets DT et nationaux ne sont pas identifiés à ce stade.')+'</div>';
  }
  function openCooperation(workshop,direction){
    const base=M.filter(tables.ACTIVITES||[],{...state,scope:'',workshop:''});
    const edges=M.cooperations(base,tables.COLLABORATEURS||[]).filter(e=>String(direction==='given'?e.from:e.to)===String(workshop));
    const body=edges.map(e=>'<h3>'+esc(workshopShort(e.from))+' → '+esc(workshopShort(e.to))+' · '+e.rows.length+' activité(s)</h3>'+M.sortActivities(e.rows,cooperationSort==='date-desc'?'desc':'asc').map(a=>'<p><button class="text-button" data-cooperation-activity="'+a.id+'">'+esc(a.Titre_de_l_action||a.Identifiant_activite)+'</button> · '+esc(date(a.Type_d_activite==='Démarchage'?a.Date_contact:a.Date_prevue))+'</p>').join('')).join('');
    openDrawer('<h2>'+esc(workshopShort(workshop))+' · '+(direction==='given'?'Appui apporté':'Appui reçu')+'</h2><p>Coopérations déclarées via les référents et intervenants. Une activité peut figurer sous plusieurs ateliers contributeurs.</p><label>Trier les activités de coopération<select id="cooperation-sort">'+dateSortOptions(cooperationSort)+'</select></label><p>Date de contact pour le démarchage, date prévue pour les autres activités. Sans date en fin de liste.</p>'+ (body||'<p>Aucun appui identifié dans la sélection.</p>'),'Détail des coopérations');
    $('cooperation-sort')?.addEventListener('change',e=>{cooperationSort=e.target.value;openCooperation(workshop,direction)});
    document.querySelectorAll('[data-cooperation-activity]').forEach(b=>b.addEventListener('click',()=>openActivity(Number(b.dataset.cooperationActivity))));
  }
  function workshops(data){
    const s=M.summary(data);
    const scope=esc(selectionDescription());
    const singleType=state.type&&!state.type.includes('|');
    const planningYear=state.year||state.planningYear;
    const calendar=M.calendarMonths(planningYear),school=M.schoolStart(planningYear)!==null;
    const planningRows=data.filter(a=>M.matchesYear(a,planningYear));
    const workshops=(tables.ATELIERS||[]).filter(w=>state.scope==='team'?data.some(a=>a.Atelier_organisateur===w.id):M.matches(w.id,state.workshop));
    const personMode=planningMode==='person';
    const selection=JSON.stringify([planningYear,state.workshop,state.scope,state.person,state.type,state.status,state.month,state.period]);
    if(selection!==planningSelection){planningPage=1;planningSearch='';planningSelection=selection}
    const peopleCells=M.personPlanning(planningRows,tables.COLLABORATEURS||[],calendar,state).map(c=>({w:{id:c.person.id,Code:name('COLLABORATEURS',c.person.id),Libelle:workshopShort(c.person.Rattachements)},months:c.months.map(m=>({...m,value:state.metric==='hours'?m.hours:m.count}))})).sort((a,b)=>a.w.Code.localeCompare(b.w.Code,'fr',{sensitivity:'base'})||a.w.id-b.w.id);
    const workshopCells=workshops.map(w=>({w,months:calendar.map(m=>{const rs=planningRows.filter(a=>{const d=M.activityDate(a);return a.Atelier_organisateur===w.id&&d?.getUTCMonth()===m.month&&d?.getUTCFullYear()===m.year;});return {rows:rs,value:state.metric==='hours'?M.summary(rs).plannedHours:rs.length}})}));
    const normalizePlanning=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
    const foundPeople=peopleCells.filter(c=>normalizePlanning(c.w.Code).includes(normalizePlanning(planningSearch.trim())));
    const planningPages=Math.max(1,Math.ceil(foundPeople.length/10));
    planningPage=Math.min(planningPage,planningPages);
    const cells=personMode?foundPeople.slice((planningPage-1)*10,planningPage*10):workshopCells;
    const scaleCells=personMode?foundPeople:workshopCells;
    const actualMax=Math.max(0,...scaleCells.flatMap(c=>c.months.map(m=>m.value)));
    const max=Math.max(1,actualMax);
    const period=activePeriod();
    const inScope=i=>{const m=calendar[i];return (!state.month||Number(state.month)===m.month+1)&&(!period||(Date.UTC(m.year,m.month+1,0)/1000>=period.fromDate&&Date.UTC(m.year,m.month,1)/1000<=period.toDate));};
    const planningPreview=(items)=>{
      if(!items.length)return 'Aucune activité dans cette sélection. Cliquer pour ouvrir la liste.';
      const sorted=M.sortActivities(items,'asc');
      return sorted.slice(0,8).map(a=>date(M.activityDate(a)?.toISOString())+' · '+(a.Titre_de_l_action||a.Identifiant_activite||'Sans intitulé')+' · '+(a.Etat_de_l_action||'État non renseigné')).join('\n')+(sorted.length>8?'\n… et '+(sorted.length-8)+' autre(s) activité(s).':'')+'\nCliquer pour ouvrir la liste complète.';
    };
    const planning='<div class="table-wrap"><table class="planning"><thead><tr><th>'+(personMode?'Personne':'Atelier organisateur')+'</th>'+calendar.map(m=>'<th>'+months[m.month]+(school?'<br><small>'+m.year+'</small>':'')+'</th>').join('')+'</tr></thead><tbody>'+cells.map(c=>'<tr><td><strong>'+esc(c.w.Code)+'</strong><span class="sub">'+esc(c.w.Libelle)+'</span>'+(personMode&&!c.months.some(m=>m.rows.length)?'<span class="sub">Aucune activité enregistrée</span>':'')+'</td>'+c.months.map((m,i)=>!inScope(i)?'<td><span class="outside-selection" title="Mois hors des filtres de date">—</span></td>':'<td><button class="heat" title="'+esc(planningPreview(m.rows))+'" data-month="'+(calendar[i].month+1)+'" '+(personMode?'data-planning-person':'data-planning-workshop')+'="'+c.w.id+'" data-planning-year="'+planningYear+'" style="background:rgba(24,125,115,'+(m.value?(.08+m.value/max*.55):.025)+');color:'+(m.value/max>.7?'white':'#17323a')+'" aria-label="'+esc(c.w.Code)+' · '+months[calendar[i].month]+' '+calendar[i].year+' : '+fmt(m.value,1)+(state.metric==='hours'?' heures d’activité':' activités')+'">'+(m.value?fmt(m.value,1):'·')+'<small>'+(m.value?(state.metric==='hours'?'h d’activité':'activité(s)'):'')+'</small></button></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    const personTools=personMode?'<div class="table-toolbar"><input class="search" id="planning-search" type="search" aria-label="Rechercher une personne dans le calendrier" placeholder="Rechercher une personne…" value="'+esc(planningSearch)+'"><span>'+foundPeople.length+' personne(s)'+(state.person?' sélectionnée(s)':'')+'</span></div>':'';
    const personPagination=personMode?'<div class="pagination"><span>'+foundPeople.length+' personne(s) · Page '+planningPage+' / '+planningPages+'</span><div><button id="planning-prev" '+(planningPage===1?'disabled':'')+'>Précédentes</button><button id="planning-next" '+(planningPage===planningPages?'disabled':'')+'>Suivantes</button></div></div>':'';
    const controls='<div class="inline-controls planning-controls"><select id="planning-mode" aria-label="Regrouper le calendrier"><option value="workshop" '+(!personMode?'selected':'')+'>Par atelier</option><option value="person" '+(personMode?'selected':'')+'>Par personne</option></select>'+('<select id="planning-year" aria-label="Année du calendrier">'+yearOptions(planningYear)+'</select>')+'<select id="planning-metric" aria-label="Indicateur du calendrier"><option value="hours" '+(state.metric==='hours'?'selected':'')+'>'+(personMode?'Durée des activités associées':'Durée des activités')+'</option><option value="count" '+(state.metric==='count'?'selected':'')+'>Nombre d’activités</option></select></div>';
    const staffCounts=new Map();
    data.forEach(a=>{const ids=new Set([...M.list(a.Intervenants),...(a.Referent_de_l_action?[a.Referent_de_l_action]:[])]);ids.forEach(id=>{if(!staffCounts.has(id))staffCounts.set(id,[]);staffCounts.get(id).push(a)})});
    const staff=[...staffCounts].map(([id,rs])=>({id,rs})).sort((a,b)=>(staffSort==='asc'?a.rs.length-b.rs.length:b.rs.length-a.rs.length)||name('COLLABORATEURS',a.id).localeCompare(name('COLLABORATEURS',b.id),'fr',{sensitivity:'base'})||a.id-b.id);
    const teamMode=state.scope==='team';
    const teamIds=new Set(M.teamMembers(tables.COLLABORATEURS||[],state.workshop));
    const teamStaff=staff.filter(p=>teamIds.has(String(p.id)));
    const otherStaff=staff.filter(p=>!teamIds.has(String(p.id)));
    const selectionKey=JSON.stringify([state.year,state.workshop,state.scope,state.person,state.type,state.status,state.month,state.period]);
    if(staffSelection!==selectionKey){staffPages={};staffSearch='';staffOthersOpen=false;staffSelection=selectionKey}
    const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
    const staffTable=(items,key)=>{
      const found=items.filter(p=>normalize(name('COLLABORATEURS',p.id)).includes(normalize(staffSearch.trim())));
      const pages=Math.max(1,Math.ceil(found.length/10));
      const page=Math.min(staffPages[key]||1,pages);staffPages[key]=page;
      const shown=found.slice((page-1)*10,page*10);
      const table=shown.length?'<div class="table-wrap"><table><thead><tr><th>Personne</th><th>Rattachement</th><th class="num" aria-sort="'+(staffSort==='asc'?'ascending':'descending')+'">Activités</th></tr></thead><tbody>'+shown.map(p=>'<tr><td><button class="text-button" data-person="'+p.id+'">'+esc(name('COLLABORATEURS',p.id))+'</button></td><td>'+esc(workshopShort(lookups.COLLABORATEURS?.get(p.id)?.Rattachements))+'</td><td class="num">'+p.rs.length+'</td></tr>').join('')+'</tbody></table></div>':empty(staffSearch?'Aucun nom correspondant':'Aucune personne renseignée','Modifier la recherche ou les filtres.');
      return table+'<div class="pagination"><span>'+found.length+' personne(s)'+(staffSearch?' sur '+items.length:'')+'</span>'+(pages>1?'<div>Page '+page+' / '+pages+' <button type="button" data-staff-page="'+key+'" data-step="-1" '+(page===1?'disabled':'')+'>Précédentes</button><button type="button" data-staff-page="'+key+'" data-step="1" '+(page===pages?'disabled':'')+'>Voir les suivantes</button></div>':'')+'</div>';
    };
    const staffBody='<div class="table-toolbar"><input class="search" id="staff-search" type="search" aria-label="Rechercher une personne mobilisée" placeholder="Rechercher une personne…" value="'+esc(staffSearch)+'"><select id="staff-sort" aria-label="Trier les personnes par nombre d’activités"><option value="desc" '+(staffSort==='desc'?'selected':'')+'>Plus grand nombre d’activités</option><option value="asc" '+(staffSort==='asc'?'selected':'')+'>Plus petit nombre d’activités</option></select></div>'+(teamMode?'<h3>Membres de l’équipe · '+teamStaff.length+'</h3>'+staffTable(teamStaff,'team')+'<details id="staff-others" '+(staffOthersOpen||staffSearch?'open':'')+'><summary>Autres personnes associées · '+otherStaff.length+'</summary>'+staffTable(otherStaff,'others')+'</details>':staffTable(staff,'all'));
    const singleWorkshop=state.scope!=='team'&&!!state.workshop&&!state.workshop.includes('|');
    const volumePanel=singleWorkshop?panel('La répartition des activités de cet atelier','Heures prévues par type · hors annulées',basicBars(types.map(label=>({label,value:M.summary(data.filter(a=>a.Type_d_activite===label)).plannedHours})))):panel('Volumes d’activité par atelier','Heures prévues · atelier organisateur',legend()+workshopBars(data,'hours'));
    return '<div class="selection-context"><strong>Sélection affichée</strong><span>'+scope+'</span></div><div class="kpis">'+kpi('Activités sélectionnées',s.total,'','Activités de la sélection ci-dessus',true)+kpi(teamMode?'Durée des activités concernées':'Heures prévues des activités',fmt(s.plannedHours,1),'h',(teamMode?'Durée complète des activités, sans attribution par personne':'Activités organisées par les ateliers sélectionnés')+' · hors annulées · '+s.missingPlannedDuration+' durée(s) absente(s)')+kpi('Durée moyenne réalisée',singleType?fmt(s.averageDuration,1):'—',singleType?'h':'',singleType?esc(state.type)+' · '+s.durationCount+'/'+s.done+' durées renseignées':'Sélectionner un seul type pour lire une moyenne pertinente')+kpi(teamMode?'Membres de l’équipe mobilisés':'Personnes mobilisées',teamMode?teamStaff.length:staff.length,'',teamMode?otherStaff.length+' autre(s) personne(s) associée(s), présentée(s) séparément':'Référents et intervenants, tous rattachements confondus')+'</div>'+
      (teamMode?'<div class="callout"><strong>Activités impliquant l’équipe de '+esc(workshopShort(state.workshop))+'.</strong> Elles peuvent être organisées par d’autres ateliers. Les heures additionnent la durée complète de chaque activité une seule fois ; elles ne mesurent pas le temps de travail de l’équipe.</div>':'')+'<div class="callout warn"><strong>Durées d’activité renseignées.</strong> Les temps de préparation et de coordination par personne ainsi que la capacité disponible ne sont pas renseignés dans la structure actuelle. Le calendrier place chaque activité au mois de sa première date.</div>'+
      '<section class="panel"><div class="panel-head"><div><h2>La programmation au fil des mois</h2><p>'+esc(M.yearLabel(planningYear))+(state.year?' · même période que le filtre global':' · les indicateurs ci-dessus couvrent toutes les années')+' · survoler une case pour un aperçu, cliquer pour ouvrir les activités</p></div>'+controls+'</div>'+personTools+(cells.length?planning:empty('Aucune personne correspondante','Modifier la recherche ou les filtres.'))+personPagination+(personMode?'<p class="planning-note">Référents et intervenants · une activité est comptée une seule fois par personne, mais peut figurer sur plusieurs lignes. Les durées sont celles des activités associées, pas des heures de travail individuelles. Aucune activité enregistrée ne signifie pas une disponibilité confirmée.</p>':'')+'<div class="panel-foot"><div class="heat-legend"><span>Faible volume</span><i></i><span>Volume élevé</span></div>Teinte relative au maximum '+(personMode?'des personnes recherchées, toutes pages confondues':'affiché')+' ('+fmt(actualMax,1)+(state.metric==='hours'?' h':' activités')+'), sans seuil de surcharge. Un tiret indique un mois hors sélection. '+s.undated+' activité(s) sans date dans la sélection globale. Les heures des activités annulées sont exclues.</div></section>'+
      '<div class="grid-equal section-spacer workshop-panels">'+volumePanel+panel('Qui est mobilisé ? · '+staff.length+' personnes','Référents et intervenants des activités sélectionnées',staffBody,'','Tri par nombre d’activités '+(staffSort==='asc'?'croissant':'décroissant')+'. À nombre égal, ordre alphabétique. Ce nombre ne mesure pas le temps de travail individuel.')+'</div>'+cooperationPanel();
  }
  function partners(data){
    const ids=new Set(data.flatMap(a=>M.list(a.Partenaires)));
    const used=(tables.PARTENAIRES||[]).filter(p=>ids.has(p.id));
    const s=M.summary(data);
    const categories=new Map();
    used.forEach(p=>{const key=p.Categorie||'À catégoriser';if(!categories.has(key))categories.set(key,new Set());data.filter(a=>M.list(a.Partenaires).includes(p.id)).forEach(a=>categories.get(key).add(a.id))});
    const bars=[...categories].map(([label,ids])=>({label,value:ids.size})).sort((a,b)=>b.value-a.value);
    const partnerKey=JSON.stringify(data.map(a=>a.id));
    if(partnerSelection!==partnerKey){partnerSelection=partnerKey;partnerSearch='';partnerPage=1}
    const normalizePartner=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr');
    const foundPartners=used.filter(p=>normalizePartner(p.Nom_partenaire).includes(normalizePartner(partnerSearch.trim()))).sort((a,b)=>String(a.Nom_partenaire||'').localeCompare(String(b.Nom_partenaire||''),'fr'));
    const partnerPages=Math.max(1,Math.ceil(foundPartners.length/10));partnerPage=Math.min(partnerPage,partnerPages);
    const shownPartners=foundPartners.slice((partnerPage-1)*10,partnerPage*10);
    const partnerTools='<div class="table-toolbar"><input id="partner-search" class="search" type="search" placeholder="Rechercher un organisme…" aria-label="Rechercher un organisme associé" value="'+esc(partnerSearch)+'"></div>';
    const partnerPagination='<div class="pagination"><span>'+foundPartners.length+' organisme(s)'+(partnerSearch?' sur '+used.length:'')+'</span>'+(partnerPages>1?'<div>Page '+partnerPage+' / '+partnerPages+' <button type="button" id="partner-prev" '+(partnerPage===1?'disabled':'')+'>Précédents</button><button type="button" id="partner-next" '+(partnerPage===partnerPages?'disabled':'')+'>Suivants</button></div>':'')+'</div>';
    const partnerTable=shownPartners.length?'<div class="table-wrap"><table><thead><tr><th>Partenaire</th><th>Catégorie</th><th>Territoire déclaré</th><th>Ateliers organisateurs</th><th class="num">Activités</th></tr></thead><tbody>'+shownPartners.map(p=>{const rs=data.filter(a=>M.list(a.Partenaires).includes(p.id));return '<tr><td><strong>'+esc(p.Nom_partenaire)+'</strong></td><td>'+esc(p.Categorie||'À renseigner')+'</td><td>'+esc(p.Territoire||'—')+'</td><td>'+esc([...new Set(rs.map(a=>workshopShort(a.Atelier_organisateur)))].join(', '))+'</td><td class="num">'+rs.length+'</td></tr>'}).join('')+'</tbody></table></div>':empty(partnerSearch?'Aucun organisme correspondant':'Aucun organisme associé',partnerSearch?'Modifier la recherche.':'Associer les partenaires aux activités permettra de lire les relations territoriales.');
    const categoriesAll=[...new Set(used.map(p=>p.Categorie||'À catégoriser'))];
    const workshopTable=categoriesAll.length?'<div class="table-wrap"><table class="matrix partner-matrix"><thead><tr><th>Atelier</th>'+categoriesAll.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+(tables.ATELIERS||[]).filter(w=>M.matches(w.id,state.workshop)).map(w=>{
      const activities=data.filter(a=>a.Atelier_organisateur===w.id);
      return '<tr><td><strong>'+esc(w.Code)+'</strong><span class="sub">'+activities.length+' activité(s)</span></td>'+categoriesAll.map(c=>{
        const partnerIds=used.filter(p=>(p.Categorie||'À catégoriser')===c).map(p=>p.id);
        const count=activities.filter(a=>M.list(a.Partenaires).some(id=>partnerIds.includes(id))).length;
        const ratio=activities.length?count/activities.length:0;
        return '<td><button class="heat" data-partner-workshop="'+w.id+'" data-partner-category="'+esc(c)+'" '+(!count?'disabled':'')+' style="background:rgba(24,125,115,'+(count?.08+ratio*.75:.025)+');color:'+(ratio>.65?'white':'#17323a')+'" aria-label="'+esc(w.Code)+' · '+esc(c)+' : '+count+' activités sur '+activities.length+'" title="'+count+' activité(s) sur '+activities.length+'">'+(activities.length?Math.round(ratio*100)+' %':'—')+'<small>'+count+' activité(s)</small></button></td>';
      }).join('')+'</tr>';
    }).join('')+'</tbody></table></div><div class="panel-foot">Couleur selon la part des activités de chaque atelier associées à la catégorie : de 0 à 100 %. Le total inclut les activités sans partenaire renseigné. Une activité peut apparaître dans plusieurs catégories ; les pourcentages ne s’additionnent pas. Une absence peut refléter une saisie incomplète ou les besoins locaux.</div>':'<div class="chart-empty">Aucune catégorie renseignée.</div>';
    const palette=['#187d73','#c08732','#658bb5','#9a639c','#ab653f','#66733e','#bd5779','#3c829c','#7c6dbe','#76766b','#c0a45c'];
    const categoryColor=c=>palette[[...new Set((tables.PARTENAIRES||[]).map(p=>p.Categorie||'À catégoriser'))].sort().indexOf(c)%palette.length];
    const profiles='<div class="legend">'+categoriesAll.map(c=>'<span><i class="dot" style="background:'+categoryColor(c)+'"></i>'+esc(c)+'</span>').join('')+'</div>'+(tables.ATELIERS||[]).filter(w=>M.matches(w.id,state.workshop)).map(w=>{
      const activities=data.filter(a=>a.Atelier_organisateur===w.id);
      const counts=categoriesAll.map(c=>({category:c,count:activities.filter(a=>M.list(a.Partenaires).some(id=>used.some(p=>p.id===id&&(p.Categorie||'À catégoriser')===c))).length}));
      const total=counts.reduce((n,c)=>n+c.count,0);
      const dominant=counts.filter(c=>c.count).sort((a,b)=>b.count-a.count)[0];
      return '<div class="partner-profile"><strong>'+esc(w.Code)+'</strong><div><div class="partner-stack">'+(total?counts.filter(c=>c.count).map(c=>'<button data-partner-workshop="'+w.id+'" data-partner-category="'+esc(c.category)+'" style="flex:'+c.count+';background:'+categoryColor(c.category)+'" title="'+esc(c.category)+' : '+c.count+' activité(s), '+Math.round(c.count/total*100)+' % des associations" aria-label="'+esc(w.Code)+' · '+esc(c.category)+' : '+c.count+' activités">'+(c.count/total>.12?Math.round(c.count/total*100)+' %':'')+'</button>').join(''):'<span>Aucun partenaire renseigné</span>')+'</div><small>'+(dominant?'Catégorie la plus représentée : '+esc(dominant.category):'Aucune catégorie')+'</small></div><span>'+activities.length+' activité(s)</span></div>';
    }).join('')+'<div class="panel-foot">Chaque barre représente 100 % des associations activité–catégorie de l’atelier. Une activité liée à plusieurs catégories compte dans chacune. Les activités sans partenaire ne composent pas la barre. La carte de chaleur conserve la part sur l’ensemble des activités.</div>';
    const chartSwitch='<div class="chart-switch" role="group" aria-label="Représentation des partenariats">'+[['profiles','Profils'],['heatmap','Carte de chaleur']].map(([key,label])=>'<button type="button" data-partner-chart="'+key+'" aria-pressed="'+(partnerChart===key)+'">'+label+'</button>').join('')+'</div>';
    return '<div class="kpis">'+kpi('Partenaires distincts',used.length,'','Sur les activités sélectionnées',true)+kpi('Activités avec partenaires',s.total-s.withoutPartner,'',percent(s.total-s.withoutPartner,s.total)+' de la sélection')+kpi('Catégories représentées',categoriesAll.length,'','Selon le référentiel PARTENAIRES')+kpi('Sans partenaire associé',s.withoutPartner,'','Peut être normal selon le type d’activité')+'</div>'+
      '<div class="callout"><strong>Lecture des partenariats.</strong> Le commanditaire (champ Organisme) et le financeur ne sont pas automatiquement assimilés aux partenaires associés. Une activité impliquant plusieurs catégories apparaît dans chacune : les colonnes ne sont pas additives.</div>'+
      '<div class="'+(state.workshop&&!state.workshop.includes('|')?'':'partner-panels')+'">'+panel('Avec quels types de partenaires ?','Nombre d’activités par catégorie',basicBars(bars))+(state.workshop&&!state.workshop.includes('|')?'':panel('Les profils de partenariat par atelier',partnerChart==='profiles'?'Répartition des associations par catégorie · cliquer sur une portion pour explorer':'Part des activités par catégorie · cliquer sur une case pour explorer',partnerChart==='profiles'?profiles:workshopTable,chartSwitch))+'</div>'+
      '<section class="panel"><div class="panel-head"><div><h2>Les organismes associés · '+used.length+'</h2><p>Un même organisme est compté une seule fois parmi les partenaires distincts.</p></div></div>'+partnerTools+partnerTable+partnerPagination+'</section>';
  }
  function themes(data){
    const themes=(tables.THEMATIQUES||[]).filter(t=>!state.theme||String(t.id)===state.theme);
    const workshops=(tables.ATELIERS||[]).filter(w=>state.scope==='team'?data.some(a=>a.Atelier_organisateur===w.id):M.matches(w.id,state.workshop));
    const max=Math.max(1,...workshops.flatMap(w=>themes.map(t=>data.filter(a=>a.Atelier_organisateur===w.id&&a.Thematique===t.id).length)));
    const matrix='<div class="table-wrap"><table class="matrix partner-matrix"><thead><tr><th>Atelier</th>'+themes.map(t=>'<th>'+esc(t.Libelle)+'</th>').join('')+'</tr></thead><tbody>'+workshops.map(w=>{
      const rs=data.filter(a=>a.Atelier_organisateur===w.id);
      return '<tr><td><strong>'+esc(w.Code)+'</strong><span class="sub">'+rs.length+' activité(s)</span></td>'+themes.map(t=>{
        const n=rs.filter(a=>a.Thematique===t.id).length,ratio=rs.length?n/rs.length:0;
        return '<td><button class="heat" data-theme="'+t.id+'" data-theme-workshop="'+w.id+'" '+(!n?'disabled':'')+' title="'+n+' activité(s) sur '+rs.length+'" aria-label="'+esc(w.Code)+' · '+esc(t.Libelle)+' : '+n+' activités sur '+rs.length+'" style="background:rgba(24,125,115,'+(n?.08+ratio*.75:.025)+');color:'+(ratio>.65?'white':'#17323a')+'">'+(rs.length?Math.round(ratio*100)+' %':'—')+'<small>'+n+' activité(s)</small></button></td>';
      }).join('')+'</tr>';
    }).join('')+'</tbody></table></div>';
    const themePalette=['#187d73','#c08732','#658bb5','#9a639c','#ab653f','#66733e','#bd5779','#3c829c','#7c6dbe'];
    const themeColor=id=>themePalette[(tables.THEMATIQUES||[]).findIndex(t=>t.id===id)%themePalette.length];
    const profiles='<div class="legend">'+themes.map(t=>'<span><i class="dot" style="background:'+themeColor(t.id)+'"></i>'+esc(t.Libelle)+'</span>').join('')+'<span><i class="dot" style="background:#c7ceca"></i>Sans thématique</span></div>'+workshops.map(w=>{
      const rs=data.filter(a=>a.Atelier_organisateur===w.id);
      const counts=themes.map(t=>({id:t.id,label:t.Libelle,n:rs.filter(a=>a.Thematique===t.id).length}));
      const missing=rs.filter(a=>!a.Thematique).length;
      const dominant=counts.filter(t=>t.n).sort((a,b)=>b.n-a.n)[0];
      return '<div class="partner-profile"><strong>'+esc(w.Code)+'</strong><div><div class="partner-stack">'+counts.filter(t=>t.n).map(t=>'<button data-theme="'+t.id+'" data-theme-workshop="'+w.id+'" style="flex:'+t.n+';background:'+themeColor(t.id)+'" title="'+esc(t.label)+' : '+t.n+' activités, '+Math.round(t.n/rs.length*100)+' %" aria-label="'+esc(w.Code)+' · '+esc(t.label)+' : '+t.n+' activités">'+(t.n/rs.length>.12?Math.round(t.n/rs.length*100)+' %':'')+'</button>').join('')+(missing?'<span style="flex:'+missing+';background:#c7ceca" title="'+missing+' activités sans thématique">'+Math.round(missing/rs.length*100)+' %</span>':'')+(!rs.length?'<span>Aucune activité</span>':'')+'</div><small>'+(dominant?'Thématique la plus représentée : '+esc(dominant.label):'Aucune thématique renseignée')+'</small></div><span>'+rs.length+' activité(s)</span></div>';
    }).join('');
    const chartSwitch='<div class="chart-switch" role="group" aria-label="Représentation des thématiques">'+[['profiles','Profils'],['heatmap','Carte de chaleur']].map(([key,label])=>'<button type="button" data-theme-chart="'+key+'" aria-pressed="'+(themeChart===key)+'">'+label+'</button>').join('')+'</div>';
    const audiences=new Map();
    data.forEach(a=>M.list(a.Cibles).forEach(c=>audiences.set(c,(audiences.get(c)||0)+1)));
    const themeGroups=M.group(data.filter(a=>a.Thematique),'Thematique').sort((a,b)=>b.total-a.total);
    const s=M.summary(data);
    return '<div class="kpis">'+kpi('Thématiques présentes',themeGroups.length,'','Thématiques principales renseignées',true)+kpi('Activités thématisées',s.total-s.withoutTheme,'',percent(s.total-s.withoutTheme,s.total)+' de la sélection')+kpi('Publics représentés',audiences.size,'','Une activité peut viser plusieurs publics')+kpi('Sans thématique',s.withoutTheme,'','À qualifier lorsque pertinent')+'</div>'+
      (state.workshop&&!state.workshop.includes('|')?'':panel('Les profils thématiques par atelier','Part des activités par thématique principale · cliquer pour explorer',themeChart==='profiles'?profiles:matrix,chartSwitch,'Pourcentages calculés sur toutes les activités de chaque atelier, y compris celles sans thématique. Une faible présence peut refléter les besoins locaux ou une saisie incomplète.'))+
      '<div class="grid-equal section-spacer">'+panel('Répartition des thématiques','Activités enregistrées',basicBars(themeGroups.map(g=>({label:name('THEMATIQUES',g.key),value:g.total}))))+panel('Les publics visés','Nombre d’activités · réponses multiples',basicBars([...audiences].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value)),'','Les publics visés ne sont pas des effectifs de participants.')+'</div>';
  }
  function activities(data){
    let filtered=data.filter(a=>{const q=state.search.toLocaleLowerCase('fr');return !q||[a.Titre_de_l_action,a.Identifiant_activite,a.Organisme,name('COLLABORATEURS',a.Referent_de_l_action)].join(' ').toLocaleLowerCase('fr').includes(q)});
    if(state.sort==='title')filtered.sort((a,b)=>String(a.Titre_de_l_action||'').localeCompare(b.Titre_de_l_action||'','fr'));
    else if(state.sort==='workshop')filtered.sort((a,b)=>workshopShort(a.Atelier_organisateur).localeCompare(workshopShort(b.Atelier_organisateur),'fr'));
    else filtered=M.sortActivities(filtered,state.sort==='date-desc'?'desc':'asc',state.alerts?'relance':'activity');
    const perPage=15,pages=Math.max(1,Math.ceil(filtered.length/perPage));state.page=Math.min(state.page,pages);
    const page=filtered.slice((state.page-1)*perPage,state.page*perPage);
    const context=state.month||state.theme||state.alerts?'<div class="callout">Exploration ciblée : '+(state.month?'mois de '+months[Number(state.month)-1]+' · ':'')+(state.theme?'thématique « '+esc(name('THEMATIQUES',Number(state.theme)))+' »':'')+(state.alerts?'dossiers à relancer':'')+' <button class="text-button" id="clear-drill">Effacer ce ciblage</button></div>':'';
    return context+'<section class="panel"><div class="panel-head"><div><h2>Le répertoire des activités</h2><p>'+filtered.length+' résultat(s) · ouvrir une fiche pour consulter ou modifier selon vos droits</p></div></div><div class="table-toolbar"><input class="search" id="activity-search" type="search" placeholder="Rechercher un titre, un référent, un organisme…" aria-label="Rechercher une activité" value="'+esc(state.search)+'"><select id="activity-sort" aria-label="Trier les activités">'+dateSortOptions(state.sort)+'<option value="title" '+(state.sort==='title'?'selected':'')+'>Par intitulé</option><option value="workshop" '+(state.sort==='workshop'?'selected':'')+'>Par atelier</option></select></div><div class="panel-foot">'+(state.alerts?'Tri chronologique sur l’échéance de relance : date de relance renseignée, sinon échéance COQ.':'Tri chronologique sur la date de contact pour le démarchage, la date prévue pour les autres activités.')+' Les activités sans date sont placées en fin de liste.</div>'+
      (page.length?'<div class="table-wrap"><table><thead><tr><th>Activité / type</th><th>Atelier</th><th>Référent</th><th>Date de l’activité</th>'+(state.alerts?'<th>Échéance de relance</th>':'')+'<th>État</th><th class="num">Prévu</th><th></th></tr></thead><tbody>'+page.map(a=>'<tr><td><button class="activity-title" data-activity="'+a.id+'">'+esc(a.Titre_de_l_action||'Sans intitulé')+'</button><span class="sub">'+esc(a.Identifiant_activite)+' · '+esc(a.Type_d_activite||'Sans type')+'</span></td><td>'+esc(workshopShort(a.Atelier_organisateur))+'</td><td>'+esc(name('COLLABORATEURS',a.Referent_de_l_action))+'</td><td style="white-space:nowrap">'+esc(date((a.Type_d_activite==='Démarchage'?a.Date_contact:a.Date_prevue)))+'</td>'+(state.alerts?'<td>'+esc(relanceDateLabel(a))+'</td>':'')+'<td>'+badge(a.Etat_de_l_action)+'</td><td class="num">'+(M.number(a.Duree_prevue_h)==null?'—':fmt(a.Duree_prevue_h,1)+' h')+'</td><td><button class="text-button" data-activity="'+a.id+'" aria-label="Ouvrir '+esc(a.Titre_de_l_action)+'">↗</button></td></tr>').join('')+'</tbody></table></div>':empty('Aucune activité ne correspond','Modifier les filtres ou la recherche pour élargir la sélection.'))+
      '<div class="pagination"><span>'+(filtered.length?((state.page-1)*perPage+1)+'–'+Math.min(state.page*perPage,filtered.length):0)+' sur '+filtered.length+'</span><div>Page '+state.page+' / '+pages+'<button id="prev-page" '+(state.page===1?'disabled':'')+'>Précédente</button><button id="next-page" '+(state.page===pages?'disabled':'')+'>Suivante</button></div></div></section>';
  }
  function access(){
    if(!canManage())return empty('Accès réservé','Cette page est réservée à l’administration.');
    const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const people=(tables.COLLABORATEURS||[]).filter(p=>normalize([p.Prenom,p.Nom,p.Email].join(' ')).includes(normalize(accessSearch))).sort((a,b)=>name('COLLABORATEURS',a.id).localeCompare(name('COLLABORATEURS',b.id),'fr'));
    const pages=Math.max(1,Math.ceil(people.length/10));accessPage=Math.min(accessPage,pages);
    return '<div class="callout"><strong>Gestion du référentiel d’accès.</strong> Les changements seront récapitulés avant enregistrement dans Grist. « Personnel actif » décrit la présence dans l’équipe ; « Accès actif » autorise l’utilisation selon les règles configurées. Le partage du document et les formulaires publiés se gèrent dans Grist.</div><section class="panel"><div class="panel-head"><h2>Utilisateurs · '+people.length+'</h2></div><div class="table-toolbar"><input class="search" id="access-search" type="search" aria-label="Rechercher un utilisateur" placeholder="Rechercher un nom ou un email…" value="'+esc(accessSearch)+'"></div><div class="table-wrap"><table><thead><tr><th>Personne</th><th>Présence</th><th>Rôle</th><th>Accès</th><th>Ateliers gérés</th><th></th></tr></thead><tbody>'+people.slice((accessPage-1)*10,accessPage*10).map(p=>'<tr><td><strong>'+esc(name('COLLABORATEURS',p.id))+'</strong><span class="sub">'+esc(p.Email||'Email à renseigner')+'</span></td><td>'+ (p.Personnel_actif?'Personnel actif':'Inactif')+'</td><td>'+esc(p.Role_acces||'Non attribué')+'</td><td>'+(p.Acces_actif?'Activé':'Désactivé')+'</td><td>'+esc(A.ids(p.Ateliers_geres).map(workshopShort).join(', ')||'—')+'</td><td><button class="text-button" data-access-edit="'+p.id+'">Modifier</button></td></tr>').join('')+'</tbody></table></div><div class="pagination"><span>10 personnes maximum par page</span><div>Page '+accessPage+' / '+pages+' <button data-access-step="-1" '+(accessPage===1?'disabled':'')+'>Précédents</button><button data-access-step="1" '+(accessPage===pages?'disabled':'')+'>Suivants</button></div></div></section>';
  }
  function editAccess(id){
    if(!canManage())return;
    const p=lookups.COLLABORATEURS?.get(id);if(!p)return;
    const initial=A.state(p);
    const values=[...A.roles];if(p.Role_acces&&!values.includes(p.Role_acces))values.push(p.Role_acces);
    openDrawer('<h2>'+esc(name('COLLABORATEURS',id))+'</h2><p>'+esc(p.Email||'Email non renseigné')+' · '+(p.Personnel_actif?'Personnel actif':'Personnel inactif')+'</p><form id="access-editor" class="access-editor"><label>Rôle d’accès<select id="access-role"><option value="">Non attribué</option>'+values.map(r=>'<option '+(r===p.Role_acces?'selected':'')+'>'+esc(r)+'</option>').join('')+'</select></label><label class="access-check"><input id="access-enabled" type="checkbox" '+(p.Acces_actif?'checked':'')+'>Accès actif</label><fieldset><legend>Ateliers gérés</legend><p>Pour les directeurs d’atelier. Le rattachement personnel est conservé.</p>'+(tables.ATELIERS||[]).map(w=>'<label class="access-check"><input type="checkbox" name="managed" value="'+w.id+'" '+(A.ids(p.Ateliers_geres).includes(w.id)?'checked':'')+'>'+esc(w.Code)+'</label>').join('')+'</fieldset><p id="access-error" role="alert"></p><div id="access-review" hidden></div><button class="primary" id="access-review-button" type="submit">Vérifier les modifications</button><button class="primary" id="access-confirm" type="button" hidden>Confirmer et enregistrer dans Grist</button></form>','Modifier les accès');
    let draft=null;
    const hideReview=()=>{draft=null;$('access-review').hidden=true;$('access-confirm').hidden=true;$('access-review-button').hidden=false;};
    $('access-editor').addEventListener('change',hideReview);
    $('access-editor').addEventListener('submit',e=>{
      e.preventDefault();$('access-error').textContent='';
      try{
        const proposed={Role_acces:$('access-role').value,Acces_actif:$('access-enabled').checked,Ateliers_geres:[...$('access-editor').querySelectorAll('[name="managed"]:checked')].map(c=>Number(c.value))};
        const plan=A.prepare(tables.COLLABORATEURS,id,proposed,tables.ATELIERS);
        if(!Object.keys(plan.fields).length){$('access-error').textContent='Aucune modification.';return;}
        const display=(key,value)=>key==='Acces_actif'?(value?'Activé':'Désactivé'):key==='Ateliers_geres'?(value.map(workshopShort).join(', ')||'Aucun'):(value||'Non attribué');
        const labels={Role_acces:'Rôle',Acces_actif:'Accès actif',Ateliers_geres:'Ateliers gérés'};
        $('access-review').innerHTML='<h3>Modifications à confirmer</h3>'+Object.keys(plan.fields).map(key=>'<p><strong>'+labels[key]+'</strong><br>'+esc(display(key,plan.before[key]))+' → '+esc(display(key,plan.next[key]))+'</p>').join('')+'<p>Ces changements modifient les autorisations de cette personne. La case Accès actif ne remplace pas une invitation au document.</p>';
        $('access-review').hidden=false;$('access-confirm').hidden=false;$('access-review-button').hidden=true;draft=plan;
      }catch(err){$('access-error').textContent=err.message;}
    });
    $('access-confirm').addEventListener('click',async()=>{
      if(!draft||accessSaving||!canManage())return;
      accessSaving=true;$('access-confirm').disabled=true;$('access-error').textContent='';
      try{
        const latest=columnarRows(await window.grist.docApi.fetchTable('COLLABORATEURS'));
        if(!A.canManage(latest,true))throw Error('Vos droits ont changé. Recharger le widget.');
        const current=latest.find(r=>r.id===id);
        if(!current||JSON.stringify(A.state(current))!==JSON.stringify(initial))throw Error('Cette fiche a été modifiée entre-temps. Fermez la fiche et actualisez avant de recommencer.');
        const checked=A.prepare(latest,id,draft.next,tables.ATELIERS);
        await window.grist.docApi.applyUserActions([['UpdateRecord','COLLABORATEURS',id,checked.fields]]);
        const verify=columnarRows(await window.grist.docApi.fetchTable('COLLABORATEURS')).find(r=>r.id===id);
        if(!verify||JSON.stringify(A.state(verify))!==JSON.stringify(checked.next))throw Error('La vérification de l’enregistrement a échoué. Actualisez la liste avant toute nouvelle tentative.');
        closeDrawer();await refreshLive();toast('Accès mis à jour dans Grist.');
      }catch(err){if($('access-error'))$('access-error').textContent='Enregistrement non confirmé : '+err.message;if($('access-confirm'))$('access-confirm').disabled=false;}
      finally{accessSaving=false;}
    });
  }

  const renderers={overview,workshops,partners,themes,activities,access};
  function render(){
    if(state.view==='access'&&!canManage())state.view='overview';
    const def=definitions[state.view];
    $('filters').hidden=state.view==='access';
    $('export').hidden=state.view==='access';
    $('new-activity').hidden=!activityEditor.ready();
    $('navigation').innerHTML=Object.entries(definitions).filter(([key])=>key!=='access'||canManage()).map(([key,d])=>'<a href="#view='+key+'" class="nav-link '+(key===state.view?'active':'')+'" data-nav="'+key+'" '+(key===state.view?'aria-current="page"':'')+' title="'+d.label+'">'+icon(d.icon)+'<span class="nav-text">'+d.label+'</span></a>').join('');
    $('breadcrumb').textContent=def.label;$('page-title').textContent=def.title;$('page-description').textContent=def.description;$('page-description').hidden=!def.description;
    $('eyebrow').textContent=state.workshop?(state.workshop.includes('|')?state.workshop.split('|').length+' ateliers sélectionnés':workshopName(Number(state.workshop)))+' · VUE FILTRÉE':'DIRECTION TERRITORIALE · GRAND EST';
    if(!loaded)return;
    const data=rows();
    renderActiveFilters();
    $('selection-count').textContent=data.length+' / '+(tables.ACTIVITES||[]).length+' activités';
    $('content').innerHTML=renderers[state.view](data);
    const embedded=source==='grist';
    $('connection').textContent=embedded?'Grist · actualisé à '+new Date(snapshotAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):source==='local'?'Aperçu local · extrait Grist':'Démonstration';
    $('refresh').textContent=embedded?'Actualiser':source==='local'?'Recharger l’aperçu':'Recharger la démonstration';
    $('refresh').title=embedded?'Relire les tables Grist maintenant. Les filtres sont conservés.':source==='local'?'Relire l’extrait local enregistré ; ce bouton ne récupère pas les modifications récentes de Grist.':'Recharger le jeu de démonstration, sans connexion au document Grist.';
    $('source-notice').hidden=embedded;
    $('source-notice').textContent=source==='local'&&simulation?'SIMULATION — Jeu fictif enrichi pour tester les vues. Aucune modification de Grist.':source==='local'?'APERÇU LOCAL — Données de votre document au '+new Date(snapshotAt).toLocaleString('fr-FR')+'. Aucune modification possible.':'DÉMONSTRATION — Données entièrement synthétiques. Pour lire votre document, ouvrir cette URL dans un widget personnalisé Grist.';
    $('source-notice').classList.remove('error');
    $('data-footer').textContent=(embedded?'Grist · actualisé le ':source==='local'?'Extrait Grist du ':'Données synthétiques · ')+new Date(snapshotAt).toLocaleDateString('fr-FR')+(state.view==='access'?' · gestion des accès':' · consultation')+' · v0.9';
    writeRoute();
    bindContent();
  }
  function bindContent(){
    $('access-search')?.addEventListener('input',e=>{accessSearch=e.target.value;accessPage=1;const pos=e.target.selectionStart;render();$('access-search').focus({preventScroll:true});if(pos!==null)$('access-search').setSelectionRange(pos,pos)});
    document.querySelectorAll('[data-access-edit]').forEach(b=>b.addEventListener('click',()=>editAccess(Number(b.dataset.accessEdit))));
    document.querySelectorAll('[data-access-step]').forEach(b=>b.addEventListener('click',()=>{accessPage+=Number(b.dataset.accessStep);render();$('access-search').focus({preventScroll:true})}));
    document.querySelectorAll('[data-theme-chart]').forEach(b=>b.addEventListener('click',()=>{themeChart=b.dataset.themeChart;render()}));
    $('partner-search')?.addEventListener('input',e=>{partnerSearch=e.target.value;partnerPage=1;const cursor=e.target.selectionStart;render();$('partner-search').focus({preventScroll:true});if(cursor!==null)$('partner-search').setSelectionRange(cursor,cursor)});
    [['partner-prev',-1],['partner-next',1]].forEach(([id,step])=>$(id)?.addEventListener('click',()=>{partnerPage+=step;render();$('partner-search')?.focus({preventScroll:true})}));
    document.querySelectorAll('[data-partner-chart]').forEach(b=>b.addEventListener('click',()=>{partnerChart=b.dataset.partnerChart;render()}));
    document.querySelectorAll('[data-partner-category]').forEach(b=>b.addEventListener('click',()=>{
      const category=b.dataset.partnerCategory,workshop=b.dataset.partnerWorkshop;
      const ids=(tables.PARTENAIRES||[]).filter(p=>(p.Categorie||'À catégoriser')===category).map(p=>p.id);
      const matches=rows().filter(a=>String(a.Atelier_organisateur)===workshop&&M.list(a.Partenaires).some(id=>ids.includes(id)));
      openDrawer('<h2>'+esc(workshopShort(workshop))+' · '+esc(category)+'</h2><p>'+matches.length+' activité(s) associée(s) dans la sélection.</p>'+matches.map(a=>'<p><button class="text-button" data-partner-activity="'+a.id+'">'+esc(a.Titre_de_l_action||a.Identifiant_activite)+'</button></p>').join(''),'Activités par catégorie de partenaire');
      document.querySelectorAll('[data-partner-activity]').forEach(button=>button.addEventListener('click',()=>openActivity(Number(button.dataset.partnerActivity))));
    }));
    $('staff-others')?.addEventListener('toggle',e=>{staffOthersOpen=e.target.open});
    $('staff-sort')?.addEventListener('change',e=>{staffSort=e.target.value;staffPages={};render();$('staff-sort')?.focus({preventScroll:true})});
    $('staff-search')?.addEventListener('input',e=>{staffSearch=e.target.value;staffPages={};const cursor=e.target.selectionStart;render();$('staff-search').focus();if(cursor!==null)$('staff-search').setSelectionRange(cursor,cursor)});
    document.querySelectorAll('[data-staff-page]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.staffPage;staffPages[key]=(staffPages[key]||1)+Number(b.dataset.step);render();$('staff-search')?.focus({preventScroll:true})}));
    document.querySelectorAll('[data-cooperation-workshop]').forEach(b=>b.addEventListener('click',()=>openCooperation(b.dataset.cooperationWorkshop,b.dataset.cooperationDirection)));
    document.querySelectorAll('[data-explain]').forEach(b=>b.addEventListener('click',()=>explainIndicator(b.dataset.explain)));
    $('overview-metric')?.addEventListener('change',e=>{state.overviewMetric=e.target.value;render()});
    document.querySelectorAll('[data-activity]').forEach(b=>b.addEventListener('click',()=>openActivity(Number(b.dataset.activity))));
    document.querySelectorAll('[data-workshop]').forEach(b=>b.addEventListener('click',()=>{state.workshop=b.dataset.workshop;state.view='workshops';state.month='';state.theme='';state.page=1;populateFilters();render()}));
    document.querySelectorAll('[data-month]').forEach(b=>b.addEventListener('click',()=>{state.month=b.dataset.month;state.period='';if(b.dataset.planningPerson)state.person=b.dataset.planningPerson;else if(state.scope!=='team')state.workshop=b.dataset.planningWorkshop;state.year=b.dataset.planningYear;state.view='activities';state.page=1;populateFilters();render()}));
    document.querySelectorAll('[data-theme]').forEach(b=>b.addEventListener('click',()=>{state.theme=b.dataset.theme;state.workshop=b.dataset.themeWorkshop;state.view='activities';state.page=1;populateFilters();render()}));
    document.querySelectorAll('[data-person]').forEach(b=>b.addEventListener('click',()=>{state.person=b.dataset.person;state.view='activities';state.page=1;populateFilters();render()}));
    $('planning-year')?.addEventListener('change',e=>{state.planningYear=e.target.value;state.year=e.target.value;state.page=1;populateFilters();render()});
    $('planning-mode')?.addEventListener('change',e=>{planningMode=e.target.value;planningPage=1;if(planningMode==='person')state.metric='count';render();$('planning-mode')?.focus({preventScroll:true})});
    $('planning-search')?.addEventListener('input',e=>{planningSearch=e.target.value;planningPage=1;const cursor=e.target.selectionStart;render();$('planning-search')?.focus({preventScroll:true});if(cursor!==null)$('planning-search')?.setSelectionRange(cursor,cursor)});
    [['planning-prev',-1],['planning-next',1]].forEach(([id,step])=>$(id)?.addEventListener('click',()=>{planningPage+=step;render();$('planning-search')?.focus({preventScroll:true})}));
    $('planning-metric')?.addEventListener('change',e=>{state.metric=e.target.value;render()});
    $('activity-search')?.addEventListener('input',e=>{state.search=e.target.value;state.page=1;const start=e.target.selectionStart;render();$('activity-search').focus();$('activity-search').setSelectionRange(start,start)});
    $('alert-sort')?.addEventListener('change',e=>{alertSort=e.target.value;render()});
    $('activity-sort')?.addEventListener('change',e=>{state.sort=e.target.value;state.page=1;render()});
    $('prev-page')?.addEventListener('click',()=>{state.page--;render()});
    $('next-page')?.addEventListener('click',()=>{state.page++;render()});
    $('clear-drill')?.addEventListener('click',()=>{state.month='';state.theme='';state.alerts='';state.page=1;render()});
    document.querySelector('[data-alerts]')?.addEventListener('click',()=>{state.view='activities';state.alerts='1';state.sort=alertSort;state.page=1;populateFilters();render()});
  }
  function field(label,value){return '<div><div class="detail-label">'+esc(label)+'</div><div class="detail-value">'+esc(value==null||value===''?'Non renseigné':value)+'</div></div>'}
  function openDrawer(html,label){
    lastFocus=document.activeElement;
    $('drawer').innerHTML='<button class="drawer-close" aria-label="Fermer la fiche">×</button>'+html;
    $('drawer').setAttribute('aria-label',label);
    $('drawer').hidden=false;$('drawer-backdrop').hidden=false;
    document.body.style.overflow='hidden';$('drawer').focus();
    $('drawer').querySelector('.drawer-close').addEventListener('click',closeDrawer);
  }
  function closeDrawer(){if(!activityEditor.mayClose())return;$('drawer').hidden=true;$('drawer-backdrop').hidden=true;document.body.style.overflow='';if(lastFocus?.isConnected)lastFocus.focus()}
  function explainIndicator(key){
    const s=M.summary(rows());
    const texts={
      hours:{title:'Comment sont calculées les heures prévues ?',body:'<p>Le total additionne les durées prévues renseignées sur les activités sélectionnées, en excluant les activités annulées.</p><p><strong>'+s.missingPlannedDuration+' activité(s) non annulée(s) n’ont pas de durée prévue.</strong> Ces activités restent comptées dans le nombre d’activités, mais ne peuvent pas contribuer au total des heures. Une durée absente n’est pas considérée comme zéro.</p><p>Le total inclut aussi les durées prévues des activités déjà réalisées. Il ne mesure donc ni les seules heures restant à faire ni la charge complète des équipes.</p>'},
      progress:{title:'Que signifie la part des activités réalisées ?',body:'<p><strong>'+s.done+' activités sont à l’état « Réalisé » sur '+s.total+' activités sélectionnées, soit '+percent(s.done,s.total)+'.</strong> Le dénominateur inclut les activités à venir, en cours, reportées, à relancer et annulées.</p><p>C’est une photographie de la répartition des états, pas un taux de réussite ni d’atteinte d’un objectif. Un pourcentage faible peut simplement refléter une programmation comportant beaucoup d’activités futures.</p><p>Pour piloter, examiner une période donnée, les dates des activités et les reports. Le tableau ne dispose pas encore d’un historique permettant de comparer l’avancement à une date passée.</p>'},
      alerts:{title:'Pourquoi une activité figure-t-elle dans les relances ?',body:'<p>Une activité apparaît si au moins un des deux critères suivants est rempli :</p><ol><li><strong>L’état de l’activité est « À relancer ».</strong> C’est une information renseignée dans Grist. Cette condition ne vérifie pas qu’une date de relance est dépassée.</li><li><strong>L’indicateur « COQ — Relance à prévoir » est actif dans Grist.</strong> Sa formule actuelle vérifie un parcours « En attente de retour du porteur » ou « À relancer », l’absence de date de retour du porteur et une échéance atteinte ou dépassée.</li></ol><p>Pour le critère COQ, la date de relance explicite est prioritaire. À défaut, l’échéance correspond à la date des préconisations plus le délai de retour (15 jours par défaut).</p><p>Une activité remplissant les deux critères n’est comptée qu’une fois. Le motif apparaît dans la liste. Les dates de relance dépassées hors COQ, les pièces manquantes et les activités sans référent ne sont pas des critères supplémentaires dans cette version.</p>'}
    };
    const t=texts[key];if(t)openDrawer('<div class="eyebrow">LIRE LES INDICATEURS</div><h2>'+t.title+'</h2>'+t.body,t.title);
  }
  function openActivity(id){
    const a=(tables.ACTIVITES||[]).find(a=>a.id===id);if(!a)return;
    const hours=v=>M.number(v)==null?'Non renseignée':fmt(v,1)+' h';
    const partners=M.list(a.Partenaires).map(p=>name('PARTENAIRES',p)).join(', ');
    const people=M.list(a.Intervenants).map(p=>name('COLLABORATEURS',p)).join(', ');
    const associated=M.list(a.Ateliers_associes).map(workshopName).join(', ');
    const eligible=a.Type_d_activite==='Formation PDFC/PrAF';
    const detail='<div class="eyebrow">'+esc(a.Identifiant_activite||'ACTIVITÉ')+' · '+esc(workshopShort(a.Atelier_organisateur))+'</div><h2>'+esc(a.Titre_de_l_action||'Sans intitulé')+'</h2>'+badge(a.Etat_de_l_action)+
      '<h3>Repères de l’activité</h3><div class="detail-grid">'+field('Type',a.Type_d_activite)+field('Référent',name('COLLABORATEURS',a.Referent_de_l_action))+field('Atelier organisateur',workshopName(a.Atelier_organisateur))+field('Ateliers associés',associated)+field('Intervenants',people)+field('Date de référence',date(a.Type_d_activite==='Démarchage'?a.Date_contact:a.Date_prevue))+'</div>'+
      '<h3>Contenu et organisation</h3><div class="detail-grid">'+field('Thématique',name('THEMATIQUES',a.Thematique))+field('Sous-thématique',name('SOUS_THEMATIQUES',a.Sous_thematique))+field('Publics visés',M.list(a.Cibles).join(', '))+field('Format',a.Format)+field('Modalité',a.Modalite)+field('Lieu',a.Lieu_precision||a.Type_lieu)+'</div>'+
      '<h3>Prévision et réalisation</h3><div class="detail-grid">'+field('Durée prévue',hours(a.Duree_prevue_h))+field('Durée réalisée',hours(a.Duree_reelle_h))+field('Participations',a.Effectif_present==null?null:fmt(a.Effectif_present))+field('Statut du parcours',a.Statut_parcours)+'</div>'+
      '<h3>Relations et suivi</h3><div class="detail-grid">'+field('Partenaires associés',partners)+field('Commanditaire',a.Organisme)+field('Date de relance',a.Date_relance?date(a.Date_relance):null)+field('Échéance COQ',a.Date_echeance_COQ?date(a.Date_echeance_COQ):null)+'</div>'+
      (eligible?'<h3>Repères Noticia</h3><div class="detail-grid">'+field('ID notice Noticia',a.ID_offre)+field('ID session Noticia',a.ID_session)+'</div><p>Consulter les informations détaillées directement dans Noticia. Ces identifiants sont facultatifs et ne nécessitent aucun import.</p>':'')+
      (activityEditor.canEdit(a)?'<div class="callout"><button class="primary" id="edit-activity">Modifier cette activité</button><p>Les champs protégés suivent vos droits Grist.</p></div>':'<div class="callout">Fiche en consultation selon vos droits d’accès.</div>');
    openDrawer(detail,'Fiche activité '+a.Identifiant_activite);
    $('edit-activity')?.addEventListener('click',()=>activityEditor.edit(a));
  }
  function showDefinitions(){
    openDrawer('<div class="eyebrow">COMPRENDRE LES DONNÉES</div><h2>Des indicateurs lisibles et explicites.</h2>'+
      '<div class="drawer-definition"><strong>Périmètre</strong><p>Les activités enregistrées dans ce dispositif, sur la période sélectionnée. Ce tableau de bord ne constitue pas le bilan exhaustif historique de la DT. Le filtre année propose les années civiles et scolaires (du 1er septembre au 31 août). Il utilise la date de contact pour un démarchage et la date prévue pour les autres activités. Une activité sans date est visible seulement dans « Toutes les années ».</p></div>'+
      '<div class="drawer-definition"><strong>Attribution aux ateliers</strong><p>Les volumes sont affectés à l’atelier organisateur, une seule fois par activité. Les ateliers associés figurent dans la fiche mais ne reçoivent pas automatiquement une part des heures. Les filtres d’atelier sont des filtres de consultation : ils ne remplacent pas les droits d’accès Grist.</p></div>'+
      '<div class="drawer-definition"><strong>Heures prévues / heures réalisées</strong><p>Les heures prévues additionnent les durées renseignées, hors activités annulées. Elles comprennent le prévisionnel des activités déjà réalisées. Les heures réalisées concernent seulement les activités à l’état « Réalisé ». Ces durées ne sont ni des heures-agent, ni une mesure de capacité disponible.</p></div>'+
      '<div class="drawer-definition"><strong>Durée moyenne</strong><p>Calcul sur les activités réalisées dont la durée réelle est renseignée. Une valeur manquante est exclue ; un zéro explicite est conservé. Pour interpréter une moyenne, filtrer sur un même type et, à terme, un même format.</p></div>'+
      '<div class="drawer-definition"><strong>Participations</strong><p>Somme des effectifs présents renseignés sur les activités réalisées. Une même personne peut participer à plusieurs activités : il ne s’agit pas d’un nombre de personnes uniques.</p></div>'+
      '<div class="drawer-definition"><strong>Personnes mobilisées</strong><p>Référents et intervenants distincts. Une personne présente dans les deux rôles sur une activité n’est comptée qu’une fois. Le nombre d’activités associées ne mesure pas son temps de travail.</p></div>'+
      '<div class="drawer-definition"><strong>Partenaires et catégories</strong><p>Le référentiel PARTENAIRES constitue la source. Organisme et financeur ne sont pas assimilés aux partenaires. Une activité peut être représentée dans plusieurs catégories : leurs totaux ne s’additionnent pas. Un partenaire sans catégorie figure dans « À catégoriser ».</p></div>'+
      '<div class="drawer-definition"><strong>Programmation mensuelle</strong><p>Les activités sont regroupées à leur première date prévue ou à la date de contact pour un démarchage. Une activité répartie sur plusieurs dates n’est pas ventilée automatiquement. Le calendrier suit l’année civile ou scolaire choisie ; une année scolaire va du 1er septembre au 31 août. Sans filtre global d’année, le calendrier affiche une année civile de référence. Les trimestres sont des blocs de trois mois et les semestres de six mois à partir de janvier ou septembre selon l’année choisie ; ce ne sont pas les trimestres scolaires officiels.</p></div>'+
      '<div class="drawer-definition"><strong>Noticia et droits</strong><p>Aucun import Noticia n’est nécessaire. Seuls les identifiants facultatifs sont affichés pour les formations PDFC-PrAF. Les vues suivent les permissions Grist. La saisie et la modification des activités suivent vos droits Grist, après vérification et confirmation. La gestion des accès est réservée à l’administration.</p></div>','Définitions des indicateurs');
  }
  function toast(message){$('toast').textContent=message;$('toast').hidden=false;setTimeout(()=>$('toast').hidden=true,4500)}
  function exportCsv(){
    if(!loaded)return;
    let selected=rows();if(state.view==='activities'&&state.search){const q=state.search.toLocaleLowerCase('fr');selected=selected.filter(a=>[a.Titre_de_l_action,a.Identifiant_activite,a.Organisme,name('COLLABORATEURS',a.Referent_de_l_action)].join(' ').toLocaleLowerCase('fr').includes(q))}
    const text=M.csv(selected,[
      {label:'Identifiant',value:a=>a.Identifiant_activite},{label:'Intitulé',value:a=>a.Titre_de_l_action},
      {label:'Type',value:a=>a.Type_d_activite},{label:'Atelier organisateur',value:a=>workshopName(a.Atelier_organisateur)},
      {label:'Référent',value:a=>name('COLLABORATEURS',a.Referent_de_l_action)},{label:'État',value:a=>a.Etat_de_l_action},
      {label:'Date de référence',value:a=>M.activityDate(a)?.toISOString().slice(0,10)||''},
      {label:'Heures prévues',value:a=>a.Duree_prevue_h},{label:'Heures réalisées',value:a=>a.Duree_reelle_h},
      {label:'Effectif présent',value:a=>a.Effectif_present},{label:'Thématique',value:a=>name('THEMATIQUES',a.Thematique,'')},
      {label:'Partenaires',value:a=>M.list(a.Partenaires).map(p=>name('PARTENAIRES',p)).join(' | ')}
    ]);
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));
    const a=document.createElement('a');a.href=url;a.download='pilotage-grand-est-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(selected.length+' activité(s) exportée(s).');
  }
  function columnarRows(table){return (table.id||[]).map((id,i)=>Object.fromEntries(Object.entries(table).map(([key,values])=>[key,values[i]])))}
  const tableNames=['ACTIVITES','ATELIERS','COLLABORATEURS','THEMATIQUES','SOUS_THEMATIQUES','PARTENAIRES','SITES','DISPOSITIFS'];
  let refreshing=false;
  async function refreshLive(){
    if(!live||refreshing||activityEditor.busy())return;
    refreshing=true;
    $('connection').textContent='Actualisation…';
    try{
      const result=await Promise.all(tableNames.map(async t=>{
        try{return [t,columnarRows(await window.grist.docApi.fetchTable(t))]}
        catch(e){if(t==='PARTENAIRES'||t==='SOUS_THEMATIQUES')return [t,[]];throw e}
      }));
      source='grist';installData({tables:Object.fromEntries(result)});
    }catch(e){showError('Connexion Grist incomplète. Vérifier l’accès du widget au document et la présence des tables ACTIVITES, ATELIERS, COLLABORATEURS et THEMATIQUES. Aucun jeu de démonstration n’est utilisé à la place de vos données.');console.error('Grist read failed',e)}finally{refreshing=false}
  }
  function showError(message){
    $('source-notice').hidden=false;$('source-notice').classList.add('error');$('source-notice').textContent=message;$('connection').textContent='Connexion à vérifier';
    if(!loaded)$('content').innerHTML=empty('Les données ne sont pas encore accessibles','Le widget doit être associé au document Grist et autorisé à lire ses tables.');
  }
  function demoData(){
    const codes=['08','10','51','52','54','55','57','67','68','88'];
    const themes=['École inclusive','Numérique éducatif','Bien-être à l’école','Éducation aux médias','Transition écologique','Pratiques pédagogiques'];
    const table={
      ATELIERS:codes.map((c,i)=>({id:i+1,Code:'AC '+c,Libelle:'Atelier Canopé '+c})),
      COLLABORATEURS:codes.flatMap((c,i)=>[1,2].map(j=>({id:i*2+j,Etiquette:'Référent '+c+' · '+j,Rattachements:i+1}))),

      THEMATIQUES:themes.map((t,i)=>({id:i+1,Libelle:t})),SOUS_THEMATIQUES:[],
      PARTENAIRES:[{id:1,Nom_partenaire:'Commune de démonstration',Categorie:'Commune',Territoire:'Territoire exemple'},{id:2,Nom_partenaire:'Association de démonstration',Categorie:'Association',Territoire:'Grand Est'},{id:3,Nom_partenaire:'Conseil départemental de démonstration',Categorie:'Conseil départemental',Territoire:'Département exemple'}],
      ACTIVITES:Array.from({length:84},(_,i)=>{
        const w=(i*7)%10+1,t=types[i%4],done=i%5===0;
        return {id:i+1,Identifiant_activite:'DEMO-'+String(i+1).padStart(3,'0'),Titre_de_l_action:['Accompagner les équipes autour de ','Explorer ','Concevoir un projet sur ','Former aux enjeux de '][i%4]+themes[i%themes.length].toLocaleLowerCase('fr'),Type_d_activite:t,Atelier_organisateur:w,Ateliers_associes:['L'],Referent_de_l_action:(w-1)*2+1,Intervenants:['L',(w-1)*2+1,(w-1)*2+2],Etat_de_l_action:done?'Réalisé':i%13===0?'À relancer':i%11===0?'Annulé':i%7===0?'En cours':i%9===0?'Reporté':'À venir',Date_prevue:i%17===0?null:Date.UTC(2026,Math.floor(i/7),i%24+3)/1000,Date_contact:Date.UTC(2026,Math.floor(i/7),i%24+1)/1000,Thematique:i%12===0?0:i%themes.length+1,Duree_prevue_h:i%9===0?null:[1.5,3,6,12][i%4],Duree_reelle_h:done?(i%3===0?null:[2,3,6][i%3]):null,Effectif_present:done?(i%3===0?null:12+i%20):null,Cibles:['L',['Enseignants 1D','Enseignants 2D','Collectivités'][i%3]],Format:'Formation',Modalite:i%2?'Présence':'Distance',Partenaires:i%3===0?['L',i%9===0?3:i%2+1]:['L'],Organisme:'Organisme de démonstration',ID_offre:'',ID_session:'',Relance_COQ_a_prevoir:false};
      })
    };
    return {tables:table,capturedAt:new Date().toISOString()};
  }
  async function init(){
    render();
    $('filter-scope').addEventListener('change',e=>{state.scope=e.target.value;state.person='';state.page=1;populateFilters();render()});
    $('filters').addEventListener('submit',e=>e.preventDefault());
    $('active-filters').addEventListener('click',e=>{
      const button=e.target.closest('[data-remove-filter]');if(!button)return;
      const index=[...$('active-filters').querySelectorAll('button')].indexOf(button);
      const key=button.dataset.removeFilter,value=button.dataset.filterValue;
      if(['workshop','person','type','status'].includes(key))state[key]=state[key].split('|').filter(v=>v!==value).join('|');
      else state[key]='';
      state.page=1;populateFilters();render();
      const remaining=[...$('active-filters').querySelectorAll('button')];
      (remaining[Math.min(index,remaining.length-1)]||$('reset')).focus({preventScroll:true});
    });
    $('filters').addEventListener('input',e=>{if(e.target.id==='person-filter-search'){personSearch=e.target.value;filterPersonOptions()}});
    $('filters').addEventListener('click',e=>{if(e.target.id==='person-search-clear'){personSearch='';$('person-filter-search').value='';filterPersonOptions();$('person-filter-search').focus()}});
    ['year','month','period'].forEach(k=>$('filter-'+k).addEventListener('change',e=>{
      state[k]=e.target.value;
      if(k==='month')state.period='';
      if(k==='period')state.month='';
      if(k==='year'&&!state.year)state.period='';
      state.page=1;populateFilters();render();
    }));
    $('filters').addEventListener('change',e=>{if(!e.target.dataset.multi)return;const key=e.target.dataset.multi;state[key]=[...$('filter-'+key).querySelectorAll('input:checked')].map(i=>i.value).join('|');e.target.closest('details').querySelector('summary').textContent=state[key]?state[key].split('|').length+' sélection(s)':'Tous';if(key==='workshop'){state.person='';populateFilters()}state.page=1;render()});
    $('filters').addEventListener('click',e=>{const key=e.target.dataset.filterClear;if(key){state[key]='';state.page=1;populateFilters();render()}});
    $('reset').addEventListener('click',()=>{personSearch='';['year','workshop','scope','person','type','status','theme','month','period','alerts','search'].forEach(k=>state[k]='');state.page=1;populateFilters();render()});
    $('navigation').addEventListener('click',e=>{const link=e.target.closest('[data-nav]');if(!link)return;e.preventDefault();state.view=link.dataset.nav;state.theme='';state.alerts='';state.search='';state.page=1;render();window.scrollTo(0,0)});
    document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#view="]');if(a&&!a.dataset.nav){e.preventDefault();state.view=new URLSearchParams(a.hash.slice(1)).get('view');state.theme='';state.page=1;render()}});
    $('new-activity').addEventListener('click',()=>activityEditor.choose());
    window.addEventListener('beforeunload',e=>{if(activityEditor.hasChanges()||activityEditor.busy()){e.preventDefault();e.returnValue='';}});
    $('methodology').addEventListener('click',showDefinitions);$('definitions').addEventListener('click',showDefinitions);$('drawer-backdrop').addEventListener('click',closeDrawer);
    document.addEventListener('keydown',e=>{
      if($('drawer').hidden)return;
      if(e.key==='Escape')closeDrawer();
      if(e.key==='Tab'){const focusable=[...$('drawer').querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')].filter(n=>n.getClientRects().length);if(!focusable.length){e.preventDefault();return}const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===$('drawer'))){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
    });
    $('export').addEventListener('click',exportCsv);
    $('refresh').addEventListener('click',()=>live?refreshLive():loadPreview());
    window.addEventListener('hashchange',()=>{readRoute();populateFilters();render()});
    const params=new URLSearchParams(location.search);
    if(window.parent===window||params.get('mode')==='demo'){
      await loadPreview();return;
    }
    const sdk=document.createElement('script');sdk.src='https://docs.getgrist.com/grist-plugin-api.js';
    sdk.onload=()=>{
      live=true;
      // Grist requires full access for multi-table reads and the ACL-controlled access editor.
      window.grist.ready({requiredAccess:'full'});
      window.grist.onOptions((options,interaction)=>{if(interaction?.access_level==='full'||interaction?.accessLevel==='full')refreshLive()});
      let timer;
      window.grist.onRecords(()=>{clearTimeout(timer);timer=setTimeout(refreshLive,150)});
      refreshLive();
      const safeRefresh=()=>{if(!document.hidden&&$('drawer').hidden&&!document.querySelector('#filters details[open]')&&!accessSaving&&!activityEditor.busy())refreshLive()};
      window.addEventListener('focus',safeRefresh);
      document.addEventListener('visibilitychange',safeRefresh);
      setInterval(safeRefresh,30000);
    };
    sdk.onerror=()=>showError('L’API des widgets Grist n’a pas pu être chargée. Vérifier la connexion réseau et les autorisations de cette instance.');
    document.head.appendChild(sdk);
  }
  async function loadPreview(){
    const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('preview')==='local';
    if(local){
      try{const response=await fetch('../preview/data/snapshot.json',{cache:'no-store'});if(!response.ok)throw Error(response.status);const data=await response.json();source='local';installData(data);return}catch(e){showError('L’extrait local n’est pas disponible. Charger la page sans le paramètre preview pour ouvrir la démonstration.');return}
    }
    source='demo';installData(demoData());
  }
  init().catch(e=>{showError('Le widget n’a pas pu démarrer. Actualiser la page ou consulter le guide d’installation.');console.error(e)});
})();
