import { checkConnection } from './connection.js';
import { createReadingTools, registerReadingTools } from './reading-tools.js';
const scene = document.querySelector('.scene');
const chapters = [...document.querySelectorAll('.chapter')];
const demo = document.querySelector('#demoPage');
const result = document.querySelector('#callResult');
const run = document.querySelector('#runCall');
let phase = -1;
let previewRun = 0;
let registration = { available: false, registered: [], error: '' };
let extensionConfirmed = false;
let connection = { state: 'unchecked' };
let checkingConnection = false;
const liveCalls = new Map();

const labels = ['ONE PAGE. TWO WAYS IN.', 'A SITE DECLARES ITS OWN TOOLS.', 'FIRST, DISCOVER.', 'THEN, CONNECT YOUR AGENT.'];
const hints = ['Try the Light / Dark buttons.', 'Three tools defined by this page.', 'Illustrated extension popup.', 'Simulated call. Real change to this demo.'];
function setTheme(theme) {
  demo.classList.toggle('dark', theme === 'dark');
  document.querySelector('#readTheme').textContent=theme === 'dark' ? 'Dark' : 'Light';
  document.querySelectorAll('[data-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === theme)));
}
document.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {setTheme(b.dataset.theme); result.textContent = ''; }));
function updateStory() {
  const mobile = innerWidth <= 800;
  const marker = mobile ? 570 : innerHeight * .55;
  let next = 0;
  chapters.forEach((chapter, i) => { if (chapter.getBoundingClientRect().top < marker) next = i; });
  if (next === phase) return;
  phase = next;
  scene.dataset.phase = String(phase);
  document.querySelector('#sceneLabel').textContent = labels[phase];
  document.querySelector('#sceneCount').textContent = `0${phase + 1} / 04`;
  document.querySelector('#sceneHint').textContent = hints[phase];
  run.tabIndex = phase === 3 ? 0 : -1;
  document.querySelector('.extension-popup').inert = phase !== 2;
  document.querySelector('.agent-panel').setAttribute('aria-hidden', String(phase !== 3));
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(() => {updateStory();ticking=false;});ticking=true;} }, {passive:true});
addEventListener('resize', updateStory);
updateStory();
function applyReadingChange(name, value) {
  if (name === 'set_theme') setTheme(value);
  if (name === 'set_scale') {
    demo.classList.toggle('large-text', value === 'large');
    document.querySelector('#readSize').textContent = value === 'large' ? 'Larger text' : 'Standard text';
  }
  if (name === 'set_column') {
    demo.classList.toggle('narrow-column', value === 'narrow');
    document.querySelector('#readWidth').textContent = value === 'narrow' ? 'Narrow column' : 'Wide column';
  }
}
const readingTools = createReadingTools((name, value) => {
  // A live invocation interrupts the illustration so a later animation cannot overwrite it.
  previewRun++;
  run.disabled = false;
  document.querySelectorAll('.handoff-trail span').forEach(el => el.classList.remove('active'));
  applyReadingChange(name, value);
  const receipt = { tool: name, value, at: new Date().toISOString() };
  liveCalls.set(name, receipt);
  document.querySelector('#executionMode').textContent = 'Live page result';
  document.querySelector('#sceneHint').textContent = 'A registered page tool ran through WebMCP.';
  result.textContent = 'Live WebMCP call received: ' + name + '.';
  document.querySelector('#liveStatus').textContent = liveCalls.size === 3
    ? 'All three page tools have run through WebMCP in this tab.'
    : liveCalls.size + ' of 3 page tools received through WebMCP in this tab.';
  const list = document.querySelector('#liveCalls');
  list.replaceChildren(...[...liveCalls.values()].map(call => {
    const li = document.createElement('li');
    li.textContent = call.tool + ' → ' + call.value + ' · ' + new Date(call.at).toLocaleTimeString();
    return li;
  }));
  renderSetup();
  return receipt;
});
run.addEventListener('click', async () => {
  const thisRun = ++previewRun;
  document.querySelector('#executionMode').textContent = 'Simulated preview';
  document.querySelector('#sceneHint').textContent = hints[3];
  run.disabled = true;
  applyReadingChange('set_theme', 'light');
  applyReadingChange('set_scale', 'standard');
  applyReadingChange('set_column', 'wide');
  document.querySelectorAll('.action-results li').forEach(el => el.classList.remove('done'));
  result.textContent = 'Previewing the request…';
  const pause = () => new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550));
  for (const id of ['routeAgent','routeMcp','routePage']) {
    if (thisRun !== previewRun) return;
    document.querySelectorAll('.handoff-trail span').forEach(el => el.classList.toggle('active', el.id === id));
    await pause();
  }
  for (const [name,value,id] of [['set_theme','dark','changeTheme'],['set_scale','large','changeSize'],['set_column','narrow','changeWidth']]) {
    if (thisRun !== previewRun) return;
    applyReadingChange(name,value);
    document.querySelector('#'+id).classList.add('done');
    await pause();
  }
  if (thisRun !== previewRun) return;
  result.textContent = 'Preview complete. Three changes, one reading view. No agent was connected.';
  run.textContent = 'Replay the three changes';
  run.disabled = false;
  document.querySelectorAll('.handoff-trail span').forEach(el => el.classList.remove('active'));
});
const commands = {
  claude: 'claude mcp add --scope user secret-menu -- npx -y secret-menu mcp',
  codex: 'codex mcp add secret-menu -- npx -y secret-menu mcp',
  json: JSON.stringify({mcpServers:{'secret-menu':{command:'npx',args:['-y','secret-menu','mcp']}}}, null, 2)
};
document.querySelector('#agentSelect').addEventListener('change', e => {document.querySelector('#agentCommand').textContent = commands[e.target.value];});
async function copy(button, value) {
  const original = button.textContent;
  let copied = false;
  try { await navigator.clipboard.writeText(value); button.textContent='Copied'; copied=true; }
  catch { button.textContent='Copy unavailable'; }
  setTimeout(() => {button.textContent=original;}, 1800);
  return copied;
}
document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b, b.dataset.copy)));
document.querySelector('#copyAgent').addEventListener('click', e => copy(e.currentTarget, document.querySelector('#agentCommand').textContent));
let setupState = { goal: 'discover' };
const setupContent = document.querySelector('#setupContent');
const setupDialog = document.querySelector('#setupDialog');
let setupTrigger = null;
let storyPosition = 0;
function openSetup(goal, trigger) {
  setupTrigger = trigger;
  storyPosition = scrollY;
  try {sessionStorage.setItem('sm-setup-pause',JSON.stringify({goal,position:storyPosition}));}catch{}
  setupState.goal = goal;
  document.querySelector('#drawerContext').textContent = goal === 'agent' ? 'Connect your agent to act on the tool you just discovered.' : 'Start with the extension. You can explore without connecting an agent.';
  renderSetup();
  refreshConnection();
  setupDialog.showModal();
  document.body.classList.add('setup-open');
  document.querySelector('#closeSetup').focus();
}
function closeSetup() {
  setupDialog.close();
  restoreStory();
}
function restoreStory() {
  if (!document.body.classList.contains('setup-open')) return;
  document.body.classList.remove('setup-open');
  try {sessionStorage.removeItem('sm-setup-pause');}catch{}
  window.scrollTo({top:storyPosition,behavior:'instant'});
  setupTrigger?.focus({preventScroll:true});
}
setupDialog.addEventListener('close', restoreStory);
setupDialog.addEventListener('cancel', e => { e.preventDefault(); closeSetup(); });
document.querySelector('#closeSetup').addEventListener('click', closeSetup);
setupDialog.addEventListener('click',e=>{if(e.target===setupDialog){const r=setupDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSetup();}});

function renderSetup() {
  const ready = registration.registered.length === 3;
  const received = liveCalls.size === 3;
  const checks = [
    ['Page tools', ready ? 'Available' : 'Not available', ready],
    ['Extension', connection.state === 'responding' ? 'Responding' : extensionConfirmed ? 'Confirmed by you' : 'No response yet', extensionConfirmed],
    ['Local helper', connection.helperConnected ? 'Connected' : 'Not verified', connection.helperConnected],
    ['Live calls', liveCalls.size + ' of 3 received', received],
  ];
  const track = '<ol class="checkpoint-list">' + checks.map(([name,status,done],i) =>
    `<li class="${done ? 'done' : ''}"><span>${done ? '✓' : i+1}</span>${name}<small>${status}</small></li>`).join('') + '</ol>';
  let content;
  if (!ready) {
    content = '<span class="step-badge">01 / ENABLE WEBMCP</span><h3>Let the page offer tools.</h3><p>Use Chrome 155 or later. Enable <code>chrome://flags/#enable-webmcp-testing</code> and relaunch Chrome, then return here. This checks whether the API works on this page, not which flag you enabled.</p><button class="button" data-setup-action="reload">Reload and check again ↻</button>';
    if (registration.error) content += '<p>Tool registration did not complete. Reload to retry. You can still explore the preview.</p>';
  } else if (!extensionConfirmed) {
    content = '<span class="step-badge">02 / DISCOVER</span><h3>Reveal what’s available.</h3><p>This page has registered three WebMCP tools. Install Secret Menu, then open its key in Chrome’s toolbar. Look for <code>set_theme</code>, <code>set_scale</code>, and <code>set_column</code>.</p><a class="button" href="https://chromewebstore.google.com/detail/secret-menu-for-webmcp/ldijmoknbnamjlegbeplefpmhhfmjakh" target="_blank" rel="noreferrer">Get the extension ↗</a><button class="setup-link" data-setup-action="confirm">I can see the three tools</button><p class="setup-evidence">No response yet can mean an older version, a disabled extension, or restricted access. Update Secret Menu and re-check, or confirm the tools manually to continue.</p>';
  } else if (setupState.goal !== 'agent') {
    content = '<span class="step-badge">DISCOVERY IS ENOUGH TO START</span><h3>You can already explore.</h3><p>Expand an ability in the extension to see its tools and copy a prompt. When you want an agent to act, add the MCP server.</p><button class="button" data-setup-action="agent">Connect my agent ↗</button>';
  } else {
    content = '<span class="step-badge">03 / ACT</span><h3>' + (received ? 'The page received your calls.' : 'Give your agent a way in.') + '</h3><p>Install the helper and add Secret Menu to your agent. Keep this page open in the Chrome profile you connected, then take this prompt to your agent.</p>' + agentSetupMarkup() + '<p class="live-prompt" id="livePrompt"></p><button class="button" data-setup-action="copy-live">Copy the live prompt</button><p class="setup-evidence">The receipt below the story updates only when a registered WebMCP tool runs. It does not identify the calling agent or verify the entire connection.</p>';
  }
  setupContent.innerHTML = track + '<p class="setup-evidence" id="connectionNote"></p><button class="setup-link" data-setup-action="recheck">' + (checkingConnection ? 'Checking…' : 'Re-check connection') + '</button>' + content + '<button class="setup-link" data-setup-action="return">Return to the story</button>';
  document.querySelector('#connectionNote').textContent = connection.state === 'responding' ? 'Secret Menu ' + connection.version + ' responded. ' + (connection.helperConnected ? 'The local helper is connected.' : 'The local helper has not responded yet.') : connection.state === 'other-origin' ? 'Automatic extension checks are available only on https://trysecretmenu.dev. You can still confirm the tools manually here.' : 'The connection check shares only the extension version and helper status with this page.';
  const prompt = document.querySelector('#livePrompt');
  if (prompt) prompt.textContent = livePrompt();
  const code = document.querySelector('#inlineCommand');
  if (code) code.textContent = commands.claude;
}
function livePrompt() {
  return 'Use Secret Menu to find my open tab at ' + location.origin + location.pathname + '. Call its set_theme tool with theme "dark", set_scale with size "large", and set_column with width "narrow". Use the page tools, then report their results.';
}
document.addEventListener('click', e => {
  const entry = e.target.closest('[data-setup]');
  if (entry) { e.preventDefault(); openSetup(entry.dataset.setup, entry); }
  const button = e.target.closest('[data-setup-action]');
  const action = button?.dataset.setupAction;
  if (!action) return;
  if (action === 'recheck') { refreshConnection(); return; }
  if (action === 'return') { closeSetup(); return; }
  if (action === 'reload') { location.reload(); return; }
  if (action === 'copy-live') { copy(button, livePrompt()); return; }
  if (action === 'confirm') extensionConfirmed = true;
  if (action === 'agent') setupState.goal = 'agent';
  renderSetup();
});
const demoPrompt = 'Make this page comfortable to read: dark background, larger text, and a narrower column.';
function agentSetupMarkup() {
  return '<details class="inline-instructions"><summary>Setup instructions</summary><p>1. Install the local helper</p><div class="copy-line"><code>npx secret-menu setup</code><button data-inline-copy="helper">Copy</button></div><p>2. Add the MCP server</p><label for="inlineAgent">Your agent</label><select id="inlineAgent"><option value="claude">Claude Code</option><option value="codex">Codex</option><option value="json">Cursor / Claude Desktop</option></select><div class="copy-line"><code id="inlineCommand"></code><button data-inline-copy="agent">Copy</button></div><p>3. Restart Chrome, then check with <code>npx secret-menu doctor</code>.</p></details>';
}
setupDialog.addEventListener('click', e => {
  const btn=e.target.closest('[data-inline-copy]');
  if(btn)copy(btn,btn.dataset.inlineCopy==='helper'?'npx secret-menu setup':commands[document.querySelector('#inlineAgent').value]);
});
setupDialog.addEventListener('change',e=>{if(e.target.id==='inlineAgent')document.querySelector('#inlineCommand').textContent=commands[e.target.value];});
document.querySelector('#copyPrompt').addEventListener('click',async e=>{
  const copied=await copy(e.currentTarget,demoPrompt);
  document.querySelector('#promptStatus').textContent=copied?'Copied. Now see how a connected agent uses it.':'Clipboard unavailable. You can still follow the sample prompt below.';
  document.querySelector('#followPrompt').hidden=false;
});
document.querySelector('#followPrompt').addEventListener('click',()=>{
  document.querySelector('#promptOrigin').textContent='FROM THE EXTENSION’S PROMPT';
  document.querySelector('#agentPrompt').textContent='“'+demoPrompt+'”';
  document.querySelector('.agent-panel').classList.add('has-handoff');
  document.querySelector('#act').scrollIntoView({behavior:'smooth',block:'start'});
});
renderSetup();

// Resume a setup pause after a page reload in the same tab.
try {
  const pause=JSON.parse(sessionStorage.getItem('sm-setup-pause'));
  if(pause && ['discover','agent'].includes(pause.goal) && Number.isFinite(pause.position)) {
    requestAnimationFrame(()=>{
      window.scrollTo({top:pause.position,behavior:'instant'});
      openSetup(pause.goal,document.querySelector('[data-setup="'+pause.goal+'"]'));
    });
  }
}catch{}

// Registration is independent of preview and never restored from saved setup progress.
registerReadingTools(document.modelContext, readingTools).then(status => {
  registration = status;
  document.querySelector('#apiStatus').textContent = status.registered.length === 3
    ? 'Three live WebMCP tools are available on this page.'
    : 'Preview is available. Enable WebMCP in Chrome to try the live tools.';
  renderSetup();
});

async function refreshConnection() {
  if (checkingConnection) return;
  checkingConnection = true;
  renderSetup();
  connection = await checkConnection();
  // A previous response is not proof of a current connection.
  extensionConfirmed = connection.state === 'responding';
  checkingConnection = false;
  renderSetup();
}
addEventListener('focus', () => { if (setupDialog.open) refreshConnection(); });
