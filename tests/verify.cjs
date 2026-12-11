const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const original = process.argv.includes('--original');
const filename = original ? path.resolve(root, '../Overland-Pruefung/original.html') : path.join(root, 'index.html');
const source = fs.readFileSync(filename, 'utf8');
const script = [...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('const App ='));
const results = [];
function test(name, fn) { try { fn(); results.push({ name, ok: true }); } catch(e) { results.push({ name, ok: false, error: e.message }); } }
function boot(seed = {}) {
  const store = new Map(Object.entries(seed));
  let blocked = false, failAt = 0, writes = 0, active, cursor = 0, tree, dirty = false;
  const hooks = new Map(), pendingEffects = [];
  const react = {
    createElement(type, props, ...children) { return { type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children }, children }; },
    useState(init) { const state = active, i = cursor++; if (!(i in state)) state[i] = typeof init === 'function' ? init() : init;
      return [state[i], value => { const next = typeof value === 'function' ? value(state[i]) : value; if (!Object.is(next, state[i])) { state[i] = next; dirty = true; } }]; },
    useRef(init) { const state = active, i = cursor++; if (!(i in state)) state[i] = { current: init }; return state[i]; },
    useMemo(fn) { cursor++; return fn(); },
    useEffect(fn, deps) { const state = active, i = cursor++; const old = state[i]; if (!old || !deps || deps.some((v, k) => !Object.is(v, old[k]))) { state[i] = deps; pendingEffects.push(fn); } },
  };
  const math = Object.create(Math); math.random = () => 0.99;
  const context = vm.createContext({ React: react, ReactDOM: { createRoot: () => ({ render() {} }) }, Math: math,
    document: { getElementById() {}, createElement: () => ({ click() {} }) }, console, Blob, URL, setTimeout: () => 1,
    FileReader: class { readAsText(file) { this.onload({ target: { result: file.content } }); } },
    localStorage: { getItem: key => { if(blocked) throw Error('SecurityError'); return store.get(key) ?? null; }, setItem: (key, value) => { if(blocked || ++writes === failAt) throw Error('QuotaExceededError'); store.set(key, value); }, removeItem: key => store.delete(key) },
  });
  const extras = original ? '' : ', planJourneyTravel, normalizeJourneyState, validateImportedState, getTravelEncounterType, normalizeDayRanges, writeSaveTransaction';
  vm.runInContext(script + `\nthis.api = { App, JourneyTracker, DaySettingsCard, NightSettingsCard, SaveManager, ForcedMarchModal, DayCloseModal, FlowPanels, ResourceManager, MatrixEditor, Modal, DEFAULT_GAME_STATE, DEFAULTS, getSpeedInMph, normalizeGameState, applyDailyRationConsumption, getRestSegments, getRestLightHours, getRestUnguardedHours, chooseWeightedRestSegment, getVisionMod, getCreatureReq, addExhaustionPart, totalExhaustion, getSaveIndex ${extras} };`, context, { filename });
  const api = context.api;
  function renderComponent(component, props = {}) { active = hooks.get(component) || []; hooks.set(component, active); cursor = 0; return component(props); }
  function render() { let n = 0; do { dirty = false; tree = renderComponent(api.App); while(pendingEffects.length) pendingEffects.shift()(); if (++n > 30) throw Error('render loop'); } while(dirty); return tree; }
  function all(node, predicate, out = []) { if (node && typeof node === 'object') { if(predicate(node)) out.push(node); for(const child of node.children || []) { if(Array.isArray(child)) child.forEach(c => all(c,predicate,out)); else all(child,predicate,out); } } return out; }
  function props(component) { render(); const n = all(tree, n => n.type === component)[0]; if(!n) throw Error('component missing: ' + component.name); return n.props; }
  function button(component, props, label) { const t = renderComponent(component, props); return all(t, n => n.type === 'button' && flatten(n).includes(label))[0]?.props; }
  function flatten(n) { if(typeof n === 'string' || typeof n === 'number') return String(n); return (n?.children || []).flat(Infinity).map(flatten).join(''); }
  function state() { return props(api.SaveManager).currentState(); }
  function change(patch) { const p = props(api.JourneyTracker); p.setJourney(j => ({ ...j, ...patch })); render(); }
  function changeSettings(patch) { props(api.JourneyTracker).setSettings(s => ({ ...s, ...patch })); render(); }
  function activateTab(label) { render(); const b = all(tree, n => n.type === 'button' && flatten(n) === label)[0]; b.props.onClick(); render(); }
  render();
  return { api, store, context, render, props, state, change, changeSettings, button, activateTab, renderComponent, block: () => { blocked = true; }, quotaAt: n => {failAt=n;writes=0;}, random: value => { math.random = () => value; }, text: () => flatten(render()), all };
}
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-7, `${a} != ${b}`);
const clone = x => JSON.parse(JSON.stringify(x));

test('Start und vier Hauptbereiche rendern', () => { const h=boot(); for(const tab of ['🧭 Reise','🗺️ Encounter','⛺ Long Rest','🍎 Ressourcen']) { h.activateTab(tab); assert.ok(h.text()); } });
test('Normales Tempo 30 ft = 3 mph', () => close(boot().api.getSpeedInMph('normal',30),3));
test('Normale Tagesstrecke = 24 Meilen', () => { const h=boot(); h.change({autoEncounter:false}); h.props(h.api.JourneyTracker).onTravelHours(8); close(h.state().journey.traveledDistance,24); });
test('Kurze Reise bleibt exakt am Ziel stehen', () => { const h=boot(); h.change({totalDistance:5,autoEncounter:false}); h.props(h.api.JourneyTracker).onTravelHours(8); close(h.state().journey.traveledDistance,5); close(h.state().journey.hoursTraveledToday,5/3); });
test('Speed 0 verhindert Bewegung', () => { const h=boot(); h.change({baseSpeed:0}); h.props(h.api.JourneyTracker).onTravelHours(1); close(h.state().journey.traveledDistance,0); });
test('Tagesabschluss: Nahrung Futter Wasser und Tag konsistent', () => { const h=boot(); h.props(h.api.JourneyTracker).onLongRest(); h.props(h.api.DayCloseModal).onConfirm(); const s=h.state(); assert.equal(s.journey.day,2); close(s.storages[0].food,49.5); close(s.storages[0].feed,6); close(s.storages[1].water,15); });
test('Versorgung bei Mangel ist atomar', () => { const h=boot(), s=clone(h.api.DEFAULT_GAME_STATE); s.storages=[]; const before=JSON.stringify(s); const r=h.api.applyDailyRationConsumption({...s,selections:{1:{food:true,water:true},2:{food:true,water:true}}}); assert.equal(r.ok,false); assert.equal(JSON.stringify(s),before); });
test('Hitze verdoppelt Wasserbedarf', () => { const h=boot(), c=h.api.DEFAULT_GAME_STATE.creatures[1]; close(h.api.getCreatureReq(c,true).water,2); });
test('Inaktive Lager werden nicht verbraucht', () => { const h=boot(), s=clone(h.api.DEFAULT_GAME_STATE); s.storages.forEach(x=>x.isActive=false); const r=h.api.applyDailyRationConsumption({...s,selections:{2:{food:true,water:true}}}); assert.equal(r.ok,false); });
test('Gezielte Verbrauchsrouten beachten Reihenfolge und doppelte IDs', () => { const h=boot(); const r=h.api.applyDailyRationConsumption({creatures:[{id:'c',size:'Medium'}],storages:[{id:'a',isActive:true,storageType:'food_feed',food:1},{id:'b',isActive:true,storageType:'water',water:3}],selections:{c:{food:true,water:true}},sourceRoutes:{food:['a','a'],feed:[],water:['b']}}); assert.ok(r.ok); close(r.storages[0].food,0.5); close(r.storages[1].water,2); });
test('Ohne Versorgung steigt Wassermangel-Erschöpfung', () => { const h=boot(), r=h.api.applyDailyRationConsumption({creatures:[{id:'c',size:'Medium'}],storages:[],selections:{}}); assert.equal(r.creatures[0].exhaustion.water,1); });
test('Erschöpfung steigt nicht über 6', () => { const h=boot(), r=h.api.addExhaustionPart({forcedMarch:5},'water',2); assert.equal(r.parts.water,1); });
test('Wachschichten werden an Restdauer abgeschnitten', () => { const h=boot(), w=[{durationHours:6,hasLight:true},{durationHours:6,hasLight:true}]; close(h.api.getRestLightHours(w,8),8); assert.equal(h.api.getRestSegments(w,8).length,2); });
test('Unbewachte Restzeit wird erfasst', () => { const h=boot(); close(h.api.getRestUnguardedHours([{durationHours:3}],8),5); });
test('Keine Nachtwachen = gesamte Rast unbewacht', () => close(boot().api.getRestUnguardedHours([],8),8));
test('Gewichtete Nachtauswahl erreicht unbewachte Zeit', () => { const h=boot(); assert.equal(h.api.chooseWeightedRestSegment([{durationHours:1}],8).type,'unguarded'); });
test('Darkvision Lichtmodifikatoren', () => { const h=boot(); assert.equal(h.api.getVisionMod('darkness','darkvision').mod,-5); assert.equal(h.api.getVisionMod('darkness','magic').mod,0); assert.equal(h.api.getVisionMod('dim','darkvision').mod,0); });
test('Alte numerische Erschöpfung bleibt beim Laden erhalten', () => { const h=boot(), s=h.api.normalizeGameState({creatures:[{id:'x',exhaustion:3}]}); assert.equal(s.creatures[0].exhaustion.other,3); });
test('Legacy-Lagerkapazität bleibt erhalten', () => { const h=boot(), s=h.api.normalizeGameState({storages:[{id:'x',storageType:'water',maxCapacity:123,water:12}]}); assert.equal(s.storages[0].maxCapacityWater,123); });
test('Reststunden dürfen Forced March nicht umgehen', () => { const h=boot(); h.change({hoursTraveledToday:7.6,autoEncounter:false}); h.props(h.api.JourneyTracker).onTravelHours(1); close(h.state().journey.hoursTraveledToday,8); });
test('Neue Strecke erhält Tag Stunden und Restmeilen', () => { const h=boot(); h.change({day:3,hoursTraveledToday:7,encounterDistanceMiles:20,traveledDistance:100}); const p=h.props(h.api.JourneyTracker); (p.onNewJourney || p.onResetJourney)(); const s=h.state().journey; assert.equal(s.day,3); close(s.hoursTraveledToday,7); close(s.encounterDistanceMiles,20); close(s.traveledDistance,0); });
test('Ungespeicherter Entwurf überlebt Neuladen', () => { const h=boot(); h.change({name:'QA Entwurf',traveledDistance:12}); const next=boot(Object.fromEntries(h.store)); assert.equal(next.state().journey.name,'QA Entwurf'); });
test('Beschädigter Speicherindex führt nicht zum Absturz', () => { const h=boot({enc_saves_index:'{}',enc_active_save:'x'}); assert.ok(Array.isArray(h.api.getSaveIndex())); });
test('Teilweise Matrix wird sicher ergänzt', () => { const h=boot(), s=h.api.normalizeGameState({matrix:{day:{}}}); assert.ok(s.matrix.day['Straße'].hostile); assert.ok(s.matrix.night['Straße']); });
test('Ungültige Kreaturenstruktur wird beim Laden abgefangen', () => { const h=boot(); assert.ok(Array.isArray(h.api.normalizeGameState({creatures:{}}).creatures)); });
test('Speicherfehler zeigt Hinweis statt Absturz', () => { const h=boot(); h.block(); h.change({name:'QA Quota'}); assert.match(h.text(),/Speichern fehlgeschlagen/); });
test('Angefangene Forced-March-Stunde am Ziel braucht keinen vorzeitigen Save', () => { const h=boot(); h.change({totalDistance:25,hoursTraveledToday:8,traveledDistance:24,autoEncounter:false}); h.props(h.api.JourneyTracker).onForcedMarchRequest(1); close(h.state().journey.traveledDistance,25); assert.equal(h.props(h.api.ForcedMarchModal).state.isOpen,false); });
test('Vollständige Forced-March-Stunde DC11; Abbruch bucht nichts', () => { const h=boot(); h.change({hoursTraveledToday:8,autoEncounter:false}); h.props(h.api.JourneyTracker).onForcedMarchRequest(1); const m=h.props(h.api.ForcedMarchModal); assert.equal(m.state.dc,11); m.onClose(); close(h.state().journey.traveledDistance,0); });
test('Forced March bestätigt Bewegung und Erschöpfung nur gewählter Kreaturen', () => { const h=boot(); h.change({hoursTraveledToday:8,autoEncounter:false}); h.props(h.api.JourneyTracker).onForcedMarchRequest(1); h.random(0); h.props(h.api.ForcedMarchModal).onConfirm(); const s=h.state(); close(s.journey.traveledDistance,3); close(s.journey.hoursTraveledToday,9); assert.equal(s.creatures[0].exhaustion.forcedMarch,1); });

if(!original) {
  test('Keine externen Laufzeit-Abhängigkeiten', () => { assert.doesNotMatch(source,/(?:src|href)=["']https?:/); for(const file of ['styles.css','vendor/react.production.min.js','vendor/react-dom.production.min.js']) assert.ok(fs.statSync(path.join(root,file)).size>1000); });
  test('Matrixverschiebung bleibt bei 1–100 ohne Überschneidungen', () => { const h=boot(), row=h.api.normalizeDayRanges({hostile:[1,100],neutral:[4,6],poi:[7,8]}); assert.equal(JSON.stringify(row),JSON.stringify({hostile:[1,100],neutral:[0,0],poi:[0,0]})); });
  test('Custom-Matrix mit Hostile-Endwert wird aktiviert', () => { const h=boot(), row=h.api.normalizeDayRanges({hostile:[0,100],neutral:[0,0],poi:[0,0]}); assert.equal(h.api.getTravelEncounterType(50,row),'hostile'); });
  test('Schreibfehler rollt angefangene Speichertransaktion zurück', () => { const h=boot(); h.store.set('existing','original'); h.quotaAt(3); assert.throws(()=>h.api.writeSaveTransaction([['new','data'],['existing','updated'],['index','slot']])); assert.equal(h.store.get('existing'),'original'); assert.equal(h.store.has('new'),false); assert.equal(h.store.has('index'),false); });
  test('Ungültiger zweiter Import speichert auch ersten nicht', () => { const h=boot(); const props={...h.props(h.api.SaveManager),isOpen:true}; const t=h.renderComponent(h.api.SaveManager,props); const file=h.all(t,n=>n.type==='input'&&n.props.type==='file')[0]; const count=()=>[...h.store.keys()].filter(k=>k.startsWith('enc_save_')).length; const before=count(); file.props.onChange({target:{files:[{name:'bad.json',content:JSON.stringify({saves:[{name:'valid',data:{journey:{name:'valid'}}},{name:'invalid',data:{creatures:{}}}]})}],value:''}}); h.render(); assert.equal(count(),before); assert.equal(h.props(h.api.Modal).config.title,'Fehler'); });
  test('Legacy-JSON lässt sich über echten Importhandler laden', () => { const h=boot(); const t=h.renderComponent(h.api.SaveManager,{...h.props(h.api.SaveManager),isOpen:true}); const file=h.all(t,n=>n.type==='input'&&n.props.type==='file')[0]; file.props.onChange({target:{files:[{name:'legacy.json',content:JSON.stringify({name:'legacy',data:{schemaVersion:4,journey:{traveledDistance:73,totalDistance:200}}})}],value:''}}); h.render(); close(h.state().journey.traveledDistance,73); close(h.state().journey.encounterIntervalMiles,25); });
  test('Negative Lagerbestände werden beim Laden abgefangen', () => { const h=boot(); close(h.api.normalizeGameState({storages:[{food:-10,water:-1,feed:-3}]}).storages[0].food,0); });
  test('Leere Nachtwachen und Mitglieder führen nicht zum Absturz', () => { const h=boot(); assert.ok(h.api.normalizeGameState({settings:{watches:[null,{members:[null]}]},party:[null],creatures:[null]})); });
  test('Forced March kann über sichtbare Schaltfläche abgebrochen werden', () => { const h=boot(); h.change({hoursTraveledToday:8,autoEncounter:false}); h.props(h.api.JourneyTracker).onForcedMarchRequest(1); assert.ok(h.button(h.api.ForcedMarchModal,h.props(h.api.ForcedMarchModal),'Abbrechen')); });
  const manualRation = h => { h.activateTab('🍎 Ressourcen'); for(const label of ['Tagesration verbrauchen','Weiter: Lager wählen','Verbrauch bestätigen']) { h.button(h.api.ResourceManager,h.props(h.api.ResourceManager),label).onClick(); h.render(); } };
  test('Manuelle Versorgung und Long Rest verbrauchen nur einmal pro Tag', () => { const h=boot(); manualRation(h); h.activateTab('🧭 Reise'); h.props(h.api.JourneyTracker).onLongRest(); assert.equal(h.props(h.api.DayCloseModal).alreadyConsumed,true); h.props(h.api.DayCloseModal).onConfirm(); const s=h.state(); close(s.storages[0].food,49.5); close(s.storages[0].feed,6); close(s.storages[1].water,15); assert.equal(s.journey.day,2); });
  test('Manuelle Versorgung heilt Erschöpfung beim anschließenden Long Rest nicht doppelt', () => { const h=boot(); h.activateTab('🍎 Ressourcen'); h.props(h.api.ResourceManager).setCreatures(c=>c.map(x=>({...x,exhaustion:{other:3}}))); manualRation(h); h.activateTab('🧭 Reise'); h.props(h.api.JourneyTracker).onLongRest(); h.props(h.api.DayCloseModal).onConfirm(); assert.equal(h.state().creatures[0].exhaustion.other,2); });
  test('Versorgungsmarkierung überlebt Reload', () => { const h=boot(); manualRation(h); const n=boot(Object.fromEntries(h.store)); assert.equal(n.state().resourceSettings.lastRationDay,1); });
  test('Widerruf der Versorgung hebt die Tagessperre auf', () => { const h=boot(); manualRation(h); h.button(h.api.ResourceManager,h.props(h.api.ResourceManager),'Widerrufen').onClick(); const s=h.state(); close(s.storages[0].food,50); assert.equal(s.resourceSettings.lastRationDay,null); });
  test('Widerruf überschreibt keine späteren Vorratsänderungen', () => { const h=boot(); manualRation(h); h.props(h.api.ResourceManager).setStorages(s=>s.map(x=>({...x,food:x.food+1}))); const p=h.button(h.api.ResourceManager,h.props(h.api.ResourceManager),'Widerrufen'); assert.equal(p.disabled,true); p.onClick(); close(h.state().storages[0].food,50.5); });
  test('24 Meilen: kein Wurf; nächste Meile löst einen aus', () => { const h=boot(); h.props(h.api.JourneyTracker).onTravelHours(8); assert.equal(h.state().activity.log.filter(l=>l.message.startsWith('Streckenwurf')).length,0); close(h.state().journey.encounterDistanceMiles,24); h.props(h.api.JourneyTracker).onLongRest(); h.props(h.api.DayCloseModal).onConfirm(); h.props(h.api.JourneyTracker).onTravelHours(1); assert.equal(h.state().activity.log.filter(l=>l.message.startsWith('Streckenwurf')).length,1); close(h.state().journey.encounterDistanceMiles,2); });
  for(const speed of [10,30,60,100,300]) test(`100 Meilen bei ${speed} ft lösen genau 4 Streckenwürfe aus`, () => { const h=boot(); let j=clone(h.api.DEFAULT_GAME_STATE.journey), count=0; j.baseSpeed=speed; for(let n=0;n<100 && j.traveledDistance<100;n++) { const p=h.api.planJourneyTravel(j,{pace:'normal'},8,()=>({d:100,type:null})); count+=p.rolls.length; j={...j,traveledDistance:j.traveledDistance+p.distance,hoursTraveledToday:0,encounterDistanceMiles:p.counter}; } close(j.traveledDistance,100); assert.equal(count,4); });
  test('100 einzelne Stunden und Sammelreisen haben gleiche Wurfzahl', () => { const h=boot(); const run=hours=>{let j={...h.api.DEFAULT_GAME_STATE.journey,totalDistance:240},count=0;while(j.traveledDistance<240-1e-8){const p=h.api.planJourneyTravel(j,{pace:'normal'},hours,()=>({d:100,type:null}));count+=p.rolls.length;j={...j,traveledDistance:j.traveledDistance+p.distance,hoursTraveledToday:p.newHours>=8?0:p.newHours,encounterDistanceMiles:p.counter};}return [count,j.encounterDistanceMiles];}; assert.deepEqual(run(1),run(8)); });
  test('Mehrere Würfe einer schnellen Reise gehen nicht verloren', () => { const h=boot(); h.change({baseSpeed:100}); h.props(h.api.JourneyTracker).onTravelHours(8); const s=h.state(); close(s.journey.traveledDistance,80); assert.equal(s.activity.log.filter(l=>l.message.startsWith('Streckenwurf')).length,3); close(s.journey.encounterDistanceMiles,5); });
  test('Feindliche Begegnung stoppt exakt bei 25 Meilen', () => { const h=boot(); h.change({baseSpeed:100}); h.random(0.01); h.props(h.api.JourneyTracker).onTravelHours(8); close(h.state().journey.traveledDistance,25); close(h.state().journey.hoursTraveledToday,2.5); assert.equal(h.props(h.api.FlowPanels).flowState.step,'enemyStealthChoice'); });
  test('Offene Begegnung blockiert Reise Nachtwurf und Tageswechsel', () => { const h=boot(); h.change({baseSpeed:100}); h.random(0.01); h.props(h.api.JourneyTracker).onTravelHours(8); const before=h.state(); const p=h.props(h.api.JourneyTracker); p.onTravelHours(1); p.onRestRoll(); p.onLongRest(); close(h.state().journey.traveledDistance,25); assert.equal(h.state().journey.day,1); assert.equal(h.state().activity.flow.id,before.activity.flow.id); });
  test('Begegnung und Eingaben überleben Neuladen', () => { const h=boot(); h.change({baseSpeed:100}); h.random(0.01); h.props(h.api.JourneyTracker).onTravelHours(8); h.props(h.api.FlowPanels).setFlowState(f=>({...f,step:'enemyStealthInput',inputs:{enemyRolls:'11, 12'}})); h.render(); const n=boot(Object.fromEntries(h.store)); assert.equal(n.state().activity.flow.inputs.enemyRolls,'11, 12'); assert.equal(n.state().activity.flow.step,'enemyStealthInput'); });
  test('Deaktivierte Automatik pausiert ohne Nachholwürfe', () => { const h=boot(); let j={...h.api.DEFAULT_GAME_STATE.journey,baseSpeed:100,autoEncounter:false,encounterDistanceMiles:20}; const p=h.api.planJourneyTravel(j,{pace:'normal'},5,()=>{throw Error('unerwarteter Wurf');}); close(p.distance,50); close(p.counter,20); });
  test('Intervall kann auf 24 Meilen eingestellt werden', () => { const h=boot(); h.change({encounterIntervalMiles:24}); h.props(h.api.JourneyTracker).onTravelHours(8); assert.equal(h.state().activity.log.filter(l=>l.message.startsWith('Streckenwurf')).length,1); });
  test('Manueller Wurf verändert Restmeilen nicht', () => { const h=boot(); h.change({encounterDistanceMiles:12}); h.props(h.api.JourneyTracker).onTravelRoll(); close(h.state().journey.encounterDistanceMiles,12); });
  test('Alte Spielstände starten bei 25 Meilen ohne rückwirkende Würfe', () => { const h=boot(), s=h.api.normalizeGameState({schemaVersion:4,journey:{traveledDistance:70}}); close(s.journey.traveledDistance,70); close(s.journey.encounterDistanceMiles,0); close(s.journey.encounterIntervalMiles,25); });
  test('Negative und unendliche Reisewerte werden normalisiert', () => { const h=boot(), s=h.api.normalizeJourneyState({totalDistance:-2,traveledDistance:10,baseSpeed:Infinity}); close(s.totalDistance,0); close(s.traveledDistance,0); close(s.baseSpeed,0); });
  for(const bad of [{creatures:{}},{matrix:{day:null}},{matrix:{day:{'Straße':{hostile:[3,1]}}}},{settings:{terrain:'invalid'}},{journey:{baseSpeed:-1}},{schemaVersion:999,settings:{}}]) test('Ungültigen Import abweisen: '+JSON.stringify(bad), () => assert.throws(()=>boot().api.validateImportedState(bad)));
  test('Import einer gültigen alten Datei ergänzt neue Felder', () => { const h=boot(), s=h.api.validateImportedState(clone(h.api.DEFAULT_GAME_STATE)); assert.equal(s.schemaVersion,5); close(s.journey.encounterIntervalMiles,25); });
  test('D100-Matrixgrenzen klassifizieren alle Werte eindeutig', () => { const h=boot(), row=h.api.DEFAULTS.day['Straße']; for(let d=1;d<=100;d++) assert.equal(h.api.getTravelEncounterType(d,row),d<=3?'hostile':d<=6?'neutral':d<=8?'poi':null); });
  test('Tempo-Rundung verliert bei hoher Geschwindigkeit keine Strecke', () => { const h=boot(); close(h.api.getSpeedInMph('fast',100)*3,40); close(h.api.getSpeedInMph('slow',100)*3,20); });
  test('500 Logeinträge begrenzen den Speicherbedarf', () => { const h=boot(); h.change({autoEncounter:false,totalDistance:10000}); for(let i=0;i<510;i++){h.change({hoursTraveledToday:0});h.props(h.api.JourneyTracker).onTravelHours(1);} assert.equal(h.state().activity.log.length,500); });
}
const report={file:filename,runAt:new Date().toISOString(),passed:results.filter(x=>x.ok).length,failed:results.filter(x=>!x.ok).length,results};
const reportDir=process.env.OVERLAND_TEST_REPORT_DIR || path.join(root,'test-results');
fs.mkdirSync(reportDir,{recursive:true});
const output=path.resolve(reportDir,original?'original-results.json':'verification-results.json');
fs.writeFileSync(output,JSON.stringify(report,null,2));
for(const r of results) console.log(`${r.ok?'PASS':'FAIL'} ${r.name}${r.error?' — '+r.error:''}`);
console.log(`${report.passed} passed, ${report.failed} failed`);
process.exitCode=report.failed && !original ? 1:0;
