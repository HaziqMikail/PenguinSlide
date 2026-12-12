// Title, How to Play, Credits, Pause and Game Over screens (DOM, frosted panels).
export class Menus {
  constructor(root, handlers) {
    this.h = handlers;
    this.screens = {};
    const add = (id, cls, html) => {
      const d = document.createElement('div');
      d.className = 'screen ' + cls; d.id = id; d.innerHTML = html;
      root.appendChild(d); this.screens[id] = d; return d;
    };
    add('title', '', `
      <div class="title">PENGUIN<br>PLUNGE</div><div class="sub">Race down Frostpeak</div>
      <button class="btn big" data-a="start">Start</button>
      <button class="btn" data-a="how">How to Play</button>
      <button class="btn" data-a="credits">Credits</button>
      <div class="pill panel" id="bestTitle"></div>`);
    add('how', 'shade', `
      <div class="panel how"><b style="font-size:28px">How to Play</b><br>
      <kbd>A</kbd> <kbd>D</kbd> / arrows: steer<br><kbd>Space</kbd> / <kbd>W</kbd>: jump (rocks, crevasses, bumps)<br>
      Collect the presents Santa drops (+10 each, gold +25)<br>Trees, snowmen and ice walls hurt. Go around!<br>
      Jump over holes and rocks.<br>Ice patches are fast but slippery.<br>
      <kbd>Esc</kbd> pause &nbsp; <kbd>M</kbd> mute</div>
      <button class="btn" data-a="back">Back</button>`);
    add('credits', 'shade', `
      <div class="panel how"><b style="font-size:28px">Credits</b><br>Game design and code: Penguin Plunge team<br>
      Built with three.js, Vite and Howler.js<br>Font: Fredoka (SIL OFL)<br>All art and sound generated in code.</div>
      <button class="btn" data-a="back">Back</button>`);
    add('pause', 'shade', `
      <div class="title" style="font-size:64px">PAUSED</div>
      <button class="btn big" data-a="resume">Resume</button>
      <button class="btn" data-a="restart">Restart</button>
      <button class="btn" data-a="menu">Main Menu</button>`);
    add('over', 'shade', `
      <div class="title" style="font-size:72px">WIPED OUT!</div>
      <div class="panel stats" id="overStats"></div>
      <button class="btn big" data-a="retry">Retry</button>
      <button class="btn" data-a="menu">Main Menu</button>
      <div class="pill">Space or Enter to retry</div>`);
    root.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) this.h[a]?.();
    });
  }
  show(id) { for (const k in this.screens) this.screens[k].classList.toggle('show', k === id); this.current = id; }
  hide() { this.show(null); this.current = null; }
  setBest(b) { this.screens.title.querySelector('#bestTitle').textContent = b > 0 ? 'Best score: ' + b : 'Slide as far as you can!'; }
  setOver(s) {
    this.screens.over.querySelector('#overStats').innerHTML =
      `Distance <b>${Math.floor(s.meters)} m</b><br>Presents <b>${s.presents}</b><br>Score <b>${s.total}</b><br>` +
      (s.newBest ? '<b style="color:#D62839">NEW BEST!</b>' : `Best <b>${s.best}</b>`);
  }
}
