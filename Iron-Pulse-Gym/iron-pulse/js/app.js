/* ==========================================================
   Iron Pulse Gym · Lógica de la aplicación
   Cada página HTML carga este archivo y, según el atributo
   data-p del <body>, ejecuta la función PG[página] que
   dibuja su contenido dentro de <main id="m">.
   ========================================================== */

/* ---------- Utilidades generales ---------- */
const $ = selector => document.querySelector(selector);
const $$ = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

// Registro de páginas: PG.index, PG.login, PG.admin, etc.
const PG = {};

// Página de inicio de cada rol
const HOME = {
    miembro: 'miembro.html',
    entrenador: 'entrenador.html',
    admin: 'admin.html'
};

// Horas disponibles para citas: 09:00 a 16:00
const HORAS = [...Array(8)].map((_, i) => String(9 + i).padStart(2, '0') + ':00');

// Formatea un número como dinero dominicano: RD$ 1,500
const formatoRD = n => 'RD$ ' + n.toLocaleString('en-US');

// Convierte una fecha a texto AAAA-MM-DD
const fechaISO = fecha => fecha.toLocaleDateString('en-CA');

// Busca un elemento por id dentro de una lista (devuelve {} si no existe)
const buscarPorId = (lista, id) => lista.find(item => item.id == id) || {};

// Muestra un mensaje flotante durante 3 segundos
const toast = mensaje => {
    let aviso = $('#toast');

    if (!aviso) {
        document.body.insertAdjacentHTML('beforeend', '<div id="toast"></div>');
        aviso = $('#toast');
    }

    aviso.textContent = mensaje;
    aviso.classList.add('on');
    setTimeout(() => aviso.classList.remove('on'), 3000);
};

// Enlace de WhatsApp con un mensaje prellenado
const wa = texto => 'https://wa.me/' + CFG.wa + '?text=' + encodeURIComponent(texto);

/* ---------- Sesión ---------- */

// Devuelve el usuario con sesión activa o null.
// La sesión caduca tras 15 minutos de inactividad (9e5 ms).
const obtenerSesion = () => {
    const sesion = JSON.parse(sessionStorage.ip_s || 'null');

    if (!sesion || Date.now() - sesion.t > 9e5) {
        return null;
    }

    sesion.t = Date.now();
    sessionStorage.ip_s = JSON.stringify(sesion);

    const usuario = buscarPorId(DB.usuarios, sesion.id);
    return usuario.id ? usuario : null;
};

// Próximos 14 días hábiles (lunes a sábado)
const proximosDias = () => {
    const lista = [];

    for (let i = 1; lista.length < 14; i++) {
        const dia = new Date();
        dia.setDate(dia.getDate() + i);

        if (dia.getDay()) {
            lista.push(dia);
        }
    }

    return lista;
};

// Construye una tabla HTML a partir de encabezados y filas ya armadas
const crearTabla = (encabezados, filas) => `
    <div class="tw">
        <table>
            <tr>${encabezados.map(h => `<th>${h}</th>`).join('')}</tr>
            ${filas || `<tr><td colspan="${encabezados.length}">Sin registros.</td></tr>`}
        </table>
    </div>`;

// Convierte AAAA-MM-DD en fecha local (evita el desfase de zona horaria)
const aFecha = texto => new Date(texto + 'T00:00:00');

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/* ---------- Calendario mensual reutilizable ----------
   opciones.sel        fecha elegida (AAAA-MM-DD)
   opciones.marcas     { 'AAAA-MM-DD': cantidad } para mostrar citas por día
   opciones.bloqueado  función(fecha) que devuelve true si el día no se puede elegir
   opciones.alElegir   función(iso) que se ejecuta al tocar un día */
const crearCalendario = (contenedor, opciones) => {
    const mes = opciones.sel ? aFecha(opciones.sel) : new Date();
    mes.setDate(1);

    const dibujar = () => {
        const anio = mes.getFullYear();
        const numero = mes.getMonth();
        const huecos = (new Date(anio, numero, 1).getDay() + 6) % 7;
        const total = new Date(anio, numero + 1, 0).getDate();
        const hoy = fechaISO(new Date());
        let celdas = '<span></span>'.repeat(huecos);

        for (let d = 1; d <= total; d++) {
            const fecha = new Date(anio, numero, d);
            const iso = fechaISO(fecha);
            const citas = (opciones.marcas || {})[iso];
            const bloqueado = opciones.bloqueado && opciones.bloqueado(fecha);

            celdas += `
                <button type="button" class="dia${iso == opciones.sel ? ' sel' : ''}${iso == hoy ? ' hoy' : ''}" data-f="${iso}"${bloqueado ? ' disabled' : ''}>
                    ${d}${citas ? `<i>${citas}</i>` : ''}
                </button>`;
        }

        contenedor.innerHTML = `
            <div class="cal">
                <div class="cal-top">
                    <button type="button" data-m="-1" aria-label="Mes anterior">‹</button>
                    <span>${MESES[numero]} ${anio}</span>
                    <button type="button" data-m="1" aria-label="Mes siguiente">›</button>
                </div>
                <div class="cal-sem">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(l => `<span>${l}</span>`).join('')}</div>
                <div class="cal-dias">${celdas}</div>
            </div>`;

        $$('[data-m]', contenedor).forEach(boton => {
            boton.onclick = () => {
                mes.setMonth(mes.getMonth() + +boton.dataset.m);
                dibujar();
            };
        });

        $$('.dia', contenedor).forEach(boton => {
            boton.onclick = () => {
                opciones.sel = boton.dataset.f;
                dibujar();
                opciones.alElegir(opciones.sel);
            };
        });
    };

    dibujar();

    if (opciones.sel) {
        opciones.alElegir(opciones.sel);
    }

    // Permite refrescar las marcas desde fuera
    return dibujar;
};

/* ---------- Retrato ilustrado de un entrenador ----------
   Si existe img/entrenadores/ID.jpg se muestra la foto real encima. */
const PALETAS = [
    ['#1F3864', '#3d63a8'],
    ['#E8590C', '#f59f4a'],
    ['#2f7d6d', '#6cc5a8'],
    ['#6d4aa5', '#a98bdc'],
    ['#b4332a', '#ee8f6a']
];

const avatar = e => {
    const [c1, c2] = PALETAS[e.id % PALETAS.length];
    const piel = ['#f1c9a5', '#c68a5e', '#8d5a3b'][e.id % 3];
    const pelo = ['#2b2118', '#111', '#4a2f1b'][e.id % 3];

    return `
        <div class="foto" style="--c1:${c1};--c2:${c2}">
            <svg viewBox="0 0 100 100" aria-hidden="true">
                <path d="M14 100c0-26 16-38 36-38s36 12 36 38z" fill="#fff" opacity=".92"/>
                <circle cx="50" cy="41" r="17" fill="${piel}"/>
                <path d="M32 40c-2-16 8-24 18-24s20 8 18 24c-4-8-10-11-18-11s-14 3-18 11z" fill="${pelo}"/>
            </svg>
            <img src="img/entrenadores/${e.id}.jpg" alt="${esc(e.nombre)}" onerror="this.remove()">
        </div>`;
};

/* ---------- Animaciones al hacer scroll ---------- */
// Hace aparecer los elementos .rv y cuenta hacia arriba los números [data-n]
const observadorGlobal = new IntersectionObserver(entradas => {
    entradas.forEach(entrada => {
        if (!entrada.isIntersecting) {
            return;
        }

        const el = entrada.target;
        observadorGlobal.unobserve(el);

        if (el.classList.contains('v')) {
            return;
        }

        el.classList.add('v');

        if (el.dataset.n) {
            const meta = +el.dataset.n;
            const inicio = performance.now();

            const paso = ahora => {
                const avance = Math.min(1, (ahora - inicio) / 1200);
                el.textContent = Math.round(meta * (1 - Math.pow(1 - avance, 3))).toLocaleString('en-US');

                if (avance < 1) {
                    requestAnimationFrame(paso);
                }
            };

            requestAnimationFrame(paso);
        }
    });
}, { threshold: .15 });

const animarPagina = () => {
    $$('.card, .panel, .cal, [data-n]').forEach(el => {
        if (!el.classList.contains('v') && !el.classList.contains('rv')) {
            el.classList.add('rv');
            observadorGlobal.observe(el);
        }
    });
};

// Chip de color según el estado (pagos y citas)
const chipEstado = texto => {
    const clase = { Pagado: 'v', Confirmada: 'v', Atendida: 'v', Pendiente: 'n', Cancelada: 'r', 'No asistió': 'r' }[texto] || '';
    return `<span class="chip ${clase}">${texto}</span>`;
};

// Días que faltan para una fecha AAAA-MM-DD (negativo si ya pasó)
const diasHasta = texto => Math.round((aFecha(texto) - new Date()) / 864e5);

/* ---------- Estructura común: barra superior, pie y tema ---------- */
function dibujarEstructura(u, p) {
    const enlacesSesion = u
        ? `<a href="entrenadores.html">Entrenadores</a>
           <a href="${HOME[u.rol]}">Mi perfil · ${esc(u.nombre.split(' ')[0])}</a>
           <a href="#" id="out">Salir</a>`
        : '<a href="login.html">Ingresar</a>';

    document.body.insertAdjacentHTML('afterbegin', `
        <header class="nav">
            <a class="logo" href="index.html">Iron Pulse <b>Gym</b></a>
            <nav>
                <a href="index.html">Inicio</a>
                <a href="planes.html">Planes</a>
                <a href="nutricion.html">Nutrición</a>
                ${enlacesSesion}
                <button id="tema" aria-label="Tema">◐</button>
            </nav>
        </header>`);

    // Marca como activo el enlace de la página actual
    $$('.nav a').forEach(enlace => {
        if (enlace.getAttribute('href') == p + '.html') {
            enlace.classList.add('on');
        }
    });

    // El pie de página no aparece en el login
    if (p != 'login') {
        document.body.insertAdjacentHTML('beforeend', `
            <footer>
                <b>Contacto</b> · <a target="_blank" rel="noopener" href="${wa('Hola Iron Pulse, necesito información.')}">WhatsApp</a> · <a href="mailto:${CFG.correo}">${CFG.correo}</a> · Av. Winston Churchill, Piantini, Santo Domingo<br>
                © Iron Pulse Gym · Prototipo
            </footer>`);
    }

    // Cerrar sesión
    if ($('#out')) {
        $('#out').onclick = e => {
            e.preventDefault();
            sessionStorage.removeItem('ip_s');
            location = 'index.html';
        };
    }

    // Cambio de tema claro / oscuro
    document.documentElement.dataset.t = localStorage.ip_t || 'l';

    $('#tema').onclick = () => {
        localStorage.ip_t = document.documentElement.dataset.t == 'd' ? 'l' : 'd';
        document.documentElement.dataset.t = localStorage.ip_t;
    };
}

/* ---------- Arranque: control de acceso y dibujo de la página ---------- */
(async () => {
    await ready;

    const u = obtenerSesion();
    const body = document.body;
    const rolRequerido = body.dataset.r;
    const pagina = body.dataset.p;

    // data-r vacío = página pública; '*' = cualquier usuario con sesión
    if (rolRequerido) {
        const permitido = u && (rolRequerido == '*' || rolRequerido.split(',').includes(u.rol));

        if (!permitido) {
            if (u) {
                location.replace(HOME[u.rol]);
            } else {
                const destino = location.pathname.split('/').pop() + location.search;
                location.replace('login.html?next=' + encodeURIComponent(destino));
            }
            return;
        }
    }

    dibujarEstructura(u, pagina);
    PG[pagina](u);
    animarPagina();
})();

/* ==========================================================
   PÁGINAS PÚBLICAS
   ========================================================== */

/* ---------- Inicio ---------- */
PG.index = () => {
    const especialidades = ['Pecho y espalda', 'Piernas y glúteos', 'Hombros y brazos', 'Postura', 'Resistencia', 'Nutrición'];
    const cinta = especialidades.map(x => `<span>${x}</span>`).join('');

    // Nivel, para quién es y en qué se enfoca
    const NIVELES = [
        ['Básico', 'Para quien empieza o retoma el gimnasio después de un tiempo.', 'aprender la técnica, crear el hábito y ganar base de fuerza con máquinas guiadas.'],
        ['Intermedio', 'Para quien ya entrena con constancia y domina los movimientos principales.', 'subir cargas con pesos libres y mejorar fuerza y volumen de forma progresiva.'],
        ['Avanzado', 'Para quien lleva años entrenando y busca romper estancamientos.', 'divisiones por grupo muscular, superseries e intensidad alta con técnica impecable.']
    ];

    $('#m').innerHTML = `
        <section class="hero">
            <div class="in">
                <div class="hero-txt">
                    <h1>Tu pulso marca el ritmo.<br>Nosotros armamos el plan.</h1>
                    <p class="lead">Gimnasio en Piantini con entrenadores por especialidad, rutinas por nivel y plan de nutrición a tu medida.</p>
                    <div class="acc">
                        <a class="btn" href="planes.html">Ver planes</a>
                        <a class="btn sec" href="login.html">Ingresar / Registrarme</a>
                    </div>
                    <div class="stats">
                        <div><b data-n="5">0</b>entrenadores</div>
                        <div><b data-n="6">0</b>días a la semana</div>
                        <div><b data-n="1500">0</b>RD$ desde</div>
                    </div>
                </div>

                <div class="hero-img">
                    <svg viewBox="0 0 400 400" role="img" aria-label="Barra con pesas y línea de pulso">
                        <circle class="latido" cx="200" cy="200" r="170" fill="var(--c)"/>
                        <g class="orbita">
                            <circle cx="200" cy="200" r="150" fill="none" stroke="var(--bd)" stroke-width="2" stroke-dasharray="4 10"/>
                            <circle cx="200" cy="50" r="9" fill="var(--o)"/>
                        </g>
                        <g class="barra-pesas">
                            <rect x="70" y="192" width="260" height="16" rx="8" fill="var(--a)"/>
                            <rect x="82" y="150" width="22" height="100" rx="8" fill="var(--o)"/>
                            <rect x="296" y="150" width="22" height="100" rx="8" fill="var(--o)"/>
                            <rect x="108" y="165" width="16" height="70" rx="6" fill="var(--a)"/>
                            <rect x="276" y="165" width="16" height="70" rx="6" fill="var(--a)"/>
                        </g>
                        <path class="ecg" d="M40 300H140L165 300L185 250L210 335L230 280L245 300H360"/>
                    </svg>
                    <img src="img/hero.jpg" alt="" onerror="this.remove()">
                </div>
            </div>
        </section>

        <div class="cinta" aria-hidden="true"><div>${cinta}${cinta}${cinta}${cinta}</div></div>

        <section id="nosotros">
            <div class="in">
                <div class="dos-col">
                    <div>
                        <h2>Sobre nosotros</h2>
                        <p class="lead">Iron Pulse Gym nació con una idea simple: que entrenar en serio no tiene por qué ser confuso ni intimidante.</p>
                        <p>Somos un gimnasio en Piantini, Santo Domingo, con maquinaria completa, entrenadores especializados por zona del cuerpo y un enfoque que va más allá de levantar pesas: rutina, alimentación y seguimiento en un solo lugar.</p>
                        <p>Aquí no eres un número. Tu entrenador conoce tu nivel, tu meta y tu ritmo, y ajusta el plan contigo a medida que avanzas.</p>
                        <div class="acc">
                            <a class="btn" href="${wa('Hola Iron Pulse, quiero conocer el gimnasio.')}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>
                        </div>
                    </div>

                    <div class="grid">
                        <div class="card">
                            <h4>Nuestra misión</h4>
                            <p class="mini">Ayudarte a ganar fuerza, salud y confianza con un entrenamiento seguro, bien guiado y adaptado a ti.</p>
                        </div>
                        <div class="card">
                            <h4>Entrenadores por especialidad</h4>
                            <p class="mini">Tren superior o inferior: cada profesional se dedica a una zona, así que recibes consejo experto y no genérico.</p>
                        </div>
                        <div class="card">
                            <h4>Instalaciones y maquinaria</h4>
                            <p class="mini">Zona de pesas libres, máquinas guiadas y espacio para cardio y trabajo funcional, abierto de lunes a sábado.</p>
                        </div>
                        <div class="card">
                            <h4>Un ambiente para todos</h4>
                            <p class="mini">Desde quien pisa un gimnasio por primera vez hasta atletas avanzados. Respeto, técnica y constancia.</p>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="alt" id="como-funciona">
            <div class="in">
                <h2>¿Cómo funciona?</h2>
                <p class="lead">Del registro a tus primeros resultados en cinco pasos claros, sin papeleo ni complicaciones.</p>
                <div class="grid">
                    <div class="card">
                        <span class="meta-num">1</span>
                        <h3>Regístrate</h3>
                        <p>Crea tu cuenta de miembro gratis en un minuto. Desde tu perfil podrás ver tu plan, tu rutina, tus citas y tu historial de pagos.</p>
                    </div>
                    <div class="card">
                        <span class="meta-num">2</span>
                        <h3>Elige tu plan</h3>
                        <p>Mensual, trimestral o anual. Pagas con tarjeta en línea o eliges pagar en el gimnasio, y tu membresía se activa al confirmarse el pago.</p>
                    </div>
                    <div class="card">
                        <span class="meta-num">3</span>
                        <h3>Evaluación gratuita</h3>
                        <p>Agenda una cita presencial con el entrenador que prefieras. Medimos tu punto de partida y definimos tu meta: bajar grasa, ganar músculo, mantenerte o rendir más.</p>
                    </div>
                    <div class="card">
                        <span class="meta-num">4</span>
                        <h3>Recibe tu rutina y tu dieta</h3>
                        <p>Según tu nivel (básico, intermedio o avanzado) y tu meta, tu entrenador te asigna una rutina y tu plan de nutrición queda disponible en tu perfil.</p>
                    </div>
                    <div class="card">
                        <span class="meta-num">5</span>
                        <h3>Entrena con seguimiento</h3>
                        <p>Tu entrenador revisa tu progreso y ajusta la rutina conforme avanzas. Puedes agendar nuevas citas cuando las necesites, de lunes a sábado.</p>
                    </div>
                </div>
            </div>
        </section>

        <section id="planes-resumen">
            <div class="in">
                <h2>Planes pensados para tu ritmo</h2>
                <p class="lead">Todos incluyen acceso a la maquinaria y una evaluación gratuita con el entrenador que elijas. Cuanto más tiempo te comprometes, más ahorras.</p>
                <div class="grid">
                    ${DB.planes.map(plan => {
                        const destacado = plan.nombre == 'Trimestral';

                        return `
                            <div class="card${destacado ? ' dest' : ''}">
                                ${destacado ? '<span class="tag">Más popular</span>' : ''}
                                <h3>${plan.nombre}</h3>
                                <span class="price">${formatoRD(plan.precio)}</span>
                                <p>${esc(plan.d)}</p>
                                <ul>
                                    ${plan.b.map(beneficio => `<li>${esc(beneficio)}</li>`).join('')}
                                </ul>
                                <a class="btn" href="planes.html">Contratar plan</a>
                            </div>`;
                    }).join('')}
                </div>
            </div>
        </section>

        <section class="alt" id="entrenamientos">
            <div class="in">
                <h2>Entrenamientos por nivel</h2>
                <p class="lead">Cada rutina se divide en tren superior e inferior y crece contigo. Tu entrenador las ajusta según tu cuerpo, tu técnica y tu meta.</p>
                <div class="grid">
                    ${NIVELES.map(([nivel, para, enfoque]) => `
                        <div class="card">
                            <h3>${nivel}</h3>
                            <p class="mini">${para}</p>
                            <p><b>Enfoque:</b> ${enfoque}</p>
                            ${['superior', 'inferior'].map(tren => {
                                const rutina = DB.rutinas.find(r => r.tren == tren && r.nivel == nivel) || { texto: '' };
                                return `<p><span class="tag">Tren ${tren}</span><br>${esc(rutina.texto)}</p>`;
                            }).join('')}
                        </div>`).join('')}
                </div>
            </div>
        </section>

        <section id="equipo">
            <div class="in">
                <h2>Conoce a tus entrenadores</h2>
                <p class="lead">Profesionales con experiencia real, cada uno especializado en una zona del cuerpo. Tú eliges con quién empezar.</p>
                <div class="grid">
                    ${DB.entrenadores.map(e => `
                        <article class="card">
                            ${avatar(e)}
                            <h3>${esc(e.nombre)}</h3>
                            <span class="tag">Tren ${e.tren}</span>
                            <p><b>${e.anios} años</b> · ${esc(e.especialidad)}</p>
                            <p>${esc(e.historia)}</p>
                        </article>`).join('')}
                </div>
                <div class="acc mt">
                    <a class="btn sec" href="entrenadores.html">Ver entrenadores y rutinas</a>
                </div>
            </div>
        </section>

        <section class="alt">
            <div class="in">
                <h2>Empieza hoy, a tu ritmo</h2>
                <p class="lead">Regístrate gratis, elige tu plan y agenda tu evaluación. Nosotros ponemos el plan; tú pones las ganas.</p>
                <div class="acc">
                    <a class="btn" href="login.html">Ingresar / Registrarme</a>
                    <a class="btn sec" href="nutricion.html">Ver nutrición</a>
                </div>
            </div>
        </section>`;
};

/* ---------- Planes ---------- */
PG.planes = () => {
    $('#m').innerHTML = `
        <div class="in">
            <h2>Planes de membresía</h2>
            <p class="lead">Elige un plan y contrátalo. Si aún no tienes cuenta, te pediremos registrarte primero.</p>
            <div class="grid" id="pl"></div>
        </div>`;

    const haySesion = obtenerSesion();

    $('#pl').innerHTML = DB.planes.map(plan => {
        const destino = 'pago.html?plan=' + plan.nombre;

        // Sin sesión, primero pasa por el login y luego vuelve al pago
        const enlace = haySesion
            ? destino
            : 'login.html?next=' + encodeURIComponent(destino);

        const destacado = plan.nombre == 'Trimestral';

        return `
            <div class="card${destacado ? ' dest' : ''}">
                ${destacado ? '<span class="tag">Más popular</span>' : ''}
                <h3>${plan.nombre}</h3>
                <span class="price">${formatoRD(plan.precio)}</span>
                <p>${esc(plan.d)}</p>
                <ul>
                    ${plan.b.map(beneficio => `<li>${esc(beneficio)}</li>`).join('')}
                </ul>
                <a class="btn" href="${enlace}">Contratar plan</a>
            </div>`;
    }).join('');
};

/* ---------- Nutrición ---------- */
PG.nutricion = u => {
    const esMiembro = u && u.rol == 'miembro';
    const enlace = esMiembro ? 'agendar.html' : 'login.html?next=agendar.html';
    const aviso = u && u.rol != 'miembro'
        ? '<p class="mini mt">Solo los miembros pueden agendar.</p>'
        : '';

    $('#m').innerHTML = `
        <div class="in">
            <h2>Nutrición y plan alimenticio</h2>
            <p class="lead">Diseñamos tu dieta según tu peso, cuerpo, días de entrenamiento y meta. La cita es <b>presencial</b>, de lunes a sábado de 9:00 a 16:00.</p>
            <a class="btn" href="${enlace}">Agendar cita</a>
            ${aviso}

            <h3 class="mt">Metas que trabajamos</h3>
            <div class="grid">
                ${DB.nutricion.map((n, i) => `
                    <div class="card">
                        <span class="meta-num">${i + 1}</span>
                        <h4>${esc(n.meta)}</h4>
                        <p class="mini">${esc(n.texto)}</p>
                    </div>`).join('')}
            </div>
        </div>`;
};

/* ---------- Login y registro ---------- */
PG.login = () => {
    // Solo se aceptan destinos internos (archivo.html?x=y) para evitar redirecciones peligrosas
    const pedido = new URLSearchParams(location.search).get('next') || '';
    const siguiente = /^[\w-]+\.html(\?[\w=&%.\-+]*)?$/.test(pedido) ? pedido : '';

    $('#m').innerHTML = `
        <div class="in narrow">
            <h2>Acceso</h2>
            ${siguiente ? '<p class="ok">Inicia sesión o regístrate para continuar.</p>' : ''}

            <div class="tabs">
                <button class="btn on" id="t1">Iniciar sesión</button>
                <button class="btn sec" id="t2">Registrarme</button>
            </div>

            <form id="f1" class="panel">
                <label>Correo
                    <input name="c" type="email" required>
                </label>
                <br>
                <label>Contraseña
                    <input name="p" type="password" required>
                </label>
                <p class="error" id="e1"></p>
                <button class="btn">Entrar</button>
            </form>

            <form id="f2" class="panel" hidden>
                <label>Nombre completo
                    <input name="n" maxlength="60" required>
                </label>
                <br>
                <label>Teléfono
                    <input name="t" maxlength="15" required>
                </label>
                <br>
                <label>Correo
                    <input name="c" type="email" required>
                </label>
                <br>
                <label>Contraseña (mín. 8)
                    <input name="p" type="password" required>
                </label>
                <label class="chk">
                    <input type="checkbox" name="ok"> Acepto el uso de mis datos (Ley 172-13).
                </label>
                <p class="error" id="e2"></p>
                <button class="btn">Crear cuenta</button>
            </form>
        </div>`;

    // Alterna entre las pestañas "Iniciar sesión" y "Registrarme"
    const cambiarPestana = mostrarLogin => {
        $('#f1').hidden = !mostrarLogin;
        $('#f2').hidden = mostrarLogin;
        $('#t1').className = 'btn' + (mostrarLogin ? ' on' : ' sec');
        $('#t2').className = 'btn' + (mostrarLogin ? ' sec' : ' on');
    };

    $('#t1').onclick = () => cambiarPestana(1);
    $('#t2').onclick = () => cambiarPestana(0);

    // Guarda la sesión y redirige a la página pedida o al perfil del rol
    const iniciarSesion = usuario => {
        sessionStorage.ip_s = JSON.stringify({ id: usuario.id, t: Date.now() });
        location = siguiente || HOME[usuario.rol];
    };

    /* --- Iniciar sesión --- */
    $('#f1').onsubmit = async e => {
        e.preventDefault();

        const v = Object.fromEntries(new FormData(e.target));
        const error = $('#e1');

        // Bloqueo temporal tras 5 intentos fallidos
        if (Date.now() < (+localStorage.ip_b || 0)) {
            error.textContent = 'Demasiados intentos. Espera 5 minutos.';
            return;
        }

        const usuario = DB.usuarios.find(x => x.correo == v.c.trim().toLowerCase());

        if (usuario && await hash(v.p, usuario.salt) == usuario.hash) {
            localStorage.ip_n = 0;
            iniciarSesion(usuario);
        } else {
            const intentos = +localStorage.ip_n + 1 || 1;
            localStorage.ip_n = intentos;

            if (intentos >= 5) {
                localStorage.ip_b = Date.now() + 3e5;
                localStorage.ip_n = 0;
            }

            error.textContent = 'Correo o contraseña incorrectos.';
        }
    };

    /* --- Registrarse --- */
    $('#f2').onsubmit = async e => {
        e.preventDefault();

        const v = Object.fromEntries(new FormData(e.target));
        const error = $('#e2');
        const correo = v.c.trim().toLowerCase();

        if (v.n.trim().length < 3) {
            error.textContent = 'Escribe tu nombre completo.';
            return;
        }

        if (!/^[0-9+\-\s]{7,15}$/.test(v.t)) {
            error.textContent = 'Teléfono no válido.';
            return;
        }

        if (DB.usuarios.some(x => x.correo == correo)) {
            error.textContent = 'Ese correo ya está registrado.';
            return;
        }

        if (v.p.length < 8) {
            error.textContent = 'La contraseña necesita 8 caracteres o más.';
            return;
        }

        if (!v.ok) {
            error.textContent = 'Debes aceptar el uso de datos.';
            return;
        }

        const id = Math.max(...DB.usuarios.map(x => x.id)) + 1;
        const salt = 's' + id + Math.random().toString(36).slice(2);

        const usuario = {
            id,
            nombre: v.n.trim(),
            correo,
            rol: 'miembro',
            salt,
            hash: await hash(v.p, salt),
            telefono: v.t,
            registro: fechaISO(new Date()),
            plan: null,
            vence: null,
            eid: null,
            nivel: 'Básico',
            dieta: null
        };

        DB.usuarios.push(usuario);
        save();
        iniciarSesion(usuario);
    };
};

/* ==========================================================
   PÁGINAS PROTEGIDAS (requieren sesión)
   ========================================================== */

/* ---------- Entrenadores y rutinas ---------- */
PG.entrenadores = () => {
    $('#m').innerHTML = `
        <div class="in">
            <h2>Entrenadores y rutinas</h2>
            <p class="lead">Cada entrenador se dedica a una zona del cuerpo. Las rutinas son orientativas; tu entrenador las ajusta contigo.</p>

            <div class="fil">
                <button class="btn on" data-f="todos">Todos</button>
                <button class="btn sec" data-f="superior">Tren superior</button>
                <button class="btn sec" data-f="inferior">Tren inferior</button>
            </div>

            <div class="grid" id="en"></div>

            <h2 class="mt">Rutinas de ejemplo</h2>
            <div class="grid" id="ru"></div>
        </div>`;

    $('#en').innerHTML = DB.entrenadores.map(e => `
        <article class="card" data-t="${e.tren}">
            ${avatar(e)}
            <h3>${esc(e.nombre)}</h3>
            <span class="tag">Tren ${e.tren}</span>
            <p><b>${e.anios} años</b> · ${esc(e.especialidad)}</p>
            <p>${esc(e.historia)}</p>
        </article>`).join('');

    $('#ru').innerHTML = DB.rutinas.map(r => `
        <div class="card">
            <h4>Tren ${r.tren} · ${r.nivel}</h4>
            <p>${esc(r.texto)}</p>
        </div>`).join('');

    // Filtro por tren superior / inferior
    $$('.fil button').forEach(boton => {
        boton.onclick = () => {
            $$('.fil button').forEach(x => x.className = 'btn sec');
            boton.className = 'btn on';

            $$('#en .card').forEach(tarjeta => {
                tarjeta.hidden = boton.dataset.f != 'todos' && tarjeta.dataset.t != boton.dataset.f;
            });
        };
    });
};

/* ---------- Pago de un plan ---------- */
PG.pago = u => {
    const nombrePlan = new URLSearchParams(location.search).get('plan');
    const plan = DB.planes.find(x => x.nombre == nombrePlan);

    if (!plan) {
        return location.replace('planes.html');
    }

    $('#m').innerHTML = `
        <div class="in narrow">
            <h2>Contratar plan ${plan.nombre}</h2>

            <div class="card">
                <span class="price">${formatoRD(plan.precio)}</span>
                <p>${plan.meses} mes(es) de acceso.</p>
            </div>

            <form id="f" class="panel mt">
                <label>Entrenador para tu evaluación gratuita
                    <select name="eid">
                        ${DB.entrenadores.map(e => `<option value="${e.id}">${esc(e.nombre)} · ${e.especialidad}</option>`).join('')}
                    </select>
                </label>
                <br>
                <label>Método de pago
                    <select name="m">
                        <option>Tarjeta</option>
                        <option>Pagar en el gimnasio</option>
                    </select>
                </label>

                <div id="tj">
                    <br>
                    <label>Titular
                        <input name="t">
                    </label>
                    <br>
                    <label>Número de tarjeta
                        <input name="n" inputmode="numeric" maxlength="19" placeholder="4111 1111 1111 1111">
                    </label>
                    <div class="cols">
                        <label>Vence (MM/AA)
                            <input name="v" maxlength="5" placeholder="12/28">
                        </label>
                        <label>CVV
                            <input name="x" maxlength="3" inputmode="numeric">
                        </label>
                    </div>
                    <p class="mini">Pago simulado: no se cobra ni se guarda la tarjeta.</p>
                </div>

                <p class="error" id="er"></p>
                <button class="btn">Confirmar pago</button>
            </form>

            <div id="ok" class="ok" hidden></div>
        </div>`;

    const formulario = $('#f');

    // Los datos de tarjeta solo se muestran si el método es "Tarjeta"
    formulario.m.onchange = () => {
        $('#tj').hidden = formulario.m.value != 'Tarjeta';
    };

    // Formato automático: tarjeta en grupos de 4, vencimiento MM/AA y CVV numérico
    formulario.n.oninput = () => {
        formulario.n.value = formulario.n.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
    };

    formulario.v.oninput = () => {
        const digitos = formulario.v.value.replace(/\D/g, '').slice(0, 4);
        formulario.v.value = digitos.length > 2 ? digitos.slice(0, 2) + '/' + digitos.slice(2) : digitos;
    };

    formulario.x.oninput = () => {
        formulario.x.value = formulario.x.value.replace(/\D/g, '').slice(0, 3);
    };

    formulario.onsubmit = e => {
        e.preventDefault();

        const v = Object.fromEntries(new FormData(formulario));
        const error = $('#er');
        const conTarjeta = v.m == 'Tarjeta';

        // Validación de la tarjeta (solo simulada)
        if (conTarjeta) {
            if (v.t.trim().length < 3) {
                error.textContent = 'Escribe el titular.';
                return;
            }

            if (!/^\d{16}$/.test(v.n.replace(/\s/g, ''))) {
                error.textContent = 'La tarjeta debe tener 16 dígitos.';
                return;
            }

            if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(v.v)) {
                error.textContent = 'Vencimiento no válido (MM/AA).';
                return;
            }

            if (!/^\d{3}$/.test(v.x)) {
                error.textContent = 'CVV no válido.';
                return;
            }
        }

        // Activa el plan del usuario
        const vencimiento = new Date();
        vencimiento.setMonth(vencimiento.getMonth() + plan.meses);

        // Pagar en el gimnasio deja el plan en espera hasta que el administrador confirme
        if (conTarjeta) {
            u.plan = plan.nombre;
            u.vence = fechaISO(vencimiento);
        }

        u.eid = +v.eid;

        DB.pagos.push({
            id: Math.max(0, ...DB.pagos.map(p => p.id)) + 1,
            uid: u.id,
            plan: plan.nombre,
            monto: plan.precio,
            metodo: v.m,
            estado: conTarjeta ? 'Pagado' : 'Pendiente',
            fecha: fechaISO(new Date())
        });

        save();

        formulario.hidden = true;
        $('#ok').hidden = false;
        $('#ok').innerHTML = `
            <b>${conTarjeta ? '¡Pago recibido!' : 'Plan reservado.'}</b> Tu plan ${plan.nombre} ${conTarjeta ? 'está activo hasta ' + u.vence : 'se activa al pagar en el gimnasio'}.<br>
            <a class="btn mt" href="miembro.html">Ir a mi perfil</a>`;
    };
};

/* ---------- Agendar cita de nutrición ---------- */
PG.agendar = u => {
    $('#m').innerHTML = `
        <div class="in narrow">
            <h2>Agendar cita de nutrición</h2>

            <form id="f" class="panel">
                <label>Entrenador / evaluador
                    <select name="eid" id="en">
                        ${DB.entrenadores.map(e => `<option value="${e.id}"${e.id == u.eid ? ' selected' : ''}>${esc(e.nombre)}</option>`).join('')}
                    </select>
                </label>
                <br>

                <div class="cols">
                    <label>Peso (kg)
                        <input name="peso" type="number" step="0.1" min="30" max="300" required>
                    </label>
                    <label>Estatura (cm)
                        <input name="est" type="number" min="120" max="230" required>
                    </label>
                    <label>Días de entreno/semana
                        <input name="dias" type="number" min="1" max="7" required>
                    </label>
                </div>
                <br>

                <label>Meta
                    <select name="meta">
                        ${DB.nutricion.map(n => `<option>${n.meta}</option>`).join('')}
                    </select>
                </label>
                <br>

                <input type="hidden" name="dia" id="dia">
                <div id="cal"></div>
                <br>

                <label>Hora</label>
                <input type="hidden" name="hora" id="hora">
                <div class="horas" id="horas"></div>

                <label class="chk">
                    <input type="checkbox" name="ok"> Acepto el uso de estos datos (Ley 172-13).
                </label>

                <p class="error" id="er"></p>
                <button class="btn">Agendar</button>
            </form>

            <div id="ok" class="ok" hidden></div>
        </div>`;

    // Dibuja las horas como botones: las ocupadas del entrenador quedan deshabilitadas
    const mostrarHorasLibres = () => {
        const ocupadas = DB.citas
            .filter(c => c.eid == $('#en').value && c.fecha == $('#dia').value && c.estado != 'Cancelada')
            .map(c => c.hora);

        const libres = HORAS.filter(h => !ocupadas.includes(h));

        // Conserva la hora elegida solo si sigue libre
        if (!libres.includes($('#hora').value)) {
            $('#hora').value = libres[0] || '';
        }

        $('#horas').innerHTML = HORAS.map(h => `
            <button type="button" class="btn sm ${h == $('#hora').value ? 'on' : 'sec'}" data-h="${h}"${ocupadas.includes(h) ? ' disabled' : ''}>${h}</button>`).join('');

        $$('#horas button').forEach(boton => {
            boton.onclick = () => {
                $('#hora').value = boton.dataset.h;
                $$('#horas button').forEach(x => x.className = 'btn sm ' + (x == boton ? 'on' : 'sec'));
            };
        });
    };

    $('#en').onchange = mostrarHorasLibres;
    // Calendario: de mañana a 30 días, sin domingos
    const manana = new Date();
    manana.setHours(0, 0, 0, 0);
    const limite = new Date(manana.getTime() + 30 * 864e5);

    crearCalendario($('#cal'), {
        sel: fechaISO(proximosDias()[0]),
        bloqueado: d => d.getDay() == 0 || d <= manana || d > limite,
        alElegir: iso => {
            $('#dia').value = iso;
            mostrarHorasLibres();
        }
    });

    $('#f').onsubmit = e => {
        e.preventDefault();

        const v = Object.fromEntries(new FormData(e.target));
        const error = $('#er');

        if (!(v.peso >= 30 && v.peso <= 300)) {
            error.textContent = 'Peso entre 30 y 300 kg.';
            return;
        }

        if (!(v.est >= 120 && v.est <= 230)) {
            error.textContent = 'Estatura entre 120 y 230 cm.';
            return;
        }

        if (!(v.dias >= 1 && v.dias <= 7)) {
            error.textContent = 'Días de 1 a 7.';
            return;
        }

        if (!v.dia || !v.hora) {
            error.textContent = 'Elige un día con horas libres.';
            return;
        }

        if (!v.ok) {
            error.textContent = 'Debes aceptar el uso de datos.';
            return;
        }

        const codigo = 'IP-' + Math.random().toString(36).slice(2, 8).toUpperCase();

        DB.citas.push({
            id: Math.max(0, ...DB.citas.map(c => c.id)) + 1,
            codigo,
            uid: u.id,
            eid: +v.eid,
            fecha: v.dia,
            hora: v.hora,
            peso: +v.peso,
            estatura: +v.est,
            dias: +v.dias,
            meta: v.meta,
            estado: 'Pendiente',
            creada: new Date().toISOString()
        });

        save();

        e.target.hidden = true;
        $('#ok').hidden = false;
        $('#ok').innerHTML = `
            <b>¡Cita registrada!</b> Código ${codigo}<br>
            ${v.dia} a las ${v.hora} (presencial).<br>
            <a class="btn mt" href="miembro.html">Ver mi perfil</a>`;
    };
};

/* ==========================================================
   PERFILES
   ========================================================== */

/* ---------- Perfil del miembro ---------- */
PG.miembro = u => {
    const entrenador = buscarPorId(DB.entrenadores, u.eid);
    const rutinas = DB.rutinas.filter(r => r.nivel == u.nivel && (!entrenador.tren || r.tren == entrenador.tren));
    const nutricion = DB.nutricion.find(n => n.meta == u.dieta);
    const citas = DB.citas.filter(c => c.uid == u.id);

    const planActual = DB.planes.find(p => p.nombre == u.plan) || { meses: 1 };
    const vigencia = u.vence ? Math.max(0, Math.min(100, diasHasta(u.vence) / (planActual.meses * 30) * 100)) : 0;

    const tarjetaPlan = u.plan
        ? `<p class="mini">Vence ${u.vence} · Entrenador: ${esc(entrenador.nombre || '—')}</p>
           <div class="prog" title="Vigencia del plan"><i style="width:${vigencia}%"></i></div>`
        : '<a class="btn" href="planes.html">Contratar plan</a>';

    const bloqueNutricion = nutricion
        ? `<div class="card">
               <h4>${nutricion.meta}</h4>
               <p>${esc(nutricion.texto)}</p>
           </div>`
        : '<p class="ok">Aún no tienes plan de nutrición. Agenda una cita presencial y el entrenador lo asignará al atenderte.</p>';

    const filasCitas = citas.map(c => `
        <tr>
            <td>${c.codigo}</td>
            <td>${c.fecha}</td>
            <td>${c.hora}</td>
            <td>${esc(buscarPorId(DB.entrenadores, c.eid).nombre)}</td>
            <td>${chipEstado(c.estado)}</td>
            <td>${['Pendiente', 'Confirmada'].includes(c.estado) ? `<button class="btn sec sm" data-c="${c.id}">Cancelar</button>` : ''}</td>
        </tr>`).join('');

    $('#m').innerHTML = `
        <div class="in">
            <h2>Hola, ${esc(u.nombre)}</h2>

            <div class="grid">
                <div class="card">
                    <b>Mi plan</b>
                    <span class="big">${u.plan || 'Sin plan'}</span>
                    ${tarjetaPlan}
                </div>
                <div class="card">
                    <b>Nivel</b>
                    <span class="big">${u.nivel}</span>
                </div>
                <div class="card">
                    <b>Citas</b>
                    <span class="big" data-n="${citas.length}">0</span>
                    <a class="btn sec sm" href="agendar.html">Nueva cita</a>
                </div>
            </div>

            <h3 class="mt">Mis rutinas (${u.nivel})</h3>
            <div class="grid">
                ${rutinas.map(r => `
                    <div class="card">
                        <h4>Tren ${r.tren}</h4>
                        <p>${esc(r.texto)}</p>
                    </div>`).join('')}
            </div>

            <h3 class="mt">Mi plan de nutrición</h3>
            ${bloqueNutricion}

            <h3 class="mt">Mis citas</h3>
            ${crearTabla(['Código', 'Fecha', 'Hora', 'Entrenador', 'Estado', ''], filasCitas)}
        </div>`;

    // Cancelar una cita y volver a dibujar el perfil
    $$('[data-c]').forEach(boton => {
        boton.onclick = () => {
            buscarPorId(DB.citas, boton.dataset.c).estado = 'Cancelada';
            save();
            PG.miembro(u);
            toast('Cita cancelada');
        };
    });

    animarPagina();
};

/* ---------- Panel del entrenador ---------- */
PG.entrenador = u => {
    const entrenador = DB.entrenadores.find(e => e.uid == u.id);

    if (!entrenador) {
        $('#m').innerHTML = '<div class="in"><h2>Panel del entrenador</h2><p class="ok">Tu usuario no está vinculado a un perfil de entrenador.</p></div>';
        return;
    }

    // Citas del entrenador ordenadas por fecha y hora
    const citas = DB.citas
        .filter(c => c.eid == entrenador.id)
        .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));

    const miembros = DB.usuarios.filter(x => x.eid == entrenador.id);
    const nombreUsuario = id => esc(buscarPorId(DB.usuarios, id).nombre);
    const dias = proximosDias().slice(0, 6);
    const ESTADOS = ['Pendiente', 'Confirmada', 'Atendida', 'Cancelada', 'No asistió'];

    const filasCitas = citas.map(c => `
        <tr>
            <td>${c.fecha}</td>
            <td>${c.hora}</td>
            <td>${nombreUsuario(c.uid)}</td>
            <td>${esc(c.meta)}<br><small class="mini">${c.peso}kg · ${c.estatura}cm · ${c.dias}d</small></td>
            <td>
                <select data-c="${c.id}">
                    ${ESTADOS.map(s => `<option${s == c.estado ? ' selected' : ''}>${s}</option>`).join('')}
                </select>
            </td>
        </tr>`).join('');

    const encabezadosHorario = [
        'Hora',
        ...dias.map(d => d.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric' }))
    ];

    const filasHorario = HORAS.map(hora => `
        <tr>
            <td>${hora}</td>
            ${dias.map(dia => {
                const cita = citas.find(c => c.fecha == fechaISO(dia) && c.hora == hora && c.estado != 'Cancelada');

                return cita
                    ? `<td class="slot x">${nombreUsuario(cita.uid)}</td>`
                    : '<td class="slot">Libre</td>';
            }).join('')}
        </tr>`).join('');

    const filasMiembros = miembros.map(m => `
        <tr>
            <td>${esc(m.nombre)}</td>
            <td>${m.plan || '—'}</td>
            <td>${m.nivel}</td>
            <td>${esc(m.telefono)}</td>
        </tr>`).join('');

    $('#m').innerHTML = `
        <div class="in">
            <h2>Entrenador · ${esc(entrenador.nombre)}</h2>
            <p class="lead">${esc(entrenador.especialidad)} · Tren ${entrenador.tren}</p>

            <div class="grid">
                <div class="card">
                    <span class="big" data-n="${citas.filter(c => c.estado == 'Pendiente').length}">0</span>citas pendientes
                </div>
                <div class="card">
                    <span class="big" data-n="${miembros.length}">0</span>miembros asignados
                </div>
            </div>

            <h3 class="mt">Citas</h3>
            ${crearTabla(['Fecha', 'Hora', 'Miembro', 'Meta / datos', 'Estado'], filasCitas)}

            <h3 class="mt">Mi horario (próximos 6 días hábiles)</h3>
            ${crearTabla(encabezadosHorario, filasHorario)}

            <h3 class="mt">Mis miembros</h3>
            ${crearTabla(['Nombre', 'Plan', 'Nivel', 'Teléfono'], filasMiembros)}
        </div>`;

    // Cambiar el estado de una cita.
    // Al marcarla como "Atendida", la meta de la cita pasa a ser la dieta del miembro.
    $$('select[data-c]').forEach(selector => {
        selector.onchange = () => {
            const cita = buscarPorId(DB.citas, selector.dataset.c);
            cita.estado = selector.value;

            if (selector.value == 'Atendida') {
                buscarPorId(DB.usuarios, cita.uid).dieta = cita.meta;
            }

            save();
            toast('Estado actualizado');
            PG.entrenador(u);
        };
    });

    animarPagina();
};

/* ---------- Panel de administración ---------- */
PG.admin = () => {
    const estado = { tab: 'resumen', buscar: '', plan: 'todos', dia: fechaISO(new Date()) };
    const hoy = new Date();

    const miembros = () => DB.usuarios.filter(x => x.rol == 'miembro');
    const pagados = () => DB.pagos.filter(p => p.estado == 'Pagado');
    const nombreUsuario = id => esc(buscarPorId(DB.usuarios, id).nombre || '—');

    // Días que le quedan a una membresía (negativo si ya venció)
    const diasRestantes = m => Math.round((aFecha(m.vence) - hoy) / 864e5);

    /* ---------- Gráfico: ingresos de los últimos 6 meses ---------- */
    const graficoIngresos = () => {
        const meses = [];

        for (let i = 5; i >= 0; i--) {
            const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
            const clave = fechaISO(fecha).slice(0, 7);
            const total = pagados().filter(p => p.fecha.startsWith(clave)).reduce((s, p) => s + p.monto, 0);
            meses.push({ nombre: MESES[fecha.getMonth()].slice(0, 3), total });
        }

        const maximo = Math.max(1, ...meses.map(m => m.total));

        const columnas = meses.map((m, i) => {
            const alto = Math.max(4, m.total / maximo * 140);

            return `
                <g>
                    <rect class="col-g" style="animation-delay:${i * 90}ms" x="${i * 62 + 14}" y="${160 - alto}" width="38" height="${alto}" rx="12" fill="var(--o)">
                        <title>${formatoRD(m.total)}</title>
                    </rect>
                    <text x="${i * 62 + 33}" y="182" text-anchor="middle" font-size="12" fill="currentColor">${m.nombre}</text>
                </g>`;
        }).join('');

        return `<svg class="grafico" viewBox="0 0 380 190">${columnas}</svg>`;
    };

    /* ---------- Gráfico: planes (dona) ---------- */
    const graficoPlanes = () => {
        const colores = ['#E8590C', '#1F3864', '#2f7d6d'];
        const cantidades = DB.planes.map(p => pagados().filter(x => x.plan == p.nombre).length);
        const total = Math.max(1, cantidades.reduce((a, b) => a + b, 0));
        const circunferencia = 2 * Math.PI * 40;
        let acumulado = 0;

        const arcos = cantidades.map((cantidad, i) => {
            const largo = cantidad / total * circunferencia;
            const arco = `<circle cx="60" cy="60" r="40" fill="none" stroke="${colores[i]}" stroke-width="16" stroke-dasharray="${Math.max(0, largo - 2)} ${circunferencia}" stroke-dashoffset="${-acumulado}"/>`;
            acumulado += largo;
            return arco;
        }).join('');

        const leyenda = DB.planes.map((p, i) => `<span><i style="background:${colores[i]}"></i>${p.nombre} (${cantidades[i]})</span>`).join('');

        return `
            <svg class="grafico donut" viewBox="0 0 120 120" style="max-width:190px;display:block;margin:auto;transform:rotate(-90deg)">${arcos}</svg>
            <div class="leyenda">${leyenda}</div>`;
    };

    /* ---------- Vistas ---------- */
    const vistas = {};

    vistas.resumen = () => {
        const ingresoMes = pagados().filter(p => p.fecha.startsWith(fechaISO(hoy).slice(0, 7))).reduce((s, p) => s + p.monto, 0);

        const porVencer = miembros()
            .filter(m => m.vence && diasRestantes(m) <= 14)
            .sort((a, b) => diasRestantes(a) - diasRestantes(b));

        const carga = DB.entrenadores.map(e => {
            const cantidad = DB.usuarios.filter(x => x.eid == e.id).length;
            return `
                <div class="fila">
                    <span class="grow">${esc(e.nombre)}</span>
                    <div class="prog"><i style="width:${Math.min(100, cantidad * 25)}%"></i></div>
                    <b>${cantidad}</b>
                </div>`;
        }).join('');

        const filasVencer = porVencer.map(m => `
            <div class="fila">
                <span class="grow">${esc(m.nombre)}<br><small class="mini">${diasRestantes(m) < 0 ? 'Venció' : 'Vence en ' + diasRestantes(m) + ' días'} · ${m.vence}</small></span>
                <a class="btn sec sm" target="_blank" rel="noopener" href="${wa('Hola ' + m.nombre.split(' ')[0] + ', tu plan en Iron Pulse vence pronto. ¿Lo renovamos?')}">Avisar</a>
            </div>`).join('') || '<p class="mini">Nadie vence en los próximos 14 días.</p>';

        return `
            <div class="grid">
                <div class="card"><span class="big" data-n="${miembros().length}">0</span>miembros</div>
                <div class="card"><span class="big" data-n="${miembros().filter(m => m.plan).length}">0</span>con plan activo</div>
                <div class="card"><span class="big" data-n="${ingresoMes}">0</span>RD$ este mes</div>
                <div class="card"><span class="big" data-n="${DB.citas.filter(c => c.estado == 'Pendiente').length}">0</span>citas pendientes</div>
            </div>

            <div class="paneles">
                <div class="panel"><h3>Ingresos por mes</h3>${graficoIngresos()}</div>
                <div class="panel"><h3>Planes contratados</h3>${graficoPlanes()}</div>
                <div class="panel"><h3>Miembros por entrenador</h3>${carga}</div>
                <div class="panel"><h3>Por vencer (14 días)</h3>${filasVencer}</div>
            </div>`;
    };

    vistas.miembros = () => `
        <div class="bar mt">
            <input id="bus" type="search" placeholder="Buscar por nombre o correo" value="${esc(estado.buscar)}" style="max-width:320px">
            <div class="fil" id="chips">
                ${['todos', ...DB.planes.map(p => p.nombre), 'sin plan'].map(p => `<button class="btn sm ${estado.plan == p ? 'on' : 'sec'}" data-p="${p}">${p}</button>`).join('')}
            </div>
        </div>
        <div id="lista"></div>`;

    const listaMiembros = () => {
        const texto = estado.buscar.toLowerCase();

        const filtrados = miembros().filter(m => {
            const coincide = (m.nombre + m.correo).toLowerCase().includes(texto);
            const planOk = estado.plan == 'todos' || (estado.plan == 'sin plan' ? !m.plan : m.plan == estado.plan);
            return coincide && planOk;
        });

        $('#lista').innerHTML = filtrados.map(m => {
            const total = (DB.planes.find(p => p.nombre == m.plan) || { meses: 1 }).meses * 30;
            const porcentaje = m.vence ? Math.max(0, Math.min(100, diasRestantes(m) / total * 100)) : 0;

            return `
                <div class="fila">
                    <div class="avatar">${esc(m.nombre[0])}</div>
                    <span class="grow">${esc(m.nombre)}<br><small class="mini">${esc(m.correo)}</small></span>
                    <span class="chip">${m.plan || 'Sin plan'}</span>
                    <div class="prog" title="${m.vence || ''}"><i style="width:${porcentaje}%"></i></div>
                    <select data-u="${m.id}" data-campo="eid" aria-label="Entrenador">
                        <option value="">Sin entrenador</option>
                        ${DB.entrenadores.map(e => `<option value="${e.id}"${e.id == m.eid ? ' selected' : ''}>${esc(e.nombre)}</option>`).join('')}
                    </select>
                    <select data-u="${m.id}" data-campo="nivel" aria-label="Nivel">
                        ${['Básico', 'Intermedio', 'Avanzado'].map(n => `<option${n == m.nivel ? ' selected' : ''}>${n}</option>`).join('')}
                    </select>
                </div>`;
        }).join('') || '<p class="mini mt">Ningún miembro coincide con la búsqueda.</p>';

        // Guarda el entrenador o el nivel apenas cambia el selector
        $$('#lista select').forEach(selector => {
            selector.onchange = () => {
                const usuario = buscarPorId(DB.usuarios, selector.dataset.u);
                usuario[selector.dataset.campo] = selector.dataset.campo == 'eid' ? (+selector.value || null) : selector.value;
                save();
                toast('Cambio guardado');
            };
        });
    };

    vistas.pagos = () => {
        const filas = [...DB.pagos].reverse().map(p => `
            <div class="fila">
                <span class="grow">${nombreUsuario(p.uid)}<br><small class="mini">${p.fecha} · ${p.plan} · ${p.metodo}</small></span>
                <b>${formatoRD(p.monto)}</b>
                ${chipEstado(p.estado)}
                ${p.estado == 'Pendiente' ? `<button class="btn sm" data-pago="${p.id}">Marcar pagado</button>` : ''}
            </div>`).join('');

        return `
            <div class="bar mt">
                <h3>Pagos (${DB.pagos.length})</h3>
                <button class="btn sec sm" id="csv">Descargar CSV</button>
            </div>
            ${filas}`;
    };

    vistas.citas = () => `
        <div class="dos-col mt">
            <div id="cal"></div>
            <div>
                <h3 id="titulo-dia"></h3>
                <div id="citas-dia"></div>
            </div>
        </div>`;

    const listaCitasDia = () => {
        const citas = DB.citas
            .filter(c => c.fecha == estado.dia)
            .sort((a, b) => a.hora.localeCompare(b.hora));

        $('#titulo-dia').textContent = aFecha(estado.dia).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' });

        $('#citas-dia').innerHTML = citas.map(c => `
            <div class="fila">
                <b>${c.hora}</b>
                <span class="grow">${nombreUsuario(c.uid)}<br><small class="mini">con ${esc(buscarPorId(DB.entrenadores, c.eid).nombre)} · ${esc(c.meta)}</small></span>
                <select data-c="${c.id}">
                    ${['Pendiente', 'Confirmada', 'Atendida', 'Cancelada', 'No asistió'].map(s => `<option${s == c.estado ? ' selected' : ''}>${s}</option>`).join('')}
                </select>
            </div>`).join('') || '<p class="mini">No hay citas este día.</p>';

        $$('#citas-dia select').forEach(selector => {
            selector.onchange = () => {
                const cita = buscarPorId(DB.citas, selector.dataset.c);
                cita.estado = selector.value;

                // Al atender la cita, la meta pasa a ser la dieta del miembro
                if (selector.value == 'Atendida') {
                    buscarPorId(DB.usuarios, cita.uid).dieta = cita.meta;
                }

                save();
                toast('Estado actualizado');
            };
        });
    };

    /* ---------- Enlaces de cada vista ---------- */
    const enlaces = {};

    enlaces.miembros = () => {
        $('#bus').oninput = e => {
            estado.buscar = e.target.value;
            listaMiembros();
        };

        $$('#chips button').forEach(boton => {
            boton.onclick = () => {
                estado.plan = boton.dataset.p;
                $$('#chips button').forEach(x => x.className = 'btn sm ' + (x == boton ? 'on' : 'sec'));
                listaMiembros();
            };
        });

        listaMiembros();
    };

    enlaces.pagos = () => {
        $$('[data-pago]').forEach(boton => {
            boton.onclick = () => {
                const pago = buscarPorId(DB.pagos, boton.dataset.pago);
                const plan = DB.planes.find(p => p.nombre == pago.plan);
                const usuario = buscarPorId(DB.usuarios, pago.uid);
                const vencimiento = new Date();

                vencimiento.setMonth(vencimiento.getMonth() + plan.meses);
                pago.estado = 'Pagado';
                usuario.plan = pago.plan;
                usuario.vence = fechaISO(vencimiento);
                save();
                toast('Pago confirmado y plan activado');
                dibujar();
            };
        });

        $('#csv').onclick = () => {
            const celda = x => '"' + String(x).replace(/"/g, '""') + '"';
            const filas = DB.pagos.map(p => [p.fecha, buscarPorId(DB.usuarios, p.uid).nombre, p.plan, p.monto, p.metodo, p.estado].map(celda).join(','));
            const csv = '\ufeff' + ['Fecha,Miembro,Plan,Monto,Metodo,Estado', ...filas].join('\n');
            const enlace = document.createElement('a');

            enlace.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
            enlace.download = 'pagos-iron-pulse.csv';
            enlace.click();
        };
    };

    enlaces.citas = () => {
        const marcas = {};
        DB.citas.filter(c => c.estado != 'Cancelada').forEach(c => marcas[c.fecha] = (marcas[c.fecha] || 0) + 1);

        crearCalendario($('#cal'), {
            sel: estado.dia,
            marcas,
            alElegir: iso => {
                estado.dia = iso;
                listaCitasDia();
            }
        });
    };

    /* ---------- Estructura general ---------- */
    const dibujar = () => {
        $('#m').innerHTML = `
            <div class="in">
                <div class="bar">
                    <h2>Administración</h2>
                    <button class="btn sec sm" id="rs">Restablecer datos de ejemplo</button>
                </div>

                <div class="tabs">
                    ${[['resumen', 'Resumen'], ['miembros', 'Miembros'], ['pagos', 'Pagos'], ['citas', 'Calendario de citas']]
                        .map(([clave, texto]) => `<button class="btn ${estado.tab == clave ? 'on' : 'sec'}" data-tab="${clave}">${texto}</button>`).join('')}
                </div>

                <div id="vista">${vistas[estado.tab]()}</div>
            </div>`;

        $$('[data-tab]').forEach(boton => {
            boton.onclick = () => {
                estado.tab = boton.dataset.tab;
                dibujar();
            };
        });

        if (enlaces[estado.tab]) {
            enlaces[estado.tab]();
        }

        // Borra todos los datos guardados y vuelve al inicio
        $('#rs').onclick = () => {
            if (confirm('Se restauran los datos de ejemplo. ¿Continuar?')) {
                localStorage.removeItem(KEY);
                sessionStorage.clear();
                location = 'index.html';
            }
        };

        animarPagina();
    };

    dibujar();
};
