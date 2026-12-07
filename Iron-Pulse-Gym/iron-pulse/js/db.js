/* ==========================================================
   Iron Pulse Gym · Base de datos del prototipo
   Los datos viven en localStorage, así que todo funciona
   con doble clic en index.html (sin servidor).
   ========================================================== */

/* ---------- Configuración general ---------- */
const CFG = {
    wa: '18299144114',
    correo: 'info@ironpulse.do'
};

const KEY = 'ip_v5';

/* ---------- Utilidades ---------- */

// Escapa caracteres especiales para evitar inyección de HTML
const esc = texto => String(texto ?? '').replace(/[&<>"']/g, caracter => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[caracter]));

// Hash SHA-256 de (sal + texto). Las contraseñas nunca se guardan en claro
const hash = async (texto, sal) => {
    const datos = new TextEncoder().encode(sal + texto);
    const resumen = await crypto.subtle.digest('SHA-256', datos);

    return [...new Uint8Array(resumen)]
        .map(byte => byte.toString(16).padStart(2, '0'))
        .join('');
};

/* ---------- Carga y guardado ---------- */
let DB = JSON.parse(localStorage.getItem(KEY) || 'null');

const save = () => localStorage.setItem(KEY, JSON.stringify(DB));

/* ---------- Constructores de datos de ejemplo ---------- */
const EV = 'Evaluación gratuita con un entrenador a tu elección';

const E = (id, uid, nombre, tren, anios, especialidad, historia) => ({
    id,
    uid,
    nombre,
    tren,
    anios,
    especialidad,
    historia
});

const U = async (id, nombre, correo, clave, rol, extra = {}) => ({
    id,
    nombre,
    correo,
    rol,
    salt: 's' + id,
    hash: await hash(clave, 's' + id),
    telefono: '809-555-01' + id + '0',
    registro: '2026-11-0' + id,
    plan: null,
    vence: null,
    eid: null,
    nivel: 'Básico',
    dieta: null,
    ...extra
});

/* ---------- Inicialización (solo la primera vez) ---------- */
const ready = (async () => {
    if (DB) {
        return;
    }

    DB = {
        usuarios: [
            await U(1, 'Ana Pérez', 'ana@ironpulse.do', 'Miembro1*', 'miembro', {
                plan: 'Trimestral',
                vence: '2027-02-05',
                eid: 1,
                nivel: 'Intermedio',
                dieta: 'Ganar músculo'
            }),
            await U(2, 'Pedro Gómez', 'pedro@ironpulse.do', 'Miembro2*', 'miembro', {
                plan: 'Mensual',
                vence: '2026-12-20',
                eid: 4,
                nivel: 'Básico',
                dieta: 'Bajar grasa'
            }),
            await U(3, 'Christopher Rodríguez', 'christopher@ironpulse.do', 'Entrenador1*', 'entrenador'),
            await U(4, 'Luis Mena', 'luis@ironpulse.do', 'Entrenador2*', 'entrenador'),
            await U(5, 'Administrador Iron Pulse', 'admin@ironpulse.do', 'Admin1*', 'admin')
        ],

        entrenadores: [
            E(1, 3, 'Christopher Rodríguez', 'superior', 9, 'Pecho y espalda',
                'Empecé levantando en un garaje con pesas prestadas. Hoy ayudo a cada miembro a ganar fuerza de forma segura, con técnica sólida y progresión constante en pecho y espalda.'),
            E(2, 0, 'Alejandro Peña', 'superior', 6, 'Hombros y brazos',
                'Ex atleta de calistenia. Me enfoco en la técnica, el control del movimiento y la definición de hombros y brazos, para que veas resultados sin lastimarte.'),
            E(3, 0, 'Andrea Valdez', 'superior', 5, 'Espalda y postura',
                'Fisioterapeuta de formación. Trabajo la espalda y la postura para que fortalezcas sin lesiones, ideal si pasas muchas horas sentado o vienes de una molestia.'),
            E(4, 4, 'Luis Mena', 'inferior', 8, 'Piernas y glúteos',
                'Preparador de atletas. Las sentadillas bien hechas son mi sello: te enseño a construir piernas y glúteos fuertes con técnica, potencia y paciencia.'),
            E(5, 0, 'Camila Soto', 'inferior', 4, 'Glúteos y resistencia',
                'Corredora de media maratón. Combino fuerza y cardio para mejorar tu resistencia, tonificar glúteos y que tengas energía de sobra en el día a día.')
        ],

        planes: [
            {
                nombre: 'Mensual',
                precio: 1500,
                meses: 1,
                d: 'Ideal para empezar y probar el gimnasio sin compromiso largo. Perfecto si quieres conocer el ambiente y crear el hábito.',
                b: [
                    'Hasta 4 días por semana, lunes a sábado',
                    'Acceso a toda la maquinaria y zona de pesas',
                    'Rutina según tu nivel',
                    'Plan de nutrición según tu meta',
                    EV
                ]
            },
            {
                nombre: 'Trimestral',
                precio: 4000,
                meses: 3,
                d: 'Tres meses de constancia con ahorro. El tiempo justo para notar cambios reales en fuerza, energía y composición corporal.',
                b: [
                    'Hasta 5 días por semana',
                    'Toda la maquinaria y zona de pesas',
                    'Rutina ajustada cada mes por tu entrenador',
                    'Plan de nutrición según tu meta',
                    'Ahorras RD$ 500',
                    EV
                ]
            },
            {
                nombre: 'Anual',
                precio: 14000,
                meses: 12,
                d: 'El mejor precio para ir en serio. Pensado para quien quiere transformar su estilo de vida y entrenar todo el año con acompañamiento.',
                b: [
                    'Todos los días, lunes a sábado',
                    'Toda la maquinaria y zona de pesas',
                    'Seguimiento continuo y rutina siempre actualizada',
                    'Plan de nutrición según tu meta',
                    'Ahorras RD$ 4,000',
                    EV
                ]
            }
        ],

        // Formato de cada fila: [tren, nivel, texto]
        rutinas: [
            ['superior', 'Básico', 'Press de pecho en máquina, jalón al pecho, press de hombros, curl y tríceps en polea. 3 series de 12 repeticiones, con máquinas guiadas para aprender el movimiento sin riesgo.'],
            ['superior', 'Intermedio', 'Press de banca, remo con barra, press militar, dominadas asistidas y fondos. 4 series de 10 repeticiones, subiendo cargas poco a poco con pesos libres.'],
            ['superior', 'Avanzado', 'División pecho, espalda, hombros y brazos con superseries. 4 series de 6 a 12 repeticiones, variando intensidad para seguir progresando.'],
            ['inferior', 'Básico', 'Prensa, sentadilla con peso corporal, curl femoral y puente de glúteos. 3 series de 12 repeticiones para aprender la técnica y fortalecer la base.'],
            ['inferior', 'Intermedio', 'Sentadilla libre, peso muerto rumano, zancadas e hip thrust. 4 series de 10 repeticiones, con más carga y control del movimiento.'],
            ['inferior', 'Avanzado', 'Sentadilla frontal, peso muerto, sentadilla búlgara e hip thrust pesado. 4 series de 6 a 12 repeticiones, con intensidad alta y técnica exigente.']
        ].map(fila => ({
            tren: fila[0],
            nivel: fila[1],
            texto: fila[2]
        })),

        nutricion: [
            {
                meta: 'Bajar grasa',
                texto: 'Déficit moderado, proteína alta, vegetales y 2.5 L de agua. 4 comidas al día para perder grasa sin pasar hambre ni perder músculo.'
            },
            {
                meta: 'Ganar músculo',
                texto: 'Superávit leve, 5 comidas, carbohidratos alrededor del entreno.'
            },
            {
                meta: 'Mantenerme',
                texto: 'Calorías de equilibrio y horarios regulares.'
            },
            {
                meta: 'Rendimiento',
                texto: 'Carbohidratos periodizados, hidratación y recuperación.'
            }
        ],

        citas: [
            {
                id: 1,
                codigo: 'IP-A1B2C3',
                uid: 1,
                eid: 1,
                fecha: '2026-12-09',
                hora: '10:00',
                peso: 64,
                estatura: 165,
                dias: 4,
                meta: 'Ganar músculo',
                estado: 'Confirmada',
                creada: '2026-12-05T10:00:00'
            },
            {
                id: 2,
                codigo: 'IP-D4E5F6',
                uid: 2,
                eid: 4,
                fecha: '2026-12-10',
                hora: '15:00',
                peso: 92,
                estatura: 178,
                dias: 3,
                meta: 'Bajar grasa',
                estado: 'Pendiente',
                creada: '2026-12-06T09:00:00'
            }
        ],

        pagos: [
            {
                id: 1,
                uid: 1,
                plan: 'Trimestral',
                monto: 4000,
                metodo: 'Tarjeta',
                estado: 'Pagado',
                fecha: '2026-11-05'
            },
            {
                id: 2,
                uid: 2,
                plan: 'Mensual',
                monto: 1500,
                metodo: 'Tarjeta',
                estado: 'Pagado',
                fecha: '2026-11-20'
            },
            { id: 3, uid: 1, plan: 'Mensual', monto: 1500, metodo: 'Tarjeta', estado: 'Pagado', fecha: '2026-08-05' },
            { id: 4, uid: 2, plan: 'Anual', monto: 14000, metodo: 'Tarjeta', estado: 'Pagado', fecha: '2026-09-12' },
            { id: 5, uid: 1, plan: 'Mensual', monto: 1500, metodo: 'Tarjeta', estado: 'Pagado', fecha: '2026-10-05' },
            { id: 6, uid: 2, plan: 'Mensual', monto: 1500, metodo: 'Pagar en el gimnasio', estado: 'Pendiente', fecha: '2026-12-06' }
        ]
    };

    save();
})();
