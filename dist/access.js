(function(root){
  'use strict';
  const roles=['Administrateur','Directeur d’atelier','Personnel'];
  const ids=v=>Array.isArray(v)?v.filter(x=>Number.isInteger(x)&&x>0).sort((a,b)=>a-b):[];
  const state=p=>({Role_acces:typeof p.Role_acces==='string'?p.Role_acces:'',Acces_actif:p.Acces_actif===true,Ateliers_geres:ids(p.Ateliers_geres)});
  // Role_acces must be server-censored for every non-administrator. No client identity guess.
  const canManage=(rows,live)=>live===true&&rows.some(p=>p.Role_acces==='Administrateur');
  function prepare(rows,id,draft,workshops){
    const current=rows.find(p=>p.id===id);if(!current)throw Error('Cette fiche n’existe plus. Actualisez la liste.');
    const next={Role_acces:String(draft.Role_acces||''),Acces_actif:draft.Acces_actif===true,Ateliers_geres:ids(draft.Ateliers_geres)};
    if(next.Role_acces&&!roles.includes(next.Role_acces))throw Error('Choisir un rôle pris en charge. Le rôle Direction territoriale reste à définir.');
    if(next.Acces_actif&&(!current.Personnel_actif||!next.Role_acces||!String(current.Email||'').trim()))throw Error('Un accès actif nécessite une personne active, un rôle et un email renseigné.');
    if(next.Acces_actif&&rows.some(p=>p.id!==id&&String(p.Email||'').trim().toLowerCase()===String(current.Email||'').trim().toLowerCase()))throw Error('Cet email est utilisé par plusieurs fiches. Corrigez le référentiel avant activation.');
    if(next.Ateliers_geres.some(v=>!workshops.some(w=>w.id===v)))throw Error('Un atelier sélectionné n’existe plus.');
    if(next.Acces_actif&&next.Role_acces==='Directeur d’atelier'&&!next.Ateliers_geres.length)throw Error('Renseigner au moins un atelier géré pour ce directeur.');
    const admins=rows.filter(p=>p.Personnel_actif&&p.Role_acces==='Administrateur');
    if(current.Personnel_actif&&current.Role_acces==='Administrateur'&&next.Role_acces!=='Administrateur'&&admins.length<=1)throw Error('Conserver au moins un administrateur dans le référentiel.');
    const activeAdmins=admins.filter(p=>p.Acces_actif);
    if(current.Personnel_actif&&current.Role_acces==='Administrateur'&&current.Acces_actif&&(!next.Acces_actif||next.Role_acces!=='Administrateur')&&activeAdmins.length<=1)throw Error('Activer un autre administrateur avant de désactiver le dernier administrateur actif.');
    const before=state(current),fields={};
    for(const key of Object.keys(next))if(JSON.stringify(before[key])!==JSON.stringify(next[key]))fields[key]=key==='Ateliers_geres'?['L',...next[key]]:next[key];
    return {before,next,fields};
  }
  const api={roles,ids,state,canManage,prepare};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.PilotageAccess=api;
})(typeof globalThis!=='undefined'?globalThis:this);
