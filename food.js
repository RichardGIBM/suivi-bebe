/* Catalogue validé et suivi des repas, à partir du journal Store. */
const Food = (() => {
  const normalize = value=>value.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('œ','oe').trim();
  const groups = {
    'Légumes': ['Carotte', 'Courgette', 'Brocoli', 'Haricot vert', 'Butternut', 'Chou-fleur', 'Aubergine', 'Tomate', 'Concombre', 'Petit pois', 'Épinard', 'Poireau', 'Fenouil', 'Céleri branche', 'Endive', 'Artichaut', 'Betterave', 'Panais', 'Navet', 'Radis', 'Topinambour', 'Potimarron', 'Potiron', 'Chou vert', 'Chou de Bruxelles', 'Chou kale', 'Chou romanesco', 'Oignon', 'Échalote', 'Ail', 'Laitue', 'Poivron', 'Asperge', 'Champignon de Paris'],
    'Fruits': ['Pomme', 'Poire', 'Banane', 'Pêche', 'Prune', 'Abricot', 'Nectarine', 'Cerise', 'Fraise', 'Framboise', 'Myrtille', 'Melon', 'Pastèque', 'Kiwi', 'Orange', 'Clémentine', 'Pamplemousse', 'Citron', 'Figue', 'Mangue', 'Ananas', 'Fruit de la passion', 'Litchi', 'Avocat', 'Raisin'],
    'Viandes et œuf': ['Poulet', 'Bœuf', 'Œuf', 'Veau', 'Agneau', 'Porc'],
    'Poissons': ['Cabillaud', 'Saumon', 'Colin', 'Sardine', 'Maquereau'],
    'Féculents': ['Pomme de terre', 'Riz', 'Pâtes', 'Semoule', 'Patate douce', 'Maïs', 'Quinoa', 'Boulgour', 'Polenta'],
    'Légumineuses': ['Lentille', 'Pois chiche', 'Lentille corail', 'Haricot blanc', 'Haricot rouge', 'Fève'],
    'Laitages': ['Yaourt nature', 'Fromage', 'Fromage blanc', 'Petit-suisse'],
  };
  const groupIcons = { Légumes:'🥬', Fruits:'🍎', 'Viandes et œuf':'🍗', Poissons:'🐟', Féculents:'🌾', Légumineuses:'🫘', Laitages:'🥛' };
  const foodIcons = { Carotte:'🥕', Brocoli:'🥦', Courgette:'🥒', Poire:'🍐', Banane:'🍌', 'Œuf':'🥚', 'Pomme de terre':'🥔', 'Champignon de Paris':'🍄' };
  const allergenByName = { 'Céleri branche':'Céleri', 'Œuf':'Œuf', 'Pâtes':'Blé (gluten), selon la recette', 'Semoule':'Blé (gluten) pour la semoule de blé', 'Boulgour':'Blé (gluten)' };
  const foods = Object.entries(groups).flatMap(([group, names]) => names.map(name => ({
    id: normalize(name).replaceAll(' ', '-'), name, group,
    emoji: foodIcons[name] || groupIcons[group],
    allergen: allergenByName[name] || ({ Poissons:'Poisson', Laitages:'Lait' })[group]
  })));
  const foodById = new Map(foods.map(food => [food.id, food]));
  const getFood = id => foodById.get(id);
  const foodIds = data => Array.isArray(data?.foods) ? [...new Set(data.foods.filter(id => foodById.has(id)))] : [];
  const mark = food => food.allergen ? ' <span class="food-allergen" title="'+escapeHtml(food.allergen)+'" aria-label="Allergène : '+escapeHtml(food.allergen)+'">✦</span>' : '';
  const keyFor = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  let today = keyFor(new Date());
  const dayAt = (day, offset) => new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
  const dateLabel = day => new Date(day+'T12:00:00Z').toLocaleDateString('fr-FR',{ weekday:'long',day:'numeric',month:'long',timeZone:'UTC' });
  const shortDate = day => day.slice(8)+'/'+day.slice(5,7);
  const weekOf = day => dayAt(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));
  const capitalize = text => text[0].toUpperCase()+text.slice(1);
  let selected=today, week=weekOf(today), tab='journal', category='Tous', untried=false, query='';
  const view=document.querySelector('#view-food'), sheet=document.querySelector('#foodSheet');
  const meals = () => Store.byAction('repas').map(e => {
    const d = new Date(e.ts);
    return {id:e.id,day:keyFor(d),time:hhmm(d),foods:foodIds(e.data)};
  });
  let mealsByDay = new Map(), daysByFood = new Map();
  function indexMeals() {
    mealsByDay = new Map();
    daysByFood = new Map();
    // Store fournit les événements du plus récent au plus ancien.
    for (const meal of meals().reverse()) {
      if (!mealsByDay.has(meal.day)) mealsByDay.set(meal.day, []);
      mealsByDay.get(meal.day).push(meal);
      for (const id of meal.foods) {
        if (!daysByFood.has(id)) daysByFood.set(id, new Set());
        daysByFood.get(id).add(meal.day);
      }
    }
  }
  const mealsOn = day => mealsByDay.get(day) || [];
  const daysFor = id => [...(daysByFood.get(id) || [])].sort();
  function counts(id, day) {
    const days=daysFor(id).filter(d=>d<=day);
    const weekly=days.filter(d=>d>=weekOf(day)).length;
    let streak=0;
    while(days.includes(dayAt(day,-streak))) streak++;
    return {weekly,streak,total:days.length};
  }
  function foodChips(ids) {
    return '<div class="foods">'+ids.map(id=>'<button class="food-chip" data-detail="'+id+'">'+getFood(id).emoji+' '+getFood(id).name+mark(getFood(id))+'</button>').join('')+'</div>';
  }
  function mealRows(day) {
    const rows=mealsOn(day);
    return rows.length ? rows.map(m=>'<div class="meal"><strong>'+m.time+'</strong>'+foodChips(m.foods)+'</div>').join('') : '<p class="empty">Aucun aliment noté ce jour.</p>';
  }
  function journal() {
    const activeIds=[...new Set(mealsOn(selected).flatMap(m=>m.foods))];
    const repeated=activeIds.map(id=>({id,...counts(id,selected)})).filter(f=>f.weekly>1||f.streak>1);
    const days=Array.from({length:7},(_,i)=>dayAt(week,i));
    return `
      <section class="card hero"><div class="row"><div><h2>${selected===today?'Aujourd’hui':capitalize(dateLabel(selected))}</h2><p class="mini">${selected===today?capitalize(dateLabel(selected))+' · ':''}${mealsOn(selected).length} repas noté${mealsOn(selected).length===1?'':'s'}</p></div></div></section>
      ${repeated.map(f=>`<button class="card compare" data-detail="${f.id}"><span class="icon">${getFood(f.id).emoji}</span><span><strong>${getFood(f.id).name}${mark(getFood(f.id))}</strong><small>Jour ${f.weekly} cette semaine · ${f.streak} jour${f.streak===1?'':'s'} de suite</small></span><span aria-hidden="true">›</span></button>`).join('')}
      <section class="card"><div class="row"><button class="secondary" data-week="-7" aria-label="Semaine précédente">‹</button><h2>${shortDate(week)} au ${shortDate(dayAt(week,6))}</h2><button class="secondary" data-week="7" aria-label="Semaine suivante" ${week>=weekOf(today)?'disabled':''}>›</button></div>
        <div class="week">${days.map((day,i)=>`<button data-day="${day}" aria-pressed="${day===selected}" aria-label="${dateLabel(day)}${mealsOn(day).length?', repas noté':''}" ${day>today?'disabled':''}>${['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'][i]}<strong>${Number(day.slice(8))}</strong><span class="marker">${mealsOn(day).length?'•':''}</span></button>`).join('')}</div>
      </section>
      <section class="card"><h2>${selected===today?'Repas du jour':capitalize(dateLabel(selected))}</h2>${mealRows(selected)}</section>
      ${selected===today?`<section class="card"><div class="row"><h2>Hier</h2><button class="secondary" data-day="${dayAt(today,-1)}">Voir la journée</button></div>${foodChips([...new Set(mealsOn(dayAt(today,-1)).flatMap(m=>m.foods))])}</section>`:''}`;
  }
  function collectionList() {
    const found=foods.filter(f=>(category==='Tous'||category===f.group)&&(!untried||!daysFor(f.id).length)&&normalize(f.name).includes(normalize(query)));
    return found.length?found.map(f=>{
      const n=daysFor(f.id).length;
      return `<button class="food ${n?'tasted':''}" data-detail="${f.id}">${f.emoji} <strong>${f.name}${mark(f)}</strong><small>${n?'✓ Goûté · '+n+' jour'+(n>1?'s':''):'À découvrir'}</small></button>`;
    }).join(''):'<p class="empty">Aucun aliment trouvé.</p>';
  }
  function collection() {
    const tasted=foods.filter(f=>daysFor(f.id).length).length;
    return `<section class="card hero"><h2>${tasted} aliment${tasted === 1 ? ' goûté' : 's goûtés'} sur ${foods.length}</h2><progress value="${tasted}" max="${foods.length}" aria-label="Aliments goûtés"></progress></section>
      <label class="mini" for="catalog-search">Rechercher un aliment</label><input id="catalog-search" class="search" type="search" placeholder="Ex. carotte">
      <div class="filter" aria-label="Catégories">${['Tous',...Object.keys(groups)].map(g=>`<button data-category="${g}" aria-pressed="${category===g}">${g}</button>`).join('')}</div>
      <p class="mini">✦ Allergène à repérer</p><label class="mini"><input id="untried" type="checkbox" ${untried?'checked':''}> À découvrir uniquement</label>
      <div class="catalog" id="catalog" style="margin-top:10px">${collectionList()}</div>`;
  }
  function render() {
    indexMeals();
    const now = keyFor(new Date());
    if (selected === today && today !== now) {
      selected = now;
      week = weekOf(now);
    }
    today = now;
    view.innerHTML = `<h1 class="heading">Diversification de Lucie</h1><div class="switcher" aria-label="Vue des aliments"><button data-tab="journal" aria-pressed="${tab==='journal'}">Journal</button><button data-tab="collection" aria-pressed="${tab==='collection'}">Collection</button></div>${tab==='journal'?journal():collection()}`;
    if(tab==='collection') {
      const search=view.querySelector('#catalog-search');
      search.value=query;
      search.oninput=()=>{query=search.value;view.querySelector('#catalog').innerHTML=collectionList();};
      view.querySelector('#untried').onchange=e=>{untried=e.target.checked;view.querySelector('#catalog').innerHTML=collectionList();};
    }
  }
  function openDetail(id) {
    const f=getFood(id), days=daysFor(id), {weekly,streak}=counts(id,selected);
    sheet.innerHTML=`<div class="row"><h2 id="sheetTitle">${f.emoji} ${f.name}${mark(f)}</h2><button class="secondary" data-close>Fermer</button></div>
      <p class="mini">${f.group} · ${days.length?days.length+' jour(s) distinct(s)':'À découvrir'}</p>
      ${f.allergen ? `<p class="mini">✦ Allergène à repérer · ${f.allergen}</p>` : ''}
      ${days.length?`<p><strong>${weekly} jour(s)</strong> dans la semaine du ${shortDate(weekOf(selected))}, jusqu’au ${shortDate(selected)}.${streak?' <strong>'+streak+' de suite</strong> jusqu’à cette date.':''}</p><h3>Jours où Lucie en a mangé</h3><div class="foods">${days.slice().reverse().map(d=>`<button class="food-chip" data-detail-day="${d}">${capitalize(dateLabel(d))}</button>`).join('')}</div>`:'<p>Lucie n’a pas encore goûté cet aliment dans le journal.</p>'}`;
    if(!sheet.open)sheet.showModal();
  }
  function editMeal(existing) {
    const picked=new Set(foodIds(existing?.data));
    const date = existing ? new Date(existing.ts) : defaultTs();
    const day = keyFor(date);
    const recent=[...new Set(meals().sort((a,b)=>(b.day+b.time).localeCompare(a.day+a.time)).flatMap(m=>m.foods))];
    const ordered=[...recent.map(id=>getFood(id)),...foods.filter(f=>!recent.includes(f.id))];
    sheet.innerHTML=`<div class="row"><h2 id="sheetTitle">${existing?'Modifier le repas':'Noter un repas'}</h2><button class="secondary" data-close>Fermer</button></div><p class="mini">${capitalize(dateLabel(day))}</p>
      <form id="mealForm">${timeFieldHTML(date)}
      <label class="mini" for="mealSearch">Choisir un ou plusieurs aliments</label><input id="mealSearch" class="search" type="search" placeholder="Rechercher un aliment">
      <p class="mini">✦ Allergène à repérer</p><div class="choice-scroll"><div class="choices" id="choices"></div></div><div class="foods mini" id="picked"></div>
      <div class="dialog-actions">${existing?'<button class="secondary" type="button" id="removeMeal">Supprimer le repas</button>':''}<button class="primary" id="saveMeal">Enregistrer</button></div></form>`;
    const search=sheet.querySelector('#mealSearch'), choices=sheet.querySelector('#choices');
    const getTime = wireTimeField(sheet, date);
    function update() {
      choices.innerHTML=ordered.filter(f=>normalize(f.name).includes(normalize(search.value))).map(f=>`<button type="button" class="food" aria-pressed="${picked.has(f.id)}" data-pick="${f.id}">${f.emoji} ${f.name}${mark(f)}${picked.has(f.id)?' ✓':''}</button>`).join('')||'<p class="empty">Aucun aliment trouvé.</p>';
      sheet.querySelector('#picked').textContent=[...picked].map(id=>getFood(id).name).join(' · ');
      sheet.querySelector('#saveMeal').disabled=!picked.size;
    }
    choices.onclick=e=>{
      const b=e.target.closest('[data-pick]'); if(!b)return;
      const id=b.dataset.pick;
      if(picked.has(id))picked.delete(id);else picked.add(id);
      update();
      choices.querySelector('[data-pick="'+id+'"]')?.focus({preventScroll:true});
    };
    search.oninput=update;
    sheet.querySelector('#mealForm').onsubmit=e=>{
      e.preventDefault(); if(!picked.size)return;
      if (!sheet.querySelector('.time-input').reportValidity()) return;
      const ts = getTime();
      if (!Number.isFinite(ts.getTime())) return;
      const data = { foods: [...picked] };
      if (existing) Store.update(existing.id, { ts: ts.toISOString(), data });
      else Store.add('repas', data, ts);
      sheet.close();
      toast('🥕 Repas enregistré');
    };
    if (existing) sheet.querySelector('#removeMeal').onclick = () => {
      sheet.close();
      askDelete(existing.id, { icon:'🥕', title:'Supprimer ce repas ?' });
    };
    update(); if(!sheet.open)sheet.showModal();
  }
  function handleFoodClick(e) {
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    const d=b.dataset;
    if(d.tab){tab=d.tab;render();}
    if(d.week){week=dayAt(week,Number(d.week));selected=week===weekOf(today)?today:dayAt(week,6);render();}
    if(d.day||d.detailDay){selected=d.day||d.detailDay;week=weekOf(selected);if(d.detailDay){sheet.close();tab='journal';}render();}
    if(d.category){category=d.category;render();view.querySelector('[aria-pressed="true"][data-category]')?.scrollIntoView({block:'nearest',inline:'nearest'});}
    if(d.detail)openDetail(d.detail);
    if('close' in d)sheet.close();
  }
  view.addEventListener('click', handleFoodClick);
  sheet.addEventListener('click', handleFoodClick);
  return {
    render, editMeal,
    names: data => foodIds(data).map(id => getFood(id).name),
    summary: data => foodIds(data).map(id => {
      const food = getFood(id);
      return food.name + (food.allergen ? ' ✦' : '');
    }).join(' · ')
  };

})();
