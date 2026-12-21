<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const concepts = [
  { id: 'dungeon', number: '01', name: 'Dungeon Window', description: 'Una finestra sul mondo, con la storia subito sotto.', tag: 'IMMERSIVE' },
  { id: 'chronicle', number: '02', name: 'Cursed Chronicle', description: 'Un manoscritto maledetto: più spazio al racconto.', tag: 'STORY FIRST' },
  { id: 'encounter', number: '03', name: 'Monster Encounter', description: 'Il nemico domina la scena e le scelte sono in primo piano.', tag: 'ENCOUNTER' },
  { id: 'relic', number: '04', name: 'The Relic Screen', description: 'Interfaccia da vecchio gioco di ruolo, compatta e tattica.', tag: 'RETRO RPG' },
] as const;
const active = computed(() => concepts.find(c => c.id === route.params.variant) ?? concepts[0]);
</script>

<template>
  <main class="concept-shell" :class="`theme-${active.id}`">
    <header class="concept-intro">
      <p class="eyebrow">CHRONICLE ENGINE / DESIGN LAB</p>
      <h1>Four paths into the dark</h1>
      <p>Esplora quattro direzioni visive. Le scene sono segnaposto CSS, non illustrazioni finali.</p>
      <nav class="concept-nav" aria-label="Scegli una proposta">
        <RouterLink v-for="c in concepts" :key="c.id" :to="{ name: 'layout-concept', params: { variant: c.id } }" :aria-current="active.id === c.id ? 'page' : undefined">
          <span>{{ c.number }}</span> {{ c.name }}
        </RouterLink>
      </nav>
    </header>

    <section class="preview-wrap" :aria-labelledby="`concept-${active.id}`">
      <div class="preview-heading"><span>PROPOSTA {{ active.number }} / {{ active.tag }}</span><h2 :id="`concept-${active.id}`">{{ active.name }}</h2><p>{{ active.description }}</p><p class="layout-map" v-if="active.id === 'dungeon'">SCENA → STORIA → SCELTE → STATISTICHE</p><p class="layout-map" v-else-if="active.id === 'chronicle'">STORIA → ILLUSTRAZIONE → SCELTE → STATISTICHE</p><p class="layout-map" v-else-if="active.id === 'encounter'">NEMICO → AZIONI → STORIA → STATISTICHE</p><p class="layout-map" v-else>SCENA + STATISTICHE AFFIANCATE → STORIA → AZIONI</p></div>
      <div class="game-frame">
        <header class="game-head"><span class="brand-symbol" aria-hidden="true">✦</span><div><span class="game-kicker">THE LAST KAI LORD</span><h3>Flight into darkness</h3></div><button type="button" aria-label="Menu dimostrativo">☰</button></header>
        <div class="game-layout">
          <section class="art-window" aria-label="Spazio per illustrazione pixel art">
            <div class="art-moon"></div><div class="art-mountains"></div><div class="art-tower tower-one"></div><div class="art-tower tower-two"></div><div class="art-ground"></div>
            <div v-if="active.id === 'encounter'" class="creature" aria-hidden="true">✹</div>
            <span class="art-label">{{ active.id === 'encounter' ? 'ENCOUNTER' : 'SOMMERLUND · DUSK' }}</span>
          </section>
          <div class="content-panel">
            <div class="status-row"><span>⚔ COMBAT <strong>15</strong></span><span>♥ ENDURANCE <strong>23</strong></span><span>◈ GOLD <strong>9</strong></span></div>
            <article class="story-box"><p class="chapter">CHAPTER I / THE ESCAPE</p><h4>The monastery burns</h4><p>Smoke rises beyond the dark hills. Ahead, the forest path divides beneath a broken stone arch. Somewhere in the shadows, something is moving.</p></article>
            <section class="choices" aria-label="Scelte dimostrative"><p class="choice-heading">CHOOSE YOUR PATH</p><button type="button"><span>01</span> Take the forest path <b>›</b></button><button type="button"><span>02</span> Follow the ruined road <b>›</b></button></section>
          </div>
        </div>
        <footer class="game-foot"><span>▣ ACTION CHART</span><span>✦ RANDOM TABLE</span><span>⚑ INVENTORY</span></footer>
      </div>
    </section>
  </main>
</template>

<style scoped>
.concept-shell { --ink:#10101c; --edge:#9c8890; --hot:#ef8f54; --glow:#8b6bc3; max-width:1100px; margin:auto; padding:1rem; color:#f9eedb; font-family:system-ui,sans-serif; }
.concept-intro { padding:1.4rem 0 1.8rem; }
.concept-intro h1,.preview-heading h2,.game-head h3,.story-box h4 { font-family:var(--font-story); color:#fff1d8; }
.concept-intro h1 { font-size:clamp(2rem,7vw,3rem); margin:.3rem 0; }
.concept-intro p { max-width:65ch; color:#c8c0c3; }
.eyebrow,.preview-heading>span,.chapter,.game-kicker,.choice-heading { font:700 .7rem/1.3 ui-monospace,monospace; letter-spacing:.12em; color:#f9b578; }
.concept-nav { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.5rem; margin-top:1.3rem; }
.concept-nav a { min-height:48px; display:flex; align-items:center; gap:.5rem; padding:.7rem; border:2px solid #625a70; background:#1b1929; color:#ede4db; font-size:.82rem; text-decoration:none; }
.concept-nav a[aria-current=page] { background:#59364e; border-color:#ffb36b; box-shadow:3px 3px 0 #09080e; }
.concept-nav a span { color:#ffc076; font:700 .7rem ui-monospace,monospace; }
.preview-heading { margin:0 0 1rem; }.preview-heading h2{font-size:1.8rem;margin:.25rem 0}.preview-heading p{color:#c8c0c3;margin:0}
.game-frame { border:4px ridge var(--edge); padding:clamp(.65rem,2vw,1.2rem); background:repeating-linear-gradient(45deg,#161420 0 3px,#1c1a28 3px 6px); box-shadow:0 0 0 3px #0a0910, 7px 7px 0 #050508; }
.game-head { display:flex; align-items:center; gap:.8rem; padding:.7rem; background:#171521; border:2px solid #5f596f; }.game-head h3 { margin:.15rem 0 0; font-size:1.3rem }.game-head button { margin-left:auto; min-width:48px; min-height:48px; background:#30263c; color:#fff; border:2px solid #a68c90; font-size:1.3rem }.brand-symbol{font-size:2rem;color:var(--hot)}
.game-layout { display:grid; grid-template-columns:1fr; gap:.8rem; margin-top:.8rem; }.art-window { position:relative; height:clamp(200px,50vw,380px); overflow:hidden; border:4px ridge #8b8b92; background:radial-gradient(circle at 50% 30%,#8279a2,#37344e 45%,#111420 80%); image-rendering:pixelated; }
.art-window::after { content:''; position:absolute; inset:0; pointer-events:none; background:repeating-linear-gradient(0deg,#0002 0 2px,transparent 2px 5px),repeating-linear-gradient(90deg,transparent 0 5px,#14102322 5px 7px); }
.art-moon { position:absolute; top:12%; left:57%; width:65px; height:65px; background:#f4bd85; box-shadow:0 0 25px #f77469; clip-path:polygon(25% 0,75% 0,100% 25%,100% 75%,75% 100%,25% 100%,0 75%,0 25%); }
.art-mountains { position:absolute; inset:38% -5% 0; background:#24283d; clip-path:polygon(0 60%,14% 25%,25% 54%,40% 4%,58% 60%,73% 10%,100% 62%,100% 100%,0 100%); }
.art-tower {position:absolute;bottom:15%;background:#15121f;border-top:8px solid #c86a5a;box-shadow:inset 12px 0 #30314a}.tower-one{left:29%;width:45px;height:110px}.tower-two{left:36%;width:30px;height:150px}.art-ground{position:absolute;bottom:0;width:100%;height:25%;background:repeating-linear-gradient(170deg,#20253a 0 10px,#343549 11px 15px)}.art-label{position:absolute;bottom:.6rem;left:.7rem;z-index:1;font:700 .65rem ui-monospace,monospace;letter-spacing:.1em;color:#e8d4b8}.creature{position:absolute;z-index:1;right:13%;bottom:16%;font-size:8rem;color:#ea6486;text-shadow:6px 6px #573c87}
.status-row{display:flex;flex-wrap:wrap;gap:.45rem;margin-bottom:.75rem}.status-row span{flex:1;min-width:85px;background:#282332;border:1px solid #766776;padding:.5rem;font:700 .67rem ui-monospace,monospace;color:#e1cbbd}.status-row strong{display:block;color:#ffbe7e;font-size:1.1rem;margin-top:.25rem}.story-box{padding:1rem;background:#1a1927;border:2px solid #706777}.story-box h4{font-size:1.6rem;margin:.25rem 0 .6rem}.story-box>p:last-child{font:1rem/1.65 Georgia,serif;color:#f5ebdf;margin:0}.choices{display:grid;gap:.5rem;margin-top:.8rem}.choice-heading{margin:.25rem 0}.choices button{display:flex;gap:.75rem;align-items:center;width:100%;min-height:54px;padding:.7rem;border:2px solid #a48683;background:#352a3b;color:#fff4e8;font:600 .94rem system-ui;text-align:left;cursor:pointer}.choices button span{font:700 .75rem ui-monospace,monospace;color:#ffa874}.choices button b{margin-left:auto;font-size:1.4rem}.choices button:hover,.choices button:focus-visible{border-color:#ffd28a;background:#5b3650}.game-foot{display:flex;justify-content:space-around;gap:.5rem;flex-wrap:wrap;margin-top:.85rem;padding:.8rem;border-top:2px solid #746274;color:#dcc3bb;font:700 .65rem ui-monospace,monospace}
.theme-chronicle{--edge:#b88c69;--hot:#ef9c55}.theme-chronicle .art-window{height:clamp(150px,30vw,245px)}.theme-chronicle .story-box{background:#e2c697;color:#23171d;border-color:#80523e}.theme-chronicle .story-box h4,.theme-chronicle .story-box>p:last-child{color:#251a1e}.theme-chronicle .chapter{color:#703b32}.theme-encounter{--edge:#b9738a;--hot:#ef6c93}.theme-encounter .art-window{height:clamp(250px,60vw,430px);background:radial-gradient(circle,#493050,#181222 75%)}.theme-encounter .choices{grid-template-columns:1fr 1fr}.theme-encounter .choice-heading{grid-column:1/-1}.theme-relic{--edge:#8baa96;--hot:#91d6aa}.theme-relic .game-frame{background:#111b20}.theme-relic .art-window{height:clamp(170px,35vw,280px);filter:hue-rotate(70deg)}.theme-relic .status-row span{border-color:#7baa9b}.theme-relic .choices button{background:#193433;border-color:#7aab9e}.theme-relic .chapter,.theme-relic .choice-heading,.theme-relic .game-kicker{color:#addfc2}
@media(min-width:800px){.theme-chronicle .game-layout,.theme-relic .game-layout{grid-template-columns:1fr 1.15fr}.theme-chronicle .art-window,.theme-relic .art-window{height:100%;min-height:340px}.theme-relic .game-layout{grid-template-columns:1.2fr 1fr}}
@media(max-width:640px){.concept-nav{grid-template-columns:repeat(2,minmax(0,1fr))}.concept-shell{padding:.75rem}.game-frame{padding:.6rem}.theme-encounter .choices{grid-template-columns:1fr}.theme-encounter .choice-heading{grid-column:auto}.story-box>p:last-child{font-size:1.05rem}}

/* Four distinct arrangements, including on narrow screens. */
.layout-map { margin:.6rem 0 0!important; color:#e7ad77!important; font:700 .68rem/1.5 ui-monospace,monospace; letter-spacing:.04em; }
.content-panel { display:contents; }
.art-window { grid-area:art; }
.status-row { grid-area:stats; margin:0; }
.story-box { grid-area:story; }
.choices { grid-area:choices; margin:0; }
.theme-dungeon .game-layout { grid-template-columns:1fr; grid-template-areas:'art' 'story' 'choices' 'stats'; }
.theme-dungeon .art-window { height:clamp(260px,65vw,480px); }
.theme-dungeon { --edge:#8baa96; --hot:#91d6aa; }
.theme-dungeon .game-frame { background:#111b20; }
.theme-dungeon .game-head { background:#142326; border-color:#547e72; }
.theme-dungeon .game-head button { background:#193433; border-color:#7aab9e; }
.theme-dungeon .art-window { filter:hue-rotate(70deg); }
.theme-dungeon .story-box { background:#132320; border-color:#7baa9b; border-top:4px solid #91d6aa; }
.theme-dungeon .status-row span { background:#192c2a; border-color:#7baa9b; color:#d5e7db; }
.theme-dungeon .status-row strong, .theme-dungeon .choices button span { color:#b8ebca; }
.theme-dungeon .choices button { background:#193433; border-color:#7aab9e; }
.theme-dungeon .choices button:hover, .theme-dungeon .choices button:focus-visible { background:#285348; border-color:#c3f5d0; }
.theme-dungeon .chapter, .theme-dungeon .choice-heading, .theme-dungeon .game-kicker { color:#addfc2; }
.theme-dungeon .game-foot { border-color:#547e72; color:#c3dece; }
.theme-chronicle .game-layout { grid-template-columns:1fr; grid-template-areas:'story' 'art' 'choices' 'stats'; }
.theme-chronicle .story-box { padding:clamp(1.3rem,5vw,2.4rem); border:5px double #815441; }
.theme-chronicle .art-window { height:150px; min-height:0; }
.theme-chronicle .status-row { border-top:1px solid #815441; padding-top:.7rem; }
.theme-encounter .game-layout { grid-template-columns:1fr; grid-template-areas:'art' 'choices' 'story' 'stats'; }
.theme-encounter .art-window { height:clamp(300px,78vw,520px); }
.theme-encounter .choices { grid-template-columns:1fr 1fr; }
.theme-encounter .choice-heading { grid-column:1/-1; }
.theme-encounter .choices button { justify-content:center; flex-wrap:wrap; text-align:center; background:#572c4a; }
.theme-encounter .choices button b { display:none; }
.theme-encounter .story-box { border:0; background:transparent; padding:.7rem .2rem; }
.theme-relic .game-layout { grid-template-columns:minmax(0,1fr) minmax(100px,.42fr); grid-template-areas:'art stats' 'story story' 'choices choices'; align-items:stretch; }
.theme-relic .art-window { min-width:0; min-height:0; height:clamp(200px,55vw,350px); }
.theme-relic .status-row { display:grid; grid-template-columns:1fr; align-content:start; }
.theme-relic .status-row span { min-width:0; }
.theme-relic .choices { grid-template-columns:1fr 1fr; }
.theme-relic .choice-heading { grid-column:1/-1; }
.theme-relic .choices button { flex-wrap:wrap; }
@media(min-width:800px){
  .theme-chronicle .game-layout { grid-template-columns:1.2fr .8fr; grid-template-areas:'story art' 'choices art' 'stats stats'; }
  .theme-chronicle .art-window { height:100%; min-height:300px; }
  .theme-encounter .game-layout { grid-template-columns:1.2fr .8fr; grid-template-areas:'art choices' 'art story' 'stats stats'; }
  .theme-encounter .choices { align-content:start; grid-template-columns:1fr; }
  .theme-encounter .choice-heading { grid-column:auto; }
  .theme-relic .game-layout { grid-template-columns:1fr .35fr 1fr; grid-template-areas:'art stats story' 'art stats choices'; }
  .theme-relic .art-window { height:100%; min-height:340px; }
  .theme-relic .choices { grid-template-columns:1fr; }
  .theme-relic .choice-heading { grid-column:auto; }
}
</style>
