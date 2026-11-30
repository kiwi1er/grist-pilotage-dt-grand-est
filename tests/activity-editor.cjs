const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../dist/activity-editor.js');
const p={id:24,role:'Personnel',actif:true,present:true,rattachement:1,ateliers:[]};
const director={...p,id:59,role:'Directeur d’atelier',ateliers:[8,9]};
const tables={ATELIERS:[{id:1},{id:8},{id:9}],COLLABORATEURS:[{id:24},{id:59}],DISPOSITIFS:[{id:1}],THEMATIQUES:[],SOUS_THEMATIQUES:[],SITES:[]};
const base={Titre_de_l_action:'Essai',Atelier_organisateur:'1',Referent_de_l_action:'24',Etat_de_l_action:'À venir'};
test('les quatre déclarations reprennent 14, 18, 26 et 30 questions et leurs obligations',()=>{
 assert.deepEqual(E.config.forms.map(f=>f.fields.length),[14,18,26,30]);
 for(const f of E.config.forms){
  const required=f.fields.filter(g=>g.required).map(g=>g.id);
  assert.equal(required.length,['Démarchage','Prestation'].includes(f.type)?6:5);
  const inputs={...base};if(required.includes('Organisme'))inputs.Organisme='Commune';
  const plan=E.prepare(f.type,inputs,null,p,tables);
  assert.deepEqual(plan.errors,{});assert.equal(plan.changes.Type_d_activite,f.type);
  const missing=E.prepare(f.type,{...inputs,Titre_de_l_action:' '},null,p,tables);assert.equal(missing.errors.Titre_de_l_action,'Champ obligatoire.');
  if(required.includes('Organisme'))assert.ok(E.prepare(f.type,base,null,p,tables).errors.Organisme);
 }
});
test('profil fermé si absent, ambigu, inactif, hors document ; jamais déduit du référent',()=>{
 const row=q=>({id:q.id,Profil_widget:JSON.stringify(q)});
 assert.deepEqual(E.context([row(p)],false,true),p);
 for(const people of [[],[row(p),row(director)],[row({...p,actif:false})],[row(p),row({...director,actif:false})]])assert.equal(E.context(people,false,true),null);
 assert.equal(E.context([row(p)],false,false),null);
 assert.deepEqual(E.context([],true,true),{admin:true});
});
test('modification et affectations suivent rôle, atelier géré et participation',()=>{
 const other={Atelier_organisateur:8,Referent_de_l_action:59,Intervenants:['L']};
 assert.equal(E.canEdit(p,other),false);assert.equal(E.canEdit(director,other),true);
 const personal={...other,Intervenants:['L',24]};assert.equal(E.canEdit(p,personal),true);assert.equal(E.canAssign(p,personal),false);
 assert.equal(E.canAssign(director,{...personal,Atelier_organisateur:1}),false);
});
test('création limitée au périmètre et à une participation du personnel',()=>{
 assert.ok(E.prepare('Action interne',{...base,Atelier_organisateur:'8'},null,p,tables).errors.Atelier_organisateur);
 assert.ok(E.prepare('Action interne',{...base,Referent_de_l_action:'59'},null,p,tables).errors.Atelier_organisateur);
 assert.deepEqual(E.prepare('Action interne',{...base,Referent_de_l_action:'59',Intervenants:['24']},null,p,tables).errors,{});
 assert.ok(E.prepare('Action interne',base,null,director,tables).errors.Atelier_organisateur);
 assert.deepEqual(E.prepare('Action interne',{...base,Atelier_organisateur:'8'},null,director,tables).errors,{});
});
test('seuls les champs modifiés et autorisés sont envoyés, sans perdre les champs anciens',()=>{
 const initial={id:7,Type_d_activite:'Action interne',Atelier_organisateur:1,Referent_de_l_action:24,Intervenants:['L'],Titre_de_l_action:'Avant',Etat_de_l_action:'À venir',ID_session:'ancien',Duree_prevue_h:2};
 const plan=E.prepare('Action interne',{Titre_de_l_action:'Après',Atelier_organisateur:'8',Referent_de_l_action:'59',Intervenants:['59'],Duree_prevue_h:'2',Type_d_activite:'Prestation'},initial,p,tables);
 assert.deepEqual(plan.changes,{Titre_de_l_action:'Après'});assert.deepEqual(plan.errors,{});
 const legacy={...initial,Format:'Ancienne valeur'};
 assert.deepEqual(E.prepare('Action interne',{Format:'Ancienne valeur'},legacy,p,tables).errors,{});
 assert.throws(()=>E.prepare('Action interne',base,{...initial,Referent_de_l_action:59},p,tables));
});
test('nombres français, zéro, références et multisélections sont validés et encodés',()=>{
 const field={id:'hours',type:'Numeric'};
 assert.equal(E.parse(field,'1,5',tables),1.5);assert.equal(E.parse(field,'0',tables),0);assert.equal(E.parse(field,'',tables),null);
 for(const v of ['-1','1x','Infinity','1,2,3'])assert.throws(()=>E.parse(field,v,tables));
 assert.deepEqual(E.parse({type:'RefList:COLLABORATEURS'},['24','59'],tables),['L',24,59]);
 assert.throws(()=>E.parse({type:'Ref:ATELIERS'},'999',tables));
 assert.throws(()=>E.parse({type:'Choice',choices:['À venir']},'invalide',tables));
});
test('dates valides et heure Paris, y compris changement d’heure',()=>{
 const day={type:'Date'},time={type:'DateTime:Europe/Paris'};
 for(const value of ['2026-01-10','2026-07-10'])assert.equal(E.inputValue(day,E.parse(day,value,tables)),value);
 for(const value of ['2026-01-10T10:30','2026-07-10T10:30'])assert.equal(E.inputValue(time,E.parse(time,value,tables)),value);
 assert.equal(E.parse(time,'2026-01-10T10:30',tables),Date.parse('2026-01-10T09:30Z')/1000);
 assert.equal(E.parse(time,'2026-07-10T10:30',tables),Date.parse('2026-07-10T08:30Z')/1000);
 assert.throws(()=>E.parse(day,'2026-02-30',tables));assert.throws(()=>E.parse(time,'2026-03-29T02:30',tables));
});
test('les conflits portent sur les champs envoyés ; valeurs censurées jamais écrasées',()=>{
 assert.deepEqual(E.conflicts({title:'a',other:1},{title:'b',other:1},{title:'c'}),['title']);
 assert.deepEqual(E.conflicts({title:'a',other:1},{title:'a',other:2},{title:'c'}),[]);
 const initial={Type_d_activite:'Action interne',Atelier_organisateur:1,Referent_de_l_action:24,Commentaires:['C']};
 assert.deepEqual(E.prepare('Action interne',{Commentaires:'écraser'},initial,p,tables).changes,{});
});
