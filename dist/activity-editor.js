/* Validation and field permissions. Grist remains the authority for every write. */
(function(root){
  'use strict';
  const config=typeof module!=='undefined'&&module.exports?require('./forms-config.js'):root.PilotageFormsConfig;
  const list=v=>Array.isArray(v)&&v[0]==='L'?v.slice(1):Array.isArray(v)&&!['C','E'].includes(v[0])?v:[];
  const censored=v=>Array.isArray(v)&&['C','E'].includes(v[0]);
  const assignment=['Atelier_organisateur','Referent_de_l_action','Intervenants'];
  function context(people,admin,live){
    if(!live)return null;
    if(admin)return {admin:true};
    const profiles=people.flatMap(p=>{
      try{const q=JSON.parse(p.Profil_widget);return q.id===p.id?[q]:[]}catch(e){return []}
    });
    // More than one readable profile means the helper column is not protected yet.
    const p=profiles.length===1?profiles[0]:null;
    return p&&p.actif===true&&p.present===true&&['Personnel','Directeur d’atelier'].includes(p.role)?p:null;
  }
  const involved=(p,a)=>a.Referent_de_l_action===p.id||list(a.Intervenants).includes(p.id);
  const manages=(p,a)=>p.role==='Directeur d’atelier'&&list(p.ateliers).includes(a.Atelier_organisateur);
  const canEdit=(p,a)=>!!p&&(p.admin||manages(p,a)||involved(p,a));
  const canAssign=(p,a)=>!!p&&(p.admin||manages(p,a));
  const canCreate=p=>!!p&&(p.admin||(p.role==='Personnel'&&p.rattachement>0)||(p.role==='Directeur d’atelier'&&list(p.ateliers).length>0));
  function fields(type,editing){
    const form=config.forms.find(f=>f.type===type);if(!form)throw Error('Ce type d’activité n’est pas pris en charge.');
    return [...form.fields,...(editing?config.followup.filter(f=>!form.fields.some(g=>g.id===f.id)):[])];
  }
  function dateInput(value,datetime){
    if(value==null||value==='')return '';
    const d=new Date(typeof value==='number'?value*1000:value);if(!Number.isFinite(d.valueOf()))return '';
    if(!datetime)return d.toISOString().slice(0,10);
    const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
    return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
  }
  function dateValue(value,datetime){
    const pattern=datetime?/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/:/^\d{4}-\d{2}-\d{2}$/;
    if(!pattern.test(value))throw Error('Date invalide.');
    let ms=Date.parse(value+(datetime?':00Z':'T00:00:00Z'));
    if(!Number.isFinite(ms))throw Error('Date invalide.');
    if(datetime){
      // Find the UTC instant corresponding to this Paris wall time, including DST.
      const target=ms;
      for(let i=0;i<3;i++){
        const wall=Date.parse(dateInput(ms/1000,true)+':00Z');ms+=target-wall;
      }
    }
    if(dateInput(ms/1000,datetime)!==value)throw Error('Date ou heure inexistante.');
    return ms/1000;
  }
  function inputValue(f,value){
    if(censored(value))return '';
    if(f.type.includes('List'))return list(value).map(String);
    if(f.type.startsWith('Date'))return dateInput(value,f.type.startsWith('DateTime'));
    return value==null||value===0&&f.type.startsWith('Ref:')?'':String(value);
  }
  function parse(f,value,tables){
    const many=f.type.includes('List');
    const raw=many?(Array.isArray(value)?value:[]):String(value??'').trim();
    if(f.required&&(many?!raw.length:!raw))throw Error('Champ obligatoire.');
    if(f.type.startsWith('Ref')){
      const table=f.type.split(':')[1], allowed=new Set((tables[table]||[]).map(r=>r.id));
      const ids=(many?raw:raw?[raw]:[]).map(Number);
      if(ids.some(id=>!Number.isInteger(id)||!allowed.has(id)))throw Error('Choisir une valeur du référentiel.');
      return many?['L',...new Set(ids)]:ids[0]||0;
    }
    if(f.type==='Choice'||f.type==='ChoiceList'){
      const values=many?raw:raw?[raw]:[];
      if(values.some(v=>!f.choices.includes(v)))throw Error('Choisir une valeur proposée.');
      return many?['L',...new Set(values)]:raw;
    }
    if(f.type==='Numeric'||f.type==='Int'){
      if(!raw)return null;
      if(!/^\d+(?:[.,]\d+)?$/.test(raw))throw Error('Saisir un nombre positif ou zéro.');
      const n=Number(raw.replace(',','.'));
      if(!Number.isFinite(n)||(f.type==='Int'&&!Number.isInteger(n)))throw Error('Nombre invalide.');
      return n;
    }
    if(f.type.startsWith('Date'))return raw?dateValue(raw,f.type.startsWith('DateTime')):null;
    return raw;
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function prepare(type,inputs,initial,p,tables){
    const editing=!!initial,errors={},changes={};
    if(editing?!canEdit(p,initial):!canCreate(p))throw Error('Votre profil ne permet pas cette opération.');
    for(const f of fields(type,editing)){
      if(editing&&(f.id==='Type_d_activite'||censored(initial[f.id])||assignment.includes(f.id)&&!canAssign(p,initial)))continue;
      const raw=f.id==='Type_d_activite'?type:inputs[f.id];
      if(raw===undefined)continue;
      if(editing&&equal(raw,inputValue(f,initial[f.id])))continue;
      try{changes[f.id]=parse(f,raw,tables)}catch(e){errors[f.id]=e.message}
    }
    if(!editing){
      for(const f of fields(type,false))if(f.required&&inputs[f.id]===undefined&&f.id!=='Type_d_activite')errors[f.id]='Champ obligatoire.';
      const row={...changes};
      if(p&&!p.admin){
        if(p.role==='Personnel'&&(row.Atelier_organisateur!==p.rattachement||!involved(p,row)))errors.Atelier_organisateur='Choisir votre atelier et vous désigner comme référent ou intervenant.';
        if(p.role==='Directeur d’atelier'&&!manages(p,row))errors.Atelier_organisateur='Choisir un atelier que vous gérez.';
      }
    }
    return {changes,errors};
  }
  const conflicts=(initial,latest,changes)=>Object.keys(changes).filter(k=>!equal(initial[k],latest[k]));
  const api={config,list,censored,assignment,context,canEdit,canAssign,canCreate,fields,inputValue,parse,prepare,conflicts};
  root.PilotageActivityEditor=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
