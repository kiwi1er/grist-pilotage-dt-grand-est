(function(root){
  'use strict';
  root.PilotageActivityUI={create(d){
    const E=root.PilotageActivityEditor,esc=d.esc,$=id=>document.getElementById(id);
    let dirty=false,saving=false,active=false;
    const profile=people=>E.context(people||d.tables().COLLABORATEURS||[],d.admin(people),d.live());
    const ready=()=>E.canCreate(profile());
    function mayClose(){
      if(saving)return false;
      if(active&&dirty&&!window.confirm('Quitter cette fiche sans enregistrer les modifications ?'))return false;
      active=false;dirty=false;return true;
    }
    function choose(){
      if(!ready())return;
      active=true;
      d.open('<div class="eyebrow">NOUVELLE ACTIVITÉ</div><h2>Que souhaitez-vous programmer ?</h2><p>Choisir le type pour retrouver les questions du formulaire correspondant.</p><div class="activity-types">'+E.config.forms.map(f=>'<button class="secondary" data-new-type="'+esc(f.type)+'">'+esc(f.type)+'</button>').join('')+'</div>','Créer une activité');
      document.querySelectorAll('[data-new-type]').forEach(b=>b.addEventListener('click',()=>edit(null,b.dataset.newType)));
    }
    const options=f=>f.type.startsWith('Ref')?(d.tables()[f.type.split(':')[1]]||[]).map(r=>({value:String(r.id),label:d.name(f.type.split(':')[1],r.id)})).sort((a,b)=>a.label.localeCompare(b.label,'fr')):f.choices.map(v=>({value:v,label:v}));
    function display(f,v){
      if(E.censored(v))return 'Accès restreint';
      if(f.type.startsWith('Ref'))return (f.type.includes('List')?E.list(v):v?[v]:[]).map(id=>d.name(f.type.split(':')[1],id)).join(', ')||'Non renseigné';
      if(f.type.includes('List'))return E.list(v).join(', ')||'Non renseigné';
      return E.inputValue(f,v)||'Non renseigné';
    }
    function control(f,row,locked){
      const value=E.inputValue(f,row[f.id]),id='af-'+f.id;
      const label=esc(f.label)+(f.required?' <span aria-label="obligatoire">*</span>':'');
      if(locked)return '<div class="activity-field"><span>'+label+'</span><p class="locked-field">'+esc(display(f,row[f.id]))+'</p><small>Champ protégé pour votre profil.</small></div>';
      const attrs=' id="'+id+'" name="'+f.id+'" aria-describedby="'+id+'-error"'+(f.required?' required':'');
      let input;
      if(f.type.includes('List')){
        const opts=options(f);for(const v of value)if(!opts.some(o=>o.value===v))opts.push({value:v,label:'Valeur existante : '+v});
        input='<fieldset class="activity-multiple"><legend>'+label+'</legend>'+opts.map(o=>'<label><input type="checkbox" name="'+f.id+'" value="'+esc(o.value)+'" '+(value.includes(o.value)?'checked':'')+'>'+esc(o.label)+'</label>').join('')+'</fieldset>';
      }else if(f.type.startsWith('Ref')||f.type==='Choice'){
        let opts=options(f);
        const p=profile();if(f.id==='Atelier_organisateur'&&p&&!p.admin)opts=opts.filter(o=>p.role==='Directeur d’atelier'?E.list(p.ateliers).includes(Number(o.value)):Number(o.value)===p.rattachement);
        if(value&&!opts.some(o=>o.value===value))opts.push({value,label:'Valeur existante : '+value});
        input='<label for="'+id+'">'+label+'</label><select'+attrs+'><option value="">Non renseigné</option>'+opts.map(o=>'<option value="'+esc(o.value)+'" '+(o.value===value?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select>';
      }else if(['Commentaires','Creneaux_suivants'].includes(f.id)){
        input='<label for="'+id+'">'+label+'</label><textarea'+attrs+' rows="3">'+esc(value)+'</textarea>';
      }else{
        const kind=f.type.startsWith('DateTime')?'datetime-local':f.type==='Date'?'date':'text';
        input='<label for="'+id+'">'+label+'</label><input'+attrs+' type="'+kind+'" '+(f.type==='Numeric'||f.type==='Int'?'inputmode="decimal" ':'')+'value="'+esc(value)+'">';
      }
      return '<div class="activity-field">'+input+(f.id==='Date_contact'&&f.label==='Date prévue du premier jour'?'<small>Champ « Date_contact » du formulaire d’origine.</small>':'')+'<small class="field-error" id="'+id+'-error" role="alert"></small></div>';
    }
    function edit(initial,type){
      const p=profile();if(initial&&!E.canEdit(p,initial)||!initial&&!E.canCreate(p))return;
      type=initial?initial.Type_d_activite:type;
      const defs=E.fields(type,!!initial),form=E.config.forms.find(f=>f.type===type);
      const row=initial?structuredClone(initial):{Type_d_activite:type,Etat_de_l_action:'À venir',Atelier_organisateur:p.admin?0:p.role==='Personnel'?p.rattachement:E.list(p.ateliers).length===1?E.list(p.ateliers)[0]:0,Referent_de_l_action:p.id||0};
      active=true;dirty=false;
      const editable=f=>f.id!=='Type_d_activite'&&!E.censored(row[f.id])&&(!initial||!E.assignment.includes(f.id)||E.canAssign(p,initial));
      const visible=defs.filter(f=>f.id!=='Type_d_activite');
      d.open('<div class="eyebrow">'+(initial?'MODIFIER UNE ACTIVITÉ':'NOUVELLE ACTIVITÉ')+'</div><h2>'+esc(type)+'</h2><p>Les champs marqués * sont obligatoires à la création. Les informations seront vérifiées avant enregistrement.</p><form id="activity-editor" novalidate><h3>Déclaration</h3>'+visible.map((f,i)=>(initial&&i===form.fields.length-1?'<h3>Suivi de l’activité</h3>':'')+control(f,row,!editable(f))).join('')+'<div class="activity-actions"><p id="activity-error" role="alert"></p><div id="activity-review" hidden></div><button class="primary" id="activity-check" type="submit">Vérifier '+(initial?'les modifications':'la déclaration')+'</button><button class="primary" id="activity-confirm" type="button" hidden>Confirmer et enregistrer dans Grist</button></div></form>','Saisie '+type);
      const el=$('activity-editor');let draft=null;
      const read=()=>Object.fromEntries(defs.filter(editable).map(f=>[f.id,f.type.includes('List')?[...el.querySelectorAll('[name="'+f.id+'"]:checked')].map(n=>n.value):el.elements.namedItem(f.id)?.value]));
      const reset=()=>{dirty=true;draft=null;$('activity-review').hidden=true;$('activity-confirm').hidden=true;$('activity-check').hidden=false;};
      el.addEventListener('input',reset);el.addEventListener('change',reset);
      el.addEventListener('submit',event=>{
        event.preventDefault();$('activity-error').textContent='';el.querySelectorAll('.field-error').forEach(n=>n.textContent='');el.querySelectorAll('[aria-invalid]').forEach(n=>n.removeAttribute('aria-invalid'));
        try{
          const inputs=read(),plan=E.prepare(type,inputs,initial,p,d.tables());
          const errors=Object.entries(plan.errors);
          if(errors.length){for(const [key,message] of errors){const error=$('af-'+key+'-error');if(error)error.textContent=message;$('af-'+key)?.setAttribute('aria-invalid','true');}$('activity-error').textContent='Compléter ou corriger les champs signalés.';$('af-'+errors[0][0])?.focus();return;}
          if(!Object.keys(plan.changes).length){$('activity-error').textContent='Aucune modification à enregistrer.';return;}
          const changed=defs.filter(f=>f.id in plan.changes&&(initial||!['',null,0].includes(plan.changes[f.id])&&!(Array.isArray(plan.changes[f.id])&&plan.changes[f.id].length===1)));
          $('activity-review').innerHTML='<h3>'+ (initial?'Modifications à confirmer':'Déclaration à confirmer')+'</h3><dl>'+changed.map(f=>'<dt>'+esc(f.label)+'</dt><dd>'+(initial?'<span class="previous-value">'+esc(display(f,initial[f.id]))+'</span> → ':'')+esc(display(f,plan.changes[f.id]))+'</dd>').join('')+'</dl><p>Grist vérifiera vos droits lors de l’enregistrement.</p>';
          $('activity-review').hidden=false;$('activity-check').hidden=true;$('activity-confirm').hidden=false;draft={inputs,changes:plan.changes};$('activity-confirm').focus();
        }catch(e){$('activity-error').textContent=e.message}
      });
      $('activity-confirm').addEventListener('click',async()=>{
        if(!draft||saving)return;
        saving=true;el.querySelectorAll('input,select,textarea,button').forEach(n=>n.disabled=true);$('activity-error').textContent='Enregistrement en cours…';
        let submitted=false;
        try{
          const people=d.columnar(await root.grist.docApi.fetchTable('COLLABORATEURS')),currentProfile=profile(people);
          let current=null;
          if(initial){
            current=d.columnar(await root.grist.docApi.fetchTable('ACTIVITES')).find(a=>a.id===initial.id);
            if(!current)throw Error('Cette activité n’est plus accessible.');
            if(E.conflicts(initial,current,draft.changes).length)throw Error('Ces champs ont été modifiés par une autre personne. Fermer la fiche et actualiser avant de recommencer.');
          }
          const plan=E.prepare(type,draft.inputs,current,currentProfile,d.tables());
          if(Object.keys(plan.errors).length)throw Error('Les informations ou vos droits ont changé. Reprendre la vérification.');
          // Rechecking permissions must never silently drop an intended field.
          if(JSON.stringify(plan.changes)!==JSON.stringify(draft.changes))throw Error('Les droits ou les valeurs ont changé. Fermer la fiche et actualiser.');
          submitted=true;
          const result=await root.grist.docApi.applyUserActions([[initial?'UpdateRecord':'AddRecord','ACTIVITES',initial?initial.id:null,plan.changes]]);
          const id=initial?initial.id:result.retValues?.[0];
          dirty=false;active=false;saving=false;d.close();await d.refresh();
          d.toast(initial?'Activité mise à jour dans Grist.':'Nouvelle activité enregistrée dans Grist.');
          if(id)d.show(id);
        }catch(e){
          // An uncertain network response may already have created a record: no automatic retry.
          $('activity-error').textContent=(submitted?'Enregistrement non confirmé. Vérifier la liste avant toute nouvelle tentative. ':'Enregistrement interrompu. ')+e.message;
          if(submitted){draft=null;$('activity-confirm').hidden=true;$('activity-check').hidden=true;}
          else el.querySelectorAll('input,select,textarea,button').forEach(n=>n.disabled=false);
        }finally{saving=false;}
      });
    }
    return {profile,ready,choose,edit,mayClose,busy:()=>saving,hasChanges:()=>active&&dirty,canEdit:a=>E.canEdit(profile(),a)};
  }};
})(window);
