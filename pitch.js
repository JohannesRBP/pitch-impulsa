(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const PILA = [[-6, -.7], [5, .5], [-3, -.4], [6, .7], [-1, -.5]];
  const HUECO_PILA = .9;
  const ANCHO_CAPTURA = 72;
  const ESCALA_TRIO = .7;
  const ARRIBA_TRIO = 22;
  const COLUMNAS = { '#p-luis': .19, '#p-marta': .5, '#p-alberto': .81 };

  const caer = (p) => (p < .72 ? (p / .72) ** 3 : 1 - .012 * Math.sin((p - .72) / .28 * Math.PI));
  const parpadeo = (p) => {
    if (p < .03) return 0;
    if (p < .14) return 1;
    if (p < .24) return .12;
    if (p < .38) return 1;
    if (p < .5) return .2;
    return 1;
  };

  let tl;
  let fines = [0];
  let actual = 0;
  let marcha;
  let u = 1;
  let ancho = 0;
  let alto = 0;
  let ultimaPulsacion = -Infinity;

  const medir = () => {
    u = parseFloat(getComputedStyle(document.documentElement).fontSize);
    ancho = window.innerWidth;
    alto = window.innerHeight + 20 * u;
  };

  const prepararCapturas = () => {
    const caja = $('#capturas');
    return Promise.all(window.CAPTURAS.map((src) => {
      const img = new Image();
      img.src = src;
      img.alt = '';
      img.className = 'captura';
      caja.append(img);
      return img.decode();
    }));
  };

  const colocarCapturas = () => {
    const imgs = $$('.captura');
    const margen = 3.4;
    const alturas = imgs.map((i) => i.naturalHeight / i.naturalWidth * ANCHO_CAPTURA);
    const suma = alturas.reduce((a, b) => a + b, 0);
    const disponible = window.innerHeight / u - margen - HUECO_PILA * (imgs.length - 1);
    const escala = Math.min(1, disponible / suma);
    let fondo = window.innerHeight / u - margen / 2;
    imgs.forEach((img, n) => {
      const w = ANCHO_CAPTURA * escala;
      fondo -= alturas[n] * escala;
      img.style.width = `${w}rem`;
      img.style.left = `calc(50% - ${w / 2}rem + ${PILA[n % PILA.length][0]}rem)`;
      img.style.top = `${fondo}rem`;
      fondo -= HUECO_PILA;
    });
  };

  const yMensaje = (el) => el.closest('.chat').clientHeight - .5 * u - (el.offsetTop + el.offsetHeight);

  const golpe = (sel, cuando = '>') => tl.to(sel, { autoAlpha: 1, scale: 1, duration: .2, ease: 'power4.out' }, cuando);
  const quita = (sel, cuando = '>') => tl.to(sel, { autoAlpha: 0, duration: .16, ease: 'power2.in' }, cuando);
  const entra = (sel, cuando = '>') => tl.to(sel, { x: 0, autoAlpha: 1, duration: .55, ease: 'power3.inOut' }, cuando);
  const sale = (sel, cuando = '>') => tl.to(sel, { x: -ancho, duration: .55, ease: 'power3.inOut' }, cuando);

  const aColumna = (sel, cuando) => {
    tl.to(sel, {
      x: (COLUMNAS[sel] - .5) * ancho - 14 * u,
      y: (ARRIBA_TRIO - 8) * u,
      scale: ESCALA_TRIO,
      autoAlpha: 1,
      duration: .6,
      ease: 'power3.inOut',
    }, cuando);
  };

  const clipEnPaso = {};

  const pasoClip = (sel) => {
    const paso = () => tl.to(sel, { autoAlpha: 1, duration: .3, ease: 'power2.out' });
    paso.clip = sel;
    return paso;
  };

  const PARAR_ANTES = .3;
  $$('.clip video').forEach((video) => {
    const quedarseAlFinal = () => {
      if (!video.duration || video.currentTime < video.duration - PARAR_ANTES) return;
      video.pause();
      video.currentTime = video.duration - PARAR_ANTES;
      // Los vídeos de la solución van seguidos: si el paso siguiente también es
      // un vídeo, entra solo sin tener que pulsar
      const clip = video.closest('.clip');
      if (clip && clip.matches(clipEnPaso[actual] || '-') && clipEnPaso[actual + 1] && !video.dataset.siguio) {
        video.dataset.siguio = '1';
        avanzar();
      }
      const siguiente = video.nextElementSibling;
      if (siguiente?.matches('video') && video.closest('.clip--cadena.sonando') && !siguiente.classList.contains('entra')) {
        siguiente.currentTime = 0;
        siguiente.classList.add('entra');
        siguiente.play().catch(() => {});
      }
    };
    video.addEventListener('timeupdate', quedarseAlFinal);
    video.addEventListener('ended', quedarseAlFinal);
  });

  const pasoEscaparate = () => tl.to('#solucion', { autoAlpha: 1, duration: .35, ease: 'power2.out' });
  pasoEscaparate.escaparate = true;

  let modoTarjeta = 'mensual';
  let tamTarjeta = [1104, 852];

  const colocarPlanes = () => {
    const k = Math.min(window.innerHeight * .97 / tamTarjeta[1], window.innerWidth * .9 / tamTarjeta[0]);
    gsap.set('#planes', { width: tamTarjeta[0], height: tamTarjeta[1], scale: k, left: (window.innerWidth - tamTarjeta[0] * k) / 2, top: (window.innerHeight - tamTarjeta[1] * k) / 2 });
  };

  const pasoValor = () => tl.to('#valor', { autoAlpha: 1, duration: .35, ease: 'power2.out' });
  pasoValor.valor = true;
  let pasoDelValor = Infinity;
  let valorDentro = false;

  const sincronizarValor = () => {
    const dentro = actual === pasoDelValor;
    if (dentro === valorDentro) return;
    valorDentro = dentro;
    $('#v-valor').contentWindow.postMessage({ valor: dentro ? 'entra' : 'sale' }, '*');
  };

  $('#v-valor').addEventListener('load', () => {
    valorDentro = false;
    sincronizarValor();
  });

  let pasoDelEscaparate = Infinity;
  let escaparateDentro = false;

  const colocarEscaparate = () => {
    const k = Math.min(window.innerWidth / 1680, window.innerHeight / 945);
    gsap.set('#escaparate, #valor-marco', { scale: k, x: (window.innerWidth - 1680 * k) / 2, y: (window.innerHeight - 945 * k) / 2 });
  };

  const sincronizarEscaparate = () => {
    const dentro = actual >= pasoDelEscaparate;
    if (dentro === escaparateDentro) return;
    escaparateDentro = dentro;
    $('#v-escaparate').contentWindow.postMessage({ escaparate: dentro ? 'entra' : 'sale' }, '*');
  };

  $('#v-escaparate').addEventListener('load', () => {
    escaparateDentro = false;
    sincronizarEscaparate();
  });

  const sincronizarTarjeta = (animar) => {
    const modo = 'mensual';
    if (modo === modoTarjeta) return;
    modoTarjeta = modo;
    $('#tarjeta').contentWindow.postMessage({ modo, animar }, '*');
  };

  window.addEventListener('message', (e) => {
    if (e.data?.tarjeta !== 'lista') return;
    tamTarjeta = [e.data.ancho, e.data.alto];
    colocarPlanes();
    modoTarjeta = 'mensual';
    sincronizarTarjeta(false);
  });

  const sincronizarVideo = () => {
    const activo = clipEnPaso[actual];
    $$('.clip').forEach((clip) => {
      const suena = activo && clip.matches(activo);
      const encadenado = clip.classList.contains('clip--cadena');
      clip.classList.toggle('sonando', Boolean(suena));
      clip.querySelectorAll('video').forEach((video, n) => {
        video.classList.remove('entra');
        video.pause();
        video.currentTime = 0;
        video.playbackRate = Number(video.dataset.velocidad || 1);
        delete video.dataset.siguio;
        if (suena && (!encadenado || n === 0)) video.play().catch(() => {});
      });
    });
  };

  const pasos = [
    () => {
      tl.to('#p-marta', { autoAlpha: 1, duration: .3, ease: 'power2.out' });
      tl.to('#lista', { y: yMensaje($('#m1')), duration: .24, ease: 'power2.out' }, '>+.15');
    },
    () => {
      sale('#p-marta');
      entra('#p-luis', '<');
    },
    () => tl.to('.papeleo', { backgroundColor: '#d9fdd3', duration: .18, stagger: .65, ease: 'power2.out' }),
    () => tl.to('#l-chat', { xPercent: 0, duration: .35, ease: 'power3.out' }),
    () => {
      tl.to('#sombra', { autoAlpha: 1, duration: .08 });
      golpe('#mes', '<');
    },
    () => golpe('#gratis'),
    () => {
      quita('#mes, #gratis');
      golpe('#dinero', '>-.02');
    },
    () => {
      quita('#dinero');
      golpe('#millones', '>-.02');
    },
    () => {
      quita('#millones');
      golpe('#total', '>-.02');
    },
    () => {
      quita('#total');
      tl.to('#p-luis', { x: -ancho, duration: .01 });
      tl.to('#p-alberto', { x: 0, autoAlpha: 1, duration: .01 });
      tl.to('#sombra', { autoAlpha: 0, duration: .22, ease: 'power2.out' });
    },
    () => {
      tl.to('#l-chat', { xPercent: 101, duration: .3, ease: 'power2.in' });
      tl.to('.quien, .cara, .cara-fondo', { autoAlpha: 0, duration: .2 }, '<');
      aColumna('#p-luis', '<');
      aColumna('#p-marta', '<');
      aColumna('#p-alberto', '<');
      golpe('#l-luis', '>-.05');
    },
    () => golpe('#l-alberto'),
    () => {
      tl.to('#off', { opacity: 1, duration: .65, ease: parpadeo });
      golpe('#l-marta', '<');
    },
    () => {
      tl.to('#panel', { scaleY: 1, duration: .6, ease: 'expo.inOut' });
      const inicio = tl.duration() - .15;
      $$('.captura').forEach((img, n) => {
        tl.to(img, { y: 0, rotation: PILA[n % PILA.length][1], duration: .7, ease: caer }, inicio + n * .42);
      });
    },
    pasoEscaparate,
    pasoClip('#clip-marta'),
    pasoClip('#clip-web'),
    pasoValor,
    () => {
      tl.to('#tam', { autoAlpha: 1, duration: .3, ease: 'power2.out' });
      tl.to('#c-espana', { autoAlpha: 1, scale: 1, duration: .55, ease: 'power3.out' }, '>-.1');
    },
    () => tl.to('#c-europa', { autoAlpha: 1, scale: 1, duration: .8, ease: 'power3.out' }),
    () => {
      tl.to('#precio', { autoAlpha: 1, duration: .3, ease: 'power2.out' });
      tl.to('#planes', { autoAlpha: 1, y: 0, duration: .6, ease: 'power3.out' }, '<');
    },
    () => {
      tl.to('#rivales', { autoAlpha: 1, duration: .3, ease: 'power2.out' });
      tl.to('.cabeza, .rival', { autoAlpha: 1, y: 0, duration: .35, stagger: .09, ease: 'power3.out' }, '>-.1');
    },
    () => tl.to('#nuestra', { autoAlpha: 1, y: 0, duration: .45, ease: 'power3.out' }),
    () => {
      tl.to('#ruta', { autoAlpha: 1, duration: .3, ease: 'power2.out' });
      const t0 = tl.duration();
      tl.to('#ruta-curva', { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut' }, t0 + .1);
      tl.to('#ruta-area', { autoAlpha: 1, duration: 1.2, ease: 'power2.out' }, t0 + 1);
      $$('.ruta-hito').forEach((hito, n) => {
        const cifra = hito.querySelector('.ruta-cifra');
        const hasta = Number(cifra.dataset.hasta);
        const cuenta = { v: 0 };
        const cuando = t0 + .3 + n * .75;
        tl.to(hito, { autoAlpha: 1, y: 0, duration: .45, ease: 'power3.out' }, cuando);
        tl.to(cuenta, {
          v: hasta,
          duration: .9,
          ease: 'power2.out',
          onUpdate: () => { cifra.textContent = Math.round(cuenta.v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); },
        }, cuando);
      });
      tl.to('#ruta-ronda', { autoAlpha: 1, y: 0, duration: .45, ease: 'power3.out' }, t0 + 2);
    },
    () => tl.to('#equipo', { autoAlpha: 1, duration: .35, ease: 'power2.out' }),
    () => {
      tl.to('#fin-luz', { autoAlpha: 1, duration: .9, ease: 'power2.inOut' });
      tl.fromTo('.fin-frase', { autoAlpha: 0, x: 3 * u }, { autoAlpha: 1, x: 0, duration: .7, ease: 'power3.out' }, '>-.2');
    },
    () => tl.to('#fin-gracias', { autoAlpha: 1, duration: .5, ease: 'power2.out' }),
    () => tl.to('#anexo-equipo', { autoAlpha: 1, duration: .35, ease: 'power2.out' }),
  ];

  // La curva pasa exactamente por los tres puntos: se calcula con sus posiciones
  // reales (Catmull-Rom a Bézier), arrancando abajo a la izquierda
  const trazarRuta = () => {
    const caja = $('.ruta-grafica');
    const W = caja.offsetWidth;
    const H = caja.offsetHeight;
    const pts = [[0, H], ...$$('.ruta-hito').map((h) => {
      return [h.offsetLeft, h.offsetTop];
    })];
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
    }
    const svg = $('.ruta-svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('#ruta-curva').setAttribute('d', d);
    const ultimo = pts[pts.length - 1];
    $('#ruta-area').setAttribute('d', `${d} L${ultimo[0]} ${H} L0 ${H} Z`);
    const curva = $('#ruta-curva');
    const xRonda = (pts[2][0] + pts[3][0]) / 2;
    const largo = curva.getTotalLength();
    let punto = curva.getPointAtLength(0);
    for (let l = 0; l <= largo; l += 2) {
      punto = curva.getPointAtLength(l);
      if (punto.x >= xRonda) break;
    }
    gsap.set('#ruta-ronda', { left: punto.x, top: punto.y });
  };

  const montar = () => {
    if (tl) { tl.pause(0); tl.kill(); }
    medir();
    colocarCapturas();
    gsap.set('.golpe', { autoAlpha: 0, scale: 1.14 });
    gsap.set('.persona', { autoAlpha: 0, x: 0, y: 0, scale: 1 });
    gsap.set('#p-luis, #p-alberto', { x: ancho });
    gsap.set('.quien, .cara, .cara-fondo', { autoAlpha: 1 });
    gsap.set('.papeleo', { backgroundColor: '#ffffff' });
    gsap.set('#l-chat', { xPercent: 101 });
    gsap.set('#off', { opacity: 0 });
    gsap.set('#sombra', { autoAlpha: 0 });
    gsap.set('#panel', { scaleY: 0 });
    gsap.set('#solucion, .clip, #valor, #tam, #rivales, #precio, .equipo, #ruta, .fin', { autoAlpha: 0 });
    gsap.set('#ruta-ronda', { autoAlpha: 0, y: 1.6 * u });
    gsap.set('#c-espana, #c-europa', { autoAlpha: 0, scale: .6 });
    const curva = $('#ruta-curva');
    trazarRuta();
    const largo = curva.getTotalLength();
    gsap.set(curva, { strokeDasharray: largo, strokeDashoffset: largo });
    gsap.set('#ruta-area', { autoAlpha: 0 });
    gsap.set('.ruta-hito', { autoAlpha: 0, y: 1.6 * u });
    $$('.ruta-cifra').forEach((c) => { c.textContent = Number(c.dataset.hasta).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); });
    gsap.set('.cabeza, .rival, #nuestra, #planes', { autoAlpha: 0, y: 1.6 * u });
    colocarPlanes();
    colocarEscaparate();
    gsap.set('#lista', { y: yMensaje($('#m0')) });
    $$('.captura').forEach((img, n) => {
      gsap.set(img, { y: -alto, rotation: PILA[n % PILA.length][1] * 3 });
    });

    tl = gsap.timeline({ paused: true });
    fines = [0];
    pasos.forEach((paso) => {
      paso();
      fines.push(tl.duration());
      if (paso.clip) clipEnPaso[fines.length - 1] = paso.clip;
      if (paso.escaparate) pasoDelEscaparate = fines.length - 1;
      if (paso.valor) pasoDelValor = fines.length - 1;
    });
    actual = Math.min(actual, fines.length - 1);
    tl.pause(fines[actual]);
  };

  const recordar = (animar = false) => {
    history.replaceState(null, "", `#${actual}`);
    sincronizarVideo();
    sincronizarTarjeta(animar);
    sincronizarEscaparate();
    sincronizarValor();
  };

  const avanzar = () => {
    if (actual >= fines.length - 1) return;
    if (marcha) marcha.kill();
    tl.pause(fines[actual]);
    actual += 1;
    marcha = tl.tweenTo(fines[actual], { ease: 'none' });
    recordar(true);
  };

  const irA = (n) => {
    if (marcha) marcha.kill();
    actual = Math.max(0, Math.min(n, fines.length - 1));
    tl.pause(fines[actual]);
    recordar();
  };

  const conFreno = (fn) => {
    const ahora = performance.now();
    if (ahora - ultimaPulsacion < 180) return;
    ultimaPulsacion = ahora;
    fn();
  };

  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      conFreno(avanzar);
    } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      conFreno(() => irA(actual - 1));
    } else if (e.key === 'Home') {
      irA(0);
    } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
      $('#apagon').classList.toggle('activo');
    } else if (e.key === 'f' || e.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    }
  });

  document.addEventListener('pointerdown', () => conFreno(avanzar));

  let temporizador;
  window.addEventListener('resize', () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(montar, 120);
  });

  const empezar = async () => {
    await prepararCapturas();
    await Promise.all([
      document.fonts.load('600 20px Switzer'),
      document.fonts.load('400 20px Switzer'),
      document.fonts.load('500 20px Switzer'),
      document.fonts.load('400 20px Roboto'),
      document.fonts.load('500 20px Roboto'),
    ]);
    actual = parseInt(location.hash.slice(1), 10) || 0;
    montar();
    sincronizarVideo();
    window.pitch = { irA, total: () => fines.length - 1 };
  };

  empezar();
})();
