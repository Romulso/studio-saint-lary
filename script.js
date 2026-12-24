/* Lit un JSON même si le fichier contient plusieurs documents collés
   (erreur de copier-coller dans l'éditeur GitHub) : garde le premier. */
function jsonTolerant(texte) {
  try { return JSON.parse(texte); } catch (e) {}
  var prof = 0, dansChaine = false, echappe = false;
  for (var i = 0; i < texte.length; i++) {
    var c = texte[i];
    if (echappe) { echappe = false; continue; }
    if (c === '\\') { echappe = true; continue; }
    if (c === '"') dansChaine = !dansChaine;
    if (dansChaine) continue;
    if (c === '{') prof++;
    else if (c === '}') { prof--; if (prof === 0) return JSON.parse(texte.slice(0, i + 1)); }
  }
  throw new Error('JSON invalide');
}

/* La langue est fixee par la page elle-meme (/ en francais, /en/ en anglais).
   Chaque page ne contient plus que sa propre langue : le basculement se fait
   par un lien, plus par du CSS, pour que Google indexe deux URL distinctes. */
var LANGUE = (document.documentElement.lang || 'fr').slice(0, 2);
if (['fr', 'en', 'es'].indexOf(LANGUE) < 0) LANGUE = 'fr';
function estFr() { return LANGUE === 'fr'; }
/* Trois langues : l'espagnol retombe sur l'anglais tant qu'une chaine
   n'est pas traduite, plutot que d'afficher du francais a contretemps. */
function dit(fr, en, es) { return LANGUE === 'fr' ? fr : (LANGUE === 'es' && es ? es : en); }
var LOCALE_DATE = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES' }[LANGUE];

function saison(nom) {
  document.body.classList.remove('saison-hiver', 'saison-ete');
  document.body.classList.add('saison-' + nom);
  var b = document.querySelectorAll('.saison-btn');
  /* La bascule n'existe que sur les pages qui melangent les deux saisons. */
  if (b.length === 2) {
    b[0].classList.toggle('actif', nom === 'hiver');
    b[1].classList.toggle('actif', nom === 'ete');
  }
  var bloc = document.querySelector(nom === 'hiver' ? '[data-hiver]' : '[data-ete]');
  if (bloc) {
    var aReveler = bloc.querySelectorAll('.surgit');
    Array.prototype.forEach.call(aReveler, function (el, i) {
      el.classList.remove('vu');
      setTimeout(function () { el.classList.add('vu'); }, 40 + i * 55);
    });
  }
}

(function () {
  var mois = new Date().getMonth();
  saison(mois >= 4 && mois <= 9 ? 'ete' : 'hiver');
  document.getElementById('annee').textContent = new Date().getFullYear();

  /* Ancien lien de partage : /?lang=en n'existe plus, on redirige une fois
     vers la page anglaise pour ne pas perdre les visiteurs venus d'un
     ancien message ou d'un favori. */
  try {
    if (new URLSearchParams(location.search).get('lang') === 'en' && LANGUE === 'fr') {
      location.replace('/en/' + location.hash);
    }
  } catch (e) {}
})();

var reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --- Diaporama --- */
(function () {
  var fonds = document.querySelectorAll('.fond');
  var puces = document.querySelectorAll('.puce');
  var banniere = document.querySelector('.banniere');
  if (fonds.length < 2) return;
  var rang = 0, minuteur = null;
  function montrer(n) {
    rang = (n + fonds.length) % fonds.length;
    for (var i = 0; i < fonds.length; i++) {
      fonds[i].classList.toggle('actif', i === rang);
      if (puces[i]) puces[i].classList.toggle('actif', i === rang);
    }
  }
  function lancer() { if (!reduit && !minuteur) minuteur = setInterval(function () { montrer(rang + 1); }, 6000); }
  function stopper() { clearInterval(minuteur); minuteur = null; }
  Array.prototype.forEach.call(puces, function (p) {
    p.addEventListener('click', function () { montrer(parseInt(p.getAttribute('data-rang'), 10)); stopper(); lancer(); });
  });
  banniere.addEventListener('mouseenter', stopper);
  banniere.addEventListener('mouseleave', lancer);
  document.addEventListener('visibilitychange', function () { document.hidden ? stopper() : lancer(); });
  lancer();
})();

/* --- Neige --- */
/* Pose les flocons sur le bandeau sombre de la page : la banniere plein
   ecran de l accueil, ou l en-tete des pages interieures. Rien ailleurs,
   un flocon blanc etant invisible sur les sections claires.
   Une seule animation CSS par flocon, aucune boucle ici : le script
   mesure, cree, et n est plus jamais rappele -- sauf pour remesurer au
   changement de taille, et pour mettre en pause quand l onglet passe
   derriere.
   La saison est la seule condition de date : de decembre a mars. Hors de
   la, pas un flocon n est cree, et la page est exactement celle d avant. */
(function () {
  var MOIS_DE_NEIGE = [12, 1, 2, 3];
  if (reduit) return;                       // le visiteur demande moins d animations
  if (MOIS_DE_NEIGE.indexOf(new Date().getMonth() + 1) < 0) return;

  var bandeau = document.querySelector('.banniere') || document.querySelector('.entete');
  if (!bandeau) return;

  var couche = document.createElement('div');
  couche.className = 'neige';
  couche.setAttribute('aria-hidden', 'true');

  /* Trois plans, du plus lointain au plus proche : le petit flocon pale
     tombe lentement, le gros plus vite et plus net. C est ce decalage qui
     donne la profondeur, bien plus que le nombre. */
  var PLANS = [
    { taille: 2.5, opacite: .40, vitesse: [19, 27] },
    { taille: 3.5, opacite: .60, vitesse: [13, 19] },
    { taille: 5, opacite: .82, vitesse: [9, 14] }
  ];

  function hasard(min, max) { return min + Math.random() * (max - min); }

  /* La densite suit la SURFACE, pas la largeur : un telephone est etroit
     mais haut, et une densite calculee sur la seule largeur y laissait un
     ciel presque vide. La racine de l aire donne une quantite juste aussi
     bien sur la banniere plein ecran que sur un en-tete de page. */
  var aire = bandeau.offsetWidth * bandeau.offsetHeight;
  var nombre = Math.max(14, Math.min(70, Math.round(Math.sqrt(aire) / 20)));
  var flocons = [];
  for (var i = 0; i < nombre; i++) {
    var plan = PLANS[i % PLANS.length];
    var f = document.createElement('i');
    f.className = 'flocon';
    f.style.setProperty('--t', plan.taille + 'px');
    f.style.setProperty('--o', plan.opacite);
    f.style.setProperty('--g', hasard(-2, 100) + '%');
    f.style.setProperty('--x', hasard(-34, 34).toFixed(1) + 'px');
    f.style.setProperty('--d', hasard(plan.vitesse[0], plan.vitesse[1]).toFixed(1) + 's');
    /* Retard negatif : la neige est deja en train de tomber a l arrivee,
       au lieu de commencer par un ciel vide qui se remplit. */
    f.style.setProperty('--r', (-hasard(0, plan.vitesse[1])).toFixed(1) + 's');
    flocons.push(f);
  }
  couche.append.apply(couche, flocons);

  /* La hauteur de chute est mesuree plutot qu ecrite en dur : elle vaut un
     ecran entier sur l accueil et quelques centaines de pixels sur une
     page interieure, ou elle depend du titre et de sa longueur. */
  function mesurer() {
    couche.style.setProperty('--chute', (bandeau.offsetHeight + 24) + 'px');
  }
  mesurer();
  bandeau.appendChild(couche);

  var remesure;
  window.addEventListener('resize', function () {
    clearTimeout(remesure);
    remesure = setTimeout(mesurer, 200);
  });

  /* Un onglet en arriere-plan n a pas besoin qu il y neige. */
  document.addEventListener('visibilitychange', function () {
    couche.classList.toggle('neige-pause', document.hidden);
  });
})();

/* --- Bandeau de derniere minute --- */
/* Le bandeau est bien ecrit dans la page, mais masque. Il n'apparait que
   jusqu'a la date portee par data-jusqu-au (incluse), lue en heure locale,
   et s'efface si une nuit de la semaine annoncee est deja prise. La
   promotion s'eteint donc toute seule, sans remise en ligne du site. */
(function () {
  var bloc = document.getElementById('promo-noel');
  if (!bloc) return;
  function isoDuJour() {
    var d = new Date(), m = d.getMonth() + 1, j = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (j < 10 ? '0' : '') + j;
  }
  var jusquAu = bloc.getAttribute('data-jusqu-au');
  if (!jusquAu || isoDuJour() > jusquAu) return;
  bloc.hidden = false;
  bloc.classList.add('promo-vue');
  montrer();

  /* Le bandeau est pose avant la banniere photo, qui occupait un ecran
     entier : on retranche a celle-ci la hauteur du bandeau pour que les
     deux tiennent ensemble sur le premier ecran, titre compris. La
     hauteur est mesuree plutot qu ecrite en dur, car elle change avec la
     langue, la largeur et les retours a la ligne. */
  function montrer() {
    document.body.classList.add('avec-promo');
    document.documentElement.style.setProperty('--promo-hauteur', bloc.offsetHeight + 'px');
  }
  function cacher() {
    document.body.classList.remove('avec-promo');
    document.documentElement.style.removeProperty('--promo-hauteur');
    bloc.classList.remove('promo-vue');
    bloc.hidden = true;
  }
  var remesure;
  window.addEventListener('resize', function () {
    if (!bloc.classList.contains('promo-vue')) return;
    clearTimeout(remesure);
    remesure = setTimeout(montrer, 150);
  });

  /* Garde-fou : si la semaine se vend entre-temps, le bandeau disparait
     sans qu'on ait a y toucher. Un echec de chargement le laisse en place,
     la date restant la seule condition dont on soit sur. */
  var debut = bloc.getAttribute('data-debut'), fin = bloc.getAttribute('data-fin');
  if (!debut || !fin) return;
  fetch('/reservations.json?t=' + Date.now())
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(jsonTolerant)
    .then(function (donnees) {
      /* Une reservation [arrivee, depart) recouvre la semaine [debut, fin)
         des que arrivee < fin et debut < depart. */
      var prise = (donnees.reservations || []).some(function (resa) {
        return resa.arrivee && resa.depart && resa.arrivee < fin && debut < resa.depart;
      });
      if (prise) cacher();
    })
    .catch(function () {});
})();

/* --- Menu du telephone --- */
(function () {
  var nav = document.getElementById('nav');
  var bouton = document.getElementById('nav-bouton');
  if (!nav || !bouton) return;
  function fermer() {
    nav.classList.remove('menu-ouvert');
    bouton.setAttribute('aria-expanded', 'false');
  }
  bouton.addEventListener('click', function () {
    var ouvert = nav.classList.toggle('menu-ouvert');
    bouton.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
  });
  /* Un lien choisi, un menu qui se referme : sinon il masque la section
     vers laquelle on vient de sauter. */
  nav.querySelectorAll('.nav-liens a').forEach(function (a) {
    a.addEventListener('click', fermer);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') fermer();
  });
  document.addEventListener('click', function (e) {
    if (!nav.contains(e.target)) fermer();
  });
})();

/* --- Apparitions --- */
(function () {
  var cibles = document.querySelectorAll('.surgit');
  if (!cibles.length) return;
  if (reduit || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(cibles, function (c) { c.classList.add('vu'); });
    return;
  }
  var obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (!e.isIntersecting) return;
      obs.unobserve(e.target);
      var freres = e.target.parentElement ? e.target.parentElement.querySelectorAll(':scope > .surgit') : [];
      var rang = Array.prototype.indexOf.call(freres, e.target);
      setTimeout(function () { e.target.classList.add('vu'); }, Math.min(Math.max(0, rang), 6) * 55);
    });
  }, { threshold: 0.02, rootMargin: '0px 0px 14% 0px' });
  Array.prototype.forEach.call(cibles, function (c) { obs.observe(c); });
})();

/* --- Compteurs --- */
(function () {
  var nombres = document.querySelectorAll('[data-compteur]');
  if (!nombres.length) return;
  if (reduit || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(nombres, function (n) { n.textContent = n.getAttribute('data-compteur'); });
    return;
  }
  var obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (!e.isIntersecting) return;
      obs.unobserve(e.target);
      var cible = parseInt(e.target.getAttribute('data-compteur'), 10), debut = null;
      requestAnimationFrame(function etape(t) {
        if (debut === null) debut = t;
        var a = Math.min((t - debut) / 1300, 1);
        e.target.textContent = Math.round(cible * (1 - Math.pow(1 - a, 3)));
        if (a < 1) requestAnimationFrame(etape); else e.target.textContent = cible;
      });
    });
  }, { threshold: 0.5 });
  Array.prototype.forEach.call(nombres, function (n) { obs.observe(n); });
})();

/* --- Navigation --- */
(function () {
  var nav = document.getElementById('nav');
  var haut = document.getElementById('haut');
  var liens = document.querySelectorAll('.nav-liens a');
  /* La barre reste visible dès l'arrivée, y compris sur la bannière de
     l'accueil : elle y etait masquee tant qu'on n'avait pas defile, et le
     visiteur se retrouvait sans menu sur la premiere page. */
  nav.classList.add('montree');

  /* Le menu pointe desormais vers d'autres pages : le lien de la page
     courante est marque au build. Seules les ancres internes (#...) sont
     suivies au defilement. */
  var paires = [];
  Array.prototype.forEach.call(liens, function (l) {
    var href = l.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return;
    var cible = document.querySelector(href);
    if (cible) paires.push({ lien: l, section: cible });
  });
  if (!paires.length || !('IntersectionObserver' in window)) return;
  var suivi = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (!e.isIntersecting) return;
      paires.forEach(function (p) { p.lien.classList.toggle('actif', p.section === e.target); });
    });
  }, { threshold: 0.45 });
  paires.forEach(function (p) { suivi.observe(p.section); });
})();

/* --- Calendrier de disponibilités --- */
(function () {
  var conteneur = document.getElementById('cal-mois');
  if (!conteneur) return;

  var nuits = {};        /* 'AAAA-MM-JJ' -> 'reserve' | 'option' */
  var tarifs = { defaut: null, periodes: [], remise: 0, menage: 0, minNuits: 1 };
  var charge = false;
  var arrivee = null, depart = null;

  var ajd = new Date(); ajd.setHours(0, 0, 0, 0);
  var moisCourant = new Date(ajd.getFullYear(), ajd.getMonth(), 1);
  var moisAffiche = new Date(moisCourant);
  var MOIS_MAX = 18;

  function iso(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function depuisIso(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function joliDate(s, longue) {
    return depuisIso(s).toLocaleDateString(LOCALE_DATE,
      longue ? { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
  }

  function noter(fr, en, es) {
    var zone = document.getElementById('cal-note');
    zone.className = 'cal-note';
    zone.textContent = dit(fr, en, es);
  }

  /* Un refus n'est pas une impasse. La regle du samedi et le minimum de
     nuits valent pour la reservation en ligne ; au telephone elles se
     discutent, selon les sejours voisins. Dit dans la note grise ordinaire,
     posee sous les boutons a cote du texte des remises, le refus passe
     inapercu : le 12 novembre 2026 un visiteur a essaye un lundi au dimanche,
     n'a rien vu et s'en est alle. Celui-ci se detache et porte une sortie. */
  function noterRefus(fr, en, es, demande) {
    var zone = document.getElementById('cal-note');
    zone.className = 'cal-note cal-note-refus';
    zone.textContent = dit(fr, en, es) + ' ';
    var lien = document.createElement('a');
    lien.href = 'https://wa.me/33642845542?text=' + encodeURIComponent(demande);
    lien.target = '_blank';
    lien.rel = 'noopener';
    lien.textContent = dit('Écrivez-nous quand même, nous en discuterons.',
                           'Write to us anyway and we will talk it through.',
                           'Escríbenos de todos modos y lo hablamos.');
    zone.appendChild(lien);
  }

  /* Le message WhatsApp part pre-rempli avec les dates refusees : le
     visiteur n'a pas a les retaper, et nous savons de quoi il parle. */
  function demandeHorsRegle(a, b) {
    var du = joliDate(a, true);
    if (!b) {
      return dit('Bonjour, je souhaiterais arriver le ' + du + '. Le calendrier ne propose que des samedis : est-ce envisageable ?',
                 'Hello, I would like to arrive on ' + du + '. The calendar only offers Saturdays: would that be possible?',
                 'Hola, me gustaría llegar el ' + du + '. El calendario solo ofrece sábados: ¿sería posible?');
    }
    var au = joliDate(b, true);
    return dit('Bonjour, je souhaiterais le studio du ' + du + ' au ' + au + '. Le calendrier n’accepte pas ces dates : est-ce envisageable ?',
               'Hello, I would like the flat from ' + du + ' to ' + au + '. The calendar will not take these dates: would that be possible?',
               'Hola, me gustaría el estudio del ' + du + ' al ' + au + '. El calendario no acepta estas fechas: ¿sería posible?');
  }
  function noteDepart() {
    noter('Choisissez maintenant votre jour de départ. Retouchez la date choisie pour l’annuler.',
      'Now pick your departure day. Tap the chosen date again to cancel it.',
      'Elige ahora tu día de salida. Pulsa de nuevo la fecha elegida para anularla.');
  }
  function noteDefaut() {
    noter('Le jour d’un départ redevient disponible pour une nouvelle arrivée. Pendant les vacances scolaires, séjours du samedi au samedi.',
      'A departure day becomes available again for a new arrival. During school holidays, stays run Saturday to Saturday.',
      'El día de una salida vuelve a estar libre para una llegada. En vacaciones escolares, las estancias van de sábado a sábado.');
  }

  /* Vacances scolaires : les periodes marquees "samedi" ne se louent que du
     samedi au samedi. Une regle s'applique des qu'une seule nuit du sejour
     tombe dans une telle periode. */
  function periodeSamedi(cle) {
    for (var i = 0; i < tarifs.periodes.length; i++) {
      var p = tarifs.periodes[i];
      if (p.samedi && p.debut <= cle && cle < p.fin) return p;
    }
    return null;
  }
  function touchePeriodeSamedi(a, b) {  /* nuits de a (inclus) à b (exclu) */
    var d = depuisIso(a);
    while (iso(d) < b) {
      var p = periodeSamedi(iso(d));
      if (p) return p;
      d.setDate(d.getDate() + 1);
    }
    return null;
  }
  function estSamedi(cle) { return depuisIso(cle).getDay() === 6; }
  function arriveeRefusee(cle) {
    var p = periodeSamedi(cle);
    if (!p || estSamedi(cle)) return false;
    noterRefus('Pendant les vacances scolaires (' + (p.libelle || 'vacances') + '), le studio se loue du samedi au samedi : cette arrivée n’est pas réservable en ligne.',
      'During the school holidays the flat is let Saturday to Saturday: this arrival cannot be booked online.',
      'En vacaciones escolares el estudio se alquila de sábado a sábado: esta llegada no se puede reservar en línea.',
      demandeHorsRegle(cle, null));
    return true;
  }

  /* La periode tarifaire d'une nuit, ou null pour le tarif par defaut.
     Deux periodes peuvent porter le meme prix : on compare les periodes
     elles-memes, pas leurs montants. */
  function periodeDe(cle) {
    for (var i = 0; i < tarifs.periodes.length; i++) {
      var p = tarifs.periodes[i];
      if (p.debut <= cle && cle < p.fin && p.prix) return p;
    }
    return null;
  }
  function memePeriode(a, b) {  /* nuits de a (inclus) à b (exclu) */
    var reference, vu = false, d = depuisIso(a);
    while (iso(d) < b) {
      var p = periodeDe(iso(d));
      if (!vu) { reference = p; vu = true; }
      else if (p !== reference) return false;
      d.setDate(d.getDate() + 1);
    }
    return vu;
  }

  function prixSemaine(cle) {  /* prix à la semaine pour la nuit donnée */
    for (var i = 0; i < tarifs.periodes.length; i++) {
      var p = tarifs.periodes[i];
      if (p.debut <= cle && cle < p.fin && p.prix) return p.prix;
    }
    return tarifs.defaut || null;
  }

  function nuitsLibres(a, b) {  /* nuits de a (inclus) à b (exclu) */
    var d = depuisIso(a);
    while (iso(d) < b) {
      if (nuits[iso(d)]) return false;
      d.setDate(d.getDate() + 1);
    }
    return true;
  }

  function rendre() {
    conteneur.innerHTML = '';
    for (var m = 0; m < 2; m++) {
      var premier = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() + m, 1);
      var bloc = document.createElement('div');
      bloc.className = 'cal-un-mois';

      var nom = document.createElement('p');
      nom.className = 'cal-mois-nom';
      nom.textContent = premier.toLocaleDateString(LOCALE_DATE, { month: 'long', year: 'numeric' });
      bloc.appendChild(nom);

      var grille = document.createElement('div');
      grille.className = 'cal-grille';
      var jsem = dit(['L', 'M', 'M', 'J', 'V', 'S', 'D'], ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
                     ['L', 'M', 'X', 'J', 'V', 'S', 'D']);
      for (var j = 0; j < 7; j++) {
        var tete = document.createElement('span');
        tete.className = 'cal-jsem';
        tete.textContent = jsem[j];
        grille.appendChild(tete);
      }

      var decalage = (premier.getDay() + 6) % 7; /* semaine qui commence lundi */
      for (var v = 0; v < decalage; v++) {
        var vide = document.createElement('span');
        grille.appendChild(vide);
      }

      var nbJours = new Date(premier.getFullYear(), premier.getMonth() + 1, 0).getDate();
      for (var q = 1; q <= nbJours; q++) {
        var d = new Date(premier.getFullYear(), premier.getMonth(), q);
        var cle = iso(d);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'cal-jour';
        b.textContent = q;
        b.setAttribute('data-date', cle);
        if (d < ajd) { b.classList.add('est-passe'); b.disabled = true; }
        else if (nuits[cle] === 'reserve') b.classList.add('est-reserve');
        else if (nuits[cle] === 'option') b.classList.add('est-option');
        else {
          var prix = prixSemaine(cle);
          if (prix) {
            var etiq = document.createElement('span');
            etiq.className = 'cal-prix';
            etiq.textContent = Math.round(prix / 7) + '€';
            b.appendChild(etiq);
          }
        }
        if (arrivee && cle === arrivee) b.classList.add('est-debut');
        if (depart && cle === depart) b.classList.add('est-fin');
        if (b.classList.contains('est-debut') || b.classList.contains('est-fin')) {
          b.title = dit('Cliquez à nouveau pour annuler', 'Click again to cancel',
                        'Pulsa otra vez para anular');
        }
        if (arrivee && depart && cle > arrivee && cle < depart) b.classList.add('est-entre');
        b.addEventListener('click', choisir);
        grille.appendChild(b);
      }

      /* Les semaines entierement passees ne servent a rien et, au telephone,
         font defiler un ecran de cases grises avant la premiere date libre. */
      var cellules = Array.prototype.slice.call(grille.children, 7);
      while (cellules.length > 7) {
        var ligne = cellules.slice(0, 7);
        var morte = ligne.every(function (c) {
          return c.tagName === 'SPAN' || c.classList.contains('est-passe');
        });
        if (!morte) break;
        ligne.forEach(function (c) { grille.removeChild(c); });
        cellules = cellules.slice(7);
      }

      bloc.appendChild(grille);
      conteneur.appendChild(bloc);
    }

    var limite = new Date(moisCourant.getFullYear(), moisCourant.getMonth() + MOIS_MAX - 2, 1);
    document.getElementById('cal-prec').disabled = moisAffiche <= moisCourant;
    document.getElementById('cal-suiv').disabled = moisAffiche >= limite;
  }

  function bilan() {
    var zone = document.getElementById('cal-bilan');
    if (!arrivee || !depart) { zone.hidden = true; return; }
    var n = Math.round((depuisIso(depart) - depuisIso(arrivee)) / 86400000);
    var total = 0, complet = true;
    var d = depuisIso(arrivee);
    while (iso(d) < depart) {
      var p = prixSemaine(iso(d));
      if (p) total += p / 7; else complet = false;
      d.setDate(d.getDate() + 1);
    }
    total = Math.round(total);
    /* Pas de remise si une nuit tombe dans une periode "sans_remise"
       (vacances de Noel, de fevrier et d'ete). */
    var exclue = false;
    for (var e = depuisIso(arrivee); iso(e) < depart; e.setDate(e.getDate() + 1)) {
      for (var k = 0; k < tarifs.periodes.length; k++) {
        var q = tarifs.periodes[k];
        if (q.sans_remise && q.debut <= iso(e) && iso(e) < q.fin) exclue = true;
      }
    }
    var avecRemise = complet && total && n >= 7 && tarifs.remise > 0 && !exclue;
    if (avecRemise) total -= tarifs.remise;
    /* Le menage est une option : le visiteur peut le decocher s il prefere
       s en charger lui-meme, et l estimation suit son choix. */
    var caseMenage = document.getElementById('cal-menage');
    var avecMenage = tarifs.menage > 0 && caseMenage && caseMenage.checked;
    if (avecMenage) total += tarifs.menage;
    /* Les tarifs sont donnes a la semaine. Pour un nombre entier de
       semaines dans une seule periode, la somme des nuits retombe
       exactement sur le prix affiche : dire « environ » ferait douter
       d'un chiffre juste. Des qu'on prorate une semaine a la nuit
       (sejour plus court) ou qu'on traverse deux periodes, c'est bien
       une estimation, et le mot reprend son sens. */
    var exact = complet && total && n % 7 === 0 && memePeriode(arrivee, depart);
    var estim = (complet && total)
      ? dit(' · ' + (exact ? '' : 'environ ') + total + ' €' + (avecRemise ? ' remise 7 nuits déduite' : '')
              + (avecMenage ? ' ménage compris' : ' sans le ménage') + ', hors taxe de séjour',
            ' · ' + (exact ? '' : 'about ') + '€' + total + (avecRemise ? ' incl. 7-night discount' : '')
              + (avecMenage ? ' incl. cleaning' : ' without cleaning') + ', excl. tourist tax',
            ' · ' + (exact ? '' : 'unos ') + total + ' €' + (avecRemise ? ' con el descuento de 7 noches' : '')
              + (avecMenage ? ' limpieza incluida' : ' sin limpieza') + ', sin la tasa turística')
      : '';
    document.getElementById('cal-bilan-texte').textContent = dit(
      'Du ' + joliDate(arrivee, true) + ' au ' + joliDate(depart, true) + ' · ' + n + (n > 1 ? ' nuits' : ' nuit'),
      joliDate(arrivee, true) + ' to ' + joliDate(depart, true) + ' · ' + n + (n > 1 ? ' nights' : ' night'),
      'Del ' + joliDate(arrivee, true) + ' al ' + joliDate(depart, true) + ' · ' + n + (n > 1 ? ' noches' : ' noche')) + estim;
    var msg = dit(
      'Bonjour ! Nous souhaitons réserver Le Balcon d’Aure du ' + joliDate(arrivee, true) + ' au ' + joliDate(depart, true) + ' (' + n + (n > 1 ? ' nuits' : ' nuit') + ')'
        + (tarifs.menage ? (avecMenage ? ', avec le forfait ménage' : ', sans le forfait ménage (nous ferons le ménage nous-mêmes)') : '') + '. Est-ce disponible ?',
      'Hello! We would like to book Le Balcon d’Aure from ' + joliDate(arrivee, true) + ' to ' + joliDate(depart, true) + ' (' + n + (n > 1 ? ' nights' : ' night') + ')'
        + (tarifs.menage ? (avecMenage ? ', with the cleaning option' : ', without the cleaning option (we will clean ourselves)') : '') + '. Is it available?',
      '¡Hola! Queremos reservar Le Balcon d’Aure del ' + joliDate(arrivee, true) + ' al ' + joliDate(depart, true) + ' (' + n + (n > 1 ? ' noches' : ' noche') + ')'
        + (tarifs.menage ? (avecMenage ? ', con el servicio de limpieza' : ', sin el servicio de limpieza (la haremos nosotros)') : '') + '. ¿Está disponible?');
    document.getElementById('cal-whatsapp').href = 'https://wa.me/33642845542?text=' + encodeURIComponent(msg);
    var champA = document.getElementById('arrivee'), champD = document.getElementById('depart');
    if (champA) champA.value = arrivee;
    if (champD) champD.value = depart;
    zone.hidden = false;
  }

  function choisir(e) {
    if (!charge) return;
    var cle = e.currentTarget.getAttribute('data-date');

    /* Retoucher une date deja choisie l'annule. Sans cela, revenir sur une
       erreur obligeait a trouver « Effacer », pose dans l'encart du
       recapitulatif sous le forfait menage : une sortie rangee dans un
       tiroir qui parle d'autre chose. Le depart d'abord, pour qu'un clic
       sur lui ne remette pas toute la selection a zero. */
    if (depart && cle === depart) {
      depart = null;
      noter('Jour de départ annulé. Choisissez-en un autre.',
            'Departure day cleared. Pick another one.',
            'Día de salida anulado. Elige otro.');
      rendre(); bilan(); return;
    }
    if (arrivee && cle === arrivee) {
      arrivee = null; depart = null;
      noteDefaut();
      rendre(); bilan(); return;
    }

    if (!arrivee || (arrivee && depart)) {
      if (nuits[cle]) {
        noter('Cette date est déjà prise. Choisissez une arrivée sur un jour libre.',
          'That date is already taken. Please pick a free day for your arrival.',
          'Esa fecha ya está ocupada. Elige un día libre para tu llegada.');
        return;
      }
      if (arriveeRefusee(cle)) return;
      arrivee = cle; depart = null;
      noteDepart();
    } else if (cle <= arrivee) {
      if (nuits[cle]) { return; }
      if (arriveeRefusee(cle)) return;
      arrivee = cle;
      noteDepart();
    } else if (!nuitsLibres(arrivee, cle)) {
      noter('Ces dates contiennent des nuits déjà prises. Choisissez un autre créneau.',
        'These dates include nights already taken. Please pick another slot.',
        'Estas fechas incluyen noches ya ocupadas. Elige otro periodo.');
      arrivee = nuits[cle] ? null : cle; depart = null;
    } else if (!touchePeriodeSamedi(arrivee, cle)
               && Math.round((depuisIso(cle) - depuisIso(arrivee)) / 86400000) < tarifs.minNuits) {
      noterRefus('Nous louons à partir de ' + tarifs.minNuits + ' nuits : ce séjour est trop court pour la réservation en ligne.',
        'We rent from ' + tarifs.minNuits + ' nights: this stay is too short to book online.',
        'Alquilamos a partir de ' + tarifs.minNuits + ' noches: esta estancia es demasiado corta para reservar en línea.',
        demandeHorsRegle(arrivee, cle));
      return;
    } else if (touchePeriodeSamedi(arrivee, cle) && !(estSamedi(arrivee) && estSamedi(cle))) {
      var vac = touchePeriodeSamedi(arrivee, cle);
      noterRefus('Ces dates tombent pendant les vacances scolaires (' + (vac.libelle || 'vacances') + ') : le séjour doit commencer et finir un samedi, ce créneau n’est donc pas réservable en ligne.',
        'These dates fall in the school holidays: the stay must start and end on a Saturday, so this slot cannot be booked online.',
        'Estas fechas caen en vacaciones escolares: la estancia debe empezar y terminar un sábado, así que no se puede reservar en línea.',
        demandeHorsRegle(arrivee, cle));
      return;
    } else {
      depart = cle;
      noteDefaut();
    }
    rendre(); bilan();
  }

  document.getElementById('cal-prec').addEventListener('click', function () {
    moisAffiche = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() - 1, 1); rendre();
  });
  document.getElementById('cal-suiv').addEventListener('click', function () {
    moisAffiche = new Date(moisAffiche.getFullYear(), moisAffiche.getMonth() + 1, 1); rendre();
  });
  var caseMenage = document.getElementById('cal-menage');
  if (caseMenage) caseMenage.addEventListener('change', bilan);

  document.getElementById('cal-effacer').addEventListener('click', function () {
    arrivee = null; depart = null; noteDefaut(); rendre(); bilan();
  });
  noteDefaut();
  rendre();

  fetch('/reservations.json?t=' + Date.now())
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(jsonTolerant)
    .then(function (donnees) {
      if (donnees.tarifs) {
        tarifs.defaut = donnees.tarifs.defaut || null;
        tarifs.periodes = donnees.tarifs.periodes || [];
        tarifs.remise = donnees.tarifs.remise_semaine || 0;
        tarifs.menage = donnees.tarifs.menage || 0;
        tarifs.minNuits = donnees.tarifs.min_nuits || 1;
      }
      (donnees.reservations || []).forEach(function (resa) {
        if (!resa.arrivee || !resa.depart) return;
        var d = depuisIso(resa.arrivee);
        while (iso(d) < resa.depart) {
          var cle = iso(d);
          if (nuits[cle] !== 'reserve') nuits[cle] = resa.statut === 'reserve' ? 'reserve' : 'option';
          d.setDate(d.getDate() + 1);
        }
      });
      charge = true;
      rendre();
    })
    .catch(function () {
      charge = true; /* calendrier utilisable, tout apparaît libre */
      noter('Les disponibilités n’ont pas pu être chargées : contactez-nous pour vérifier vos dates.',
        'Availability could not be loaded: please contact us to check your dates.',
        'No se han podido cargar las disponibilidades: escríbenos para comprobar tus fechas.');
    });
})();

/* --- Bons plans et livre d'or (guide.json) --- */
(function () {
  var zones = document.querySelectorAll('[data-bonsplans]');
  var grilleAvis = document.getElementById('grille-avis');
  if (!zones.length && !grilleAvis) return;

  function carte(p) {
    var fr = estFr();
    var a = document.createElement('a');
    a.className = 'activite';
    a.target = '_blank'; a.rel = 'noopener';
    a.href = fr ? p.url_fr : (p.url_en || p.url_fr);
    var b = document.createElement('b');
    b.textContent = fr ? p.nom_fr : (p.nom_en || p.nom_fr);
    a.appendChild(b);
    var desc = fr ? p.desc_fr : (p.desc_en || p.desc_fr);
    if (desc) {
      var s = document.createElement('span');
      s.textContent = desc;
      a.appendChild(s);
    }
    if (p.reduction) {
      var r = document.createElement('span');
      r.className = 'activite-reduc';
      r.textContent = fr ? 'Réduction avec notre code' : 'Discount with our code';
      a.appendChild(r);
    }
    var mot = fr ? p.commentaire : (p.commentaire_en || p.commentaire);
    if (mot) {
      var m = document.createElement('span');
      m.className = 'activite-mot';
      m.textContent = '« ' + mot + ' » — Karine & Romuald';
      a.appendChild(m);
    }
    return a;
  }

  fetch('/guide.json?t=' + Date.now())
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(jsonTolerant)
    .then(function (g) {
      var plans = (g.bonsplans || []).filter(function (p) { return p.visible !== false && p.url_fr; });
      Array.prototype.forEach.call(zones, function (zone) {
        var saison = zone.getAttribute('data-bonsplans');
        /* Le HTML publie contient deja ces cartes (pre-rendu au build) :
           on les remplace par la version fraiche de guide.json. */
        zone.innerHTML = '';
        plans.filter(function (p) { return p.saison === saison || p.saison === 'toute'; })
          .forEach(function (p) { zone.appendChild(carte(p)); });
      });

      if (!grilleAvis) return;
      var avis = (g.avis || []).filter(function (v) { return v.visible !== false && v.texte; });
      grilleAvis.innerHTML = '';
      if (!avis.length) {
        grilleAvis.innerHTML = estFr()
          ? '<p class="avis-vide">Votre avis inaugurera ce livre d’or : un message suffit.</p>'
          : '<p class="avis-vide">Your review will open this guest book: just send us a message.</p>';
        return;
      }
      avis.forEach(function (v) {
        var c = document.createElement('div');
        c.className = 'carte-avis';
        if (v.note) {
          var e = document.createElement('p');
          e.className = 'avis-etoiles';
          e.textContent = '★★★★★'.slice(0, Math.max(1, Math.min(5, v.note)));
          c.appendChild(e);
        }
        var q = document.createElement('blockquote');
        q.textContent = '« ' + v.texte + ' »';
        c.appendChild(q);
        var pied = document.createElement('div');
        pied.className = 'avis-pied';
        var aut = document.createElement('span');
        aut.className = 'avis-auteur';
        aut.textContent = (v.auteur || '') + (v.date ? ' · ' + v.date : '');
        pied.appendChild(aut);
        if (v.cible) {
          var cible = document.createElement('span');
          cible.className = 'avis-cible';
          cible.textContent = v.cible;
          pied.appendChild(cible);
        }
        c.appendChild(pied);
        grilleAvis.appendChild(c);
      });
    })
    .catch(function () {
      /* Le pre-rendu reste affiche : on ne remplace rien en cas d'echec. */
    });
})();

/* --- Teaser : lecture seulement quand visible --- */
(function () {
  var video = document.getElementById('teaser-video');
  if (!video) return;
  if (reduit) { video.controls = true; return; }
  if (!('IntersectionObserver' in window)) { video.play().catch(function () {}); return; }
  new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (e.isIntersecting) video.play().catch(function () {});
      else video.pause();
    });
  }, { threshold: 0.3 }).observe(video);
})();

/* --- Partage et barre mobile --- */
(function () {
  var barre = document.getElementById('barre-mobile');
  var haut = document.getElementById('haut');
  if (barre && haut && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      barre.classList.toggle('montree', !e[0].isIntersecting);
    }, { threshold: 0.1 }).observe(haut);
  }
})();

/* --- Formulaire : envoi sans quitter la page --- */
(function () {
  var form = document.getElementById('formulaire');
  if (!form) return;
  var note = document.getElementById('note-form');

  /* Arrive depuis « Laisser un avis » : le formulaire sait pourquoi on est
     la. Le sujet change pour que le message n'arrive pas en boite comme une
     enieme demande de dates, et le champ s'ouvre deja amorce. */
  try {
    if (new URLSearchParams(location.search).get('avis')) {
      var sujet = form.querySelector('input[name="_subject"]');
      if (sujet) sujet.value = dit("Le Balcon d'Aure — avis d'un locataire",
                                   "Le Balcon d'Aure — guest review",
                                   "Le Balcon d'Aure — opinión de un inquilino");
      var message = document.getElementById('message');
      if (message && !message.value) {
        message.value = dit('Notre avis sur notre séjour au Balcon d’Aure :\n\n',
                            'Our review of our stay at Le Balcon d’Aure:\n\n',
                            'Nuestra opinión sobre nuestra estancia en Le Balcon d’Aure:\n\n');
      }
      /* L'ancre seule ne suffit pas : la page finit sa mise en page apres
         le saut et retombe en haut. On amene donc le formulaire nous-memes,
         curseur dans le message. */
      /* Un avis n'a pas de dates d'arrivee, et on n'envoie pas une
         « demande » : le formulaire se range pour ce qu'il sert. */
      var dates = document.getElementById('champs-dates');
      if (dates) dates.hidden = true;
      Array.prototype.forEach.call(form.querySelectorAll('button[type=submit]'), function (b) {
        if (b.textContent.trim()) b.textContent = dit('Envoyer notre avis', 'Send our review',
                                                      'Enviar nuestra opinión');
      });

      var amener = function () {
        form.scrollIntoView({ block: 'center', behavior: 'auto' });
        if (message) {
          message.focus();
          message.setSelectionRange(message.value.length, message.value.length);
        }
      };
      /* Apres le chargement des images : avant, la page bouge encore sous
         le saut et on retombe en haut. */
      if (document.readyState === 'complete') setTimeout(amener, 60);
      else window.addEventListener('load', function () { setTimeout(amener, 60); });
    }
  } catch (e) { /* URL exotique : le formulaire marche quand meme */ }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var fr = estFr();
    var boutons = form.querySelectorAll('button[type=submit]');

    Array.prototype.forEach.call(boutons, function (b) { b.disabled = true; });
    note.textContent = fr ? 'Envoi en cours…' : 'Sending…';

    fetch(form.action, {
      method: 'POST',
      body: new FormData(form),
      headers: { 'Accept': 'application/json' }
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (String(d.success) !== 'true') {
          var e = new Error(d.message || 'refus du service');
          e.detail = String(d.message || '');
          throw e;
        }
        form.reset();
        note.textContent = fr
          ? 'Merci, votre demande est bien partie. Nous vous répondons rapidement.'
          : 'Thank you, your request has been sent. We will get back to you shortly.';
      })
      .catch(function (err) {
        /* Tant que le service n est pas active, le message ne parvient pas
           aux proprietaires : on ne fait jamais croire au visiteur que sa
           demande est passee, on le renvoie vers un canal qui fonctionne. */
        if (err && err.detail && /activation/i.test(err.detail)) {
          console.warn('Formulaire non active cote FormSubmit :', err.detail);
        }
        note.textContent = fr
          ? "L'envoi n'a pas abouti. Appelez-nous au 06 42 84 55 42 ou écrivez-nous sur WhatsApp."
          : 'The message could not be sent. Please call +33 6 42 84 55 42 or message us on WhatsApp.';
      })
      .then(function () {
        Array.prototype.forEach.call(boutons, function (b) { b.disabled = false; });
      });
  });
})();

/* --- Visionneuse : cliquer une vignette pour l agrandir --- */
(function () {
  // .vignette : les photos du studio.  .bande-photo : les espaces communs de la
  // residence. Deux habillages differents, meme comportement au clic.
  var vignettes = document.querySelectorAll('.vignette, .bande-photo');
  if (!vignettes.length) return;

  var photos = Array.prototype.map.call(vignettes, function (v) {
    var img = v.querySelector('img');
    var leg = v.querySelector('.vignette-legende, figcaption');
    if (!img) return null;
    var candidats = [];
    if (img.srcset) {
      candidats = img.srcset.split(',').map(function (s) {
        var p = s.trim().split(/\s+/);
        return { url: p[0], largeur: parseInt(p[1], 10) || 0 };
      }).sort(function (a, b) { return a.largeur - b.largeur; });
    }
    return {
      candidats: candidats,
      repli: img.currentSrc || img.src,
      alt: img.alt || '',
      legende: leg ? leg.textContent : ''
    };
  }).filter(Boolean);
  if (!photos.length) return;

  /* Choisit la plus petite source qui couvre encore l ecran, plutot que la plus
     grande disponible. Certaines photos de la residence pesent 324 Ko en 1800 px :
     les servir a un telephone sur le reseau d une station de montagne serait
     paye cher pour une nettete que l ecran ne montre pas. */
  function sourcePourEcran(p) {
    if (!p.candidats.length) return p.repli;
    var besoin = Math.min(window.innerWidth, window.innerHeight * 1.6)
               * Math.min(window.devicePixelRatio || 1, 2);
    for (var i = 0; i < p.candidats.length; i++) {
      if (p.candidats[i].largeur >= besoin) return p.candidats[i].url;
    }
    return p.candidats[p.candidats.length - 1].url;
  }

  var fr = document.documentElement.lang !== 'en';
  var rang = 0, ouvreur = null;

  var boite = document.createElement('div');
  boite.className = 'loupe';
  boite.setAttribute('role', 'dialog');
  boite.setAttribute('aria-modal', 'true');
  boite.setAttribute('aria-label', fr ? 'Photo agrandie' : 'Enlarged photo');
  boite.innerHTML =
      '<button type="button" class="loupe-fermer" aria-label="' + (fr ? 'Fermer' : 'Close') + '">&times;</button>'
    + '<button type="button" class="loupe-prec" aria-label="' + (fr ? 'Photo précédente' : 'Previous photo') + '">&#8249;</button>'
    + '<img alt="">'
    + '<button type="button" class="loupe-suiv" aria-label="' + (fr ? 'Photo suivante' : 'Next photo') + '">&#8250;</button>'
    + '<p class="loupe-legende"><span class="loupe-titre"></span><span class="loupe-compteur"></span></p>';
  document.body.appendChild(boite);

  var image = boite.querySelector('img');
  var titre = boite.querySelector('.loupe-titre');
  var compteur = boite.querySelector('.loupe-compteur');
  var fermer = boite.querySelector('.loupe-fermer');

  function montrer(n) {
    rang = (n + photos.length) % photos.length;
    var p = photos[rang];
    image.src = sourcePourEcran(p);
    image.alt = p.alt;
    titre.textContent = p.legende;
    compteur.textContent = (rang + 1) + ' / ' + photos.length;
  }
  function ouvrir(n, depuis) {
    ouvreur = depuis || null;
    montrer(n);
    boite.classList.add('ouverte');
    document.body.style.overflow = 'hidden';
    fermer.focus();
  }
  function refermer() {
    boite.classList.remove('ouverte');
    document.body.style.overflow = '';
    if (ouvreur && ouvreur.focus) ouvreur.focus();
  }

  Array.prototype.forEach.call(vignettes, function (v, i) {
    v.setAttribute('tabindex', '0');
    v.setAttribute('role', 'button');
    v.setAttribute('aria-label', (fr ? 'Agrandir : ' : 'Enlarge: ')
      + ((v.querySelector('img') || {}).alt || ''));
    v.addEventListener('click', function () { ouvrir(i, v); });
    v.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(i, v); }
    });
  });

  fermer.addEventListener('click', refermer);
  boite.querySelector('.loupe-prec').addEventListener('click', function () { montrer(rang - 1); });
  boite.querySelector('.loupe-suiv').addEventListener('click', function () { montrer(rang + 1); });
  boite.addEventListener('click', function (e) { if (e.target === boite) refermer(); });

  document.addEventListener('keydown', function (e) {
    if (!boite.classList.contains('ouverte')) return;
    if (e.key === 'Escape') refermer();
    else if (e.key === 'ArrowLeft') montrer(rang - 1);
    else if (e.key === 'ArrowRight') montrer(rang + 1);
    else if (e.key === 'Tab') {
      // Le clavier reste dans la visionneuse tant qu elle est ouverte.
      var focalisables = boite.querySelectorAll('button');
      var premier = focalisables[0], dernier = focalisables[focalisables.length - 1];
      if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
    }
  });

  // Balayage horizontal sur ecran tactile.
  var departX = null;
  boite.addEventListener('touchstart', function (e) { departX = e.changedTouches[0].clientX; }, { passive: true });
  boite.addEventListener('touchend', function (e) {
    if (departX === null) return;
    var ecart = e.changedTouches[0].clientX - departX;
    if (Math.abs(ecart) > 50) montrer(rang + (ecart < 0 ? 1 : -1));
    departX = null;
  }, { passive: true });
})();
/* --- Filtre des randonnees --- */
(function () {
  /* Les criteres vivent dans les attributs data- de chaque fiche : le filtre
     n'a donc rien a savoir du contenu, et une randonnee ajoutee au fichier
     de donnees est filtree sans toucher a ce script.
     Sans JavaScript, aucune fiche n'est masquee : la page reste entiere. */
  var barre = document.querySelector('[data-filtres]');
  if (!barre) return;
  var fiches = Array.prototype.slice.call(document.querySelectorAll('.rando'));
  var familles = Array.prototype.slice.call(document.querySelectorAll('[data-famille]'));

  var regles = {
    tout: function () { return true; },
    courte: function (f) { return parseFloat(f.getAttribute('data-heures')) < 3; },
    facile: function (f) {
      var n = f.getAttribute('data-niveau');
      return n === 'Facile' || n === 'Très facile';
    },
    'sans-voiture': function (f) { return f.getAttribute('data-voiture') === 'non'; },
    chien: function (f) { return f.getAttribute('data-chien') === 'oui'; }
  };

  function appliquer(cle) {
    var garde = regles[cle] || regles.tout;
    fiches.forEach(function (f) { f.hidden = !garde(f); });
    /* Un groupe dont toutes les fiches sont masquees disparait avec son
       titre : laisser un intertitre seul au-dessus du vide fait brouillon. */
    familles.forEach(function (g) {
      g.hidden = !g.querySelector('.rando:not([hidden])');
    });
    var reste = fiches.filter(function (f) { return !f.hidden; }).length;
    var vide = document.getElementById('rando-vide');
    if (!reste && !vide) {
      vide = document.createElement('p');
      vide.id = 'rando-vide';
      vide.className = 'rando-vide';
      vide.textContent = 'Aucune sortie ne répond à ce critère.';
      barre.parentNode.appendChild(vide);
    } else if (vide) {
      vide.hidden = !!reste;
    }
  }

  barre.addEventListener('click', function (ev) {
    var b = ev.target.closest('.rando-filtre');
    if (!b) return;
    barre.querySelectorAll('.rando-filtre').forEach(function (x) {
      x.classList.toggle('actif', x === b);
    });
    appliquer(b.getAttribute('data-filtre'));
  });
})();
/* --- Indicateur de progression lateral --- */
(function () {
  /* Chaque page declare ses reperes : <section id="..." data-jalon="Libelle">.
     L'indicateur s'adapte donc au decoupage sans liste codee en dur. */
  var sections = [];
  var reperes = document.querySelectorAll('section[data-jalon][id]');
  for (var i = 0; i < reperes.length; i++) {
    var el = reperes[i];
    var libelle = (!estFr() && el.getAttribute('data-jalon-en'))
      ? el.getAttribute('data-jalon-en')
      : el.getAttribute('data-jalon');
    sections.push({ id: el.id, el: el, libelle: libelle });
  }
  if (sections.length < 2 || !('IntersectionObserver' in window)) return;

  var boite = document.createElement('div');
  boite.className = 'jalons';
  boite.setAttribute('aria-label', 'Progression dans la page');

  sections.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'jalon';
    var libelle = s.libelle;
    b.setAttribute('aria-label', libelle);
    b.innerHTML =
      '<span class="jalon-nom"></span>' +
      '<span class="jalon-trait"></span>';
    b.firstChild.textContent = libelle;
    b.addEventListener('click', function () {
      s.el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    s.bouton = b;
    boite.appendChild(b);
  });
  document.body.appendChild(boite);

  var haut = document.getElementById('haut');
  if (haut) {
    new IntersectionObserver(function (e) {
      boite.classList.toggle('montres', !e[0].isIntersecting);
    }, { threshold: 0.22 }).observe(haut);
  } else {
    boite.classList.add('montres');
  }

  sections.forEach(function (s) {
    new IntersectionObserver(function (entrees) {
      entrees.forEach(function (e) {
        if (!e.isIntersecting) return;
        sections.forEach(function (autre) { autre.bouton.classList.toggle('actif', autre === s); });
        boite.classList.toggle('sur-nuit', s.el.classList.contains('ecran-nuit'));
      });
    }, { threshold: 0.5 }).observe(s.el);
  });
})();
