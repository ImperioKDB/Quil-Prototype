/* =========================================================
   QUIL PROTOTYPE
   All authentication, projects, sync and AI results are
   simulated. No credentials are transmitted.

   This is a design prototype, not production authorization.
   HTMLHost form submission is intentionally not used because
   no real authentication information should be collected.

   Motion uses CSS and the Web Animations API.
   Browser acceptance, WCAG conformance and production
   performance budgets require separate verification.
   ========================================================= */

window.addEventListener("DOMContentLoaded", () => {

const app = document.getElementById("app");
const modal = document.getElementById("modal");
const palette = document.getElementById("command-palette");
const systemMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
);
const reducedMotion={get matches(){return systemMotion.matches||document.documentElement.dataset.motion==="reduce";}};
for(const key of ["motion","contrast"]){
  document.documentElement.dataset[key]=readStorage("quil-demo-"+key,"system");
}

const escapeHTML = value => String(value ?? "")
  .replaceAll("&","&amp;")
  .replaceAll("<","&lt;")
  .replaceAll(">","&gt;")
  .replaceAll('"',"&quot;")
  .replaceAll("'","&#39;");

const icon = name =>
  `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><use href="assets/icons/quil.svg#${name}"></use></svg>`;

const logo = () => `
  <a href="#/" class="logo" aria-label="Quil home">
    <span class="logo-mark" aria-hidden="true"></span>
    <span class="logo-text">quil.</span>
  </a>
`;

function readStorage(key, fallback) {
  try {
    const value = sessionStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key,value) {
  try {
    sessionStorage.setItem(key,JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const defaultProjects = () => [
  {
    id: "forma",
    name: "Forma Studio",
    description: "An independent architecture and interiors studio.",
    title: "Space for a slower life.",
    audience: "Creative professionals",
    accent: "#45654f",
    revision: 4,
    page: "Home",
    theme: "forma",
    updated: "Sample project",
    rules: []
  },
  {
    id: "atlas",
    name: "Atlas",
    description: "A thoughtful digital publication about travel.",
    title: "A different way to discover.",
    audience: "Independent travellers",
    accent: "#45576c",
    revision: 2,
    page: "Home",
    theme: "atlas",
    updated: "Sample project",
    rules: []
  },
  {
    id: "objects",
    name: "Objects & Co.",
    description: "A curated collection of everyday objects.",
    title: "Ordinary objects. Considered design.",
    audience: "Design-conscious consumers",
    accent: "#79583d",
    revision: 1,
    page: "Home",
    theme: "objects",
    updated: "Sample project",
    rules: []
  }
];

const state = {
  session: readStorage("quil-demo-session",null),
  restoring: true,
  intended: "/projects",
  pendingEmail: "",
  otpDeadline: 0,
  resendAt: 0,
  projects: [],
  search: "",
  view: "grid",
  projectOrder: "default",
  sidebarCollapsed: readStorage("quil-demo-sidebar-collapsed", matchMedia("(max-width: 900px)").matches) === true,
  editorPanels: { left: readStorage("quil-demo-editor-left", false) === true, right: readStorage("quil-demo-editor-right", false) === true },
  editorChrome: Object.fromEntries(["header","modes","tools","pages","status"].map(key=>[key,readStorage("quil-demo-chrome-"+key,key!=="status")===true])),
  canvasFocus: false,
  snapObjects: false,
  canvasFit: true,
  canvasFitMode: "width",
  dashboardStatus: "ready",
  menu: null,
  currentId: null,
  selectedPage: "Home",
  mode: "Design",
  workspaceContext: null,
  selectedTool: "pointer",
  zoom: 100,
  localStatus: "saved",
  cloudStatus: "synced",
  scenario: "normal",
  history: [],
  future: [],
  proposal: null,
  demoAccent: "#45654f",
  demoApproved: false,
  demoPage: "Home",
  intakeStep: 0,
  intake: {
    name: "",
    description: "",
    audience: "Creative professionals"
  }
};

let toastTimer;
let syncTimer;
let otpTimer;
let observer;
let renderVersion = 0;
let canvasResizeObserver;

const pageNames = ["Home","About","Collection"];
const initialPages = () => pageNames.map(id => ({id,name:id,template:id}));
function pageInfo(project,id) {
  return project.pages.find(page => page.id === id);
}
function validPages(pages) {
  return Array.isArray(pages) && pages.length > 0 && pages.every(page =>
    page && (pageNames.includes(page.id) || /^page-[a-zA-Z0-9-]+$/.test(page.id)) &&
    typeof page.name === "string" && page.name.trim() && pageNames.includes(page.template)
  ) && new Set(pages.map(page => page.id)).size === pages.length;
}

function appear(node) {
  if(node && !reducedMotion.matches)node.animate([{opacity:.65,transform:"translateY(4px)"},{opacity:1,transform:"none"}],{duration:180,easing:"ease-out"});
}

function toast(message) {
  const node = document.getElementById("toast");

  clearTimeout(toastTimer);
  node.textContent = message;
  node.hidden = false;

  appear(node);

  toastTimer = setTimeout(() => {
    node.hidden = true;
  },4500);
}

function animateEntry() {
  if (reducedMotion.matches) return;

  app.querySelectorAll(".enter").forEach(appear);

  observer?.disconnect();

  observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      if (entry.target.closest(".marketing-content") &&
          entry.target.matches(".workflow-item, .principle, .final-cta, .decision-diagram")) {
        entry.target.classList.add("motion-arrived");
        observer.unobserve(entry.target);
        return;
      }

      appear(entry.target);
      observer.unobserve(entry.target);
    });
  },{threshold:.12});

  app.querySelectorAll(".reveal")
    .forEach(node => observer.observe(node));


}

function route() {
  const hash = location.hash.slice(1) || "/";
  return hash.startsWith("/") ? hash : "/";
}

function go(destination, replace = false) {
  if (replace) {
    location.replace("#"+destination);
  } else if (route() === destination) {
    render();
  } else {
    location.hash = destination;
  }
}

function authenticated() {
  return Boolean(
    state.session &&
    typeof state.session.email === "string" &&
    state.session.expires > Date.now()
  );
}

function isProtected(path) {
  return [
    "/projects",
    "/new",
    "/settings"
  ].includes(path) || path.startsWith("/p/");
}

function safeDestination(path) {
  if (
    ["/projects","/new","/settings"].includes(path) ||
    /^\/p\/[a-zA-Z0-9-]+$/.test(path)
  ) return path;

  return "/projects";
}

function projectKey() {
  return "quil-demo-projects:" + state.session?.email;
}

let loadedKey = null;
let loadedRecord = null;
let pendingLocal = false;
let changedStorage = false;
const recoveryByAccount = new Map();

function recordValue(value){
  return value!==null&&typeof value==="object"&&!Array.isArray(value);
}
function validPageEdits(edits){
  if(!recordValue(edits))return false;
  const hasId=item=>recordValue(item)&&typeof item.id==="string"&&item.id.length>0;
  const list=(value,valid)=>value==null||(Array.isArray(value)&&value.every(valid));
  return list(edits.extraAssets,hasId)&&list(edits.extraShapes,hasId)&&
    list(edits.groups,group=>Array.isArray(group)&&group.every(id=>typeof id==="string"))&&
    (edits.objects==null||(recordValue(edits.objects)&&Object.values(edits.objects).every(recordValue)));
}
function decodeProjects(raw){
  const rows=raw===null?defaultProjects():JSON.parse(raw);
  if(!Array.isArray(rows)||rows.some(p=>!p||typeof p.id!=="string"||typeof p.name!=="string"||typeof p.title!=="string")||
     new Set(rows.map(p=>p.id)).size!==rows.length)throw Error("Invalid project collection");
  for(const p of rows){
    if(!Object.hasOwn(p,"pages"))p.pages=initialPages();
    if(!validPages(p.pages)||(p.rules!=null&&(!Array.isArray(p.rules)||!p.rules.every(recordValue))))throw Error("Invalid project data");
    if(p.canvasEdits!=null&&(!recordValue(p.canvasEdits)||!Object.values(p.canvasEdits).every(validPageEdits)))throw Error("Invalid canvas data");
    if(p.revision==null)p.revision=0;
  }
  return rows;
}
function loadProjects() {
  const key = projectKey();
  const recovery = recoveryByAccount.get(key);
  if (recovery) {
    state.projects = recovery.projects;
    loadedRecord = recovery.record;
    loadedKey = key;
    pendingLocal = true;
    state.dashboardStatus = "ready";
    recoveryByAccount.delete(key);
    return;
  }
  if (loadedKey === key && pendingLocal) {
    state.dashboardStatus = "ready";
    return;
  }
  try {
    const raw = sessionStorage.getItem(key);
    state.projects = decodeProjects(raw);
    changedStorage=false;
    loadedKey = key;
    loadedRecord = raw;
    state.dashboardStatus = "ready";
  } catch {
    loadedKey = null;
    state.projects = [];
    state.dashboardStatus = "error";
  }
}

function saveProjects() {
  if (!authenticated() || loadedKey !== projectKey()) return false;
  try {
    changedStorage=sessionStorage.getItem(loadedKey)!==loadedRecord;
    if(changedStorage)return false;
    const next = JSON.stringify(state.projects);
    sessionStorage.setItem(loadedKey,next);
    loadedRecord = next;
    pendingLocal = false;
    return true;
  } catch {
    return false;
  }
}

function currentProject() {
  return state.projects.find(p => p.id === state.currentId);
}

function keepRecoveredCopies(){
  if(!ensureSession()||loadedKey!==projectKey()||!pendingLocal||!changedStorage)return;
  try{
    const latestRaw=sessionStorage.getItem(loadedKey);
    const latest=decodeProjects(latestRaw),base=decodeProjects(loadedRecord);
    const names=new Set(latest.map(p=>intakeNameKey(p.name)));
    let destination="/projects";
    for(const project of state.projects){
      if(JSON.stringify(project)===JSON.stringify(base.find(p=>p.id===project.id)))continue;
      const stem=project.name.slice(0,52)+" (recovered)";
      let name=stem,index=2;
      while(names.has(intakeNameKey(name)))name=stem+" "+index++;
      const copy={...project,id:crypto.randomUUID(),name};
      latest.unshift(copy);names.add(intakeNameKey(name));
      if(project.id===state.currentId)destination="/p/"+copy.id;
    }
    const next=JSON.stringify(latest);
    if(sessionStorage.getItem(loadedKey)!==latestRaw)throw Error("Storage changed");
    sessionStorage.setItem(loadedKey,next);
    state.projects=latest;loadedRecord=next;changedStorage=false;pendingLocal=false;
    go(destination);toast("Recovered edits saved alongside the existing projects.");
  }catch{toast("Could not save a recovered copy. Keep this tab open and retry after checking browser storage.");}
}

function ensureSession() {
  if (authenticated()) return true;

  expireSession();
  return false;
}

/* =========================================================
   MARKETING COMPONENTS
   ========================================================= */

function marketingNav() {
  return `
    <header class="marketing-nav">
      <div class="nav-inner">
        ${logo()}

        <nav class="nav-links" aria-label="Main navigation">
          <a href="#product" data-scroll="product">Product</a>
          <a href="#workflow" data-scroll="workflow">How it works</a>
          <a href="#decisions" data-scroll="decisions">Design decisions</a>
        </nav>

        <div class="nav-actions">
          <a class="btn btn-ghost" href="#/sign-in">Sign in</a>
          <a class="btn btn-primary" href="#/sign-up">
            Start designing ${icon("arrow-up-right")}
          </a>
        </div>
      </div>
    </header>
  `;
}

const originalPhotos = {
  forma:
    "https://htmlhost.co/photo/landscape/minimal-concrete-architecture-soft-daylight",
  atlas:
    "https://htmlhost.co/photo/landscape/coastal-road-mountains-overlooking-sea",
  objects:
    "https://htmlhost.co/photo/landscape/ceramic-vases-warm-modern-interior",
  collection:
    "https://htmlhost.co/photo/landscape/quiet-interior-stone-wood-linen",
  about:
    "https://htmlhost.co/photo/landscape/modernist-building-geometric-facade"
};


const photo=Object.fromEntries(Object.keys(originalPhotos).map(key=>[key,"assets/images/"+key+".webp"]));
function sampleSource(src){
  const legacy=Object.keys(originalPhotos).find(key=>originalPhotos[key]===src);
  return legacy?photo[legacy]:src;
}

/* Direct manipulation model: optional page overrides, compatible with existing projects. */
function canvasPageData(project,name) {
  const i=pageNames.indexOf(pageInfo(project,name).template),custom=project.canvasEdits?.[name]||{};
  const image=custom.image||{};
  return {
    brand:custom.brand??(project.name.split(" ")[0]+"."),
    nav:custom.nav??"Studio   Work",
    heading:name==="Home"?project.title:custom.heading??(i===0?project.title:i===1?"A considered approach.":"Spaces with meaning."),
    body:custom.body??["Thoughtful design for the way we live.","Materials, people and the spaces between.","A collection of our selected work."][i],
    cta:custom.cta??["Explore our work","Our philosophy","View collection"][i],
    item1:custom.item1??"01 — Residential",item2:custom.item2??"02 — Interiors",
    image:{src:sampleSource(image.src)??(i===0?(photo[project.theme||"forma"]||photo.forma):i===1?photo.about:photo.collection),
      alt:image.alt??["Architectural concept","Geometric architecture","Considered interior materials"][i],
      fit:image.fit==="contain"?"contain":"cover",position:["top","center","bottom","left","right"].includes(image.position)?image.position:"center",deleted:image.deleted===true}
  };
}
function canvasPatch(project,page,key,value) {
  if(!pageInfo(project,page))return null;
  if(key==="heading"&&page==="Home")return {title:value};
  const previous=project.canvasEdits||{};
  return {canvasEdits:{...previous,[page]:{...previous[page],[key]:value}}};
}

/* Selectable objects: page-scoped prototype model. */
const objectNames={brand:"Brand",nav:"Navigation",heading:"Headline",body:"Description",cta:"Button text","cta-shape":"Button shape",image:"Image",item1:"Collection label 1",item2:"Collection label 2"};
const textKeys=["brand","nav","heading","body","cta","item1","item2"];
let selectedObjects=new Set(),multiObjects=false,objectGesture=null,objectToolsKey="";
function objectPage(p){return p?.canvasEdits?.[state.selectedPage]||{}}
function objectProps(p,id){return objectPage(p).objects?.[id]||{}}
function objectTransform(v={}){
 const n=(x,d,min,max)=>Number.isFinite(x)?Math.max(min,Math.min(max,x)):d;
 return {x:n(v.x,0,-5000,5000),y:n(v.y,0,-5000,5000),sx:n(v.sx,1,.12,8),sy:n(v.sy,1,.12,8)};
}
// The rotated box can start to the left or above its CSS transform origin.
function cornerOffset(width,height,angle){
 const radians=(angle||0)*Math.PI/180,sin=Math.sin(radians),cos=Math.cos(radians);
 return {x:Math.min(0,width*cos)+Math.min(0,-height*sin),y:Math.min(0,width*sin)+Math.min(0,height*cos)};
}
function objectCSS(v={}){
 const t=objectTransform(v),angle=Number.isFinite(v.angle)?v.angle:0;
 const css=["transform:translate("+t.x+"px,"+t.y+"px) scale("+t.sx+","+t.sy+") rotate("+angle+"deg)"];
 if(v.hidden||v.removed)css.push("visibility:hidden","pointer-events:none");
 if(v.locked)css.push("pointer-events:none");
 if(Number.isFinite(v.layer))css.push("z-index:"+Math.trunc(v.layer));
 if(Number.isFinite(v.fontSize))css.push("font-size:"+v.fontSize+"px");
 if(Number.isFinite(v.spacing))css.push("letter-spacing:"+v.spacing+"px");
 if(Number.isFinite(v.strokeWidth))css.push("border:"+v.strokeWidth+"px solid "+(/^#[0-9a-f]{6}$/i.test(v.stroke)?v.stroke:"#172019"));
 if(/^#[0-9a-f]{6}$/i.test(v.color||""))css.push("color:"+v.color);
 if(/^#[0-9a-f]{6}$/i.test(v.fill||""))css.push("background-color:"+v.fill);
 if(["Georgia, serif","Arial, sans-serif","monospace"].includes(v.font))css.push("font-family:"+v.font);
 if(["400","700"].includes(v.weight))css.push("font-weight:"+v.weight);
 if(["normal","italic"].includes(v.italic))css.push("font-style:"+v.italic);
 if(["none","underline"].includes(v.decoration))css.push("text-decoration:"+v.decoration);
 if(["left","center","right"].includes(v.align))css.push("text-align:"+v.align);
 if(Number.isFinite(v.opacity))css.push("opacity:"+Math.max(.1,Math.min(1,v.opacity)));
 if(Number.isFinite(v.radius))css.push("border-radius:"+Math.max(0,Math.min(100,v.radius))+"px");
 if(v.effect==="shadow")css.push("filter:drop-shadow(2px 4px 4px #0005)");
 if(v.effect==="none")css.push("filter:none");
 return css.join(";");
}
function objectAttrs(p,id,type,page=state.selectedPage,preview=false){
 const v=p.canvasEdits?.[page]?.objects?.[id]||{};
 const style=' style="'+escapeHTML(objectCSS(v))+'"';
 if(preview)return style;
 const label=escapeHTML(objectLabel(p,id));
 return ' data-object-id="'+escapeHTML(id)+'" data-object-type="'+type+'" tabindex="'+(v.locked?-1:0)+'" role="button" aria-pressed="false" '+(type==="text"?'title="Select '+label+'"':'aria-label="Select '+label+'"')+style;
}
function groupMembers(groups,id,individual=false){return individual?[id]:(groups.find(g=>Array.isArray(g)&&g.includes(id))||[id]);}
function changeGroups(groups,ids,ungroup=false){
 const selected=new Set(ids),hits=groups.filter(g=>g.some(id=>selected.has(id))),rest=groups.filter(g=>!g.some(id=>selected.has(id)));
 const members=[...new Set([...ids,...hits.flat()])];
 return ungroup||members.length<2?rest:[...rest,members];
}
function objectNodes(){
 const p=currentProject();
 return Array.from(document.querySelectorAll("#editor-canvas [data-object-id]")).filter(n=>{
   const v=objectProps(p,n.dataset.objectId);
   return !v.hidden&&!v.removed&&!v.locked;
 });
}
function selectedNodes(){return selectedObjects.size?objectNodes().filter(n=>selectedObjects.has(n.dataset.objectId)):[];}
function unionBounds(rs){
 if(!rs.length)return null;
 const left=Math.min(...rs.map(r=>r.left)),top=Math.min(...rs.map(r=>r.top)),right=Math.max(...rs.map(r=>r.right)),bottom=Math.max(...rs.map(r=>r.bottom));
 return {left,top,right,bottom,width:right-left,height:bottom-top};
}
function resizeObject(t,r,b,h,dx,dy,z,uniform=false){
 let l=b.left,top=b.top,right=b.right,bottom=b.bottom;
 if(h.includes("w"))l=Math.min(right-8,l+dx);
 if(h.includes("e"))right=Math.max(l+8,right+dx);
 if(h.includes("n"))top=Math.min(bottom-8,top+dy);
 if(h.includes("s"))bottom=Math.max(top+8,bottom+dy);
 let sx=(right-l)/Math.max(1,b.width),sy=(bottom-top)/Math.max(1,b.height);
 if(uniform&&h.length===2){sx=sy=Math.max(.05,Math.abs(sx-1)>Math.abs(sy-1)?sx:sy);if(h.includes("w"))l=b.right-b.width*sx;if(h.includes("n"))top=b.bottom-b.height*sy;}
 return objectTransform({...t,x:t.x+(l+(r.left-b.left)*sx-r.left)/z,y:t.y+(top+(r.top-b.top)*sy-r.top)/z,sx:t.sx*sx,sy:t.sy*sy});
}
function patchObjects(p,updates){return canvasPatch(p,state.selectedPage,"objects",{...(objectPage(p).objects||{}),...updates});}
function clearObjectSelection(reset=false){
 selectedObjects.clear();if(reset)multiObjects=false;objectToolsKey="";selectedCanvasImage=null;syncObjects();
}
function chooseObject(id,toggle=false,individual=false){
 const p=currentProject();if(!p||!ensureSession()||state.selectedTool==="hand")return;
 const valid=new Set(objectNodes().map(n=>n.dataset.objectId));if(!valid.has(id))return;
 const ids=groupMembers(objectPage(p).groups||[],id,individual).filter(k=>valid.has(k));
 if(toggle){const remove=ids.every(k=>selectedObjects.has(k));ids.forEach(k=>remove?selectedObjects.delete(k):selectedObjects.add(k));}
 else selectedObjects=new Set(ids);
 syncObjects();
}
function objectLayers(p){
 const d=canvasPageData(p,state.selectedPage);
 const ids=["brand","nav","heading","body","cta-shape","cta",...(d.image.deleted?[]:["image"]),...(pageInfo(p,state.selectedPage).template==="Collection"?["item1","item2"]:[]),...(objectPage(p).extraShapes||[]).map(x=>x.id),...(objectPage(p).extraAssets||[]).map(x=>x.id)];
 return ids.filter(id=>!objectProps(p,id).removed).sort((a,b)=>layerLevel(p,b)-layerLevel(p,a)).map(id=>{
   const v=objectProps(p,id),label=escapeHTML(objectLabel(p,id)),value=escapeHTML(id);
   const control=(key,on,off)=>`<button class="layer-state" data-action="layer-state" data-value="${value}" data-key="${key}" aria-label="${v[key]?on:off} ${label}" title="${v[key]?on:off} ${label}">${v[key]?on:off}</button>`;
   return `<div class="layer-row"><button class="layer" data-action="object-layer" data-value="${value}" aria-pressed="false" ${v.locked||v.hidden?"disabled":""}>${label}</button>${control("locked","Unlock","Lock")}${control("hidden","Show","Hide")}</div>`;
 }).join("");
}
function layerLevel(p,id){
 const v=objectProps(p,id);
 return v.layer??(id.startsWith("asset-")?4:id.startsWith("shape-")?3:id==="cta"?1:0);
}
function refreshObjectLayers(){const el=document.getElementById("object-layers"),p=currentProject();if(el&&p){el.innerHTML=objectLayers(p);}}
function objectOverlay(){
 return '<div id="object-selection-box" class="object-selection-box" hidden aria-hidden="true">'+["nw","n","ne","e","se","s","sw","w"].map(h=>'<span class="object-resize-handle handle-'+h+'" data-object-resize="'+h+'"></span>').join("")+'</div><div id="object-marquee" class="object-marquee" hidden aria-hidden="true"></div><div id="object-tools" class="object-tools" role="group" aria-label="Selected object tools" hidden></div>';
}
function cssColor(v,fallback){
 if(/^#[0-9a-f]{6}$/i.test(v||""))return v;
 const m=String(v||"").match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
 return m?"#"+m.slice(1,4).map(x=>Number(x).toString(16).padStart(2,"0")).join(""):fallback;
}
function selectionGeometry(nodes){
 const bounds=unionBounds(nodes.map(node=>node.getBoundingClientRect()));
 const board=document.querySelector("#editor-canvas .frame-document").getBoundingClientRect(),zoom=state.zoom/100;
 return {posX:(bounds.left-board.left)/zoom,posY:(bounds.top-board.top)/zoom,width:bounds.width/zoom,height:bounds.height/zoom};
}
function refreshGeometryFields(){
 const format=document.querySelector(".object-format[open]"),nodes=selectedNodes();
 if(!format||!nodes.length)return;
 for(const [key,value] of Object.entries(selectionGeometry(nodes))){
   format.querySelector('[data-object-property="'+key+'"]').value=Number(value.toFixed(2));
 }
}
function objectToolbar(nodes,p){
 const one=nodes.length===1,n=nodes[0],type=n?.dataset.objectType,id=n?.dataset.objectId,v=one?objectProps(p,id):{},c=one?getComputedStyle(n):null;
 const allText=nodes.every(n=>n.dataset.objectType==="text"),allShape=nodes.every(n=>n.dataset.objectType==="shape");
 const grouped=(objectPage(p).groups||[]).some(g=>g.some(k=>selectedObjects.has(k)));
 const button=(action,label,glyph)=>'<button class="object-tool" data-action="'+action+'">'+icon(glyph)+" "+label+"</button>";
 const select=(key,label,choices,value)=>'<label>'+label+'<select data-object-property="'+key+'">'+choices.map(([k,l])=>'<option value="'+escapeHTML(k)+'" '+(value===k?"selected":"")+'>'+l+'</option>').join("")+'</select></label>';
 const color=allText?"color":allShape?"fill":null;
 const number=(key,label,current,min,max,step=1)=>`<label>${label}<input type="number" data-object-property="${key}" value="${Number(current.toFixed(2))}" min="${min}" max="${max}" step="${step}"></label>`;
 let props=color?'<label>'+(allText?"Text colour":"Fill")+'<input type="color" data-object-property="'+color+'" value="'+cssColor(v[color]||(c&&(allText?c.color:c.backgroundColor)),allText?"#172019":"#45654f")+'"></label>':"";
 if(allText){
  props+=select("font","Font",[["Georgia, serif","Georgia"],["Arial, sans-serif","Arial"],["monospace","Monospace"]],v.font||(c?.fontFamily.includes("Georgia")?"Georgia, serif":"Arial, sans-serif"));
  props+=select("weight","Weight",[["400","Regular"],["700","Bold"]],v.weight||((Number(c?.fontWeight)||400)>=600?"700":"400"));
  props+=select("italic","Style",[["normal","Normal"],["italic","Italic"]],v.italic||"normal");
  props+=select("decoration","Decoration",[["none","None"],["underline","Underline"]],v.decoration||"none");
  props+=select("align","Alignment",[["left","Left"],["center","Centre"],["right","Right"]],v.align||"left");
  props+=number("fontSize","Font size",parseFloat(c?.fontSize)||16,6,196);
  props+=number("spacing","Letter spacing",parseFloat(c?.letterSpacing)||0,-8,32,.1);
 }
 if(allShape){
   props+=number("strokeWidth","Stroke width",v.strokeWidth||0,0,20);
   props+='<label>Stroke colour<input type="color" data-object-property="stroke" value="'+cssColor(v.stroke,"#172019")+'"></label>';
 }
 if(allShape)props+='<label>Corner radius<input type="number" min="0" max="100" data-object-property="radius" value="'+(v.radius??4)+'"></label>';
 props+='<label>Opacity<input type="range" min="10" max="100" step="5" data-object-property="opacity" value="'+Math.round((v.opacity??1)*100)+'"></label>';
 props+=select("effect","Effect",[["none","None"],["shadow","Soft shadow"]],v.effect||"none");
 const geometry=selectionGeometry(nodes);
 props+=number("posX","X",geometry.posX,-5000,5000)+number("posY","Y",geometry.posY,-5000,5000);
 props+=number("width","Width",geometry.width,4,5000)+number("height","Height",geometry.height,4,5000);
 if(one)props+=number("angle","Rotation (°)",v.angle||0,-360,360);
 props+='<label>Snap to 8 px grid<input type="checkbox" data-object-snap '+(state.snapObjects?"checked":"")+'></label>';
 const editButton=(value,label)=>`<button class="object-tool" data-action="object-command" data-value="${value}">${label}</button>`;
 props+='<div class="object-actions">'+[["duplicate","Duplicate"],["front","Bring to front"],["back","Send to back"],["locked","Lock"],["hidden","Hide"],["remove","Delete"]].map(([value,label])=>editButton(value,label)).join("")+'</div>';
 if(nodes.length>1)props+='<div class="object-actions">'+[["align-left","Align left"],["align-top","Align top"],["align-right","Align right"],["align-bottom","Align bottom"],...(nodes.length>2?[["space-x","Space horizontally"],["space-y","Space vertically"]]:[])].map(([value,label])=>editButton(value,label)).join("")+'</div>';
 return '<div class="object-toolbar-row"><span class="object-count" aria-live="polite">'+(one?escapeHTML(objectLabel(p,id)):nodes.length+" objects")+'</span>'+
 (one&&type==="text"?button("object-edit-text","Edit text","type"):"")+
 (one&&type==="image"?button("canvas-image-replace","Replace","image")+button("canvas-image-edit","Edit","sliders-horizontal")+button("canvas-image-delete","Delete","trash-2"):"")+
 (nodes.length>1?button("object-group","Group","group"):"")+(grouped?button("object-ungroup","Ungroup","ungroup"):"")+
 '<details class="object-format"><summary>'+icon("sliders-horizontal")+' Format</summary><div class="object-properties">'+props+'</div></details>'+
 '<button class="object-tool" data-action="object-multi" aria-pressed="'+multiObjects+'" title="Add or remove objects from selection">'+icon("layers")+' Multi</button><button class="object-tool" data-action="object-deselect" aria-label="Deselect objects">'+icon("x")+'</button></div>';
}
function positionObjects(){
 const nodes=selectedNodes(),box=document.getElementById("object-selection-box"),tools=document.getElementById("object-tools"),canvas=document.getElementById("editor-canvas");
 if(!box||!tools||!canvas)return;
 const b=unionBounds(nodes.map(n=>n.getBoundingClientRect())),c=canvas.getBoundingClientRect(),r=box.parentElement.getBoundingClientRect();
 const visible=!!b&&b.right>c.left&&b.left<c.right&&b.bottom>c.top&&b.top<c.bottom;
 box.hidden=!visible||!!activeCanvasEdit;tools.hidden=!visible||!!activeCanvasEdit||!!objectGesture?.moved;
 if(!visible)return;
 Object.assign(box.style,{left:b.left-r.left+"px",top:b.top-r.top+"px",width:b.width+"px",height:b.height+"px"});
 if(!tools.hidden){const w=tools.offsetWidth,h=tools.querySelector(".object-toolbar-row")?.offsetHeight||tools.offsetHeight;
  tools.style.left=Math.max(8,Math.min(r.width-w-8,(b.left+b.right-w)/2-r.left))+"px";
  tools.style.top=Math.max(8,Math.min(r.height-h-8,b.top-r.top-h-12))+"px";
 }
}
function syncObjects(){
 const p=currentProject(),nodes=selectedNodes(),tools=document.getElementById("object-tools");
 objectNodes().forEach(n=>{const on=selectedObjects.has(n.dataset.objectId);n.classList.toggle("object-selected",on);n.setAttribute("aria-pressed",String(on));});
 document.querySelectorAll('[data-action="object-layer"]').forEach(n=>{const on=selectedObjects.has(n.dataset.value);n.classList.toggle("selected",on);n.setAttribute("aria-pressed",String(on));});
 document.querySelectorAll('[data-action="object-multi"]').forEach(n=>n.setAttribute("aria-pressed",String(multiObjects)));
 selectedCanvasImage=nodes.length===1&&nodes[0].dataset.objectType==="image"?nodes[0]:null;
 const key=nodes.map(n=>n.dataset.objectId).join("|");
 if(tools&&p&&key!==objectToolsKey){objectToolsKey=key;tools.innerHTML=nodes.length?objectToolbar(nodes,p):"";}
 positionObjects();
}
function groupAction(ungroup=false){
 const p=currentProject();if(!p||!ensureSession()||(!ungroup&&selectedObjects.size<2))return;
 const groups=objectPage(p).groups||[],next=changeGroups(groups,[...selectedObjects],ungroup);
 if(JSON.stringify(groups)===JSON.stringify(next))return;
 mutateProject(canvasPatch(p,state.selectedPage,"groups",next),false);
 if(!ungroup){const valid=new Set(objectNodes().map(n=>n.dataset.objectId));selectedObjects=new Set([...(next.find(g=>g.some(id=>selectedObjects.has(id)))||selectedObjects)].filter(id=>valid.has(id)));}
 objectToolsKey="";syncObjects();toast(ungroup?"Objects ungrouped.":"Objects grouped.");
}
function setObjectProperty(key,value){
 const p=currentProject(),nodes=selectedNodes();if(!p||!nodes.length||!ensureSession())return;
 if(["posX","posY","width","height"].includes(key)){transformSelection(key,Number(value));return;}
 if(!["color","fill","font","weight","italic","decoration","align","opacity","radius","effect","stroke","strokeWidth","angle","fontSize","spacing"].includes(key))return;
 const limits={angle:[-360,360],fontSize:[6,196],spacing:[-8,32],strokeWidth:[0,20]};
 if(limits[key])value=Math.min(limits[key][1],Math.max(limits[key][0],Number(value)||0));
 if(key==="opacity")value=Number(value)/100;
 if(key==="radius")value=Math.max(0,Math.min(100,Number(value)||0));
 const updates={};
 nodes.forEach(n=>{
  const id=n.dataset.objectId,type=n.dataset.objectType;
  if((["color","font","weight","italic","decoration","align"].includes(key)&&type!=="text")||(["fill","radius"].includes(key)&&type!=="shape"))return;
  updates[id]={...objectProps(p,id),[key]:value};
  if(key==="stroke"&&!updates[id].strokeWidth)updates[id].strokeWidth=1;
  n.style.cssText=objectCSS(updates[id]);
 });
 if(Object.keys(updates).length){mutateProject(patchObjects(p,updates),false);positionObjects();}
}
function insertShape(kind){
 const p=currentProject();if(!p||!ensureSession()||!["rectangle","ellipse"].includes(kind))return;
 commitCanvasText();const shapes=objectPage(p).extraShapes||[],id="shape-"+(window.crypto?.randomUUID?.()||Date.now()+"-"+shapes.length);
 mutateProject(canvasPatch(p,state.selectedPage,"extraShapes",[...shapes,{id,kind}]));
 chooseObject(id,false,true);
}

function transformSelection(command,value) {
 const project=currentProject(),nodes=selectedNodes(),zoom=state.zoom/100;
 if(!nodes.length||!project||!ensureSession())return;
 const items=nodes.map(node=>({node,id:node.dataset.objectId,rect:node.getBoundingClientRect()}));
 const bounds=unionBounds(items.map(item=>item.rect));
 const board=document.querySelector("#editor-canvas .frame-document").getBoundingClientRect();
 const horizontal=command==="space-x",axis=horizontal?"left":"top",size=horizontal?"width":"height";
 let cursor=bounds[axis],gap=0;
 if(command.startsWith("space-")){
   if(items.length<3)return;
   items.sort((a,b)=>a.rect[axis]-b.rect[axis]);
   const available=bounds[size]-items.reduce((sum,item)=>sum+item.rect[size],0);
   // Overlap is allowed, but a narrow item must never move past its next neighbour.
   gap=Math.max(available/(items.length-1),1-Math.min(...items.map(item=>item.rect[size])));
 }
 const updates={};
 for(const {id,node,rect} of items){
   const previous=objectProps(project,id),next={...previous,...objectTransform(previous)};
   let dx=0,dy=0;
   switch(command){
    case "posX": dx=board.left+value*zoom-bounds.left;break;
    case "posY": dy=board.top+value*zoom-bounds.top;break;
    case "width":
    case "height": {
      if(!Number.isFinite(value)||value<=0)return;
      const ratio=value*zoom/bounds[command];
      if(command==="width")next.sx*=ratio;else next.sy*=ratio;
      Object.assign(next,objectTransform(next));
      node.style.cssText=objectCSS(next);
      const changed=node.getBoundingClientRect();
      if(command==="width")dx=bounds.left+(rect.left-bounds.left)*ratio-changed.left;
      else dy=bounds.top+(rect.top-bounds.top)*ratio-changed.top;
      break;
    }
    case "align-left": dx=bounds.left-rect.left;break;
    case "align-right": dx=bounds.right-rect.right;break;
    case "align-top": dy=bounds.top-rect.top;break;
    case "align-bottom": dy=bounds.bottom-rect.bottom;break;
    case "space-x": dx=cursor-rect.left;cursor+=rect.width+gap;break;
    case "space-y": dy=cursor-rect.top;cursor+=rect.height+gap;break;
    default:return;
   }
   next.x+=dx/zoom;next.y+=dy/zoom;
   updates[id]=next;node.style.cssText=objectCSS(next);
 }
 mutateProject(patchObjects(project,updates),false);
 positionObjects();
}

function duplicateSelection(project,nodes) {
 const page=objectPage(project),assets=[...(page.extraAssets||[])],objects={...page.objects},copies=new Map();
 const board=document.querySelector("#editor-canvas .frame-document").getBoundingClientRect(),zoom=state.zoom/100;
 for(const node of nodes){
   const source=node.dataset.objectId,kind=node.dataset.objectType,id="asset-"+crypto.randomUUID();
   const props=objectProps(project,source),style=getComputedStyle(node),rect=node.getBoundingClientRect();
   const existing=extraAsset(project,source);
   const asset=existing?structuredClone(existing):{kind,label:objectLabel(project,source),width:node.offsetWidth,height:node.offsetHeight};
   if(!existing && kind==="image")Object.assign(asset,assetImage(project,state.selectedPage,source));
   if(kind==="text")asset.text=node.textContent;
   const copyStyle={...props};
   if(!existing){
     if(kind==="text")Object.assign(copyStyle,{fontSize:parseFloat(style.fontSize),color:cssColor(style.color,"#172019"),spacing:parseFloat(style.letterSpacing)||0,font:style.fontFamily.includes("Georgia")?"Georgia, serif":"Arial, sans-serif",weight:parseInt(style.fontWeight)>=600?"700":"400"});
     if(kind==="shape")Object.assign(copyStyle,{fill:cssColor(style.backgroundColor,"#45654f"),radius:parseFloat(style.borderRadius)||0});
     const corner=cornerOffset(node.offsetWidth,node.offsetHeight,props.angle);
     asset.x=(rect.left-board.left)/zoom-corner.x*(props.sx||1);
     asset.y=(rect.top-board.top)/zoom-corner.y*(props.sy||1);
     copyStyle.x=0;copyStyle.y=0;
   }
   copyStyle.x=(copyStyle.x||0)+12;copyStyle.y=(copyStyle.y||0)+12;
   assets.push({...asset,id});objects[id]=copyStyle;copies.set(source,id);
 }
 const groups=page.groups||[];
 const copiedGroups=groups.filter(group=>group.every(id=>copies.has(id))).map(group=>group.map(id=>copies.get(id)));
 const edits={...page,extraAssets:assets,objects,groups:[...groups,...copiedGroups]};
 mutateProject({canvasEdits:{...project.canvasEdits,[state.selectedPage]:edits}});
 selectedObjects=new Set(copies.values());syncObjects();
}

function objectCommand(command) {
 const project=currentProject(),nodes=selectedNodes();
 if(!project||!nodes.length||!ensureSession())return;
 if(command==="duplicate"){duplicateSelection(project,nodes);return;}
 if(command.startsWith("align-")||command.startsWith("space-")){transformSelection(command);return;}
 const all=Array.from(document.querySelectorAll("#editor-canvas [data-object-id]"),node=>node.dataset.objectId);
 const updates={},levels=all.map(id=>layerLevel(project,id));
 const front=command==="front",order=front||command==="back";
 const ordered=nodes.slice().sort((a,b)=>layerLevel(project,a.dataset.objectId)-layerLevel(project,b.dataset.objectId));
 ordered.forEach(({dataset:{objectId:id}},index)=>{
   const v={...objectProps(project,id)};
   if(order)v.layer=(front?Math.max(...levels)+1:Math.min(...levels)-nodes.length)+index;
   else if(command==="remove")v.removed=true;
   else if(command==="locked"||command==="hidden")v[command]=true;
   updates[id]=v;
 });
 const changes=patchObjects(project,updates);
 if(command==="remove"){
   const page=changes.canvasEdits[state.selectedPage];
   page.groups=(page.groups||[]).map(group=>group.filter(id=>!updates[id])).filter(group=>group.length>1);
 }
 const ids=[...selectedObjects];
 mutateProject(changes);
 if(order){selectedObjects=new Set(ids);syncObjects();}
}
function nudgeObjects(dx,dy){
 const p=currentProject(),nodes=selectedNodes();if(!p||!nodes.length||!ensureSession())return;
 const updates={};nodes.forEach(n=>{const id=n.dataset.objectId,v=objectProps(p,id),t=objectTransform(v);updates[id]={...v,...objectTransform({...t,x:t.x+dx,y:t.y+dy})};n.style.cssText=objectCSS(updates[id]);});
 mutateProject(patchObjects(p,updates),false);positionObjects();
}
function startObjectGesture(e,kind,handle){
 const p=currentProject(),shell=document.querySelector(".single-canvas-shell");if(!p||!shell||!ensureSession())return;
 const items=selectedNodes().map(node=>{
   const id=node.dataset.objectId,style=objectProps(p,id);
   return {node,id,style,rect:node.getBoundingClientRect(),t:objectTransform(style),corner:cornerOffset(node.offsetWidth,node.offsetHeight,style.angle)};
 });
 const canvas=document.getElementById("editor-canvas");
 objectGesture={kind,handle,id:e.pointerId,x:e.clientX,y:e.clientY,projectId:p.id,page:state.selectedPage,zoom:state.zoom/100,moved:false,shell,canvas,scrollX:canvas?.scrollLeft||0,scrollY:canvas?.scrollTop||0,items,bounds:unionBounds(items.map(i=>i.rect)),additive:e.shiftKey||multiObjects,initial:new Set(selectedObjects)};
}
function moveObjectGesture(e){
 const g=objectGesture;if(!g||g.id!==e.pointerId)return;
 const rawX=e.clientX-g.x,rawY=e.clientY-g.y;
 let dx=rawX+(g.kind==="marquee"?0:(g.canvas?.scrollLeft||0)-g.scrollX),dy=rawY+(g.kind==="marquee"?0:(g.canvas?.scrollTop||0)-g.scrollY);if(!g.moved&&Math.hypot(rawX,rawY)<4)return;
 if(state.snapObjects&&g.bounds&&g.kind!=="marquee"){
   const board=g.canvas.querySelector(".frame-document").getBoundingClientRect(),step=8*g.zoom;
   const edgeX=(g.handle?.includes("e")?g.bounds.right:g.bounds.left)-board.left;
   const edgeY=(g.handle?.includes("s")?g.bounds.bottom:g.bounds.top)-board.top;
   dx=Math.round((edgeX+dx)/step)*step-edgeX;
   dy=Math.round((edgeY+dy)/step)*step-edgeY;
 }
 g.moved=true;e.preventDefault();
 g.shell.classList.add("object-dragging");
 if(g.kind==="marquee"){
  const box=document.getElementById("object-marquee"),r=g.shell.getBoundingClientRect();
  if(box){box.hidden=false;Object.assign(box.style,{left:Math.min(g.x,e.clientX)-r.left+"px",top:Math.min(g.y,e.clientY)-r.top+"px",width:Math.abs(dx)+"px",height:Math.abs(dy)+"px"});}
  const p=currentProject(),groups=objectPage(p).groups||[],found=new Set(g.additive?g.initial:[]);
  objectNodes().forEach(n=>{const b=n.getBoundingClientRect();if(b.left>=Math.min(g.x,e.clientX)&&b.right<=Math.max(g.x,e.clientX)&&b.top>=Math.min(g.y,e.clientY)&&b.bottom<=Math.max(g.y,e.clientY))groupMembers(groups,n.dataset.objectId).forEach(id=>found.add(id));});
  const valid=new Set(objectNodes().map(n=>n.dataset.objectId));selectedObjects=new Set([...found].filter(id=>valid.has(id)));syncObjects();return;
 }
 if(!g.bounds)return;
 g.updates={};g.items.forEach(i=>{
  const t=g.kind==="resize"?resizeObject(i.t,i.rect,g.bounds,g.handle,dx,dy,g.zoom,e.shiftKey):objectTransform({...i.t,x:i.t.x+dx/g.zoom,y:i.t.y+dy/g.zoom});
  if(g.kind==="resize"){
    t.x-=i.corner.x*(t.sx-i.t.sx);
    t.y-=i.corner.y*(t.sy-i.t.sy);
  }
  g.updates[i.id]={...i.style,...t};i.node.style.cssText=objectCSS(g.updates[i.id]);
 });
 positionObjects();
}
function endObjectGesture(e,cancel=false){
 const g=objectGesture;if(!g||g.id!==e.pointerId)return false;
 objectGesture=null;g.shell.classList.remove("object-dragging");const marquee=document.getElementById("object-marquee");if(marquee)marquee.hidden=true;
 const p=currentProject();
 if(cancel){g.items.forEach(i=>i.node.style.cssText=objectCSS(i.style));if(g.kind==="marquee")selectedObjects=g.initial;}
 else if(g.moved&&g.updates&&authenticated()&&p?.id===g.projectId&&state.selectedPage===g.page)mutateProject(patchObjects(p,g.updates),false);
 syncObjects();return g.moved;
}


/* Asset catalogue adapter: replace this demo provider with the approved engine library later.
   Records are self-contained instances, not links to a live shared asset. */
function getDemoAssetCatalogue(){
 return [
  {id:"heading",kind:"text",label:"Heading",category:"Text",text:"Your next idea.",style:{weight:"700",font:"Georgia, serif"},width:240,height:50},
  {id:"paragraph",kind:"text",label:"Paragraph",category:"Text",text:"Add a description that tells your story.",style:{font:"Arial, sans-serif"},width:240,height:60},
  {id:"rectangle",kind:"shape",shape:"rectangle",label:"Rectangle",category:"Shapes",width:120,height:80,style:{fill:"#8BA7FF",radius:4}},
  {id:"ellipse",kind:"shape",shape:"ellipse",label:"Ellipse",category:"Shapes",width:96,height:96,style:{fill:"#536DAE"}},
  {id:"pill",kind:"shape",shape:"rectangle",label:"Pill",category:"Shapes",width:144,height:48,style:{fill:"#465C99",radius:48}},
  {id:"architecture",kind:"image",label:"Architecture",category:"Images",src:photo.forma,width:200,height:140},
  {id:"facade",kind:"image",label:"Facade",category:"Images",src:photo.about,width:200,height:140},
  {id:"interior",kind:"image",label:"Interior",category:"Images",src:photo.collection,width:200,height:140}
 ];
}
let assetPanelOpen=false,assetFilter="All",assetQuery="",assetDrag=null,assetClickBlockedUntil=0;
function extraAsset(p,id,page=state.selectedPage){return p?.canvasEdits?.[page]?.extraAssets?.find(a=>a.id===id)}
function objectLabel(p,id){return objectNames[id]||extraAsset(p,id)?.label||"Shape"}
function assetImage(p,page,id){
 if(id==="image")return canvasPageData(p,page).image;
 const a=extraAsset(p,id,page);
 return a?.kind==="image"?{src:sampleSource(a.src),alt:a.alt??a.label,fit:a.fit==="contain"?"contain":"cover",position:["center","top","bottom","left","right"].includes(a.position)?a.position:"center",deleted:false}:null;
}
function assetImagePatch(p,page,id,image){
 if(id==="image")return canvasPatch(p,page,"image",image);
 const assets=p.canvasEdits?.[page]?.extraAssets||[];
 if(!assets.some(a=>a.id===id&&a.kind==="image"))return null;
 return canvasPatch(p,page,"extraAssets",image.deleted?assets.filter(a=>a.id!==id):assets.map(a=>a.id===id?{...a,...image}:a));
}
function assetNumber(v,fallback,min,max){return Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;}
function assetMarkup(p,a,page=state.selectedPage,preview=false){
 const id=escapeHTML(a.id),x=assetNumber(a.x,30,0,5000),y=assetNumber(a.y,30,0,5000),w=assetNumber(a.width,120,24,640),h=assetNumber(a.height,80,24,800);
 // Geometry is on the wrapper, transformations on the independently selectable child.
 const attrs=objectAttrs(p,a.id,a.kind,page,preview);
 let item="";
 if(a.kind==="text")item='<div class="asset-object asset-text '+(a.catalogueId==="heading"?"asset-heading":"")+'"'+attrs+(preview?'':' data-edit-text="'+id+'"')+'>'+escapeHTML(p.canvasEdits?.[page]?.[a.id]??a.text??"New text")+"</div>";
 else if(a.kind==="shape")item='<div class="asset-object asset-shape '+(a.shape==="ellipse"?"asset-ellipse":"")+'"'+attrs+'></div>';
 else if(a.kind==="image"){
  const image=assetImage(p,page,a.id);
  item='<div class="asset-object asset-image" data-canvas-image'+attrs+'><img src="'+escapeHTML(image.src)+'" alt="'+escapeHTML(image.alt)+'" style="object-fit:'+image.fit+';object-position:'+image.position+'" draggable="false" loading="lazy"></div>';
 }
 return '<div class="asset-instance" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;min-height:'+h+'px;--asset-height:'+h+'px">'+item+"</div>";
}
function assetDropPosition(rect,zoom,x,y,width,height){
 const z=Math.max(.1,zoom),w=rect.width/z,h=rect.height/z;
 return {x:Math.max(0,Math.min(Math.max(0,w-width),(x-rect.left)/z-width/2)),y:Math.max(0,Math.min(Math.max(0,h-height),(y-rect.top)/z-height/2))};
}
function insertAsset(id,point=null){
 const p=currentProject(),board=document.querySelector("#editor-canvas .frame-document"),canvas=document.getElementById("editor-canvas");
 if(!p||!board||!canvas||!ensureSession())return;
 const a=getDemoAssetCatalogue().find(a=>a.id===id);if(!a)return;
 commitCanvasText();if(state.selectedTool==="hand")editorTool("pointer");
 const rect=board.getBoundingClientRect(),view=canvas.getBoundingClientRect();
 const center={x:(Math.max(rect.left,view.left)+Math.min(rect.right,view.right))/2,y:(Math.max(rect.top,view.top)+Math.min(rect.bottom,view.bottom))/2};
 const pos=assetDropPosition(rect,state.zoom/100,point?.x??center.x,point?.y??center.y,a.width,a.height);
 const assets=objectPage(p).extraAssets||[],instance={...a,...pos,catalogueId:a.id,id:"asset-"+(window.crypto?.randomUUID?.()||Date.now()+"-"+assets.length)};
 delete instance.style;
 const changes=canvasPatch(p,state.selectedPage,"extraAssets",[...assets,instance]);
 changes.canvasEdits[state.selectedPage].objects={...(objectPage(p).objects||{}),[instance.id]:{...(a.style||{})}};
 mutateProject(changes,false);
 const template=document.createElement("template");template.innerHTML=assetMarkup(p,instance);board.append(template.content);
 refreshObjectLayers();chooseObject(instance.id,false,true);
 // Keep the catalogue available while adding multiple assets; the canvas never remounts.
 const node=selectedNodes()[0];if(node)node.focus({preventScroll:true});
 updateCanvasZoom();
 toast(a.label+" added to "+pageInfo(p,state.selectedPage).name+".");
}
function filteredAssets(){
 const query=assetQuery.trim().toLowerCase();
 return getDemoAssetCatalogue().filter(a=>(assetFilter==="All"||a.category===assetFilter)&&[a.label,a.category,a.text||""].join(" ").toLowerCase().includes(query));
}
function assetCards(){
 return filteredAssets().map(a=>{
  const preview=a.kind==="image"?'<img src="'+escapeHTML(a.src)+'" alt="" loading="lazy" draggable="false">':a.kind==="text"?'<span class="asset-card-text '+(a.id==="heading"?"heading":"")+'">Aa</span>':'<span class="asset-card-shape '+(a.shape==="ellipse"?"ellipse":a.id==="pill"?"pill":"")+'" style="background:'+escapeHTML(a.style.fill)+'"></span>';
  return '<button class="asset-card" data-action="asset-add" data-value="'+escapeHTML(a.id)+'" title="Drag onto canvas or click to add"><span class="asset-card-preview">'+preview+'</span><span class="asset-card-label">'+escapeHTML(a.label)+' '+icon("plus")+'</span></button>';
 }).join("")||'<p class="asset-empty">No matching assets. Try another search.</p>';
}
function assetsPanel(){
 return '<aside class="workspace-assets" id="workspace-assets" aria-label="Asset library" '+(assetPanelOpen&&!state.canvasFocus?"":"hidden")+'><div class="assets-heading"><div><h2>Assets</h2><p>Drag onto the canvas or click to add.</p></div><button class="icon-btn" data-action="assets-toggle" aria-label="Close assets">'+icon("x")+'</button></div><label class="assets-search">'+icon("search")+'<input id="asset-search" type="search" aria-label="Search assets" placeholder="Search assets…" value="'+escapeHTML(assetQuery)+'"></label><div class="assets-tabs" role="group" aria-label="Asset category">'+["All","Shapes","Text","Images"].map(k=>'<button data-action="asset-filter" data-value="'+k+'" aria-pressed="'+(assetFilter===k)+'">'+k+'</button>').join("")+'</div><div class="asset-grid" id="asset-grid">'+assetCards()+'</div><p class="assets-note">Sample library · project-local copies</p></aside><div id="asset-drag-ghost" class="asset-drag-ghost" hidden aria-hidden="true"></div>';
}
function refreshAssetCards(){
 const grid=document.getElementById("asset-grid");if(grid){grid.innerHTML=assetCards();}
 document.querySelectorAll('[data-action="asset-filter"]').forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.value===assetFilter)));
}
function toggleAssets(open=!assetPanelOpen){
 if(!document.getElementById("editor-canvas")||!ensureSession())return;
 assetPanelOpen=open;
 const panel=document.getElementById("workspace-assets");
 if(panel)panel.hidden=!open||state.canvasFocus;
 document.querySelectorAll('[data-action="assets-toggle"]').forEach(b=>{if(b.hasAttribute("aria-expanded"))b.setAttribute("aria-expanded",String(open));});
 if(open){
   const format=document.querySelector(".object-format");
   if(format)format.open=false;
   closeEdgeIslands();
   document.getElementById("asset-search")?.focus({preventScroll:true});
 }
 else {if(assetDrag)finishAssetDrag({pointerId:assetDrag.pointerId},true);if(panel?.contains(document.activeElement))document.querySelector("#top-island .island-handle")?.focus({preventScroll:true});}
}
function finishAssetDrag(e,cancel=false){
 const d=assetDrag;if(!d||d.pointerId!==e.pointerId)return;
 assetDrag=null;
 const ghost=document.getElementById("asset-drag-ghost"),board=document.querySelector("#editor-canvas .frame-document"),canvas=document.getElementById("editor-canvas");
 if(ghost)ghost.hidden=true;board?.classList.remove("asset-drop-active");
 if(!d.moved)return;
 assetClickBlockedUntil=Date.now()+400;
 if(cancel)return;
 const target=document.elementFromPoint(e.clientX,e.clientY);
 if(d.projectId===currentProject()?.id&&d.page===state.selectedPage&&canvas?.contains(target)&&board?.contains(target)){
  insertAsset(d.id,{x:e.clientX,y:e.clientY});
 }
}
function setupAssetDrag(){
 const panel=document.getElementById("workspace-assets");if(!panel||panel.dataset.bound)return;panel.dataset.bound="true";
 panel.addEventListener("pointerdown",e=>{
  const card=e.target.closest(".asset-card");if(!card||e.button!==0||!e.isPrimary)return;
  assetDrag={id:card.dataset.value,pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:false,projectId:currentProject()?.id,page:state.selectedPage};
  panel.setPointerCapture(e.pointerId);
 });
 panel.addEventListener("pointermove",e=>{
  const d=assetDrag;if(!d||d.pointerId!==e.pointerId)return;
  if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
  d.moved=true;e.preventDefault();
  const ghost=document.getElementById("asset-drag-ghost"),board=document.querySelector("#editor-canvas .frame-document"),target=document.elementFromPoint(e.clientX,e.clientY);
  if(ghost){ghost.hidden=false;ghost.textContent=getDemoAssetCatalogue().find(a=>a.id===d.id)?.label||"Asset";ghost.style.left=Math.min(e.clientX+12,window.innerWidth-ghost.offsetWidth-8)+"px";ghost.style.top=Math.min(e.clientY+12,window.innerHeight-ghost.offsetHeight-8)+"px";}
  board?.classList.toggle("asset-drop-active",!!board?.contains(target));
 });
 panel.addEventListener("pointerup",e=>{
  const d=assetDrag;if(!d||d.pointerId!==e.pointerId)return;
  if(!d.moved){
   const target=document.elementFromPoint(e.clientX,e.clientY),card=target?.closest(".asset-card");
   assetDrag=null;assetClickBlockedUntil=Date.now()+400;
   if(card?.dataset.value===d.id)insertAsset(d.id);
  }else finishAssetDrag(e);
 });
 panel.addEventListener("pointercancel",e=>finishAssetDrag(e,true));
 panel.addEventListener("lostpointercapture",e=>finishAssetDrag(e,true));
}

function pageArtwork(project,name,preview=false) {
  const page=pageInfo(project,name),index=pageNames.indexOf(page.template),d=canvasPageData(project,name),edits=project.canvasEdits?.[name]||{};
  const attributes=(key,type)=>objectAttrs(project,key,type,name,preview);
  const attr=(key)=>attributes(key,"text")+(preview?"":' data-edit-text="'+key+'"');
  return `<article class="frame-document" style="--project-accent:${escapeHTML(project.accent)}">
        <div class="frame-header"><span class="frame-brand"${attr("brand")}>${escapeHTML(d.brand)}</span><span class="frame-nav"${attr("nav")}>${escapeHTML(d.nav)}</span></div>
        <div class="frame-copy"><h3${attr("heading")}>${escapeHTML(d.heading)}</h3><p${attr("body")}>${escapeHTML(d.body)}</p><span class="frame-cta-slot"><span class="frame-cta-shape"${attributes("cta-shape","shape")}></span><span class="frame-cta"${attr("cta")}>${escapeHTML(d.cta)}</span></span></div>
        ${d.image.deleted?(preview?"":`<button class="canvas-image-placeholder" data-action="canvas-image-restore" aria-label="Add an image">${icon("image")} Add image</button>`):`<div class="frame-image ${index?"short":""}" data-canvas-image${attributes("image","image")}><img src="${escapeHTML(d.image.src)}" alt="${escapeHTML(d.image.alt)}" style="object-fit:${d.image.fit};object-position:${d.image.position}" draggable="false" loading="lazy"></div>`}
        ${index===2?`<div class="frame-list"><div${attr("item1")}>${escapeHTML(d.item1)}</div><div${attr("item2")}>${escapeHTML(d.item2)}</div></div>`:""}
        ${(edits.extraShapes||[]).map(shape=>`<div class="canvas-extra-shape ${shape.kind==="ellipse"?"ellipse":""}"${attributes(shape.id,"shape")}></div>`).join("")}
        ${(edits.extraAssets||[]).map(a=>assetMarkup(project,a,name,preview)).join("")}
      </article>`;
}
function editorArtboard(project) {
  const page=pageInfo(project,state.selectedPage);
  return `<div class="artboards single-artboard" id="artboards" style="zoom:${state.zoom/100}"><div class="frame active" data-frame="${page.id}">
    <div class="frame-name"><span>${escapeHTML(page.name)}</span><span>${String(project.pages.indexOf(page)+1).padStart(2,"0")}</span></div>
    ${pageArtwork(project,page.id)}</div></div>`;
}
function canvasImageToolbar() {return objectOverlay();}
let activeCanvasEdit=null,selectedCanvasImage=null,canvasImageDialog=null;
function commitCanvasText(cancel=false) {
  const edit=activeCanvasEdit;
  if(!edit)return;
  activeCanvasEdit=null;
  const {node,projectId,page,key,original}=edit;
  const raw=node.textContent.trim();
  const next=raw===original?original:raw.replace(/\s+/g," ").slice(0,key==="body"||key.startsWith("asset-")?500:key==="heading"?120:100);
  node.removeAttribute("contenteditable");node.classList.remove("text-editing");node.textContent=cancel||!next?original:next;
  positionObjects();
  if(cancel||!next||next===original)return;
  const project=currentProject();
  if(project?.id!==projectId||edit.email!==state.session?.email){node.textContent=original;return;}
  const changes=canvasPatch(project,page,key,next);
  if(!changes)return;
  if(!authenticated()){
    Object.assign(project,changes,{revision:project.revision+1});
    pendingLocal=true;
    return;
  }
  const inspector=document.getElementById("headline-input");
  const syncHeadline=page===inspector?.dataset.page&&key==="heading"&&inspector.value===original;
  mutateProject(changes,false);
  if(syncHeadline)inspector.value=next;
  updateCanvasZoom();
}
function beginCanvasText(node) {
  if(!node||!ensureSession()||state.selectedTool==="hand")return;
  if(!objectNodes().includes(node))return;
  if(activeCanvasEdit?.node===node)return;
  commitCanvasText();chooseObject(node.dataset.objectId,false,true);
  const project=currentProject(),page=state.selectedPage,key=node.dataset.editText;
  if(!project||(!textKeys.includes(key)&&extraAsset(project,key)?.kind!=="text"))return;
  activeCanvasEdit={node,projectId:project.id,email:state.session.email,page,key,original:node.textContent.trim()};
  node.setAttribute("contenteditable","plaintext-only");node.classList.add("text-editing");
  node.focus({preventScroll:true});
  const range=document.createRange();range.selectNodeContents(node);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);positionObjects();
}
function clearCanvasImage(){clearObjectSelection();}
function positionCanvasImageTools(){positionObjects();}
function selectCanvasImage(node){if(node)chooseObject(node.dataset.objectId);}
function zoomAtCanvasPoint(x,y) {
  const canvas=document.getElementById("editor-canvas"),board=document.getElementById("artboards");
  if(!canvas||!board||state.selectedTool==="hand")return;
  const before=board.getBoundingClientRect(),previous=state.zoom;
  state.canvasFit=false;state.zoom=Math.min(150,Math.max(10,Math.round(previous*1.25)));
  updateCanvasZoom();
  const after=board.getBoundingClientRect(),ratio=state.zoom/previous;
  canvas.scrollLeft+=after.left+(x-before.left)*ratio-x;
  canvas.scrollTop+=after.top+(y-before.top)*ratio-y;
  positionCanvasImageTools();
}
function validCanvasImageURL(raw) {
  if(typeof raw!=="string"||raw.length>2048)return null;
  try{
    const url=new URL(raw),host=url.hostname.replace(/\.$/,"");
    if(url.protocol!=="https:"||url.username||url.password||!host.includes(".")||/\.(localhost|local|internal)$/.test(host))return null;
    if(/^\d+(\.\d+){3}$/.test(host)){
      const [a,b]=host.split(".").map(Number);
      if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127)return null;
    }
    return url.href;
  }catch{return null;}
}
function openCanvasImageDialog(kind) {
  if(!ensureSession())return;
  const project=currentProject(),page=state.selectedPage;
  if(!project)return;
  const id=selectedCanvasImage?.dataset.objectId||"image";
  const d=assetImage(project,page,id);if(!d)return;
  canvasImageDialog={projectId:project.id,page,kind,id};
  const choices=[["Architecture",photo.forma],["Landscape",photo.atlas],["Objects",photo.objects],["Interior",photo.collection],["Facade",photo.about]];
  let fields="";
  if(kind==="replace"){
    fields=`<p>Choose a sample image or enter an HTTPS image URL.</p><label class="field-label" for="canvas-image-source">Sample images</label><select class="field" id="canvas-image-source"><option value="">Custom image URL</option>${choices.map(([label,url])=>`<option value="${escapeHTML(url)}">${label}</option>`).join("")}</select><label class="field-label" for="canvas-image-url">Image URL</label><input class="field" id="canvas-image-url" type="url" maxlength="2048" placeholder="https://example.com/image.jpg" value="${escapeHTML(d.src)}"><p class="brief-hint">External images must be publicly accessible. No upload is performed.</p>`;
  }else if(kind==="edit"){
    fields=`<div class="canvas-image-edit-preview"><img src="${escapeHTML(d.src)}" alt="" style="object-fit:${d.fit};object-position:${d.position}"></div><label class="field-label" for="canvas-image-fit">Image fit</label><select class="field" id="canvas-image-fit"><option value="cover" ${d.fit==="cover"?"selected":""}>Fill (crop to frame)</option><option value="contain" ${d.fit==="contain"?"selected":""}>Fit entire image</option></select><label class="field-label" for="canvas-image-position">Focal position</label><select class="field" id="canvas-image-position">${["center","top","bottom","left","right"].map(v=>`<option value="${v}" ${d.position===v?"selected":""}>${v[0].toUpperCase()+v.slice(1)}</option>`).join("")}</select><label class="field-label" for="canvas-image-alt">Alternative text</label><input class="field" id="canvas-image-alt" maxlength="200" value="${escapeHTML(d.alt)}">`;
  }else{
    fields="<p>Remove the image from this page? You can restore it using Undo or Add image.</p>";
  }
  openModal(`<div class="canvas-image-dialog"><h2>${kind==="replace"?"Replace image":kind==="edit"?"Edit image":"Delete image?"}</h2>${fields}<p id="canvas-image-error" class="error-text" role="alert" hidden></p><div class="dialog-actions"><button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn ${kind==="delete"?"btn-danger":"btn-primary"}" data-action="canvas-image-confirm">${kind==="delete"?"Delete image":"Apply changes"}</button></div></div>`);
}
function checkCanvasImage(url) {
  return new Promise(resolve=>{
    const probe=new Image();
    let settled=false;
    const finish=valid=>{if(settled)return;settled=true;clearTimeout(timer);probe.onload=null;probe.onerror=null;resolve(valid);};
    const timer=setTimeout(()=>finish(false),8000);
    probe.onload=()=>finish(probe.naturalWidth>0);
    probe.onerror=()=>finish(false);
    probe.src=url;
  });
}
async function confirmCanvasImage() {
  const target=canvasImageDialog,project=currentProject();
  if(!target||!modal.open||!ensureSession()||project?.id!==target.projectId||state.selectedPage!==target.page)return;
  const current=assetImage(project,target.page,target.id);if(!current)return;
  let image={...current};
  if(target.kind==="replace"){
    const raw=document.getElementById("canvas-image-url")?.value.trim();
    const url=Object.values(photo).includes(raw)?raw:validCanvasImageURL(raw);
    if(!url){showError("canvas-image-error","Enter a valid HTTPS image URL.");return;}
    const confirm=modal.querySelector('[data-action="canvas-image-confirm"]');
    if(confirm?.disabled)return;
    if(confirm){confirm.disabled=true;confirm.textContent="Checking image…";}
    const valid=await checkCanvasImage(url);
    if(canvasImageDialog!==target||!modal.open||!authenticated()||currentProject()?.id!==target.projectId||state.selectedPage!==target.page)return;
    if(confirm){confirm.disabled=false;confirm.textContent="Apply changes";}
    if(!valid){showError("canvas-image-error","This image could not be loaded. Try another public image URL.");return;}
    image={...image,src:url,deleted:false};
  }else if(target.kind==="edit"){
    image.fit=document.getElementById("canvas-image-fit")?.value==="contain"?"contain":"cover";
    const pos=document.getElementById("canvas-image-position")?.value;
    image.position=["center","top","bottom","left","right"].includes(pos)?pos:"center";
    image.alt=(document.getElementById("canvas-image-alt")?.value||"").slice(0,200);
  }else if(target.kind==="delete"){image.deleted=true;}
  else return;
  canvasImageDialog=null;modal.close();clearCanvasImage();
  const changes=assetImagePatch(project,target.page,target.id,image);if(!changes)return;
  if(image.deleted){const page=changes.canvasEdits[target.page];page.groups=(page.groups||[]).map(g=>g.filter(id=>id!==target.id)).filter(g=>g.length>1);}
  mutateProject(changes);
  toast(target.kind==="delete"?"Image removed. Undo to restore.":"Image updated.");
}

function setupCanvasInteractions() {
 const canvas=document.getElementById("editor-canvas"),shell=canvas?.closest(".single-canvas-shell");
 if(!canvas||!shell||canvas.dataset.directBound)return;
 canvas.dataset.directBound="true";canvas.style.touchAction="manipulation";
 let down=null,lastTap=null,lastTouch=0,suppressClickUntil=0;
 const hit=e=>e.target.closest("[data-object-id]");
 shell.addEventListener("cancel-object-drag",()=>{down=null;lastTap=null;suppressClickUntil=Date.now()+350;});
 function doubleAction(e){
  if(state.selectedTool==="hand")return;
  const text=e.target.closest("[data-edit-text]");
  if(text){e.preventDefault();beginCanvasText(text);}
  else if(!hit(e)&&!e.target.closest("button,[contenteditable]")){e.preventDefault();clearObjectSelection();zoomAtCanvasPoint(e.clientX,e.clientY);}
 }
 canvas.addEventListener("dblclick",e=>{if(Date.now()-lastTouch>600)doubleAction(e);});
 shell.addEventListener("pointerdown",e=>{
  suppressClickUntil=0;
  if(!e.isPrimary){if(objectGesture)endObjectGesture({pointerId:objectGesture.id},true);down=null;lastTap=null;return;}
  if(state.selectedTool==="hand"||e.button!==0)return;
  const handle=e.target.closest("[data-object-resize]");
  if(handle){e.preventDefault();startObjectGesture(e,"resize",handle.dataset.objectResize);if(objectGesture)shell.setPointerCapture(e.pointerId);return;}
  if(!canvas.contains(e.target)||e.target.closest("[contenteditable],button:not([data-object-id])"))return;
  const n=hit(e);
  down={x:e.clientX,y:e.clientY,id:e.pointerId,node:n,touch:e.pointerType==="touch",toggle:e.shiftKey||multiObjects,shift:e.shiftKey,individual:e.ctrlKey||e.metaKey};
  if(!n&&e.pointerType!=="touch"){startObjectGesture(e,"marquee");}
 });
 shell.addEventListener("pointermove",e=>{
  if(!objectGesture&&down?.id===e.pointerId&&down.node&&!down.shift&&(!down.toggle||selectedObjects.has(down.node.dataset.objectId))&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>=4&&(!down.touch||selectedObjects.has(down.node.dataset.objectId))){
   if(!selectedObjects.has(down.node.dataset.objectId)||down.individual)chooseObject(down.node.dataset.objectId,false,down.individual);
   startObjectGesture({...e,pointerId:e.pointerId,clientX:down.x,clientY:down.y,shiftKey:e.shiftKey},"move");
   if(objectGesture)shell.setPointerCapture(e.pointerId);
  }
  if(objectGesture){moveObjectGesture(e);if(objectGesture?.moved&&!shell.hasPointerCapture(e.pointerId))shell.setPointerCapture(e.pointerId);}
 });
 shell.addEventListener("pointerup",e=>{
  if(objectGesture?.moved)moveObjectGesture(e);
  const moved=endObjectGesture(e);if(moved){suppressClickUntil=Date.now()+350;lastTap=null;down=null;return;}
  if(down?.id!==e.pointerId)return;
  const tap=down;down=null;
  if(!tap.touch||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10||state.selectedTool==="hand")return;
  const target=tap.node||canvas,now=Date.now();
  if(lastTap&&lastTap.target===target&&now-lastTap.time<330&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<28){
   lastTap=null;lastTouch=now;
   if(tap.node?.dataset.objectType==="text")beginCanvasText(tap.node);
   else if(!tap.node){clearObjectSelection();zoomAtCanvasPoint(e.clientX,e.clientY);}
  }else lastTap={target,time:now,x:e.clientX,y:e.clientY};
 });
 shell.addEventListener("pointercancel",e=>{endObjectGesture(e,true);down=null;lastTap=null;});
 shell.addEventListener("lostpointercapture",e=>{endObjectGesture(e,true);down=null;});
 canvas.addEventListener("click",e=>{
  if(Date.now()<suppressClickUntil||state.selectedTool==="hand"||e.target.closest("[contenteditable]"))return;
  const n=hit(e);if(n){commitCanvasText();chooseObject(n.dataset.objectId,e.shiftKey||multiObjects,e.ctrlKey||e.metaKey);}
  else if(!e.target.closest("button"))clearObjectSelection();
 });
 canvas.addEventListener("focusout",e=>{if(activeCanvasEdit?.node===e.target)commitCanvasText();});
 canvas.addEventListener("paste",event=>{
  if(activeCanvasEdit?.node!==event.target||!event.clipboardData)return;
  event.preventDefault();
  const selection=window.getSelection();
  let range=selection.rangeCount?selection.getRangeAt(0):null;
  if(!range||!event.target.contains(range.commonAncestorContainer)){
    range=document.createRange();
    range.selectNodeContents(event.target);range.collapse(false);
  }
  const text=document.createTextNode(event.clipboardData.getData("text/plain").replace(/\s+/g," "));
  range.deleteContents();range.insertNode(text);range.setStartAfter(text);range.collapse(true);
  selection.removeAllRanges();selection.addRange(range);
 });
 canvas.addEventListener("keydown",e=>{
  if(activeCanvasEdit?.node===e.target){e.stopPropagation();if(e.isComposing)return;if(e.key==="Escape"||e.key==="Enter"){e.preventDefault();commitCanvasText(e.key==="Escape");}return;}
  const n=hit(e);
  if(n&&(e.key==="Enter"||e.key===" ")){e.preventDefault();e.stopPropagation();if(e.key==="Enter"&&n.dataset.objectType==="text"&&selectedObjects.has(n.dataset.objectId))beginCanvasText(n);else chooseObject(n.dataset.objectId,e.shiftKey||multiObjects,e.ctrlKey||e.metaKey);}
 });
 let scrollFrame=0;
 canvas.addEventListener("scroll",()=>{
   if(selectedObjects.size&&!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;positionObjects();});
 },{passive:true});
}

function artboards(project, marketing = false) {
  if(!marketing)return editorArtboard(project);
  const accent = marketing ? state.demoAccent : project.accent;
  const selected = marketing ? state.demoPage : state.selectedPage;
  const theme = project.theme || "forma";

  return `
    <div class="artboards ${marketing?"":"single-artboard"}" id="artboards"
      style="${marketing?"transform:scale(1)":"zoom:"+state.zoom/100}">

      ${pageNames.map((name,index) => (!marketing&&name!==selected)?"":`
        <div class="frame ${selected===name?"active":""}"
          data-frame="${name}">

          <div class="frame-name">
            <span>${name}</span>
            <span>0${index+1}</span>
          </div>

          <article class="frame-document"
            style="--project-accent:${escapeHTML(accent)}">

            <div class="frame-header">
              <span class="frame-brand">
                ${escapeHTML(project.name.split(" ")[0])}.
              </span>
              <span class="frame-nav">Studio &nbsp; Work</span>
            </div>

            <div class="frame-copy">
              <h3>
                ${escapeHTML(
                  index===0 ? project.title :
                  index===1 ? "A considered approach." :
                  "Spaces with meaning."
                )}
              </h3>

              <p>
                ${index===0
                  ? "Thoughtful design for the way we live."
                  : index===1
                  ? "Materials, people and the spaces between."
                  : "A collection of our selected work."
                }
              </p>

              <span class="frame-cta">
                ${index===0 ? "Explore our work" :
                  index===1 ? "Our philosophy" : "View collection"}
              </span>
            </div>

            <div class="frame-image ${index?"short":""}">
              <img
                src="${index===0 ? photo[theme] || photo.forma :
                  index===1 ? photo.about : photo.collection}"
                alt="${index===0
                  ? "Architectural concept"
                  : index===1
                  ? "Geometric architecture"
                  : "Considered interior materials"}"
                loading="lazy"
              >
            </div>

            ${index===2 ? `
              <div class="frame-list">
                <div>01 — Residential</div>
                <div>02 — Interiors</div>
              </div>
            ` : ""}

          </article>
        </div>
      `).join("")}

      ${marketing?`<svg class="connection-lines"
        viewBox="0 0 600 280"
        preserveAspectRatio="none"
        aria-hidden="true">

        <path class="connection-path"
          d="M180 120 H230 V70 H365 V120 H430"/>

        <path class="connection-path"
          d="M180 170 H230 V220 H365 V170 H430"/>

      </svg>`:""}
    </div>
  `;
}

function canvasToolbar(marketing = false) {
  const tools = [
    ["mouse-pointer-2","pointer","Select"],
    ["hand","hand","Pan"],
    ["frame","frame","Select artboard"],
    ["type","text","Text"],
    ["minus","zoom-out","Zoom out"],
    ["plus","zoom-in","Zoom in"]
  ];

  return `
    <div class="canvas-toolbar" aria-label="Canvas tools">
      ${tools.map(([symbol,value,label]) => `
        <button
          class="icon-btn ${state.selectedTool===value?"active":""}"
          data-action="${marketing?"demo-tool":"editor-tool"}"
          data-value="${value}"
          title="${label}"
          aria-label="${label}">
          ${icon(symbol)}
        </button>
      `).join("")}
    </div>
  `;
}

function proposalCard(marketing = false) {
  const approved = marketing ? state.demoApproved : false;
  const project = currentProject();

  const oldAccent = marketing
    ? "#45654f"
    : project?.accent || "#45654f";

  return `
    <div class="proposal">
      <div class="proposal-label">
        ${icon("sparkles")}
        ${approved ? "Approved decision" : "Design proposal"}
      </div>

      <h4>Refine the visual identity</h4>

      <p>
        Introduce a quieter accent that brings consistency
        to primary actions across the product.
      </p>

      <div class="color-pair">
        <div class="color-sample">
          <div class="color-chip"
            style="background:${escapeHTML(oldAccent)}"></div>
          <span>${escapeHTML(oldAccent)}</span>
        </div>

        ${icon("arrow-right")}

        <div class="color-sample">
          <div class="color-chip"
            style="background:#465C99"></div>
          <span>#465C99</span>
        </div>
      </div>

      <label class="label muted"
        for="${marketing?"demo-scope":"editor-scope"}">
        Decision scope
      </label>

      <select class="scope-select"
        id="${marketing?"demo-scope":"editor-scope"}">
        <option value="global">Entire product</option>
        ${marketing ? "" : `
          <option value="page">Current page</option>
        `}
      </select>

      <button class="btn btn-accent btn-small"
        data-action="${marketing?"approve-demo":"approve-proposal"}">
        ${icon(approved?"check":"check-circle-2")}
        ${approved?"Replay decision":"Approve decision"}
      </button>

      ${marketing ? "" : `
        <button class="btn btn-ghost btn-small"
          data-action="reject-proposal">
          Reject proposal
        </button>
      `}

      <div class="decision-result" aria-live="polite"
        id="${marketing?"demo-result":"proposal-result"}">
        ${approved
          ? "Decision approved. All three screens updated."
          : "Review before applying to your design system."}
      </div>
    </div>
  `;
}

function landing() {
  return `
    ${marketingNav()}

    <main id="main-content" class="marketing-content">

      <section class="hero editorial-hero container" id="product">
        <div class="editorial-stage">
          <div class="editorial-field" aria-hidden="true"></div>
          <div class="editorial-light" aria-hidden="true"></div>
          <div class="editorial-main">
            <h1 class="editorial-title">
              <span class="editorial-word"><span>DESIGN.</span></span>
              <span class="editorial-word"><span>EVOLVE.</span></span>
            </h1>
            <p>Turn ideas into structured interfaces. Keep every design decision connected as your product grows.</p>
            <a href="#/sign-up" class="btn btn-primary magnetic">Start designing ${icon("arrow-up-right")}</a>
          </div>
          <!-- Ron Lach, Pexels 9759916: side-lit portrait against black.
               Source: https://www.pexels.com/photo/man-in-side-lit-on-the-black-background-9759916/
               Decorative image; no endorsement implied. -->
          <figure class="editorial-portrait" aria-hidden="true">
            <img src="assets/images/portrait-768.webp"
              srcset="assets/images/portrait-480.webp 480w, assets/images/portrait-768.webp 768w, assets/images/portrait-1200.webp 1200w"
              sizes="(max-width: 900px) 85vw, 40vw"
              alt="" width="1200" height="1800" decoding="async" fetchpriority="high">
          </figure>
          <aside class="editorial-panel">
            <div class="editorial-panel-copy">
              <div class="editorial-symbol" aria-hidden="true">
                <svg viewBox="0 0 120 80" fill="none" focusable="false">
                  <path d="M60 21V40M20 40H100M20 40V53M60 40V53M100 40V53" stroke="#465C99" stroke-width="1.8" stroke-linecap="round"/>
                  <rect x="45" y="3" width="30" height="22" rx="5" fill="#202733"/>
                  <path d="m53 14 5 5 9-10" stroke="#C4D2FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <rect x="5" y="53" width="30" height="23" rx="5" stroke="#465C99" stroke-width="1.5"/>
                  <rect x="45" y="53" width="30" height="23" rx="5" stroke="#465C99" stroke-width="1.5"/>
                  <rect x="85" y="53" width="30" height="23" rx="5" stroke="#465C99" stroke-width="1.5"/>
                  <path d="M12 65H28M52 65H68M92 65H108" stroke="#465C99" stroke-width="3" stroke-linecap="round"/>
                </svg>
              </div>
              <h2>One product. <br>One design <br>language.</h2>
              <p>Approve a change once. Decide where it applies.</p>
              <button class="editorial-link" data-action="scroll" data-value="workflow">See how it works ${icon("arrow-down")}</button>
            </div>
          </aside>
        </div>
      </section>

      <section class="principle container reveal">
        <div class="concept-art concept-principle" aria-hidden="true">
          <svg viewBox="0 0 420 320" focusable="false">
            <g fill="none" stroke="#8BA7FF" stroke-width="1">
              <path d="M202 17L408 132V208L202 319L0 208V132Z" stroke-opacity=".16"/>
              <path d="M202 48L362 139V200L202 288L42 200V139Z" stroke-opacity=".22"/>
              <path d="M202 78L315 143V192L202 257L89 192V143Z" stroke-opacity=".32"/>
              <path d="M202 48V116L315 180M202 116L89 180M202 116V257" stroke-opacity=".42"/>
              <path class="trace-draw" pathLength="1" d="M89 192L202 257L315 192V143L202 78" stroke-opacity=".9"/>
              <circle cx="202" cy="116" r="5" fill="#141820"/><circle cx="202" cy="257" r="4" fill="#141820"/>
            </g>
          </svg>
        </div>

        <div class="principle-grid">

          <div>
            <h2>Great products are designed continuously.</h2>

            <p>
              Your product changes. Your design intent shouldn't
              disappear with every new screen. Quil gives every
              approved decision a place, a purpose and a scope.
            </p>
          </div>

        </div>
      </section>

      <section class="workflow container" id="workflow">
        <div class="concept-art concept-workflow" aria-hidden="true">
          <svg viewBox="0 0 600 130" focusable="false">
            <g fill="none" stroke="#8BA7FF" stroke-width="1.15">
              <path d="M0 94H130L174 50H340L386 94H600" stroke-opacity=".32"/>
              <path d="M130 94V122H270M340 50V16H505L537 48H600" stroke-opacity=".22"/>
              <path d="M174 50H340" stroke-opacity=".74" class="trace-draw" pathLength="1"/>
              <circle cx="130" cy="94" r="4" fill="#141820"/><circle cx="174" cy="50" r="4" fill="#141820"/><circle cx="340" cy="50" r="4" fill="#141820"/><circle cx="386" cy="94" r="4" fill="#141820"/>
            </g>
          </svg>
        </div>
        <div class="section-header reveal">
          <div><h2>How Quil works.</h2></div>
          <p>From your first idea to an approved design, you stay in control of every step.</p>
        </div>

        <ol class="workflow-grid workflow-steps">
          <li class="workflow-item reveal">
            <div class="step-heading">
              <span class="step-number" aria-hidden="true">01</span>
              <h3>Define your product</h3>
            </div>
            <p>Describe what you want to build, who will use it and what they need to accomplish.</p>
            <div class="workflow-example">
              <div class="example-label">${icon("message-square")} Your brief</div>
              <blockquote>“A portfolio website for an architecture studio to showcase its work and attract new clients.”</blockquote>
            </div>
          </li>

          <li class="workflow-item reveal">
            <div class="step-heading">
              <span class="step-number" aria-hidden="true">02</span>
              <h3>Approve the structure</h3>
            </div>
            <p>Quil suggests the pages your product needs. Edit, reorder or approve them before designing.</p>
            <div class="workflow-example">
              <div class="example-label">${icon("layers")} Proposed pages</div>
              <div class="example-pages">
                <div>${icon("file")} Home</div>
                <div>${icon("file")} Projects</div>
                <div>${icon("file")} About</div>
                <div>${icon("file")} Contact</div>
              </div>
            </div>
          </li>

          <li class="workflow-item reveal">
            <div class="step-heading">
              <span class="step-number" aria-hidden="true">03</span>
              <h3>Refine your design</h3>
            </div>
            <p>Review design suggestions, choose what to keep and decide whether a change affects one element, a page or the entire product.</p>
            <div class="workflow-example">
              <div class="example-label">${icon("check-circle-2")} Approved decision</div>
              <div class="example-decision">
                <span class="example-swatch" aria-hidden="true"></span>
                <div><strong>Primary button colour</strong><span>Blue · entire product</span></div>
              </div>
              <div class="example-result">Every primary button follows the approved rule.</div>
            </div>
          </li>
        </ol>
      </section>

      <section class="feature-paper" id="decisions">
        <div class="container paper-grid">

          <div class="reveal">

            <h2>
              Decide once.<br>
              Design forward.
            </h2>

            <p>
              Change a component, a page or an entire product.
              Quil applies approved decisions within their
              intended scope, without silently changing
              everything else.
            </p>

            <a href="#/sign-up" class="paper-link">
              Establish your design system
              ${icon("arrow-up-right")}
            </a>
          </div>

          <div class="decision-diagram reveal">

            <div class="diagram-source">
              <div class="sample"></div>
              <div>
                <strong>Primary action</strong>
                <div class="decision-approved">Approved for all pages</div>
              </div>
              <span style="margin-left:auto;color:var(--success)">
                ${icon("check-circle-2")}
              </span>
            </div>

            <svg class="diagram-branches"
              viewBox="0 0 300 50"
              preserveAspectRatio="none" aria-hidden="true">

              <path d="M150 0V25H50V50
                M150 25V50
                M150 25H250V50"
                fill="none"
                stroke="#59678c"
                pathLength="1"
                stroke-width="1.2"/>
            </svg>

            <div class="diagram-targets">
              ${pageNames.map(name => `
                <div class="diagram-screen">
                  <span>${name}</span>
                  <div></div>
                  <div></div>
                  <strong></strong>
                </div>
              `).join("")}
            </div>

          </div>
        </div>
      </section>

      <section class="final-cta container reveal">
        <div class="concept-art concept-closing" aria-hidden="true">
          <svg viewBox="0 0 1100 400" preserveAspectRatio="xMidYMid slice" focusable="false">
            <g fill="none" stroke="#8BA7FF" stroke-width="1">
              <path d="M0 40H124L268 184H350M0 116H100L244 260H350M0 204H92L224 336H390" stroke-opacity=".3"/>
              <path d="M1100 40H976L832 184H750M1100 116H1000L856 260H750M1100 204H1008L876 336H710" stroke-opacity=".3"/>
              <path d="M166 30H294L378 114M934 30H806L722 114M390 336L440 386H660L710 336" stroke-opacity=".42"/>
              <path class="trace-draw" pathLength="1" d="M0 40H124L268 184H350M1100 40H976L832 184H750" stroke-opacity=".7"/>
              <circle cx="268" cy="184" r="5" fill="#141820"/><circle cx="832" cy="184" r="5" fill="#141820"/>
              <circle cx="390" cy="336" r="4" fill="#141820"/><circle cx="710" cy="336" r="4" fill="#141820"/>
            </g>
          </svg>
        </div>

        <h2 class="closing-kinetic">
          <span class="kinetic-line"><span>Make something</span></span>
          <span class="kinetic-line"><span>that lasts.</span></span>
        </h2>

        <p>
          A creative environment for deliberate design,
          intelligent iteration and products that evolve.
        </p>

        <a class="btn btn-primary magnetic" href="#/sign-up">
          Enter the studio ${icon("arrow-up-right")}
        </a>

      </section>

    </main>

    <footer class="footer marketing-footer flowing-footer" aria-label="Site footer">
      <div class="flowing-footer-body">
        <svg class="footer-waves" viewBox="0 0 1440 240" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="M0 0H410C500 0 440 94 542 146C744 249 1058 248 1440 102V240H0Z" fill="#8BA7FF"/>
          <path d="M0 0H362C439 13 407 102 506 161C721 286 1107 222 1440 167V240H0Z" fill="#536DAE"/>
          <path d="M0 0H309C407 7 373 112 462 174C626 288 1073 240 1440 214V240H0Z" fill="#202733"/>
          <path d="M0 0H270C353 3 338 114 417 176C512 251 726 240 936 240H0Z" fill="#141820"/>
        </svg>
        <div class="container flowing-footer-inner">
          <div class="flowing-identity">
            ${logo()}
            <p>Thoughtful design. Coherent products.</p>
          </div>
          <nav class="flowing-links" aria-label="Explore Quil">
            <h3>Explore</h3>
            <a href="#product" data-scroll="product">Product</a>
            <a href="#workflow" data-scroll="workflow">How it works</a>
            <a href="#decisions" data-scroll="decisions">Design decisions</a>
          </nav>
          <nav class="flowing-links" aria-label="Your studio">
            <h3>Your studio</h3>
            <a href="#/sign-in">Sign in</a>
            <a href="#/sign-up">Create an account ${icon("arrow-up-right")}</a>
          </nav>
          <div class="flowing-return">
            <a href="#product" data-scroll="product" class="flowing-up" aria-label="Back to top">${icon("arrow-up")}</a>
          </div>
        </div>
      </div>
      <div class="flowing-colophon">
        <div class="container flowing-colophon-inner">
          <span>© ${new Date().getFullYear()} Quil</span>
          <span>Interactive prototype</span>
        </div>
      </div>
    </footer>
  `;
}

/* =========================================================
   AUTHENTICATION SCREENS
   ========================================================= */

function authVisual() {
  return `
    <aside class="auth-visual studio-entry-art" aria-hidden="true">
      <div class="entry-field"></div>
      <svg class="entry-ribbon" viewBox="0 0 560 600" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
        <defs>
          <linearGradient id="entry-silk" x1="72" y1="90" x2="485" y2="520" gradientUnits="userSpaceOnUse">
            <stop stop-color="#202733"/>
            <stop offset=".22" stop-color="#526CAA"/>
            <stop offset=".43" stop-color="#D4DFFF"/>
            <stop offset=".57" stop-color="#8BA7FF"/>
            <stop offset=".78" stop-color="#344B84"/>
            <stop offset="1" stop-color="#141820"/>
          </linearGradient>
          <linearGradient id="entry-edge" x1="110" y1="100" x2="460" y2="500" gradientUnits="userSpaceOnUse">
            <stop stop-color="#8BA7FF" stop-opacity=".08"/>
            <stop offset=".38" stop-color="#E3EAFF"/>
            <stop offset=".73" stop-color="#8BA7FF" stop-opacity=".65"/>
            <stop offset="1" stop-color="#8BA7FF" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="entry-fold" x1="90" y1="90" x2="480" y2="450" gradientUnits="userSpaceOnUse">
            <stop stop-color="#10151F"/>
            <stop offset=".48" stop-color="#536DAE"/>
            <stop offset="1" stop-color="#C4D2FF"/>
          </linearGradient>
        </defs>
        <g class="entry-ribbon-shape">
          <path d="M-70 122C72 16 235 25 345 126C426 200 422 287 347 326C262 370 132 298 148 220C165 141 321 175 420 269C504 349 558 464 636 499L636 570C504 537 447 414 360 330C290 263 226 239 210 264C191 295 291 338 345 294C390 257 365 198 305 149C194 58 80 100-70 202Z" fill="url(#entry-silk)"/>
          <path d="M-70 202C80 100 194 58 305 149C365 198 390 257 345 294C291 338 191 295 210 264C226 239 290 263 360 330C447 414 504 537 636 570" stroke="url(#entry-edge)" stroke-width="1.6"/>
          <path d="M-70 122C72 16 235 25 345 126C426 200 422 287 347 326C262 370 132 298 148 220C165 141 321 175 420 269C504 349 558 464 636 499" stroke="url(#entry-edge)" stroke-width="1.3"/>
          <path d="M149 220C165 141 321 175 420 269C504 349 558 464 636 499L636 523C548 479 495 364 405 283C302 189 182 167 149 220Z" fill="url(#entry-fold)" opacity=".62"/>
          <path d="M-70 128C72 22 235 31 345 132C426 206 422 293 347 332C262 376 132 304 148 226" stroke="#E3EAFF" stroke-opacity="0.090" stroke-width=".7"/>
          <path d="M-70 135C72 29 235 38 345 139C426 210 422 296 347 328C262 372 132 301 148 229" stroke="#E3EAFF" stroke-opacity="0.102" stroke-width=".7"/>
          <path d="M-70 142C72 36 235 45 345 146C426 214 422 299 347 324C262 368 132 298 148 232" stroke="#E3EAFF" stroke-opacity="0.114" stroke-width=".7"/>
          <path d="M-70 149C72 43 235 52 345 153C426 218 422 302 347 320C262 364 132 295 148 235" stroke="#E3EAFF" stroke-opacity="0.126" stroke-width=".7"/>
          <path d="M-70 156C72 50 235 59 345 160C426 222 422 305 347 316C262 360 132 292 148 238" stroke="#E3EAFF" stroke-opacity="0.138" stroke-width=".7"/>
          <path d="M-70 163C72 57 235 66 345 167C426 226 422 308 347 312C262 356 132 289 148 241" stroke="#E3EAFF" stroke-opacity="0.150" stroke-width=".7"/>
          <path d="M-70 170C72 64 235 73 345 174C426 230 422 311 347 308C262 352 132 286 148 244" stroke="#E3EAFF" stroke-opacity="0.162" stroke-width=".7"/>
          <path d="M-70 177C72 71 235 80 345 181C426 234 422 314 347 304C262 348 132 283 148 247" stroke="#E3EAFF" stroke-opacity="0.174" stroke-width=".7"/>
        </g>
      </svg>
      <div class="entry-art-copy">
        <h2>Ideas take shape.</h2>
        <p>Design with a clear sense of direction.</p>
      </div>
    </aside>
  `;
}

function authPage(signup = false) {
  return `
    <main class="auth-page studio-entry" id="main-content">

      <div class="auth-main">

        <header class="auth-header">
          ${logo()}
          <a class="btn btn-ghost btn-small" href="#/">
            ${icon("arrow-left")} Home
          </a>
        </header>

        <div class="auth-content">

          <h1 class="enter">
            ${signup ? "Create your account." : "Sign in to Quil."}
          </h1>

          <p class="auth-description enter">
            ${signup
              ? "Create a demo account to explore your personal studio."
              : "Continue to your projects and design decisions."
            }
          </p>

          <div class="enter">

            <label class="field-label" for="email">
              Email address
            </label>

            <input
              class="field"
              id="email"
              type="email"
              autocomplete="off"
              placeholder="designer@example.test"
              value="${escapeHTML(state.pendingEmail)}"
              aria-describedby="auth-note auth-error">

            <div class="error-text" id="auth-error"
              role="alert" hidden></div>

            <button class="btn btn-primary"
              data-action="request-otp" id="auth-submit">
              Continue with email ${icon("arrow-right")}
            </button>

            <div class="auth-switch">
              ${signup
                ? `Already have an account?
                  <a href="#/sign-in" class="text-button">Sign in</a>`
                : `New to Quil?
                  <a href="#/sign-up" class="text-button">Create an account</a>`
              }
            </div>

            <div class="prototype-note" id="auth-note">
              Demo only. Use a fictional email address. No email is sent and no real account is created.
            </div>

          </div>
        </div>

        <footer class="auth-footer">
          <span>© ${new Date().getFullYear()} Quil</span>
          <span>Interactive prototype</span>
        </footer>

      </div>

      ${authVisual()}

    </main>
  `;
}

function otpPage() {
  return `
    <main class="auth-page studio-entry" id="main-content">

      <div class="auth-main">

        <header class="auth-header">
          ${logo()}
          <a class="btn btn-ghost btn-small" href="#/sign-in">
            ${icon("arrow-left")} Back
          </a>
        </header>

        <div class="auth-content enter">

          <h1>Verify your email.</h1>

          <p class="auth-description">
            Enter the six-digit demo verification code for
            <strong>${escapeHTML(state.pendingEmail)}</strong>.
          </p>

          <div class="otp-inputs" id="otp-inputs">
            ${Array.from({length:6},(_,i) => `
              <input
                type="text"
                maxlength="1"
                inputmode="numeric"
                autocomplete="${i===0?"one-time-code":"off"}"
                aria-label="Verification digit ${i+1}"
                aria-describedby="otp-error">
            `).join("")}
          </div>

          <div class="error-text" role="alert"
            id="otp-error" hidden></div>

          <button class="btn btn-primary"
            id="verify-button" data-action="verify-otp">
            Verify and continue ${icon("arrow-right")}
          </button>

          <div class="auth-switch">
            Didn't receive a code?
            <button class="text-button"
              id="resend-button"
              data-action="resend-otp">Resend code</button>
          </div>

          <div class="prototype-note">
            Demo verification code: <strong>123456</strong>.
            <br>
            Codes expire after five minutes.
            <br>
            <button class="text-button"
              data-action="expire-otp"
              style="margin-top:8px">
              Simulate expired code
            </button>
          </div>

        </div>

        <footer class="auth-footer">
          <span>© ${new Date().getFullYear()} Quil</span>
          <span>Interactive prototype</span>
        </footer>

      </div>

      ${authVisual()}

    </main>
  `;
}

function requestOTP() {
  const email = document.getElementById("email");
  const value = email.value.trim();

  if (!value || !email.validity.valid || value.length>160) {
    showError("auth-error","Enter a valid fictional email address.");
    email.focus();
    return;
  }

  state.pendingEmail = value.toLowerCase();

  const submit = document.getElementById("auth-submit");
  submit.disabled = true;
  submit.innerHTML = `<span class="spinner"></span> Preparing verification`;

  const version = renderVersion;

  setTimeout(() => {
    if (version !== renderVersion) return;

    state.otpDeadline = Date.now() + 300000;
    state.resendAt = Date.now() + 30000;

    go("/verify-email");
  },350);
}

function showError(id,message) {
  const element = document.getElementById(id);
  if (!element) return;

  element.textContent = message;
  element.hidden = false;
}

function setupOTP() {
  const inputs = Array.from(
    document.querySelectorAll("#otp-inputs input")
  );

  inputs.forEach((input,index) => {

    input.addEventListener("input",() => {
      input.value = input.value.replace(/\D/g,"").slice(-1);

      if (input.value && index<5) {
        inputs[index+1].focus();
      }
    });

    input.addEventListener("keydown",event => {
      if (event.key==="Backspace" && !input.value && index>0) {
        inputs[index-1].value = "";
        inputs[index-1].focus();
      }

      if (event.key==="ArrowLeft" && index>0) {
        inputs[index-1].focus();
      }

      if (event.key==="ArrowRight" && index<5) {
        inputs[index+1].focus();
      }

      if (event.key==="Enter") verifyOTP();
    });

    input.addEventListener("paste",event => {
      const digits = event.clipboardData
        .getData("text")
        .replace(/\D/g,"")
        .slice(0,6);

      if (!digits) return;

      event.preventDefault();

      digits.split("").forEach((digit,i) => {
        inputs[i].value = digit;
      });

      inputs[Math.min(digits.length,5)].focus();
    });
  });

  inputs[0]?.focus();

  const updateResend = () => {
    const button = document.getElementById("resend-button");
    if (!button) return;

    const remaining = Math.max(
      0,Math.ceil((state.resendAt-Date.now())/1000)
    );

    button.disabled = remaining>0;

    button.textContent = remaining
      ? `Resend in ${remaining}s`
      : "Resend code";
  };

  updateResend();
  otpTimer = setInterval(updateResend,1000);
}

function verifyOTP() {
  const button = document.getElementById("verify-button");

  if (!button || button.disabled) return;

  if (Date.now() > state.otpDeadline) {
    showError("otp-error",
      "This verification code has expired. Request a new code.");
    return;
  }

  const digits = Array.from(
    document.querySelectorAll("#otp-inputs input")
  ).map(input => input.value).join("");

  if (digits !== "123456") {
    showError("otp-error",
      "The verification code is incorrect. Please try again.");

    appear(document.getElementById("otp-inputs"));

    return;
  }

  button.disabled = true;
  button.innerHTML = `<span class="spinner"></span> Verifying`;

  const version = renderVersion;

  setTimeout(() => {
    if (version !== renderVersion) return;

    if (Date.now() > state.otpDeadline) {
      button.disabled = false;
      button.textContent = "Verify and continue";
      showError("otp-error","The verification code has expired.");
      return;
    }

    state.session = {
      email: state.pendingEmail,
      expires: Date.now()+3600000
    };

    if (!writeStorage("quil-demo-session",state.session)) {
      state.session=null;
      button.disabled=false;
      button.textContent="Verify and continue";
      showError("otp-error","Browser storage is unavailable. Enable storage and try again.");
      return;
    }

    loadProjects();
    restoreIntakeDraft();

    const destination = safeDestination(state.intended);
    state.intended = "/projects";

    go(destination,true);
    toast("Demo session established.");
  },400);
}

function resendOTP() {
  if (Date.now()<state.resendAt) return;

  state.otpDeadline = Date.now()+300000;
  state.resendAt = Date.now()+30000;

  document.querySelectorAll("#otp-inputs input")
    .forEach(input => input.value="");

  document.getElementById("otp-error").hidden=true;

  document.querySelector("#otp-inputs input")?.focus();

  toast("New demo code generated: 123456");
}

function expireSession() {
  commitCanvasText();
  persistIntakeDraft();
  if (isProtected(route())) {
    state.intended = safeDestination(route());
  }

  if (pendingLocal && loadedKey) {
    recoveryByAccount.set(loadedKey, {projects:state.projects,record:loadedRecord});
  }
  pendingLocal = false;
  loadedKey = null;
  state.pendingEmail = "";
  state.otpDeadline = 0;
  state.search = "";
  state.session = null;
  state.projects = [];
  resetIntakeDraft();
  state.currentId = null;
  state.proposal = null;
  state.history = [];
  state.future = [];

  clearTimeout(syncTimer);

  writeStorage("quil-demo-session",null);

  if (modal.open) modal.close();
  if (palette.open) palette.close();

  app.innerHTML = "";

  go("/sign-in",true);

  toast("Your demo session has expired. Sign in to continue.");
}

/* =========================================================
   PROJECT DASHBOARD
   ========================================================= */

function sidebar(active) {
  const username = state.session?.email?.split("@")[0] || "Designer";

  return `
    <aside class="app-sidebar" id="app-navigation" aria-label="Application navigation">

      <div class="sidebar-brand">${logo()}<button class="icon-btn sidebar-toggle" data-action="toggle-sidebar" aria-controls="app-navigation" aria-expanded="${!state.sidebarCollapsed}" aria-label="${state.sidebarCollapsed?"Expand sidebar":"Collapse sidebar"}" title="${state.sidebarCollapsed?"Expand sidebar":"Collapse sidebar"}">
          ${icon("panel-left")}
        </button></div>

      <div class="sidebar-label">Workspace</div>

      <a href="#/projects"
        class="sidebar-link ${active==="projects"?"active":""}" aria-label="Projects" title="Projects" ${active==="projects"?'aria-current="page"':""}>
        ${icon("layout-grid")} <span>Projects</span>
      </a>

      <a href="#/new"
        class="sidebar-link ${active==="new"?"active":""}" aria-label="New project" title="New project" ${active==="new"?'aria-current="page"':""}>
        ${icon("plus")} <span>New project</span>
      </a>

      <button class="sidebar-link" data-action="command" aria-label="Command menu" title="Command menu">
        ${icon("command")} <span>Command menu</span>
      </button>

      <div class="sidebar-bottom">

        <a href="#/settings"
          class="sidebar-link ${active==="settings"?"active":""}" aria-label="Settings" title="Settings" ${active==="settings"?'aria-current="page"':""}>
          ${icon("settings")} <span>Settings</span>
        </a>

        <button class="sidebar-link" data-action="sign-out" aria-label="Sign out" title="Sign out">
          ${icon("log-out")} <span>Sign out</span>
        </button>

        <div class="account">
          <div class="avatar">
            ${escapeHTML(username.charAt(0).toUpperCase())}
          </div>

          <div class="account-info">
            <strong>${escapeHTML(username)}</strong>
            <span>Personal workspace</span>
          </div>

          <a class="icon-btn" href="#/settings"
            aria-label="Account settings">
            ${icon("chevrons-up-down")}
          </a>
        </div>

      </div>
    </aside>
  `;
}

function appTop(title) {
  return `
    <header class="app-top">

      <div class="app-top-leading">

        <p>Workspace / ${escapeHTML(title)}</p>
      </div>

      <div class="app-top-actions">

        <button class="btn btn-ghost btn-small"
          data-action="command" aria-label="Ctrl K · Command menu">
          ${icon("search")}
          <span class="kbd">Ctrl K</span>
        </button>

        <a class="icon-btn" href="#/settings"
          aria-label="Account settings">
          ${icon("user-circle")}
        </a>

      </div>

    </header>
  `;
}

function projectCard(project) {
  return `
    <article class="project-card">

      <div class="project-preview">
        <div class="gallery-art creative-workspace" inert aria-hidden="true"><div class="single-artboard">${pageArtwork(project,project.pages[0].id,true)}</div></div>
        <button class="gallery-hit" data-action="open-project" data-id="${escapeHTML(project.id)}" aria-label="Open ${escapeHTML(project.name)}"><span class="gallery-open" aria-hidden="true">${icon("arrow-up-right")}</span></button>
      </div>

      <div class="project-meta">

        <button class="project-name"
          data-action="open-project"
          data-id="${escapeHTML(project.id)}">

          <strong>${escapeHTML(project.name)}</strong>

          <small>
            ${project.pages.length} ${project.pages.length===1?"page":"pages"} · ${escapeHTML(project.updated)}
          </small>

        </button>

        <button class="icon-btn"
          aria-label="Options for ${escapeHTML(project.name)}"
          aria-expanded="${state.menu===project.id}"
          data-action="project-menu"
          data-id="${escapeHTML(project.id)}">

          ${icon("more-horizontal")}

        </button>

      </div>

      ${state.menu===project.id ? `
        <div class="context-menu">

          <button data-action="open-project"
            data-id="${escapeHTML(project.id)}">
            ${icon("arrow-up-right")} Open project
          </button>

          <button data-action="rename-project"
            data-id="${escapeHTML(project.id)}">
            ${icon("pencil")} Rename (concept)
          </button>

          <button data-action="delete-project"
            data-id="${escapeHTML(project.id)}"
            style="color:var(--danger)">
            ${icon("trash-2")} Delete project
          </button>

        </div>
      ` : ""}

    </article>
  `;
}

function projectResults() {
  if (state.dashboardStatus==="loading") {
    return `
      <div class="projects-grid" aria-busy="true">
        ${Array.from({length:3},() =>
          `<div class="skeleton"></div>`
        ).join("")}
      </div>
    `;
  }

  if (state.dashboardStatus==="error") {
    return `
      <div class="empty-state" role="alert">
        ${icon("alert-circle")}
        <h3>Projects couldn't be loaded.</h3>
        <p>Your projects have not been deleted.</p>
        <button class="btn btn-primary"
          data-action="retry-projects">
          ${icon("refresh-cw")} Retry
        </button>
      </div>
    `;
  }

  const filtered = state.projects.filter(project =>
    project.name.toLowerCase().includes(state.search.toLowerCase())
  );
  if(state.projectOrder==="name")filtered.sort((a,b)=>a.name.localeCompare(b.name));

  if (!filtered.length) {
    return `
      <div class="empty-state">

        ${icon(state.search?"search":"folder-open")}

        <h3>
          ${state.search ? "No matching projects." :
            "Your studio is ready."}
        </h3>

        <p>
          ${state.search
            ? "Try searching for a different project."
            : "Create your first project and establish its design intent."}
        </p>

        ${state.search ? `
          <button class="btn btn-secondary"
            data-action="clear-search">
            Clear search
          </button>
        ` : `
          <a href="#/new" class="btn btn-primary">
            ${icon("plus")} Create a project
          </a>
        `}
      </div>
    `;
  }

  return `
    <div class="projects-grid ${state.view==="list"?"list":""}">
      ${filtered.map(projectCard).join("")}
    </div>
  `;
}

function dashboard() {
  return `
    <div class="app-shell studio-directory ${state.sidebarCollapsed?"sidebar-collapsed":"sidebar-expanded"}">

      ${sidebar("projects")}

      <main class="app-main" id="main-content">

        ${appTop("Projects")}

        <div class="dashboard">

          <div class="dashboard-heading directory-heading enter">
            <div><h1>Your studio.</h1><p>A home for everything you're creating.</p></div>
            <a href="#/new" class="btn btn-primary">${icon("plus")} New project</a>
          </div>
          <section class="studio-launchpad" aria-label="Start a new project">
            <a class="launchpad-main" href="#/new">
              <div class="launchpad-copy"><span class="launchpad-icon">${icon("plus")}</span><h2>${state.intake.name||state.intake.description?"Continue your idea.":"Start something new."}</h2><span>${state.intake.name||state.intake.description?"Resume your project brief":"Begin with a blank brief"} ${icon("arrow-up-right")}</span></div>
              <svg class="launchpad-art" viewBox="0 0 280 160" fill="none" aria-hidden="true" focusable="false">
                <path d="M156 -28C72 14 97 63 166 82S273 123 215 183" stroke="#536DAE" stroke-width="56" stroke-linecap="round"/>
                <path d="M156 -28C72 14 97 63 166 82S273 123 215 183" stroke="#8BA7FF" stroke-width="1.4"/>
                <path d="M179 -22C95 15 120 51 185 69S300 124 242 187" stroke="#C4D2FF" stroke-width="1.4"/>
                <path d="M135 -20C51 21 72 78 146 98S249 135 191 194" stroke="#C4D2FF" stroke-width="1.4"/>
              </svg>
            </a>
            <div class="launchpad-starters">
              <h2>Start with an idea</h2>
              ${intakePrompts.filter(item=>["portfolio","store","dashboard"].includes(item[0])).map(([id,title,keywords,brief,glyph])=>`<button class="launchpad-starter" data-action="start-studio-prompt" data-value="${id}"><span class="starter-icon">${icon(glyph)}</span><span>${title}</span>${icon("arrow-up-right")}</button>`).join("")}
            </div>
          </section>
          <div class="directory-gallery-heading">
            <h2>All projects <span id="directory-project-count">${state.dashboardStatus==="ready"?state.projects.length:""}</span></h2>
          </div>

          <div class="dashboard-toolbar">

            <div class="search-field">
              ${icon("search")}

              <input class="field"
                id="project-search"
                type="search"
                placeholder="Find a project..."
                aria-label="Search projects"
                value="${escapeHTML(state.search)}">
            </div>

            <div class="directory-toolbar-actions"><select id="project-order" aria-label="Sort projects"><option value="default" ${state.projectOrder==="default"?"selected":""}>Default order</option><option value="name" ${state.projectOrder==="name"?"selected":""}>Name A–Z</option></select>
            <div class="view-switcher">

              <button
                class="icon-btn ${state.view==="grid"?"active":""}"
                data-action="view" data-value="grid"
                aria-label="Grid view"
                aria-pressed="${state.view==="grid"}">
                ${icon("layout-grid")}
              </button>

              <button
                class="icon-btn ${state.view==="list"?"active":""}"
                data-action="view" data-value="list"
                aria-label="List view"
                aria-pressed="${state.view==="list"}">
                ${icon("list")}
              </button>

            </div></div>

          </div>

          <div id="project-results" aria-live="polite">
            ${projectResults()}
          </div>

          <details class="directory-demo-tools">
            <summary>Prototype testing tools</summary>
            <p>Projects are saved in this tab's session storage for the simulated account.</p>
            <button class="text-button" data-action="simulate-project-error">Test project loading failure</button>
          </details>

        </div>

      </main>
    </div>
  `;
}

function refreshProjects(animate = false) {
  const results = document.getElementById("project-results");
  if (!results) return;

  results.innerHTML = projectResults();
  const count=document.getElementById("directory-project-count");
  if(count)count.textContent=state.dashboardStatus==="ready"?String(state.projects.length):"";



  if(animate)results.querySelectorAll(".project-card").forEach(appear);
}

function retryProjects() {
  state.dashboardStatus = "loading";
  refreshProjects();

  const version = renderVersion;

  setTimeout(() => {
    if (
      version!==renderVersion ||
      !authenticated()
    ) return;

    loadProjects();

    refreshProjects(true);
  },450);
}

let actionTrigger=null,modalReturnFocus=null;
modal.addEventListener("close",()=>{
  if(!modal.open&&modalReturnFocus?.isConnected&&!modalReturnFocus.closest("[hidden],[inert]")){
    modalReturnFocus.focus({preventScroll:true});
  }
  modalReturnFocus=null;
});
function openModal(content) {
  if(!modal.open)modalReturnFocus=actionTrigger?.isConnected?actionTrigger:document.activeElement;
  modal.innerHTML = content;
  const title=modal.querySelector("h2");
  if(title){title.id="modal-title";modal.setAttribute("aria-labelledby",title.id);}
  modal.showModal();


  appear(modal);
}

function deleteProjectDialog(id) {
  if (!ensureSession()) return;

  const project = state.projects.find(p=>p.id===id);
  if (!project) return;

  openModal(`
    <h2>Delete project?</h2>

    <p>
      <strong>${escapeHTML(project.name)}</strong> and its
      simulated design history will be removed from this account.
      This action cannot be undone.
    </p>

    <div class="dialog-actions">

      <button class="btn btn-secondary"
        data-action="close-modal" autofocus>
        Cancel
      </button>

      <button class="btn btn-danger"
        data-action="confirm-delete"
        data-id="${escapeHTML(id)}">
        Delete project
      </button>

    </div>
  `);
}

function renameProjectDialog(id) {
  const project = state.projects.find(p=>p.id===id);
  if (!project) return;

  openModal(`
    <h2>Rename project</h2>

    <p style="margin-bottom:20px">
      Prototype-only concept.
    </p>

    <label class="field-label" for="rename-input">
      Project name
    </label>

    <input class="field" id="rename-input"
      maxlength="70"
      aria-describedby="rename-error" value="${escapeHTML(project.name)}">
    <p class="field-error" id="rename-error" role="alert" hidden></p>

    <div class="dialog-actions">

      <button class="btn btn-secondary"
        data-action="close-modal">
        Cancel
      </button>

      <button class="btn btn-primary"
        data-action="confirm-rename"
        data-id="${escapeHTML(id)}">
        Save name
      </button>

    </div>
  `);
}

/* =========================================================
   NEW PROJECT INTAKE
   ========================================================= */

const intakePrompts = [
  ["portfolio","Portfolio website","creative architecture freelance personal work","Build a portfolio website to showcase selected work, explain my services and help prospective clients get in touch.","layout-template"],
  ["store","Online store","ecommerce shop retail products fashion","Build an online store where customers can browse products, compare details, add items to a cart and complete purchases.","shopping-bag"],
  ["dashboard","SaaS dashboard","software analytics admin management data","Build a software dashboard where users can manage their work, track important metrics and find key actions quickly.","layout-dashboard"],
  ["landing","Product landing page","startup marketing launch waitlist business","Build a landing page that explains a product's value, demonstrates its key features and encourages visitors to sign up.","rocket"],
  ["learning","Learning platform","education courses student school elearning","Build a learning platform where students can discover courses, access lessons and track their progress.","book-open"],
  ["community","Community platform","social members forum events network","Build a community platform where members can discover discussions, share resources and participate in events.","users"],
  ["property","Real estate website","property agency listings houses apartments","Build a real estate website where visitors can browse property listings, filter by their needs and contact an agent.","house"],
  ["booking","Booking platform","appointments reservations schedule services","Build a booking platform where customers can discover services, choose available appointments and manage reservations.","calendar"]
];

function intakeNameKey(value) {
  return String(value||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();
}
function intakeNameStatus(value, exceptId=null) {
  const key=intakeNameKey(value);
  if(!key)return {kind:"empty",message:"Enter a project name to check availability."};
  if(String(value).trim().length>70)return {kind:"invalid",message:"Use a name of no more than 70 characters."};
  if(state.dashboardStatus!=="ready")return {kind:"unknown",message:"Cannot confirm availability. Return to Projects and retry loading."};
  if(state.projects.some(p=>p.id!==exceptId&&intakeNameKey(p.name)===key))return {kind:"taken",message:"That name is already used in your workspace."};
  return {kind:"available",message:"This name is available in your workspace."};
}
function intakeNameAlternatives(value) {
  if(intakeNameStatus(value).kind!=="taken")return "";
  const base=value.trim().slice(0,62);
  const options=[];
  for(let i=2;i<=20&&options.length<3;i++){
    const candidate=base+" "+i;
    if(intakeNameStatus(candidate).kind==="available")options.push(candidate);
  }
  return options.length?`<span>Try instead</span>${options.map(name=>`<button class="name-choice" data-action="intake-name-choice" data-value="${escapeHTML(name)}">${escapeHTML(name)}</button>`).join("")}`:"";
}
function refreshIntakeName() {
  const status=intakeNameStatus(state.intake.name);
  const node=document.getElementById("name-availability");
  if(node){
    node.className="name-availability "+status.kind;
    if(node.textContent!==status.message)node.textContent=status.message;
  }
  document.getElementById("project-title")?.setAttribute("aria-invalid",String(status.kind==="taken"||status.kind==="invalid"));
  const options=document.getElementById("name-alternatives");
  if(options)options.innerHTML=intakeNameAlternatives(state.intake.name);
  return status;
}
function filterIntakePrompts(value) {
  const query=value.trim().toLowerCase();
  let count=0;
  document.querySelectorAll(".studio-intake .prompt-option").forEach(button=>{
    button.hidden=!query.split(/\s+/).every(word=>button.dataset.search.includes(word));
    if(!button.hidden)count++;
  });
  const empty=document.getElementById("prompt-no-results");
  if(empty)empty.hidden=count!==0;
}
function applyIntakePrompt(id, fromGallery=false, confirmed=false) {
  if(!ensureSession()||(!fromGallery&&state.intakeStep!==1))return;
  const prompt=intakePrompts.find(item=>item[0]===id);
  if(!prompt)return;
  if(!confirmed && state.intake.description.trim() && state.intake.description!==prompt[3]){
    openModal(`<h2>Replace the current brief?</h2><p>Your project name and audience will stay the same.</p>
      <div class="dialog-actions"><button class="btn btn-secondary" data-action="close-modal" autofocus>Keep brief</button>
      <button class="btn btn-primary" data-action="confirm-prompt" data-value="${id}">Use ${escapeHTML(prompt[1])}</button></div>`);
    return;
  }
  if(fromGallery){
    state.intake.description=prompt[3];
    state.intakeStep=state.intake.name?1:0;
    go("/new");
    return;
  }
  const field=document.getElementById("project-description");
  if(!field)return;
  field.value=prompt[3];
  updateIntakeDraft(field);
  field.focus({preventScroll:true});
}
function resetIntakeDraft() {
  state.intakeStep=0;
  state.intake={name:"",description:"",audience:"Creative professionals"};
}
function persistIntakeDraft() {
  if(state.session && !state.restoring)writeStorage("quil-demo-brief:"+state.session.email,{step:state.intakeStep,...state.intake});
}
function restoreIntakeDraft() {
  resetIntakeDraft();
  const draft=readStorage("quil-demo-brief:"+state.session.email,null);
  if(!draft||typeof draft.name!=="string"||typeof draft.description!=="string"||typeof draft.audience!=="string")return;
  state.intake={name:draft.name.slice(0,70),description:draft.description.slice(0,1000),audience:draft.audience};
  state.intakeStep=Number.isInteger(draft.step)?Math.min(3,Math.max(0,draft.step)):0;
}

function intakePage() {
  const step = state.intakeStep;
  const steps = ["Name", "Brief", "Audience", "Blueprint"];
  const nameStatus = intakeNameStatus(state.intake.name);
  const pages = [
    ["Home","Introduce the product and its primary action"],
    ["About","Explain the product's purpose and approach"],
    ["Collection","Present core offerings and selected work"]
  ];
  const audiences = [
    ["Creative professionals","Designers, makers and independent creatives","palette"],
    ["Founders and small teams","People building and growing a product","users"],
    ["Design-conscious consumers","Customers who value thoughtful experiences","heart"],
    ["A general audience","A broad group of everyday users","globe"]
  ];
  let content = "";

  if (step===0) {
    content = `
      <h1 tabindex="-1">What are we calling it?</h1>
      <p class="intake-intro">Give your project a name. You can change it later.</p>
      <div class="intake-field name-field">
        <label class="field-label" for="project-title">Project name</label>
        <input class="field" id="project-title" maxlength="70" placeholder="e.g. Forma Studio"
          autocomplete="off" aria-describedby="name-availability name-scope" aria-invalid="${nameStatus.kind==="taken"||nameStatus.kind==="invalid"}" value="${escapeHTML(state.intake.name)}">
        <div id="name-availability" class="name-availability ${nameStatus.kind}" role="status" aria-live="polite">${escapeHTML(nameStatus.message)}</div>
        <p id="name-scope" class="brief-hint">Checked against projects in your demo account, not public names or domains.</p>
        <div id="name-alternatives" class="name-alternatives">${intakeNameAlternatives(state.intake.name)}</div>
      </div>
      <p class="intake-key-hint">Press Enter or Continue when you're ready.</p>
    `;
  }

  if (step===1) {
    content = `
      <h1 tabindex="-1">What do you want to build?</h1>
      <p class="intake-intro">Start with a suggested prompt, search for an idea or describe your own.</p>
      <div class="prompt-discovery">
        <label class="field-label" for="intake-search">Find a starting point</label>
        <div class="prompt-search">${icon("search")}<input class="field" id="intake-search" type="search" placeholder="Search portfolios, shops, apps…" autocomplete="off"></div>
        <div class="prompt-options" role="group" aria-label="Starter prompts">
          ${intakePrompts.map(([id,title,keywords,brief,glyph])=>`
            <button class="prompt-option" data-action="intake-prompt" data-value="${id}" data-search="${escapeHTML((title+" "+keywords+" "+brief).toLowerCase())}">
              <span class="prompt-option-icon">${icon(glyph)}</span><span>${title}</span>${icon("arrow-up-right")}
            </button>`).join("")}
        </div>
        <p id="prompt-no-results" hidden>No matching starter. Describe your own idea below.</p>
        <p class="brief-hint">Choosing a starter replaces the brief below. You can edit it freely.</p>
      </div>
      <div class="intake-field">
        <label class="field-label" for="project-description">Your product brief</label>
        <textarea class="field" id="project-description" maxlength="1000" placeholder="Describe the product in your own words…" aria-describedby="brief-hint">${escapeHTML(state.intake.description)}</textarea>
        <div class="brief-meta"><p class="brief-hint" id="brief-hint">At least 15 characters.</p><span id="brief-count">${state.intake.description.length}/1000</span></div>
      </div>
    `;
  }

  if (step===2) {
    content = `
      <h1 tabindex="-1">Who is it for?</h1>
      <p class="intake-intro">Choose the primary audience for <strong>${escapeHTML(state.intake.name)}</strong>.</p>
      <div class="intake-options" role="group" aria-label="Primary audience">
        ${audiences.map(([audience,description,glyph])=>`
          <button class="intake-option ${state.intake.audience===audience?"selected":""}"
            data-action="audience" data-value="${audience}" aria-pressed="${state.intake.audience===audience}">
            <span class="audience-icon">${icon(glyph)}</span>
            <span class="audience-copy"><strong>${audience}</strong><span>${description}</span></span>
            <span class="audience-selection" aria-hidden="true">${icon("check")}</span>
          </button>
        `).join("")}
      </div>
    `;
  }

  if (step===3) {
    content = `
      <h1 tabindex="-1">Review your blueprint.</h1>
      <p class="intake-intro">Confirm the proposed pages before creating your project. This is a fixed demonstration structure, not a live AI result.</p>
      <dl class="intake-review" aria-label="Your answers">
        <div><dt>Project name</dt><dd>${escapeHTML(state.intake.name)}</dd></div>
        <div><dt>Product brief</dt><dd>${escapeHTML(state.intake.description)}</dd></div>
        <div><dt>Audience</dt><dd>${escapeHTML(state.intake.audience)}</dd></div>
      </dl>
      <div class="intake-blueprint" aria-label="Proposed pages">
        ${pages.map(([name,description],i)=>`
          <div class="blueprint-row">
            <span class="blueprint-index">${String(i+1).padStart(2,"0")}</span>
            <span class="blueprint-icon">${icon("file")}</span>
            <div class="blueprint-detail"><strong>${name}</strong><p>${description}</p></div>
          </div>
        `).join("")}
      </div>
      <p class="blueprint-approval-note">${icon("info")} Approving creates a demo project with these three pages.</p>
    `;
  }

  return `
    <div class="app-shell studio-intake ${state.sidebarCollapsed?"sidebar-collapsed":"sidebar-expanded"}">
      ${sidebar("new")}
      <main class="app-main" id="main-content">
        ${appTop("New project")}
        <section class="intake">
          <ol class="intake-stepper" aria-label="Project creation progress">
            ${steps.map((label,i)=>`
              <li class="${i===step?"current":i<step?"done":""}" ${i===step?'aria-current="step"':""}>
                <span class="step-indicator" aria-hidden="true">${i<step?icon("check"):i+1}</span>
                <span>${label}</span>
              </li>
            `).join("")}
          </ol>
          <div class="intake-layout" data-step="${step}">
            <div class="intake-form">
              ${content}
              <div class="error-text" id="intake-error" role="alert" hidden></div>
              <div class="intake-actions">
                <button class="btn btn-ghost" data-action="intake-back">
                  ${icon("arrow-left")} ${step===0?"Cancel":"Back"}
                </button>
                <button class="btn btn-primary" data-action="intake-next">
                  ${step===3?"Approve and create":"Continue"} ${icon("arrow-right")}
                </button>
              </div>
            </div>

          </div>
        </section>
      </main>
    </div>
  `;
}

function updateIntakeStep(direction) {
  const section=document.querySelector(".studio-intake .intake");
  if(!section){render();return}
  const template=document.createElement("template");
  template.innerHTML=intakePage();
  const incoming=template.content.querySelector(".intake");
  const currentStepper=section.querySelector(".intake-stepper");
  const nextStepper=incoming.querySelector(".intake-stepper");
  // Update progress in place so the active underline and indicators can animate.
  Array.from(currentStepper.children).forEach((item,i)=>{
    const fresh=nextStepper.children[i];
    item.className=fresh.className;
    if(fresh.hasAttribute("aria-current"))item.setAttribute("aria-current","step");
    else item.removeAttribute("aria-current");
    item.querySelector(".step-indicator").innerHTML=fresh.querySelector(".step-indicator").innerHTML;
  });
  const layout=incoming.querySelector(".intake-layout");
  layout.dataset.direction=direction;
  section.querySelector(".intake-layout").replaceWith(layout);

  layout.querySelector("h1")?.focus({preventScroll:true});
  currentStepper.scrollIntoView({block:"start",behavior:"instant"});
}

function selectIntakeAudience(button,value) {
  if(state.intakeStep!==2||!ensureSession())return;
  const group=button.closest(".intake-options");
  if(!group)return;
  state.intake.audience=value;
  group.querySelectorAll("[data-action='audience']").forEach(item=>{
    const selected=item===button;
    item.classList.toggle("selected",selected);
    item.setAttribute("aria-pressed",String(selected));
  });
}

function updateIntakeDraft(target) {
  if(!target.closest(".studio-intake"))return;
  if(target.id==="project-title"&&state.intakeStep===0){state.intake.name=target.value;refreshIntakeName();}
  else if(target.id==="project-description"&&state.intakeStep===1)state.intake.description=target.value;
  else return;
  const count=document.getElementById("brief-count");
  if(count)count.textContent=state.intake.description.length+"/1000";
  const ready=intakeNameStatus(state.intake.name).kind==="available"&&state.intake.description.trim().length>=15;
  const error=document.getElementById("intake-error");
  if(error&&(state.intakeStep===0?intakeNameStatus(state.intake.name).kind==="available":ready))error.hidden=true;
}

function intakeNext() {
  if (!ensureSession()) return;

  if(state.intakeStep===0) {
    state.intake.name=document.getElementById("project-title").value.trim();
    const status=refreshIntakeName();
    if(status.kind!=="available"){
      showError("intake-error",status.message);
      document.getElementById("project-title")?.focus();
      return;
    }
  }
  if(state.intakeStep===1) {
    state.intake.description=document.getElementById("project-description").value.trim();
    if(state.intake.description.length<15){
      showError("intake-error","Describe your product in at least 15 characters.");
      document.getElementById("project-description")?.focus();
      return;
    }
  }
  if(state.intakeStep<3) {
    state.intakeStep++;
    updateIntakeStep("forward");
    return;
  }
  // Recheck before creating, rather than relying on an earlier availability result.
  if(state.dashboardStatus==="ready")loadProjects();
  const status=intakeNameStatus(state.intake.name);
  if(status.kind!=="available"){
    state.intakeStep=0;
    updateIntakeStep("back");
    showError("intake-error",status.message);
    return;
  }
  if(state.intake.description.trim().length<15){
    state.intakeStep=1;
    updateIntakeStep("back");
    showError("intake-error","Describe your product in at least 15 characters.");
    return;
  }

  const project = {
    id: window.crypto?.randomUUID?.() || "project-"+Date.now(),
    name: state.intake.name,
    description: state.intake.description,
    audience: state.intake.audience,
    title: state.intake.name + ". Designed with intention.",
    accent: "#45654f",
    theme: "forma",
    revision: 1,
    updated: "Just created",
    pages: initialPages(),
    rules: []
  };

  state.projects.unshift(project);

  if (!saveProjects()) {
    state.projects.shift();
    showError("intake-error","Could not save this project. Your brief is still here. Check browser storage and try again.");
    return;
  }

  resetIntakeDraft();
  persistIntakeDraft();

  go("/p/"+project.id);
  toast("Blueprint approved. Your workspace is ready.");
}

/* =========================================================
   WORKSPACE AND PERSISTENCE
   ========================================================= */

function statusMarkup() {
  const local = {
    saved: ["check-circle-2","Saved locally","good"],
    saving: ["loader-circle","Saving locally…",""],
    error: ["alert-circle","Local save failed","bad"],
    unsaved: ["circle","Unsaved changes","warn"]
  }[state.localStatus];

  const cloud = {
    synced: ["cloud","Synced (demo)","good"],
    syncing: ["refresh-cw","Syncing…",""],
    offline: ["cloud-off","Offline","warn"],
    error: ["alert-circle","Sync failed","bad"],
    conflict: ["git-compare","Revision conflict","warn"],
    pending: ["cloud-upload","Pending sync","warn"]
  }[state.cloudStatus];

  return `
    <span class="editor-status ${local[2]}">
      ${icon(local[0])} ${local[1]}
    </span>

    <span class="editor-status ${cloud[2]}">
      ${icon(cloud[0])} ${cloud[1]}
    </span>
  `;
}

function bannerMarkup() {
  if (state.localStatus==="error") {
    if(changedStorage)return `<div class="editor-banner" role="alert">The saved collection changed. Keep both versions by saving your edits as a copy.
      <button class="btn btn-secondary btn-small" data-action="save-recovered">Save recovered copies</button></div>`;
    return `
      <div class="editor-banner" role="alert">
        Local saving failed. Your edits remain in memory
        while this page is open.
        <button class="btn btn-secondary btn-small"
          data-action="retry-sync">
          Retry save
        </button>
      </div>
    `;
  }

  if (state.cloudStatus==="conflict") {
    return `
      <div class="editor-banner" role="alert">

        <span>
          <strong>Simulated revision conflict.</strong>
          Your pending edits are preserved in the prototype.
          No remote changes have been overwritten.
        </span>

        <button class="btn btn-secondary btn-small"
          data-action="conflict-recovery">
          Review recovery
        </button>

      </div>
    `;
  }

  if (state.cloudStatus==="error") {
    return `
      <div class="editor-banner" role="alert">

        Your local edits are retained. Cloud synchronization
        could not be completed.

        <button class="btn btn-secondary btn-small"
          data-action="retry-sync">
          ${icon("refresh-cw")} Retry sync
        </button>

      </div>
    `;
  }

  if (state.cloudStatus==="offline") {
    return `
      <div class="editor-banner" role="status">
        Offline. Changes remain local to this prototype.
        They have not synchronized.
      </div>
    `;
  }

  return "";
}

function pageThumbnail(project,name,index) {
  const label=escapeHTML(pageInfo(project,name).name);
  return `<div class="thumbnail-tile">
    <span class="thumbnail-art" aria-hidden="true" inert><span class="single-artboard">${pageArtwork(project,name,true)}</span></span>
    <button class="page-thumbnail ${state.selectedPage===name?"selected":""}" data-action="page" data-value="${name}" aria-pressed="${state.selectedPage===name}">
    <span class="thumbnail-label"><span>${index+1}</span> ${label}</span></button></div>`;
}
function workspaceViewMenu() {
  const options=[["left","Pages and layers"],["right","Inspector"],["header","Project bar"],["modes","Mode bar"],["tools","Editing tools"],["pages","Page thumbnails"],["status","Status bar"]];
  return `<div class="workspace-view-anchor" id="workspace-view-anchor">
    <details class="workspace-view-menu" ${state.canvasFocus?"hidden":""}>
      <summary class="view-control">${icon("sliders-horizontal")} View</summary>
      <div class="workspace-view-options">
        ${options.map(([key,label])=>`<button data-action="workspace-visibility" data-value="${key}" aria-pressed="${key==="left"||key==="right"?state.editorPanels[key]:state.editorChrome[key]}"><span>${label}</span><span class="visibility-check">${icon("check")}</span></button>`).join("")}
      </div>
    </details>
  </div>`;
}
function workspaceViewControls() {
  return `<div class="canvas-view-dock"><button class="view-control" data-action="assets-toggle" aria-expanded="${assetPanelOpen}" aria-controls="workspace-assets">${icon("shapes")} Assets</button><button class="view-control focus-control" data-action="canvas-focus" aria-pressed="${state.canvasFocus}" title="Toggle focus mode (Shift+F)">${icon("maximize-2")} <span>${state.canvasFocus?"Exit focus":"Focus"}</span></button></div>`;
}
function editorSurface(project) {
  const pageNames=project.pages.map(page=>page.id);
  if (state.mode==="Design") {
    return `
      <section class="single-canvas-shell" aria-label="Page workspace">
        <div class="canvas" id="editor-canvas" tabindex="0" aria-label="Design canvas. Scroll to explore the current page. Page Up and Page Down switch pages.">
          <div class="canvas-content" id="active-canvas-content">${artboards(project)}</div>
        </div>
        ${canvasImageToolbar()}
        ${assetsPanel()}
        <div class="edge-island bottom-island" id="bottom-island" data-island="bottom">
          <div class="island-expanded" id="bottom-island-content" inert>
        <div class="canvas-tools-dock" id="canvas-tools-dock" ${state.editorChrome.tools?"":"hidden"}>
          ${canvasToolbar()}
          <button class="view-control" data-action="assets-toggle" aria-expanded="${assetPanelOpen}" aria-controls="workspace-assets">${icon("shapes")} Assets</button>
          <button class="view-control" data-action="object-multi" aria-pressed="${multiObjects}" title="Additive selection">${icon("layers")} Multi</button><button class="view-control" data-action="object-insert" data-value="rectangle" title="Add rectangle">${icon("square")}</button><button class="view-control" data-action="object-insert" data-value="ellipse" title="Add ellipse">${icon("circle")}</button>
          <div class="canvas-zoom-controls">
            <button class="view-control" data-action="canvas-width" aria-pressed="${state.canvasFit&&state.canvasFitMode==="width"}" title="Fit page width">Width</button>
            <button class="view-control" data-action="canvas-fit" aria-pressed="${state.canvasFit&&state.canvasFitMode==="page"}" title="Fit entire page">${icon("scan")} Fit</button>
            <span id="canvas-zoom-value">${state.zoom}%</span>
          </div>
          <button class="icon-btn dock-close" data-action="workspace-visibility" data-value="tools" aria-label="Hide editing tools" title="Hide editing tools">${icon("x")}</button>
        </div>
        <nav class="page-navigator page-filmstrip" id="canvas-page-strip" aria-label="Canvas page navigation" ${state.editorChrome.pages?"":"hidden"}>
          <div class="page-strip-heading">
            <span id="page-position" class="page-position" aria-live="polite">Page ${pageNames.indexOf(state.selectedPage)+1} of ${pageNames.length}</span>
            <button class="view-control" data-action="manage-page">Manage page</button>
            <button class="icon-btn dock-close" data-action="workspace-visibility" data-value="pages" aria-label="Hide page thumbnails" title="Hide page thumbnails">${icon("chevron-down")}</button>
          </div>
          <div class="page-strip-content">
            <button class="icon-btn page-arrow" data-action="page-adjacent" data-value="-1" aria-label="Previous page" ${pageNames.indexOf(state.selectedPage)===0?"disabled":""}>${icon("chevron-left")}</button>
            <div class="page-thumbnails">${pageNames.map((name,index)=>pageThumbnail(project,name,index)).join("")}</div>
            <button class="icon-btn page-arrow" data-action="page-adjacent" data-value="1" aria-label="Next page" ${pageNames.indexOf(state.selectedPage)===pageNames.length-1?"disabled":""}>${icon("chevron-right")}</button>
          </div>
        </nav>
        ${workspaceStatusBar(project)}
          </div>
          <button class="island-handle" data-action="edge-island" data-value="bottom" aria-expanded="false" aria-controls="bottom-island-content" aria-labelledby="island-page-label" aria-label="Show page navigation and editing tools"><span class="island-grip"></span><span id="island-page-label">${escapeHTML(pageInfo(project,state.selectedPage).name)} · ${pageNames.indexOf(state.selectedPage)+1}/${pageNames.length}</span>${icon("chevron-up")}</button>
        </div>
      </section>
    `;
  }

}

function workspaceContextContent(project,kind) {
  if (kind==="Blueprint") {
    return `
      <section class="editor-surface">
        <h2>Product blueprint</h2>

        <p>${escapeHTML(project.description)}</p>

        ${project.pages.map(({id,name},i)=>`
          <div class="blueprint-row">
            <span class="label muted">0${i+1}</span>
            ${icon("file")}
            <strong>${escapeHTML(name)}</strong>
            <button class="btn btn-ghost btn-small"
              style="margin-left:auto"
              data-action="page" data-value="${id}">
              Open ${icon("arrow-up-right")}
            </button>
          </div>
        `).join("")}
      </section>
    `;
  }

  if (kind==="Review") {
    return `
      <section class="editor-surface">

        <h2>Design proposals</h2>

        <p>
          Compare the proposed change with your current
          visual identity. Nothing is approved automatically.
        </p>

        ${state.proposal
          ? proposalCard()
          : `
            <div class="empty-state">
              ${icon("sparkles")}
              <h3>No pending proposals.</h3>
              <p>Generate a sample proposal to review.</p>
              <button class="btn btn-primary"
                data-action="generate-proposal">
                Generate proposal
              </button>
            </div>
          `
        }

      </section>
    `;
  }

  return `
    <section class="editor-surface">

      <h2>Approved rules</h2>

      <p>
        Design decisions are recorded with their intended
        scope in this prototype.
      </p>

      ${(project.rules||[]).length
        ? project.rules.map(rule=>`
          <div class="blueprint-row">

            <span style="color:var(--success)">
              ${icon("check-circle-2")}
            </span>

            <div style="flex:1">
              <strong>${escapeHTML(rule.name)}</strong>
              <p>${escapeHTML(rule.scope)}</p>
            </div>

            <span class="mono muted" style="font-size:12px">
              ${escapeHTML(rule.value)}
            </span>

          </div>
        `).join("")
        : `
          <div class="empty-state">
            <h3>No approved decisions yet.</h3>
            <p>Approve a proposal to record your first rule.</p>
          </div>
        `
      }

    </section>
  `;
}

function workspaceStatusBar(project) {
  return `
      <footer class="editor-footer" id="workspace-status" ${state.mode==="Design"&&!state.editorChrome.status?"hidden":""}>

        <span id="workspace-revision">
          REVISION ${String(project.revision).padStart(3,"0")}
          · ${state.zoom}%
        </span>

        <div class="flex items-center gap-3">

          <label for="scenario-select">Demo state:</label>

          <select id="scenario-select">

            ${[
              ["normal","Connected"],
              ["offline","Offline"],
              ["error","Sync failure"],
              ["conflict","Revision conflict"],
              ["local-error","Local save failure"],
              ["expired","Session expired"]
            ].map(([value,label])=>`
              <option value="${value}"
                ${state.scenario===value?"selected":""}>
                ${label}
              </option>
            `).join("")}

          </select>

        </div>

      </footer>
  `;
}

function workspace(project) {
  const headlinePage=pageInfo(project,"Home")||project.pages[0];
  return `
    <main class="editor creative-workspace ${state.mode==="Design"?"canvas-first":""} ${state.canvasFocus&&state.mode==="Design"?"canvas-focus-mode":""}" id="main-content">
      ${workspaceViewMenu()}

      <div class="edge-island top-island" id="top-island" data-island="top">
        <button class="island-handle" data-action="edge-island" data-value="top" aria-expanded="false" aria-controls="top-island-content" aria-labelledby="island-mode-label" aria-label="${state.canvasFocus?"Exit focus":"Show workspace navigation"}"><span class="island-grip"></span><span id="island-mode-label">${state.canvasFocus?"Exit focus":escapeHTML(project.name)+" · "+state.mode}</span>${icon("chevron-down")}</button>
        <div class="island-expanded" id="top-island-content" ${state.mode==="Design"?"inert":""}>
      <header class="editor-header" id="workspace-header" ${state.mode==="Design"&&!state.editorChrome.header?"hidden":""}>

        <div class="editor-name">

          <a class="icon-btn" href="#/projects"
            aria-label="Back to projects">
            ${icon("arrow-left")}
          </a>

          <strong>${escapeHTML(project.name)}</strong>

        </div>

        <div class="editor-statuses"
          id="editor-statuses" aria-live="polite">
          ${statusMarkup()}
        </div>

        <div class="editor-actions">

          <button class="icon-btn"
            data-action="undo"
            aria-label="Undo"
            title="Undo (Ctrl Z)">
            ${icon("undo-2")}
          </button>

          <button class="icon-btn"
            data-action="redo"
            aria-label="Redo"
            title="Redo (Ctrl Shift Z)">
            ${icon("redo-2")}
          </button>

          <button class="icon-btn"
            data-action="command"
            aria-label="Open command palette">
            ${icon("command")}
          </button>

          <button class="icon-btn"
            data-action="sign-out"
            aria-label="Sign out">
            ${icon("log-out")}
          </button>

        </div>

      </header>

      <nav class="editor-modes" id="workspace-modes" aria-label="Workspace mode" ${state.mode==="Design"&&!state.editorChrome.modes?"hidden":""}>
        <button class="panel-toggle" data-action="toggle-editor-panel" data-value="left" aria-controls="workspace-pages" aria-expanded="${state.editorPanels.left}" aria-label="${state.editorPanels.left?"Hide":"Show"} pages and layers" title="${state.editorPanels.left?"Hide":"Show"} pages and layers">${icon("panel-left")} <span>Pages</span></button>

        ${["Blueprint","Design","Review","Rules"].map(mode=>`
          <button class="${(state.workspaceContext||"Design")===mode?"active":""}"
            data-action="editor-mode"
            data-value="${mode}" ${mode==="Design"?`aria-pressed="${!state.workspaceContext}"`:`aria-expanded="${state.workspaceContext===mode}" aria-controls="workspace-context"`}>
            ${mode} ${mode==="Design"?"":icon("chevron-down")}
          </button>
        `).join("")}
        <button class="panel-toggle inspector-toggle" data-action="toggle-editor-panel" data-value="right" aria-controls="workspace-inspector" aria-expanded="${state.editorPanels.right}" aria-label="${state.editorPanels.right?"Hide":"Show"} inspector" title="${state.editorPanels.right?"Hide":"Show"} inspector">${icon("panel-right")} <span>Inspector</span></button>
      </nav>
      ${state.mode==="Design"?workspaceViewControls():""}
        </div>
      </div>

      <div id="editor-banner">
        ${bannerMarkup()}
      </div>
      <aside class="workspace-context" id="workspace-context" aria-label="Workspace details" ${state.workspaceContext&&!state.canvasFocus?"":"hidden"}>
        ${state.workspaceContext?workspaceContextMarkup(project,state.workspaceContext):""}
      </aside>

      <div class="editor-body ${state.editorPanels.left?"":"panel-left-closed"} ${state.editorPanels.right?"":"panel-right-closed"}" id="editor-body">

        <aside class="editor-left" id="workspace-pages" aria-label="Pages and layers" ${state.editorPanels.left?"":"hidden"}>

          <div class="panel-heading">
            Pages
            <button class="icon-btn dock-close" data-action="toggle-editor-panel" data-value="left" aria-label="Hide pages and layers" title="Hide pages and layers">${icon("x")}</button>
          </div>

          ${project.pages.map(({id:name,name:label})=>`
            <button class="layer
              ${state.selectedPage===name?"selected":""}"
              data-action="page"
              data-value="${name}" aria-pressed="${state.selectedPage===name}">
              ${icon("file")} ${escapeHTML(label)}
            </button>
          `).join("")}

          <div class="panel-divider"></div>

          <button class="layer" data-action="manage-page">${icon("files")} Manage page</button>
          <div class="panel-heading">Layers</div>

          <div id="object-layers">${objectLayers(project)}</div>

          <div class="panel-divider"></div>

          <div class="panel-heading">Decisions</div>

          <button class="layer"
            data-action="editor-mode" data-value="Rules">
            ${icon("check-circle-2")}
            ${(project.rules||[]).length} approved rules
          </button>

          <div class="resize-handle left"
            data-resize="left" aria-hidden="true"></div>

        </aside>

        ${editorSurface(project)}

        <aside class="editor-right" id="workspace-inspector" aria-label="Property inspector" ${state.editorPanels.right?"":"hidden"}>

          <div class="inspector-heading"><h3>Inspector</h3><button class="icon-btn dock-close" data-action="toggle-editor-panel" data-value="right" aria-label="Hide inspector" title="Hide inspector">${icon("x")}</button></div>

          <div class="inspector-field">

            <label class="field-label" for="headline-input">
              ${escapeHTML(headlinePage.name)} headline
            </label>

            <textarea class="field" id="headline-input" data-page="${headlinePage.id}"
              maxlength="120"
              style="min-height:76px"
            >${escapeHTML(canvasPageData(project,headlinePage.id).heading)}</textarea>

            <button class="btn btn-secondary btn-small"
              style="width:100%;margin-top:9px"
              data-action="apply-headline">
              Apply edit
            </button>

          </div>

          <div class="inspector-field">

            <div class="flex items-center justify-between gap-3">

              <span class="field-label" style="margin:0">
                Primary colour
              </span>

              <input type="color"
                id="project-accent"
                aria-label="Product primary colour"
                value="${escapeHTML(project.accent)}"
                style="width:40px;height:30px;border:0;
                  background:none;cursor:pointer">

            </div>

          </div>

          <div class="inspector-field">

            <div class="inspector-title">
              Design intelligence ${icon("sparkles")}
            </div>

            <div id="inspector-proposal">${inspectorProposalMarkup()}</div>

          </div>

          <div class="prototype-note">
            Design edits and sync operations are simulated.
          </div>

          <div class="resize-handle right"
            data-resize="right" aria-hidden="true"></div>

        </aside>

      </div>

      ${state.mode==="Design"?"":workspaceStatusBar(project)}

    </main>
  `;
}

function refreshStatus() {
  const status = document.getElementById("editor-statuses");
  const banner = document.getElementById("editor-banner");

  if (status) status.innerHTML=statusMarkup();
  if (banner) banner.innerHTML=bannerMarkup();


}

function mutateProject(changes,refresh=true) {
  if (!ensureSession()) return;

  const project = currentProject();
  if (!project) return;

  state.history.push(JSON.stringify(project));
  state.future=[];

  Object.assign(project,changes);

  project.revision++;
  project.updated="Just edited";

  simulateSave();
  if(refresh)render();
  else {
    const miniature=document.querySelector('.page-thumbnail[data-value="'+CSS.escape(state.selectedPage)+'"]')?.parentElement.querySelector(".single-artboard");
    if(miniature)miniature.innerHTML=pageArtwork(project,state.selectedPage,true);
  }
}

function simulateSave() {
  clearTimeout(syncTimer);

  pendingLocal = true;
  const saved = state.scenario !== "local-error" && saveProjects();
  state.localStatus = saved ? "saved" : "error";

  updateDemoSync(saved);
}

function updateDemoSync(saved) {
  clearTimeout(syncTimer);
  const modes={offline:"offline",error:"error",conflict:"conflict"};
  state.cloudStatus=saved?(modes[state.scenario]||"syncing"):"pending";
  const key=projectKey()+":sync:"+state.currentId;
  const record=()=>writeStorage(key,{scenario:state.scenario,cloud:state.cloudStatus});
  record();
  refreshStatus();
  if(state.cloudStatus!=="syncing")return;
  syncTimer=setTimeout(()=>{
    if(!authenticated()||key!==projectKey()+":sync:"+state.currentId)return;
    state.cloudStatus="synced";
    record();
    refreshStatus();
  },600);
}

function undoRedo(redo=false) {
  if (!ensureSession()) return;

  const project=currentProject();
  const source=redo?state.future:state.history;
  const target=redo?state.history:state.future;

  if (!project || !source.length) {
    toast(redo?"Nothing to redo.":"Nothing to undo.");
    return;
  }

  target.push(JSON.stringify(project));

  const previous=JSON.parse(source.pop());
  const revision=project.revision+1;

  const restored={...previous,revision};
  state.projects[state.projects.indexOf(project)]=restored;
  state.proposal=restored.proposal||null;

  simulateSave();
  render();
}

function setScenario(value) {
  if (!ensureSession()) return;

  state.scenario=value;

  if (value==="expired") {
    expireSession();
    return;
  }

  simulateSave();
}

function generateProposal() {
  if (!ensureSession()) return;

  state.proposal={
    name:"Primary action colour",
    value:"#465C99"
  };
  mutateProject({proposal:state.proposal},false);

  if(state.workspaceContext!=="Review")showWorkspaceContext("Review",false);
  refreshProposalUI();

  toast("Sample design proposal is ready for review.");
}

function approveProposal() {
  if (!ensureSession() || !state.proposal) return;

  const project=currentProject();
  if (!project) return;

  const scope=document.getElementById("editor-scope")?.value
    ||"global";

  if (scope==="page") {
    toast(
      "Page-scoped rules require the real Quil resolver. " +
      "Only global colour changes are simulated here."
    );
    return;
  }

  const rules=[
    ...(project.rules||[]),
    {
      name:state.proposal.name,
      value:state.proposal.value,
      scope:"Entire product"
    }
  ];

  const accent=state.proposal.value;

  state.proposal=null;

  mutateProject({accent,rules,proposal:null},false);
  document.querySelectorAll(".creative-workspace .frame-document").forEach(node=>node.style.setProperty("--project-accent",accent));
  const picker=document.getElementById("project-accent");
  if(picker)picker.value=accent;
  const ruleLink=document.querySelector('#workspace-pages [data-action="editor-mode"][data-value="Rules"]');
  if(ruleLink)ruleLink.innerHTML=icon("check-circle-2")+" "+rules.length+" approved rules";
  refreshProposalUI();

  animatePropagation();

  toast("Global design decision approved.");
}

function animatePropagation() {
  const boards=document.getElementById("artboards");

  if (!boards) return;

  boards.classList.remove("pulse-active");
  void boards.offsetWidth;
  boards.classList.add("pulse-active");


}

function approveDemo() {
  state.demoAccent="#465C99";
  state.demoApproved=true;

  document.querySelectorAll(".frame-document").forEach(node=>{
    node.style.setProperty("--project-accent",state.demoAccent);
  });

  const result=document.getElementById("demo-result");

  if(result) {
    result.textContent=
      "Decision approved. All three screens updated.";
    result.style.color="var(--success)";
  }

  animatePropagation();
  toast("One decision. Three connected screens.");
}

function inspectorProposalMarkup() {
  return state.proposal?`<p class="muted" style="font-size:13px">A sample proposal is ready.</p><button class="btn btn-accent btn-small" style="width:100%;margin-top:12px" data-action="editor-mode" data-value="Review">${icon("sparkles")} Review proposal</button>`:
    `<p class="muted" style="font-size:13px;line-height:1.6">Explore a new direction without altering approved work.</p><button class="btn btn-accent btn-small" style="width:100%;margin-top:12px" data-action="generate-proposal">${icon("sparkles")} Generate proposal</button>`;
}
function workspaceContextMarkup(project,kind) {
  return `<div class="context-topline"><span>${escapeHTML(kind)}</span><button class="icon-btn" data-action="close-workspace-context" aria-label="Close ${escapeHTML(kind)}" title="Close">${icon("x")}</button></div>${workspaceContextContent(project,kind)}`;
}
function positionWorkspaceContext() {
  const panel=document.getElementById("workspace-context"),root=document.querySelector(".creative-workspace");
  if(!panel||panel.hidden||!root)return;
  const anchor=root.querySelector('#workspace-modes [data-value="'+state.workspaceContext+'"]');
  const nav=root.querySelector("#top-island .island-expanded");
  const rect=root.getBoundingClientRect(),shown=nav&&root.querySelector("#top-island.is-open");
  const w=panel.offsetWidth;
  const target=shown&&anchor&&!anchor.closest("[hidden]")?anchor.getBoundingClientRect():null;
  const top=shown?Math.max(44,nav.getBoundingClientRect().bottom-rect.top+8):44;
  panel.style.top=Math.min(top,Math.max(44,rect.height-230))+"px";
  panel.style.left=Math.max(12,Math.min(rect.width-w-12,target?target.left-rect.left:rect.width-w-16))+"px";
  const available=rect.height-parseFloat(panel.style.top)-16;
  panel.style.maxHeight=Math.max(100,Math.min(available,rect.height*(rect.width<=650?.46:.72)))+"px";
}
function syncContextButtons() {
  document.querySelectorAll('#workspace-modes [data-action="editor-mode"]').forEach(button=>{
    const mode=button.dataset.value,active=(state.workspaceContext||"Design")===mode;
    button.classList.toggle("active",active);
    button.setAttribute(mode==="Design"?"aria-pressed":"aria-expanded",String(active));
  });
}
function closeWorkspaceContext(restoreFocus=false) {
  const panel=document.getElementById("workspace-context"),previous=state.workspaceContext;
  state.workspaceContext=null;
  if(panel){
    if(restoreFocus||panel.contains(document.activeElement)){
      const anchor=document.querySelector('#workspace-modes [data-value="'+previous+'"]');
      (anchor&&!anchor.closest("[inert],[hidden]")?anchor:document.querySelector("#top-island .island-handle"))?.focus({preventScroll:true});
    }
    panel.hidden=true;
  }
  syncContextButtons();
}
function showWorkspaceContext(kind,toggle=true) {
  if(!["Blueprint","Design","Review","Rules"].includes(kind)||!ensureSession())return;
  if(kind==="Design"||(toggle&&state.workspaceContext===kind)){closeWorkspaceContext(true);return;}
  const project=currentProject(),panel=document.getElementById("workspace-context");
  if(!project||!panel)return;
  state.workspaceContext=kind;
  panel.innerHTML=workspaceContextMarkup(project,kind);
  panel.hidden=false;
  syncContextButtons();
  if(innerWidth<=650)setEdgeIsland(document.getElementById("top-island"),false);
  positionWorkspaceContext();
  panel.scrollTop=0;
  panel.querySelector(".context-topline button")?.focus({preventScroll:true});
}
function refreshProposalUI() {
  const inspector=document.getElementById("inspector-proposal");
  if(inspector)inspector.innerHTML=inspectorProposalMarkup();
  if(state.workspaceContext==="Review")showWorkspaceContext("Review",false);

}

function setEdgeIsland(island,open) {
  if(!island||state.mode!=="Design")return;
  const handle=island.querySelector(".island-handle"),content=island.querySelector(".island-expanded");
  if(!handle||!content)return;
  if(open&&state.canvasFocus)return;
  if(!open&&content.contains(document.activeElement))handle.focus({preventScroll:true});
  island.classList.toggle("is-open",open);
  content.inert=!open;
  handle.setAttribute("aria-expanded",String(open));
  if(island.dataset.island==="top"&&state.workspaceContext)requestAnimationFrame(positionWorkspaceContext);
  if(!state.canvasFocus)handle.setAttribute("aria-label",(open?"Hide ":"Show ")+(island.dataset.island==="top"?"workspace navigation":"page navigation and editing tools"));
}
function closeEdgeIslands() {
  document.querySelectorAll(".canvas-first .edge-island.is-open").forEach(island=>setEdgeIsland(island,false));
}
function setupEdgeIslands() {
  document.querySelectorAll(".canvas-first .edge-island").forEach(island=>{
    const handle=island.querySelector(".island-handle");
    let timer,openedByHover=false;
    const cancel=()=>clearTimeout(timer);
    const reveal=event=>{
      if(event.pointerType==="touch"||state.canvasFocus)return;
      cancel();
      if(!island.classList.contains("is-open")){openedByHover=true;setEdgeIsland(island,true);}
    };
    island.addEventListener("pointerenter",reveal);
    island.addEventListener("transitionend",event=>{if(island.dataset.island==="top"&&event.target===island.querySelector(".island-expanded")&&event.propertyName==="transform"&&state.workspaceContext)positionWorkspaceContext();});
    island.addEventListener("pointerleave",event=>{
      if(event.pointerType==="touch")return;
      cancel();
      timer=setTimeout(()=>{
        if(!island.isConnected||island.matches(":hover")||island.querySelector(".island-expanded :focus-visible")||(island.dataset.island==="top"&&state.workspaceContext))return;
        setEdgeIsland(island,false);openedByHover=false;
      },280);
    });
    // A wheel gesture over the compact indicator reveals controls, not a page change.
    handle.addEventListener("wheel",()=>{cancel();if(!state.canvasFocus)setEdgeIsland(island,true);},{passive:true});
    handle.addEventListener("click",event=>{
      if(openedByHover&&event.detail!==0){event.stopPropagation();openedByHover=false;return;}
      openedByHover=false;
    });
    island.addEventListener("focusout",()=>{
      cancel();timer=setTimeout(()=>{if(island.isConnected&&!island.contains(document.activeElement)&&!island.matches(":hover")&&!(island.dataset.island==="top"&&state.workspaceContext))setEdgeIsland(island,false);},280);
    });
  });
}

function syncWorkspaceView() {
  const root=document.querySelector(".creative-workspace");
  if(!root)return;
  root.classList.toggle("canvas-focus-mode",state.canvasFocus&&state.mode==="Design");
  const button=root.querySelector(".focus-control");
  if(button){button.setAttribute("aria-pressed",String(state.canvasFocus));button.querySelector("span").textContent=state.canvasFocus?"Exit focus":"Focus";}
  const menu=root.querySelector(".workspace-view-menu");
  if(menu){menu.hidden=state.canvasFocus;if(state.canvasFocus)menu.open=false;}
  root.querySelectorAll(".workspace-view-options button").forEach(item=>{
    const key=item.dataset.value;
    item.setAttribute("aria-pressed",String(key==="left"||key==="right"?state.editorPanels[key]:state.editorChrome[key]));
  });
}
function toggleWorkspaceVisibility(key) {
  if(state.mode!=="Design")return;
  if(key==="left"||key==="right"){setEditorPanel(key,!state.editorPanels[key]);return;}
  if(!Object.hasOwn(state.editorChrome,key))return;
  const ids={header:"workspace-header",modes:"workspace-modes",tools:"canvas-tools-dock",pages:"canvas-page-strip",status:"workspace-status"};
  const node=document.getElementById(ids[key]);
  if(!node)return;
  state.editorChrome[key]=!state.editorChrome[key];
  if(!state.editorChrome[key]&&node.contains(document.activeElement))document.querySelector(".workspace-view-menu summary")?.focus({preventScroll:true});
  node.hidden=!state.editorChrome[key];
  writeStorage("quil-demo-chrome-"+key,state.editorChrome[key]);
  syncWorkspaceView();
  requestAnimationFrame(fitCanvasPage);
}
function toggleCanvasFocus() {
  if(state.mode!=="Design"||!document.getElementById("editor-canvas"))return;
  state.canvasFocus=!state.canvasFocus;
  if(state.canvasFocus)toggleAssets(false);
  closeWorkspaceContext();
  syncWorkspaceView();
  closeEdgeIslands();
  const handle=document.querySelector("#top-island .island-handle");
  if(handle){handle.querySelector("#island-mode-label").textContent=state.canvasFocus?"Exit focus":(currentProject()?.name||"Project")+" · "+state.mode;handle.setAttribute("aria-label",state.canvasFocus?"Exit focus":"Show workspace navigation");handle.focus({preventScroll:true});}
  requestAnimationFrame(fitCanvasPage);
}
function updateCanvasZoom() {
  const boards=document.getElementById("artboards");
  if(!boards?.classList.contains("single-artboard"))return;
  boards.style.zoom=String(state.zoom/100);
  positionCanvasImageTools();
  const value=document.getElementById("canvas-zoom-value");
  if(value)value.textContent=state.zoom+"%";
  const project=currentProject(),status=document.getElementById("workspace-revision");
  if(project&&status)status.textContent="REVISION "+String(project.revision).padStart(3,"0")+" · "+state.zoom+"%";
  document.querySelector('[data-action="canvas-fit"]')?.setAttribute("aria-pressed",String(state.canvasFit&&state.canvasFitMode==="page"));
  document.querySelector('[data-action="canvas-width"]')?.setAttribute("aria-pressed",String(state.canvasFit&&state.canvasFitMode==="width"));
}
function fitCanvasPage() {
  if(!state.canvasFit||state.mode!=="Design")return;
  const canvas=document.getElementById("editor-canvas"),boards=document.getElementById("artboards");
  if(!canvas||!boards||!canvas.clientWidth||!canvas.clientHeight)return;
  // offset dimensions are in the element's unscaled CSS coordinate space.
  const width=boards.offsetWidth,height=boards.offsetHeight;
  if(!width||!height)return;
  const widthScale=(canvas.clientWidth-48)/width;
  const scale=state.canvasFitMode==="page"?Math.min(widthScale,(canvas.clientHeight-110)/height,1.5):Math.min(widthScale,1);
  const next=Math.max(10,Math.floor(scale*100));
  if(state.zoom!==next){state.zoom=next;updateCanvasZoom();}else positionObjects();
}
function setupCanvasFit() {
  canvasResizeObserver?.disconnect();
  const canvas=document.getElementById("editor-canvas");
  if(!canvas)return;
  if(typeof ResizeObserver!=="undefined"){
    canvasResizeObserver=new ResizeObserver(()=>{fitCanvasPage();positionWorkspaceContext();});
    canvasResizeObserver.observe(canvas);
  }
  requestAnimationFrame(fitCanvasPage);
  document.fonts?.ready.then(()=>{if(document.getElementById("editor-canvas")===canvas)fitCanvasPage();});
}

function managePage() {
  const project=currentProject();
  if(!project||!ensureSession())return;
  const page=pageInfo(project,state.selectedPage);
  const index=project.pages.indexOf(page);
  const control=(operation,label,disabled=false) =>
    `<button class="btn btn-secondary btn-small" data-action="change-page" data-value="${operation}" ${disabled?"disabled":""}>${label}</button>`;
  openModal(`<h2>Manage page</h2>
    <p>Page ${index+1} of ${project.pages.length}</p>
    <label class="field-label" for="page-name">Page name</label>
    <input class="field" id="page-name" maxlength="70" value="${escapeHTML(page.name)}" autofocus>
    <p class="error-text" id="page-name-error" role="alert" hidden></p>
    <div class="page-actions">${control("rename","Save name")}${control("earlier","Move earlier",index===0)}${control("later","Move later",index===project.pages.length-1)}</div>
    <div class="page-actions">${control("add","Add page")}${control("duplicate","Duplicate page")}${control("delete","Delete page",project.pages.length===1)}</div>
    <div class="dialog-actions"><button class="btn btn-primary" data-action="close-modal">Done</button></div>`);
}

function changePage(operation) {
  const project=currentProject();
  if(!project||!modal.open||!ensureSession())return;
  const pages=[...project.pages], page=pageInfo(project,state.selectedPage);
  const index=pages.indexOf(page);
  const changes={pages};
  if(operation==="rename"){
    const name=document.getElementById("page-name").value.trim();
    if(!name){showError("page-name-error","Enter a page name.");return;}
    if(name===page.name){modal.close();return;}
    pages[index]={...page,name};
  } else if(operation==="earlier"||operation==="later"){
    const target=index+(operation==="earlier"?-1:1);
    if(target<0||target>=pages.length)return;
    [pages[index],pages[target]]=[pages[target],page];
  } else if(operation==="duplicate"||operation==="add"){
    const duplicate=operation==="duplicate";
    const id="page-"+crypto.randomUUID();
    const name=duplicate?page.name+" copy":"Untitled page";
    pages.splice(index+1,0,{id,name,template:duplicate?page.template:"About"});
    const edits=duplicate?structuredClone(project.canvasEdits?.[page.id]||{}):{};
    edits.heading=duplicate?canvasPageData(project,page.id).heading:name;
    changes.canvasEdits={...project.canvasEdits,[id]:edits};
    state.selectedPage=id;
  } else if(operation==="delete"||operation==="confirm-delete"){
    if(pages.length===1)return;
    if(operation==="delete"){
      openModal(`<h2>Delete ${escapeHTML(page.name)}?</h2><p>You can restore this page with Undo.</p>
        <div class="dialog-actions"><button class="btn btn-secondary" data-action="close-modal" autofocus>Cancel</button>
        <button class="btn btn-danger" data-action="change-page" data-value="confirm-delete">Delete page</button></div>`);
      return;
    }
    pages.splice(index,1);
    changes.canvasEdits={...project.canvasEdits};
    delete changes.canvasEdits[page.id];
    state.selectedPage=pages[Math.min(index,pages.length-1)].id;
  } else return;
  modal.close();
  mutateProject(changes);
  document.getElementById("editor-canvas")?.focus({preventScroll:true});
}

function navigateAdjacentPage(delta) {
  if(delta!==1&&delta!==-1)return;
  const pageNames=currentProject()?.pages.map(page=>page.id)||[];
  const next=pageNames[pageNames.indexOf(state.selectedPage)+delta];
  if(next)navigateCanvasPage(next);
}
function navigateCanvasPage(name) {
  if(!ensureSession())return;
  const project=currentProject();
  if(!project||!pageInfo(project,name))return;
  const pageNames=project.pages.map(page=>page.id);
  if(state.mode==="Design"&&name===state.selectedPage)return;
  commitCanvasText();if(objectGesture)endObjectGesture({pointerId:objectGesture.id},true);if(assetDrag)finishAssetDrag({pointerId:assetDrag.pointerId},true);clearObjectSelection(true);
  state.selectedPage=name;
  const content=document.getElementById("active-canvas-content");
  if(state.mode!=="Design"||!content){state.mode="Design";render();return}
  // Replace only the active artboard; leave the inspector, panel widths and controls intact.
  content.innerHTML=artboards(project);
  const canvas=document.getElementById("editor-canvas");
  if(canvas){canvas.scrollTop=0;canvas.scrollLeft=0}
  const index=pageNames.indexOf(name);
  const label=document.getElementById("island-page-label");
  if(label)label.textContent=pageInfo(project,name).name+" · "+(index+1)+"/"+pageNames.length;
  const position=document.getElementById("page-position");
  if(position)position.textContent="Page "+(index+1)+" of "+pageNames.length;
  const thumbnails=document.querySelectorAll(".page-thumbnails [data-action='page']");
  thumbnails.forEach(button=>{const selected=button.dataset.value===name;button.classList.toggle("selected",selected);button.setAttribute("aria-pressed",String(selected));});
  document.querySelectorAll("#workspace-pages [data-action='page']").forEach(button=>{
    const selected=button.dataset.value===name;
    button.classList.toggle("selected",selected);
    button.setAttribute("aria-pressed",String(selected));
  });
  document.querySelectorAll(".page-navigator [data-action='page-adjacent']").forEach(button=>{
    button.disabled=Number(button.dataset.value)<0?index===0:index===pageNames.length-1;
  });
  if(document.activeElement?.disabled&&document.activeElement.closest(".page-navigator"))Array.from(thumbnails).find(button=>button.dataset.value===name)?.focus({preventScroll:true});
  refreshObjectLayers();syncObjects();
  fitCanvasPage();
}

function editorTool(value) {
  if(value!=="zoom-in"&&value!=="zoom-out"){commitCanvasText();clearObjectSelection(true);state.selectedTool=value;}

  if(value==="zoom-in"||value==="zoom-out"){
    state.canvasFit=false;
    state.zoom=Math.max(10,Math.min(150,state.zoom+(value==="zoom-in"?10:-10)));
    if(document.getElementById("editor-canvas")){updateCanvasZoom();return;}
  } else if(value==="text") {
    setEditorPanel("right",true);
    document.getElementById("headline-input")?.focus();
    return;
  } else if(value==="frame") {
    const canvas=document.getElementById("editor-canvas");
    if(canvas){canvas.focus({preventScroll:true});document.querySelectorAll(".canvas-tools-dock [data-action='editor-tool']").forEach(button=>button.classList.toggle("active",button.dataset.value===value));}
    else {state.mode="Design";render();}
    return;
  }

  const canvas=document.getElementById("editor-canvas");
  if(canvas&&(value==="pointer"||value==="hand")){
    document.querySelectorAll(".canvas-tools-dock [data-action='editor-tool']").forEach(button=>button.classList.toggle("active",button.dataset.value===value));
    canvas.style.cursor=value==="hand"?"grab":"";
    if(value==="hand")enableCanvasPan();
    return;
  }
  render();
}

function enableCanvasPan() {
  const canvas=document.getElementById("editor-canvas");

  if(!canvas) return;

  canvas.style.cursor="grab";
  if(canvas.dataset.panBound)return;
  canvas.dataset.panBound="true";

  let drag=null;

  canvas.addEventListener("pointerdown",event=>{
    if(state.selectedTool!=="hand"||event.target.closest("button")) return;

    drag={
      x:event.clientX,
      y:event.clientY,
      left:canvas.scrollLeft,
      top:canvas.scrollTop
    };

    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor="grabbing";
  });

  canvas.addEventListener("pointermove",event=>{
    if(!drag) return;

    canvas.scrollLeft=drag.left-(event.clientX-drag.x);
    canvas.scrollTop=drag.top-(event.clientY-drag.y);
  });

  const end=()=>{
    drag=null;
    canvas.style.cursor=state.selectedTool==="hand"?"grab":"";
  };

  canvas.addEventListener("pointerup",end);
  canvas.addEventListener("pointercancel",end);
}

function toggleAppSidebar(button) {
  const shell=button.closest(".app-shell");
  if(!shell) return;
  state.sidebarCollapsed=!state.sidebarCollapsed;
  shell.classList.toggle("sidebar-collapsed",state.sidebarCollapsed);
  shell.classList.toggle("sidebar-expanded",!state.sidebarCollapsed);
  const label=state.sidebarCollapsed?"Expand sidebar":"Collapse sidebar";
  button.setAttribute("aria-expanded",String(!state.sidebarCollapsed));
  button.setAttribute("aria-label",label);
  button.title=label;
  writeStorage("quil-demo-sidebar-collapsed",state.sidebarCollapsed);
}

function setEditorPanel(side,visible) {
  if(side!=="left"&&side!=="right") return;
  const body=document.getElementById("editor-body");
  if(!body) return;
  const panel=document.getElementById(side==="left"?"workspace-pages":"workspace-inspector");
  const button=document.querySelector('[data-action="toggle-editor-panel"][data-value="'+side+'"]');
  if(!panel||!button) return;
  state.editorPanels[side]=Boolean(visible);
  if(!visible&&panel.contains(document.activeElement)) {
    const fallback=button.closest("[hidden],[inert]")?document.querySelector("#top-island .island-handle")||document.querySelector(".workspace-view-menu summary"):button;
    fallback?.focus({preventScroll:true});
  }
  panel.hidden=!visible;
  body.classList.toggle("panel-"+side+"-closed",!visible);
  const label=(visible?"Hide ":"Show ")+(side==="left"?"pages and layers":"inspector");
  button.setAttribute("aria-expanded",String(Boolean(visible)));
  button.setAttribute("aria-label",label);
  button.title=label;
  writeStorage("quil-demo-editor-"+side,Boolean(visible));
  syncWorkspaceView();
  requestAnimationFrame(fitCanvasPage);
}

function setupResize() {
  document.querySelectorAll("[data-resize]").forEach(handle=>{

    let start=null;

    handle.addEventListener("pointerdown",event=>{

      const side=handle.dataset.resize;
      const panel=handle.parentElement;

      start={
        x:event.clientX,
        width:panel.getBoundingClientRect().width,
        side
      };

      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove",event=>{

      if(!start || innerWidth<1000) return;

      const delta=event.clientX-start.x;

      const width=Math.max(
        150,
        Math.min(360,start.width+
          (start.side==="left"?delta:-delta))
      );

      document.getElementById("editor-body")
        ?.style.setProperty("--"+start.side+"-width",width+"px");
    });

    const stop=()=>{start=null;};

    handle.addEventListener("pointerup",stop);
    handle.addEventListener("pointercancel",stop);

  });
}

/* =========================================================
   SETTINGS AND COMMAND PALETTE
   ========================================================= */

function settingsPage() {
  return `
    <div class="app-shell ${state.sidebarCollapsed?"sidebar-collapsed":"sidebar-expanded"}">

      ${sidebar("settings")}

      <main class="app-main" id="main-content">

        ${appTop("Settings")}

        <section class="dashboard settings-options">

          <div class="dashboard-heading">

            <div>
              <div class="eyebrow">Personal workspace</div>
              <h1>Settings.</h1>
              <p>Manage your simulated account and session.</p>
            </div>

          </div>

          <div class="inspector-field">

            <div class="field-label">Account</div>

            <div class="muted" style="font-size:14px">
              ${escapeHTML(state.session.email)}
            </div>

          </div>

          <div class="inspector-field">

            <label class="field-label" for="contrast-preference">Studio appearance</label>
            <select class="field" id="contrast-preference" data-preference="contrast">
              <option value="system">Deep Obsidian</option><option value="strong" ${document.documentElement.dataset.contrast==="strong"?"selected":""}>Deep Obsidian · stronger contrast</option>
            </select>

          </div>

          <div class="inspector-field">

            <label class="field-label" for="motion-preference">Motion</label>
            <select class="field" id="motion-preference" data-preference="motion">
              <option value="system">Follow device preference</option><option value="reduce" ${document.documentElement.dataset.motion==="reduce"?"selected":""}>Reduce motion</option>
            </select>

          </div>

          <div class="inspector-field">

            <div class="field-label">Session</div>

            <p class="muted" style="font-size:13px;margin-bottom:16px">
              Sign out to close the authenticated application.
              Your locally saved prototype projects are retained.
            </p>

            <button class="btn btn-secondary"
              data-action="sign-out">
              ${icon("log-out")} Sign out
            </button>

            <button class="btn btn-ghost"
              data-action="expire-session">
              Simulate session expiry
            </button>

          </div>

        </section>

      </main>
    </div>
  `;
}

function commandPalette() {
  if(!authenticated()) return;

  const commands=[
    ["layout-grid","Go to projects","/projects"],
    ["plus","Create project","/new"],
    ["settings","Account settings","/settings"]
  ];

  if(route().startsWith("/p/")) {
    commands.push(
      ["undo-2","Undo edit","undo"],
      ["redo-2","Redo edit","redo"],
      ["sparkles","Generate proposal","generate-proposal"]
    );
  }

  palette.innerHTML=`
    <input class="field" id="command-search"
      placeholder="Type a command..."
      aria-label="Search commands"
      autocomplete="off">

    <div class="command-results" id="command-results">
      ${commands.map(([symbol,label,value])=>`
        <button class="command-result"
          data-action="run-command"
          data-value="${value}">
          ${icon(symbol)} ${label}
        </button>
      `).join("")}
    </div>

    <div style="display:flex;justify-content:space-between;
      margin-top:20px;font-size:11px;color:var(--muted)">
      <span>Choose a command</span>
      <span class="kbd">Esc</span>
    </div>
  `;

  palette.showModal();


  const search=document.getElementById("command-search");

  search.focus();

  search.addEventListener("input",()=>{

    palette.querySelectorAll(".command-result").forEach(button=>{
      button.hidden=!button.textContent.toLowerCase()
        .includes(search.value.toLowerCase());
    });

  });

  search.addEventListener("keydown",event=>{

    if(event.key==="ArrowDown") {
      event.preventDefault();
      palette.querySelector(".command-result:not([hidden])")?.focus();
    }

    if(event.key==="Enter") {
      palette.querySelector(".command-result:not([hidden])")?.click();
    }

  });

  appear(palette);
}

/* =========================================================
   ROUTER
   ========================================================= */

function render() {
  commitCanvasText();objectGesture=null;assetDrag=null;clearObjectSelection(true);
  renderVersion++;

  clearInterval(otpTimer);
  observer?.disconnect();
  canvasResizeObserver?.disconnect();

  const path=route();
  if(!path.startsWith("/p/")){state.workspaceContext=null;assetPanelOpen=false;assetQuery="";assetFilter="All";}

  if(state.restoring) {

    app.innerHTML=`
      <main class="restore-screen" id="main-content">
        <div>
          ${logo()}
          <p>
            <span class="spinner"></span>
            Restoring your demo session…
          </p>
        </div>
      </main>
    `;


    return;
  }

  if(isProtected(path) && !authenticated()) {

    state.intended=safeDestination(path);

    app.innerHTML="";
    go("/sign-in",true);
    return;
  }

  const titles={"/sign-in":"Sign in","/sign-up":"Create an account","/verify-email":"Verify email","/projects":"Projects","/new":"New project","/settings":"Settings"};
  const title=path.startsWith("/p/")?state.projects.find(project=>project.id===path.slice(3))?.name||"Project unavailable":titles[path];
  document.title=title?title+" · Quil":"Quil — The Design Engineering Studio";

  if(path==="/") {

    app.innerHTML=landing();

  } else if(path==="/sign-in" || path==="/sign-up") {

    if(authenticated()) {
      go("/projects",true);
      return;
    }

    app.innerHTML=authPage(path==="/sign-up");

  } else if(path==="/verify-email") {

    if(authenticated()) {
      go("/projects",true);
      return;
    }

    if(!state.pendingEmail) {
      go("/sign-in",true);
      return;
    }

    app.innerHTML=otpPage();
    setupOTP();

  } else if(path==="/projects") {

    app.innerHTML=dashboard();

  } else if(path==="/new") {

    app.innerHTML=intakePage();

  } else if(path==="/settings") {

    app.innerHTML=settingsPage();

  } else if(path.startsWith("/p/")) {

    const id=path.slice(3);

    const project=state.projects.find(item=>item.id===id);

    if(!project) {

      app.innerHTML=`
        <main class="restore-screen" id="main-content">
          <div class="empty-state">

            ${icon("folder-x")}
            <h3>Project unavailable.</h3>

            <p>
              This project does not exist in your simulated account.
            </p>

            <a href="#/projects" class="btn btn-primary">
              Back to projects
            </a>

          </div>
        </main>
      `;


      return;
    }

    if(state.currentId!==id) {

      clearTimeout(syncTimer);

      state.currentId=id;
      assetPanelOpen=false;assetQuery="";assetFilter="All";
      state.mode="Design";
      state.workspaceContext=null;
      state.selectedPage=project.pages[0].id;
      state.zoom=100;
      state.canvasFit=true;
      state.canvasFitMode="width";
      state.canvasFocus=false;
      state.history=[];
      state.future=[];
      const sync=readStorage(projectKey()+":sync:"+id,{});
      state.scenario=["offline","error","conflict","local-error"].includes(sync?.scenario)?sync.scenario:"normal";
      if(!navigator.onLine)state.scenario="offline";
      state.localStatus=pendingLocal?"error":"saved";
      state.cloudStatus=pendingLocal?"pending":state.scenario==="offline"?"offline":
        ["pending","error","conflict","syncing","synced"].includes(sync?.cloud)?sync.cloud:"synced";
      if(!pendingLocal&&state.cloudStatus==="syncing")updateDemoSync(true);
      state.proposal=project.proposal||null;

    }

    const oldCanvas=document.getElementById("editor-canvas");
    const sameCanvas=oldCanvas&&oldCanvas.dataset.projectId===project.id;
    if(!pageInfo(project,state.selectedPage))state.selectedPage=project.pages[0].id;
    const oldHeadline=document.getElementById("headline-input");
    const headlineDraft=sameCanvas&&oldHeadline?.value!==oldHeadline?.defaultValue?oldHeadline.value:null;
    const panelWidths=sameCanvas?document.getElementById("editor-body").style.cssText:"";
    const previousScroll=sameCanvas?{top:oldCanvas.scrollTop,left:oldCanvas.scrollLeft}:null;
    const openChrome=sameCanvas?Array.from(document.querySelectorAll(".edge-island.is-open")).map(node=>node.id):[];
    const viewWasOpen=!!sameCanvas&&!!document.querySelector(".workspace-view-menu[open]");
    app.innerHTML=workspace(project);
    const newHeadline=document.getElementById("headline-input");
    if(headlineDraft!==null&&oldHeadline.dataset.page===newHeadline.dataset.page)newHeadline.value=headlineDraft;
    if(panelWidths)document.getElementById("editor-body").style.cssText=panelWidths;
    const newCanvas=document.getElementById("editor-canvas");
    if(newCanvas){newCanvas.dataset.projectId=project.id;if(previousScroll){newCanvas.scrollTop=previousScroll.top;newCanvas.scrollLeft=previousScroll.left;}}

    setupResize();
    setupCanvasFit();
    setupCanvasInteractions();
    setupAssetDrag();
    setupEdgeIslands();
    if(!state.canvasFocus){
      openChrome.forEach(id=>setEdgeIsland(document.getElementById(id),true));
      const menu=document.querySelector(".workspace-view-menu");if(menu&&viewWasOpen)menu.open=true;
    }
    if(state.workspaceContext&&!state.canvasFocus)requestAnimationFrame(positionWorkspaceContext);

    if(state.selectedTool==="hand") {
      enableCanvasPan();
    }

  } else {
    go("/",true);
    return;
  }


  animateEntry();
}

/* =========================================================
   EVENT DELEGATION
   ========================================================= */

document.addEventListener("click",event=>{
  if(event.target.closest(".skip-link")){
    event.preventDefault();
    const main=document.getElementById("main-content");
    if(main){main.tabIndex=-1;main.focus();}
    return;
  }

  const activeIsland=event.target.closest(".edge-island"),insideContext=event.target.closest("#workspace-context");
  if(state.workspaceContext&&!insideContext&&!event.target.closest('[data-action="editor-mode"],#workspace-context')&&activeIsland?.dataset.island!=="top")closeWorkspaceContext();
  document.querySelectorAll(".canvas-first .edge-island.is-open").forEach(island=>{if(island!==activeIsland&&!(insideContext&&island.dataset.island==="top"))setEdgeIsland(island,false);});
  const viewMenu=document.querySelector(".workspace-view-menu[open]");
  if(viewMenu&&!viewMenu.contains(event.target))viewMenu.open=false;
  const scrollLink=event.target.closest("[data-scroll]");

  if(scrollLink) {
    event.preventDefault();

    document.getElementById(scrollLink.dataset.scroll)
      ?.scrollIntoView({
        behavior:reducedMotion.matches?"instant":"smooth"
      });

    return;
  }

  const button=event.target.closest("[data-action]");

  if(!button) {

    if(state.menu && !event.target.closest(".context-menu")) {
      state.menu=null;
      refreshProjects();
    }

    return;
  }

  if(button.disabled) return;

  const action=button.dataset.action;
  actionTrigger=button;
  const value=button.dataset.value;
  const id=button.dataset.id;

  switch(action) {

    case "scroll":
      document.getElementById(value)?.scrollIntoView({
        behavior:reducedMotion.matches?"instant":"smooth"
      });
      break;

    case "approve-demo":
      approveDemo();
      break;

    case "reset-demo":
      state.demoAccent="#45654f";
      state.demoApproved=false;
      render();
      break;

    case "demo-page":
      state.demoPage=value;
      render();
      break;

    case "demo-tool":
      if(value==="zoom-in" || value==="zoom-out") {

        const boards=document.getElementById("artboards");

        const current=Number(boards.dataset.scale || 1);

        const scale=Math.max(.75,Math.min(
          1.2,current+(value==="zoom-in"?.1:-.1)
        ));

        boards.dataset.scale=scale;
        boards.style.transform=`scale(${scale})`;

      } else if(value==="frame" || value==="pointer") {

        const index=pageNames.indexOf(state.demoPage);
        state.demoPage=pageNames[(index+1)%pageNames.length];
        render();

      } else {

        toast("Sign in to explore editing tools in the sample workspace.");

      }
      break;

    case "request-otp":
      requestOTP();
      break;

    case "verify-otp":
      verifyOTP();
      break;

    case "resend-otp":
      resendOTP();
      break;

    case "expire-otp":
      state.otpDeadline=0;
      state.resendAt=0;
      showError("otp-error",
        "The demo code has expired. Request a new one.");
      break;

    case "view":

      state.view=value;

      document.querySelectorAll("[data-action='view']")
        .forEach(node=>{
          const active=node.dataset.value===value;

          node.classList.toggle("active",active);
          node.setAttribute("aria-pressed",String(active));
        });

      refreshProjects(true);
      break;

    case "start-studio-prompt":
      applyIntakePrompt(value,true);
      break;

    case "confirm-prompt":
      modal.close();
      applyIntakePrompt(value,route()==="/projects",true);
      break;

    case "open-project":
      if(ensureSession()) {
        state.menu=null;
        go("/p/"+id);
      }
      break;

    case "project-menu":
      state.menu=state.menu===id?null:id;
      refreshProjects();

      if(state.menu) {
        document.querySelector(".context-menu button")?.focus();
      }

      break;

    case "delete-project":
      deleteProjectDialog(id);
      break;

    case "confirm-delete": {

      if(!ensureSession()) return;

      const previous=[...state.projects];

      state.projects=state.projects.filter(p=>p.id!==id);

      if(!saveProjects()) {
        state.projects=previous;
        toast("Deletion could not be saved.");
        return;
      }

      state.menu=null;

      modal.close();
      refreshProjects();

      toast("Project deleted from the simulated account.");
      break;
    }

    case "rename-project":
      renameProjectDialog(id);
      break;

    case "confirm-rename": {

      if(!ensureSession()) return;

      const project=state.projects.find(p=>p.id===id);
      const name=document.getElementById("rename-input")?.value.trim();

      if(!project) return;
      const status=intakeNameStatus(name,id);
      if(status.kind!=="available"){
        showError("rename-error",status.message);
        document.getElementById("rename-input").focus();
        return;
      }

      const previous=project.name;

      project.name=name;

      if(!saveProjects()) {
        project.name=previous;
        toast("Name could not be saved.");
        return;
      }

      state.menu=null;
      modal.close();
      refreshProjects();
      toast("Project renamed.");
      break;
    }

    case "close-modal":
      canvasImageDialog=null;
      modal.close();
      break;

    case "clear-search":
      state.search="";
      document.getElementById("project-search").value="";
      refreshProjects();
      break;

    case "simulate-project-error":
      state.dashboardStatus="error";
      refreshProjects();
      break;

    case "retry-projects":
      retryProjects();
      break;

    case "intake-next":
      intakeNext();
      break;

    case "toggle-sidebar":
      toggleAppSidebar(button);
      break;

    case "toggle-editor-panel":
      setEditorPanel(value,!state.editorPanels[value]);
      break;

    case "intake-back":

      if(state.intakeStep===0) {
        go("/projects");
      } else {
        state.intakeStep--;
        updateIntakeStep("back");
      }

      break;

    case "intake-name-choice": {
      const field=document.getElementById("project-title");
      if(state.intakeStep!==0||!field||!ensureSession())break;
      field.value=value;
      updateIntakeDraft(field);
      field.focus();
      break;
    }

    case "intake-prompt":
      applyIntakePrompt(value);
      break;

    case "audience":
      selectIntakeAudience(button,value);
      break;

    case "editor-mode":
      showWorkspaceContext(value);
      break;

    case "close-workspace-context":
      closeWorkspaceContext(true);
      break;

    case "page":
      navigateCanvasPage(value);
      if(button.closest("#workspace-context"))closeWorkspaceContext(true);
      break;

    case "page-adjacent":
      navigateAdjacentPage(Number(value));
      break;

    case "workspace-visibility":
      toggleWorkspaceVisibility(value);
      break;

    case "canvas-focus":
      toggleCanvasFocus();
      break;

    case "canvas-fit":
    case "canvas-width":
      state.canvasFit=true;
      state.canvasFitMode=action==="canvas-width"?"width":"page";
      fitCanvasPage();
      break;

    case "edge-island": {
      if(state.canvasFocus){toggleCanvasFocus();break;}
      const island=document.getElementById(value+"-island");
      if(island){setEdgeIsland(island,!island.classList.contains("is-open"));}
      break;
    }

    case "assets-toggle":
      toggleAssets();break;
    case "asset-filter":
      if(["All","Shapes","Text","Images"].includes(value)){assetFilter=value;refreshAssetCards();}break;
    case "asset-add":
      if(Date.now()>=assetClickBlockedUntil)insertAsset(value);break;
    case "manage-page":
      managePage();break;
    case "change-page":
      changePage(value);break;
    case "object-command":
      objectCommand(value);break;
    case "layer-state": {
      const project=currentProject(),key=button.dataset.key;
      if(!project||!["locked","hidden"].includes(key)||!ensureSession())break;
      const v=objectProps(project,value);
      mutateProject(patchObjects(project,{[value]:{...v,[key]:!v[key]}}));
      document.querySelector(`[data-action="layer-state"][data-value="${CSS.escape(value)}"][data-key="${key}"]`)?.focus();
      break;
    }
    case "object-layer":
      chooseObject(value,event.shiftKey||multiObjects,true);break;
    case "object-edit-text":
      beginCanvasText(selectedNodes()[0]);break;
    case "object-multi":
      multiObjects=!multiObjects;syncObjects();break;
    case "object-group":
      groupAction();break;
    case "object-ungroup":
      groupAction(true);break;
    case "object-deselect":
      clearObjectSelection(true);break;
    case "object-insert":
      insertShape(value);break;
    case "canvas-image-restore":
      clearObjectSelection();openCanvasImageDialog("replace");break;
    case "canvas-image-replace":
      openCanvasImageDialog("replace");break;
    case "canvas-image-edit":
      openCanvasImageDialog("edit");break;
    case "canvas-image-delete":
      openCanvasImageDialog("delete");break;
    case "canvas-image-confirm":
      confirmCanvasImage();break;
    case "canvas-image-deselect":
      clearCanvasImage();break;

    case "apply-headline": {

      const title=document.getElementById("headline-input")
        ?.value.trim();

      if(!title) {
        toast("A headline cannot be empty.");
        return;
      }

      const field=document.getElementById("headline-input");
      field.defaultValue=title;
      mutateProject(canvasPatch(currentProject(),field.dataset.page,"heading",title));
      break;
    }

    case "focus-headline":
      setEditorPanel("right",true);
      document.getElementById("headline-input")?.focus();
      break;

    case "generate-proposal":
      generateProposal();
      break;

    case "approve-proposal":
      approveProposal();
      break;

    case "reject-proposal":
      state.proposal=null;
      mutateProject({proposal:null},false);
      refreshProposalUI();
      toast("Proposal rejected. Approved design unchanged.");
      break;

    case "editor-tool":
      editorTool(value);
      break;

    case "undo":
      undoRedo();
      break;

    case "redo":
      undoRedo(true);
      break;

    case "save-recovered":
      keepRecoveredCopies();break;
    case "retry-sync":
      if(["error","local-error"].includes(state.scenario)){
        state.scenario="normal";
        const selector=document.getElementById("scenario-select");
        if(selector)selector.value="normal";
      }
      simulateSave();
      break;

    case "conflict-recovery":

      openModal(`
        <h2>Preserve your work.</h2>

        <p>
          The demo simulates a newer remote revision.
          Your local pending changes have not been discarded.
        </p>

        <p style="margin-top:15px">
          Automatic merge and remote replacement require
          an approved production engine contract.
          This prototype will not simulate a successful merge.
        </p>

        <div class="dialog-actions">
          <button class="btn btn-secondary"
            data-action="close-modal">
            Keep pending changes
          </button>
        </div>
      `);

      break;

    case "sign-out":

      openModal(`
        <h2>Leave your studio?</h2>

        <p>
          Signing out closes the current workspace.
          Pending edits are retained locally if browser storage
          is available. Simulated cloud synchronization stops.
        </p>

        <div class="dialog-actions">

          <button class="btn btn-secondary"
            data-action="close-modal">
            Cancel
          </button>

          <button class="btn btn-primary"
            data-action="confirm-sign-out">
            Sign out
          </button>

        </div>
      `);

      break;

    case "confirm-sign-out":

      if(pendingLocal && !saveProjects()) {
        toast("Local storage is unavailable. Sign-out paused to protect edits.");
        return;
      }

      if(!writeStorage("quil-demo-session",null)){
        toast("Could not clear the saved demo session. Check browser storage and retry.");
        return;
      }
      persistIntakeDraft();
      loadedKey=null;
      state.search="";
      state.pendingEmail="";
      state.otpDeadline=0;
      state.session=null;
      state.projects=[];
      resetIntakeDraft();
      state.currentId=null;
      state.workspaceContext=null;
      state.intended="/projects";
      state.history=[];
      state.future=[];
      state.proposal=null;

      clearTimeout(syncTimer);

      modal.close();

      if(palette.open) palette.close();

      app.innerHTML="";
      go("/sign-in",true);
      toast("Signed out of the simulated session.");

      break;

    case "expire-session":
      expireSession();
      break;

    case "command":
      commandPalette();
      break;

    case "run-command":

      palette.close();

      if(value.startsWith("/")) {
        go(value);
      } else if(value==="undo") {
        undoRedo();
      } else if(value==="redo") {
        undoRedo(true);
      } else if(value==="generate-proposal") {
        generateProposal();
      }

      break;
  }

});

document.addEventListener("toggle",event=>{
 if(event.target.matches(".object-format[open]"))refreshGeometryFields();
},true);

document.addEventListener("input",event=>{
  if(event.target.id==="asset-search"){assetQuery=event.target.value;refreshAssetCards();return;}
  if(event.target.id==="project-title"||event.target.id==="project-description")updateIntakeDraft(event.target);
  if(event.target.id==="intake-search")filterIntakePrompts(event.target.value);

  if(event.target.id==="project-search") {
    state.search=event.target.value;
    refreshProjects();
  }

});

document.addEventListener("change",event=>{
  const preference=event.target.dataset.preference;
  if(["motion","contrast"].includes(preference)){
    document.documentElement.dataset[preference]=event.target.value;
    if(!writeStorage("quil-demo-"+preference,event.target.value))toast("Preference applied for this visit. Browser storage is unavailable.");
    return;
  }
  if(event.target.hasAttribute("data-object-snap")){state.snapObjects=event.target.checked;return;}
  if(event.target.dataset.objectProperty){setObjectProperty(event.target.dataset.objectProperty,event.target.value);refreshGeometryFields();return;}
  if(event.target.id==="canvas-image-source"){
    const field=document.getElementById("canvas-image-url");if(field&&event.target.value)field.value=event.target.value;return;
  }
  if(event.target.id==="canvas-image-fit"||event.target.id==="canvas-image-position"){
    const preview=document.querySelector(".canvas-image-edit-preview img");if(preview){preview.style.objectFit=document.getElementById("canvas-image-fit").value;preview.style.objectPosition=document.getElementById("canvas-image-position").value;}return;
  }
  if(event.target.id==="project-order"){
    state.projectOrder=event.target.value==="name"?"name":"default";
    refreshProjects(true);return;
  }

  if(event.target.id==="scenario-select") {
    setScenario(event.target.value);
  }

  if(event.target.id==="project-accent") {

    if(/^#[0-9a-f]{6}$/i.test(event.target.value)) {
      mutateProject({accent:event.target.value});
    }

  }

});

document.addEventListener("keydown",event=>{
  if(!modal.open&&!palette.open&&event.key==="Escape"&&assetDrag){finishAssetDrag({pointerId:assetDrag.pointerId},true);event.preventDefault();return;}
  if(!modal.open&&!palette.open&&event.key==="Escape"&&assetPanelOpen&&event.target.closest("#workspace-assets")){toggleAssets(false);event.preventDefault();return;}
  if(!modal.open&&!palette.open&&event.key==="Escape"&&objectGesture){
    objectGesture.shell.dispatchEvent(new Event("cancel-object-drag"));
    endObjectGesture({pointerId:objectGesture.id},true);event.preventDefault();return;
  }
  if(!modal.open&&!palette.open&&event.key==="Escape"&&selectedObjects.size){clearObjectSelection(true);event.preventDefault();return;}
  if(event.key==="Escape"&&document.querySelector(".workspace-view-menu[open]")){
    const menu=document.querySelector(".workspace-view-menu[open]");menu.open=false;menu.querySelector("summary")?.focus();event.preventDefault();return;
  }
  if(event.key==="Escape"&&state.workspaceContext){closeWorkspaceContext(true);event.preventDefault();return;}
  if(event.key==="Escape"&&document.querySelector(".canvas-first .edge-island.is-open")){
    closeEdgeIslands();event.preventDefault();return;
  }
  if(event.target.id==="editor-canvas"&&(event.key==="PageUp"||event.key==="PageDown")){
    event.preventDefault();navigateAdjacentPage(event.key==="PageUp"?-1:1);return;
  }

  if(event.key==="Escape" && state.menu) {
    state.menu=null;
    refreshProjects();
  }

  if(event.key==="Enter"&&!event.isComposing&&event.target.id==="project-title"&&route()==="/new"){
    event.preventDefault();
    intakeNext();
    return;
  }

  if(event.key==="Enter" && event.target.id==="email") {
    requestOTP();
  }

  if(
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase()==="k" &&
    authenticated()
  ) {

    event.preventDefault();

    if(palette.open) {
      palette.close();
    } else {
      commandPalette();
    }

  }

  if(
    !route().startsWith("/p/") ||
    event.target.matches("input,textarea,select,[contenteditable]") ||
    modal.open ||
    palette.open
  ) return;

  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="g"){event.preventDefault();groupAction(event.shiftKey);return;}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="a"){event.preventDefault();selectedObjects=new Set(objectNodes().map(n=>n.dataset.objectId));syncObjects();return;}
  if(selectedObjects.size&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)&&!event.target.closest("button,summary")){event.preventDefault();const n=event.shiftKey?10:1;nudgeObjects(event.key==="ArrowLeft"?-n:event.key==="ArrowRight"?n:0,event.key==="ArrowUp"?-n:event.key==="ArrowDown"?n:0);return;}
  if(
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase()==="z"
  ) {

    event.preventDefault();
    undoRedo(event.shiftKey);
  }

  if(state.mode==="Design"&&((event.shiftKey&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.key.toLowerCase()==="f")||(event.key==="Escape"&&state.canvasFocus))){
    event.preventDefault();toggleCanvasFocus();return;
  }

  if(event.target.closest("#editor-canvas")&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
    if(event.key.toLowerCase()==="v")editorTool("pointer");
    if(event.key.toLowerCase()==="h")editorTool("hand");
  }

});

/* =========================================================
   APPLICATION LIFECYCLE
   ========================================================= */

window.addEventListener("hashchange",()=>{

  state.menu=null;

  if(modal.open) modal.close();
  if(palette.open) palette.close();

  window.scrollTo(0,0);

  render();
  if(document.activeElement===document.body){
    const main=document.getElementById("main-content");
    if(main){main.tabIndex=-1;main.focus({preventScroll:true});}
  }
});

window.addEventListener("pagehide",()=>{
  commitCanvasText();
  persistIntakeDraft();
});

window.addEventListener("offline",()=>{

  if(authenticated() && route().startsWith("/p/")) {
    state.scenario="offline";
    simulateSave();
  }

});

window.addEventListener("online",()=>{

  if(
    authenticated() &&
    route().startsWith("/p/") &&
    state.scenario==="offline"
  ) {

    toast("Connection restored. Select Connected to retry the simulation.");

  }

});

setInterval(()=>{

  if(state.session && !authenticated()) {
    expireSession();
  }

},1000);

if(authenticated()){
  loadProjects();
  restoreIntakeDraft();
} else {
  state.session=null;
}
state.restoring=false;
render();

});
