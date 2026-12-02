/* ──────────────────────────────────────────────────────────────
   Curseur personnalisé (souris uniquement).
   Un point en mode différence (lisible sur tout fond), collé à la
   souris (sans retard : avec un suivi retardé, il traînait et saccadait
   pendant les animations) ; il change selon ce qu'il survole :
   - lien, bouton            → anneau
   - vidéo de la home        → anneau (comme un bouton)
   - média du playground     → anneau (un clic l'ouvre en plein écran)
   - barre de lecture, champ → point simple
   ────────────────────────────────────────────────────────────── */

function stateFor(target) {
  if (!target || !target.closest) return { kind: 'dot' };
  if (target.closest('.player, input')) return { kind: 'dot' };

  if (target.closest('.card, .work__stills .still, .pg__tile')) return { kind: 'link' };

  if (target.closest('a, button, [role="slider"]')) return { kind: 'link' };
  return { kind: 'dot' };
}

export function initCursor() {
  const fine = matchMedia('(pointer: fine) and (hover: hover)');
  if (!fine.matches) return;

  const el = document.createElement('div');
  el.className = 'cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="cursor__label mono"></span>';
  document.body.appendChild(el);
  const labelEl = el.firstChild;
  document.documentElement.classList.add('has-cursor');

  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  let target = null;
  let current = '';
  let visible = false;

  const apply = () => {
    const s = stateFor(target);
    const key = s.kind + (s.label || '');
    if (key === current) return;
    current = key;
    el.classList.toggle('is-link', s.kind === 'link');
    el.classList.toggle('is-label', s.kind === 'label');
    if (s.label) labelEl.textContent = s.label;
  };

  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      // Position mise à jour tout de suite, pas à l'image suivante
      el.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
      target = e.target;
      if (!visible) {
        visible = true;
        el.classList.add('is-visible');
      }
      apply();
    },
    { passive: true },
  );

  // La vidéo peut changer d'état (play / pause) sans que la souris bouge
  addEventListener('click', () => requestAnimationFrame(() => ((current = ''), apply())), true);
  addEventListener('pointerdown', () => el.classList.add('is-down'));
  addEventListener('pointerup', () => el.classList.remove('is-down'));
  document.addEventListener('mouseleave', () => {
    visible = false;
    el.classList.remove('is-visible');
  });
  // Changement de page sous une souris immobile : on réévalue ce qui est survolé
  addEventListener('hashchange', () =>
    setTimeout(() => {
      target = document.elementFromPoint(mouse.x, mouse.y);
      current = '';
      apply();
    }, 700),
  );
}
