const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../dist/access.js');
const workshops=[{id:1},{id:8},{id:9}];
const people=[{id:2,Role_acces:'Administrateur',Acces_actif:true,Personnel_actif:true,Email:'admin@example.test',Ateliers_geres:null},{id:59,Role_acces:'Directeur d’atelier',Acces_actif:true,Personnel_actif:true,Email:'director@example.test',Ateliers_geres:['L',8,9]}];
test('la navigation admin exige une lecture non censurée du rôle et une connexion réelle',()=>{
 assert.equal(A.canManage(people,true),true);
 assert.equal(A.canManage(people,false),false);
 assert.equal(A.canManage(people.map(p=>({...p,Role_acces:['C']})),true),false);
 assert.equal(A.canManage([],true),false);
});
test('seuls les champs de gestion changés sont envoyés ; les noms et emails restent intacts',()=>{
 const p=A.prepare(people,59,{...people[1],Ateliers_geres:[9,1],Email:'changed',Personnel_actif:false},workshops);
 assert.deepEqual(p.fields,{Ateliers_geres:['L',1,9]});
});
test('un accès actif exige présence, rôle connu et email unique',()=>{
 for(const change of [{Personnel_actif:false},{Email:''}])assert.throws(()=>A.prepare([people[0],{...people[1],...change}],59,people[1],workshops));
 assert.throws(()=>A.prepare([...people,{id:3,Email:'DIRECTOR@example.test'}],59,people[1],workshops),/plusieurs/);
 assert.throws(()=>A.prepare(people,59,{...people[1],Role_acces:'Direction territoriale'},workshops),/reste à définir/);
});
test('un directeur activé exige des ateliers existants',()=>{
 assert.throws(()=>A.prepare(people,59,{...people[1],Ateliers_geres:[]},workshops),/au moins/);
 assert.throws(()=>A.prepare(people,59,{...people[1],Ateliers_geres:[77]},workshops),/existe plus/);
});
test('la dernière administration active ne peut être désactivée ou rétrogradée',()=>{
 assert.throws(()=>A.prepare(people,2,{...people[0],Acces_actif:false},workshops),/dernier administrateur actif/);
 assert.throws(()=>A.prepare(people,2,{...people[0],Role_acces:'Personnel'},workshops),/au moins un administrateur/);
 const second={...people[0],id:3,Email:'other@example.test'};
 assert.equal(A.prepare([...people,second],2,{...people[0],Acces_actif:false},workshops).fields.Acces_actif,false);
});
test('la liste RefList est normalisée pour éviter des changements artificiels',()=>{
 assert.deepEqual(A.prepare(people,59,{...people[1],Ateliers_geres:[9,8]},workshops).fields,{});
});
