const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../dist/model.js');

test('périodes automatiques : trimestres et semestres civils en 2029 sans référentiel',()=>{
 const iso=n=>new Date(n*1000).toISOString().slice(0,10);
 for(const [code,start,end] of [['t1','2029-01-01','2029-03-31'],['t4','2029-10-01','2029-12-31'],['s1','2029-01-01','2029-06-30'],['s2','2029-07-01','2029-12-31']]){
  const p=M.periodWindow('2029',code);assert.equal(iso(p.fromDate),start);assert.equal(iso(p.toDate),end);
 }
 assert.equal(M.periodWindow('', 't1'),null);assert.equal(M.periodWindow('2029','1'),null);assert.equal(M.periodWindow('2029','t5'),null);
});
test('périodes scolaires automatiques : passage d’année et février bissextile',()=>{
 const iso=n=>new Date(n*1000).toISOString().slice(0,10);
 const p=M.periodWindow('school:2029','t2');assert.equal(iso(p.fromDate),'2029-12-01');assert.equal(iso(p.toDate),'2030-02-28');
 const s=M.periodWindow('school:2029','s2');assert.equal(iso(s.fromDate),'2030-03-01');assert.equal(iso(s.toDate),'2030-08-31');
 assert.equal(iso(M.periodWindow('school:2027','s1').toDate),'2028-02-29');
});
test('les blocs de chaque découpage couvrent toute l’année choisie, sans trou ni chevauchement',()=>{
 for(const year of ['2029','2030','school:2029','school:2027'])for(const [prefix,n] of [['t',4],['s',2]]){
  const windows=Array.from({length:n},(_,i)=>M.periodWindow(year,prefix+(i+1)));
  for(let i=1;i<n;i++)assert.equal(windows[i].fromDate,windows[i-1].toDate+86400);
  const calendar=M.calendarMonths(year),first=calendar[0],last=calendar[11];
  assert.equal(windows[0].fromDate,Date.UTC(first.year,first.month,1)/1000);
  assert.equal(windows[n-1].toDate,Date.UTC(last.year,last.month+1,0)/1000);
 }
});
test('filtres automatiques inclusifs, sans date exclue et date du démarchage respectée',()=>{
 const rows=[{id:1,Date_prevue:'2029-11-30'},{id:2,Date_prevue:'2029-12-01'},{id:3,Date_prevue:'2030-02-28'},{id:4,Date_prevue:'2030-03-01'},{id:5},{id:6,Type_d_activite:'Démarchage',Date_contact:'2030-01-10',Date_prevue:'2030-04-01'}];
 assert.deepEqual(M.filter(rows,{year:'school:2029',period:'t2'}).map(r=>r.id),[2,3,6]);
 assert.deepEqual(M.filter(rows,{year:'school:2029',period:'s2'}).map(r=>r.id),[4]);
 assert.deepEqual(M.filter(rows,{}).map(r=>r.id),[1,2,3,4,5,6]);
});

test('tri chronologique : deux sens, date de contact pour démarchage et sans date toujours à la fin',()=>{
 const rows=[{id:1,Date_prevue:'2026-05-01'},{id:2,Type_d_activite:'Démarchage',Date_contact:'2026-01-10',Date_prevue:'2026-12-01'},{id:3},{id:4,Date_prevue:'2026-08-01'},{id:5,Date_prevue:'invalide'}];
 assert.deepEqual(M.sortActivities(rows).map(r=>r.id),[2,1,4,3,5]);
 assert.deepEqual(M.sortActivities(rows,'desc').map(r=>r.id),[4,1,2,3,5]);
 assert.deepEqual(rows.map(r=>r.id),[1,2,3,4,5]);
});
test('tri relances : échéance explicite prioritaire sur COQ, aucun remplacement par la date d’activité',()=>{
 const rows=[{id:1,Date_relance:'2026-06-01',Date_echeance_COQ:'2026-01-01'},{id:2,Date_echeance_COQ:'2026-02-01'},{id:3,Date_prevue:'2026-01-01'},{id:4,Date_relance:'2026-03-01'}];
 assert.deepEqual(M.sortActivities(rows,'asc','relance').map(r=>r.id),[2,4,1,3]);
 assert.deepEqual(M.sortActivities(rows,'desc','relance').map(r=>r.id),[1,4,2,3]);
 assert.equal(M.relanceDate(rows[2]),null);
});
test('tri des dates : valeurs identiques stables et date numérique zéro conservée',()=>{
 const rows=[{id:1,Date_prevue:0},{id:2,Date_prevue:'2026-01-01'},{id:3,Date_prevue:'2026-01-01'},{id:4}];
 assert.deepEqual(M.sortActivities(rows,'desc').map(r=>r.id),[2,3,1,4]);
 assert.deepEqual(M.sortActivities(rows,'asc').map(r=>r.id),[1,2,3,4]);
});

test('année scolaire : bornes septembre-août, années civiles conservées et dates manquantes exclues',()=>{
 const row=(id,d)=>({id,Date_prevue:d,Type_d_activite:'Action interne'});
 const rows=[row(1,'2026-08-31'),row(2,'2026-09-01'),row(3,'2027-08-31'),row(4,'2027-09-01'),row(5,null)];
 assert.deepEqual(M.filter(rows,{year:'school:2026'}).map(r=>r.id),[2,3]);
 assert.deepEqual(M.filter(rows,{year:'2026'}).map(r=>r.id),[1,2]);
 assert.deepEqual(M.filter(rows,{}).map(r=>r.id),[1,2,3,4,5]);
 assert.deepEqual(M.filter(rows,{year:'school:2026',month:'8'}).map(r=>r.id),[3]);
 assert.deepEqual(M.filter(rows,{year:'school:2026',fromDate:'2027-01-01',toDate:'2027-08-31'}).map(r=>r.id),[3]);
});
test('année scolaire : le démarchage utilise sa date de contact et les choix reflètent les données',()=>{
 const rows=[{Type_d_activite:'Démarchage',Date_contact:'2026-08-31',Date_prevue:'2026-09-15'},{Type_d_activite:'Formation PDFC/PrAF',Date_prevue:'2026-09-01'}];
 assert.equal(M.schoolYear(rows[0]),2025);assert.equal(M.schoolYear(rows[1]),2026);
 assert.deepEqual(M.yearChoices(rows),{civil:[2026],school:[2025,2026]});
 assert.equal(M.yearLabel('school:2026'),'Année scolaire 2026–2027');
});
test('calendrier scolaire : douze mois distincts de septembre à août et repères civils inchangés',()=>{
 const months=M.calendarMonths('school:2026');
 assert.equal(months.length,12);assert.deepEqual(months[0],{year:2026,month:8});
 assert.deepEqual(months[3],{year:2026,month:11});assert.deepEqual(months[4],{year:2027,month:0});
 assert.deepEqual(months[11],{year:2027,month:7});
 assert.deepEqual(M.calendarMonths('2026'),Array.from({length:12},(_,month)=>({year:2026,month})));
});
test('une absence est distincte d’un zéro et les annulées sont exclues des heures prévues',()=>{
  const s=M.summary([
    {Etat_de_l_action:'Réalisé',Duree_reelle_h:0,Duree_prevue_h:2,Effectif_present:0},
    {Etat_de_l_action:'Réalisé',Duree_reelle_h:null,Duree_prevue_h:3,Effectif_present:null},
    {Etat_de_l_action:'À venir',Duree_reelle_h:99,Duree_prevue_h:null,Effectif_present:99},
    {Etat_de_l_action:'Annulé',Duree_reelle_h:99,Duree_prevue_h:20,Effectif_present:99}
  ]);
  assert.equal(s.plannedHours,5);assert.equal(s.actualHours,0);assert.equal(s.durationCount,1);
  assert.equal(s.participants,0);assert.equal(s.participantsCount,1);assert.equal(s.missingPlannedDuration,1);
  assert.equal(s.averageDuration,0);assert.equal(s.medianDuration,0);
});
test('les moyennes et médianes utilisent les durées réelles des seules activités réalisées',()=>{
  const s=M.summary([1,3,8,12].map(n=>({Etat_de_l_action:'Réalisé',Duree_reelle_h:n})));
  assert.equal(s.averageDuration,6);assert.equal(s.medianDuration,5.5);
  assert.equal(M.summary([]).averageDuration,null);
});
test('les filtres de date respectent la date de contact du démarchage et les activités sans date',()=>{
  const rows=[
    {id:1,Type_d_activite:'Démarchage',Date_contact:Date.UTC(2026,0,1)/1000,Date_prevue:Date.UTC(2027,0,1)/1000,Atelier_organisateur:1},
    {id:2,Type_d_activite:'Prestation',Date_prevue:null,Atelier_organisateur:1},
    {id:3,Type_d_activite:'Prestation',Date_prevue:Date.UTC(2027,0,1)/1000,Atelier_organisateur:2}
  ];
  assert.deepEqual(M.filter(rows,{year:'2026',workshop:'1'}).map(r=>r.id),[1]);
  assert.equal(M.filter(rows,{}).length,3);assert.equal(M.filter(rows,{year:'2027'}).length,1);
});
test('l’attribution des activités est unique à l’atelier organisateur',()=>{
  const rows=[{id:1,Atelier_organisateur:1,Ateliers_associes:['L',2,3]}];
  assert.equal(M.filter(rows,{workshop:'2'}).length,0);
  assert.equal(M.group(rows,'Atelier_organisateur').length,1);
});
test('les références multiples Grist sont décodées sans compter le marqueur L',()=>{
  assert.deepEqual(M.list(['L',2,3]),[2,3]);assert.deepEqual(M.list(null),[]);
  const s=M.summary([{Partenaires:['L',2,3]},{Partenaires:['L',2]}]);
  assert.equal(s.partners,2);assert.equal(s.withoutPartner,0);
});
test('le ciblage des relances inclut les échéances COQ même sans état À relancer',()=>{
  assert.equal(M.filter([{Relance_COQ_a_prevoir:true,Etat_de_l_action:'En cours'},{Etat_de_l_action:'À relancer'},{Etat_de_l_action:'À venir'}],{alerts:'1'}).length,2);
});
test('les exports CSV échappent guillemets et neutralisent les formules dans les textes',()=>{
  const csv=M.csv([{v:'=1+1'},{v:'a;"b"'},{v:-2},{v:'\n=1'}],[{label:'Texte',value:r=>r.v}]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"a;""b"""'));assert.ok(csv.includes('"-2"'));
  assert.ok(csv.includes('"\'=1+1"'));assert.ok(csv.includes('"\'\n=1"'));
});
test('plusieurs choix dans un filtre se combinent avec les autres critères',()=>{
 const rows=[{id:1,Atelier_organisateur:1,Type_d_activite:'Prestation',Etat_de_l_action:'À venir'},{id:2,Atelier_organisateur:2,Type_d_activite:'Action interne',Etat_de_l_action:'Réalisé'},{id:3,Atelier_organisateur:3,Type_d_activite:'Prestation',Etat_de_l_action:'À venir'}];
 assert.deepEqual(M.filter(rows,{workshop:'1|2',type:'Prestation|Action interne',status:'À venir'}).map(r=>r.id),[1]);
});
test('les bornes de période sont inclusives et excluent les dates absentes',()=>{
 const d=Date.UTC(2026,8,1)/1000,e=Date.UTC(2026,9,31)/1000;
 const rows=[{id:1,Date_prevue:d},{id:2,Date_prevue:e},{id:3,Date_prevue:e+86400},{id:4}];
 assert.deepEqual(M.filter(rows,{fromDate:d,toDate:e}).map(r=>r.id),[1,2]);
 assert.deepEqual(M.filter(rows,{fromDate:d,toDate:e,month:'9'}).map(r=>r.id),[1]);
});
test('le filtre personne inclut référent ou intervenant sans dupliquer une activité',()=>{
 const rs=[{id:1,Referent_de_l_action:2,Intervenants:['L',2,3]},{id:2,Referent_de_l_action:3,Intervenants:['L',2]},{id:3,Referent_de_l_action:4}];
 assert.deepEqual(M.filter(rs,{person:'2'}).map(r=>r.id),[1,2]);
 assert.deepEqual(M.filter(rs,{person:'2|4'}).map(r=>r.id),[1,2,3]);
 assert.deepEqual(M.filter(rs,{person:'99'}),[]);
});

test('équipe : retrouve le travail hors atelier, sans inclure les collègues extérieurs seuls',()=>{
 const people=[{id:1,Rattachements:8},{id:2,Rattachements:10}];
 const teamIds=M.teamMembers(people,'8');
 const activities=[{id:1,Atelier_organisateur:10,Referent_de_l_action:1},{id:2,Atelier_organisateur:8,Referent_de_l_action:2},{id:3,Atelier_organisateur:10,Intervenants:['L',1]}];
 assert.deepEqual(M.filter(activities,{scope:'team',workshop:'8',teamIds}).map(a=>a.id),[1,3]);
 assert.deepEqual(M.filter(activities,{workshop:'8'}).map(a=>a.id),[2]);
 assert.equal(M.filter(activities,{scope:'team',teamIds:[]}).length,0);
});

test('coopérations : dédoublonne les personnes, exclut appuis internes, annulations et rattachements absents',()=>{
 const people=[{id:1,Rattachements:8},{id:2,Rattachements:8},{id:3,Rattachements:10},{id:4}];
 const rows=[{id:1,Atelier_organisateur:10,Referent_de_l_action:1,Intervenants:['L',1,2,3,4]},{id:2,Atelier_organisateur:8,Intervenants:['L',1,2]},{id:3,Atelier_organisateur:10,Referent_de_l_action:1,Etat_de_l_action:'Annulé'}];
 const edges=M.cooperations(rows,people);
 assert.equal(edges.length,1);assert.equal(edges[0].from,8);assert.equal(edges[0].to,10);assert.deepEqual(edges[0].rows.map(r=>r.id),[1]);
});

test('calendrier par personne : référent et intervenant dédoublonnés, heures hors annulées et dates de contact',()=>{
 const people=[{id:1,Personnel_actif:true},{id:2,Personnel_actif:true},{id:3,Personnel_actif:true}];
 const rows=[{id:1,Referent_de_l_action:1,Intervenants:['L',1,2,2],Date_prevue:Date.UTC(2029,0,2)/1000,Duree_prevue_h:3},
 {id:2,Referent_de_l_action:1,Date_prevue:Date.UTC(2029,0,3)/1000,Duree_prevue_h:4,Etat_de_l_action:'Annulé'},
 {id:3,Referent_de_l_action:2,Type_d_activite:'Démarchage',Date_contact:Date.UTC(2029,1,3)/1000,Date_prevue:Date.UTC(2029,0,3)/1000,Duree_prevue_h:2}];
 const result=M.personPlanning(rows,people,M.calendarMonths('2029'));
 assert.equal(result[0].months[0].count,2);assert.equal(result[0].months[0].hours,3);
 assert.equal(result[1].months[0].count,1);assert.equal(result[1].months[1].count,1);
 assert.equal(result[2].months.every(m=>m.count===0),true);
});
test('calendrier par personne : sélection exacte avec zéro activité et périmètre atelier sans perdre les contributeurs extérieurs',()=>{
 const people=[{id:1,Rattachements:1,Personnel_actif:true},{id:2,Rattachements:2,Personnel_actif:true},{id:3,Rattachements:1,Personnel_actif:false},{id:4,Rattachements:2,Personnel_actif:true}];
 const rows=[{id:1,Referent_de_l_action:2,Date_prevue:Date.UTC(2029,0,2)/1000}];
 const calendar=M.calendarMonths('2029');
 assert.deepEqual(M.personPlanning(rows,people,calendar,{workshop:'1'}).map(c=>c.person.id),[1,2]);
 assert.deepEqual(M.personPlanning(rows,people,calendar,{workshop:'1',person:'3|4'}).map(c=>c.person.id),[3,4]);
 assert.equal(M.personPlanning(rows,people,calendar,{person:'4'})[0].months[0].count,0);
});
