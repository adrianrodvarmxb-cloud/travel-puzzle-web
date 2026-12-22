/**
 * REQ-11761: texto propio de cada página pilar (estrategia-topic-cluster §3). Solo en español. Datos con fuente enlazada.
 * `aprobado` pasa a true pilar por pilar con el OK de Adri y Claudia (Gate C, REQ-11268); antes solo se ve con BLOG_SHOW_DRAFTS.
 */
export interface GuiaPilar {
  aprobado: boolean;
  respuesta: string;
  sections: { h2: string; answer: string; list?: string[] }[];
}

export const GUIAS_PILAR: Record<string, GuiaPilar> = {
  peru: {
    aprobado: false,
    respuesta: "Para tu primer viaje a Perú, deja Cusco como base, compra Machu Picchu antes que nada y guarda los primeros días para acostumbrarte a la altura. En diciembre de 2026, la excursión de un día a Machu Picchu desde Cusco está desde MXN $10,724 por persona, con tren, bus, entrada y guía, según [su ficha](/destinos/pe/cusco/machu-picchu-full-day-desde-cusco-iwp-pe-t01-023).",
    sections: [
      { h2: "¿Qué documentos necesito?", answer: "Pasaporte con al menos seis meses de vigencia; sin eso no te dejan entrar, según [Migraciones del Perú](https://www.gob.pe/es/institucion/migraciones/campa%C3%B1as/64003-essential-information-for-tourists-in-peru). Antes de comprar, confirma las reglas de entrada con el consulado del Perú." },
      { h2: "¿Cuándo compro el boleto de Machu Picchu?", answer: "En cuanto tengas fechas. Desde el 1 de enero de 2027 se puede comprar hasta con 365 días de anticipación, sujeto a disponibilidad, según el [Ministerio de Cultura del Perú](https://www.gob.pe/institucion/cultura/noticias/1485799-desde-el-15-de-diciembre-se-inicia-la-venta-de-boletos-de-ingreso-a-machupicchu-y-camino-inka-para-el-2027-segun-cronograma). El boleto trae hora de ingreso y no se entra fuera de ella." },
      { h2: "¿Cómo llego a Machu Picchu desde Cusco?", answer: "En tren hasta Aguas Calientes y de ahí en bus, entre 25 y 30 minutos, según [PeruRail](https://www.perurail.com/how-to-plan-your-trip-to-machu-picchu-independently/). El tren tarda de 1 h 40 min a 3 h 30 min según el servicio." },
      { h2: "¿Cómo me preparo para la altura?", answer: "Descansa el primer día completo. Cusco está a unos 3,350 metros y el riesgo empieza al dormir a 2,450, según el [CDC](https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html). Si tienes un padecimiento o ya tuviste mal de altura, habla con tu médico antes del viaje." },
      { h2: "¿Qué hago cada día en Cusco?", answer: "Empieza suave y deja lo más alto para el final.", list: [
        "**Al llegar:** visita tranquila por la ciudad, como [Qoricancha y Sacsayhuamán](/destinos/pe/cusco/city-tour-cusco-qoricancha-y-sacsayhuaman-iwp-pe-t01-009).",
        "**Después:** [Valle Sagrado](/destinos/pe/cusco/valle-sagrado-de-los-incas-pisac-y-ollantaytambo-iwp-pe-t01-015) o [Maras y Moray](/destinos/pe/cusco/tour-maras-y-moray-iwp-pe-t01-013).",
        "**Ya con la altura dominada:** la [laguna Humantay](/destinos/pe/cusco/laguna-humantay-iwp-pe-t01-019) o la [Montaña de 7 Colores](/destinos/pe/cusco/montana-de-7-colores-vinicunca-iwp-pe-t01-016), que llega a 5,200 metros.",
      ] },
    ],
  },
  china: {
    aprobado: false,
    respuesta: "Para viajar a China como turista necesitas visa, una forma de pago probada y las apps instaladas antes de volar. En diciembre de 2026, un circuito de 8 días por Pekín, Xi'an y Shanghái está desde MXN $31,802 por persona, según [su ficha](/destinos/cn/pekin/china-beijing-xi-an-shanghai-8-dias-fch-cn-c08-002).",
    sections: [
      { h2: "¿Necesito visa?", answer: "Sí, para turismo se tramita la visa L. En mayo de 2026 costaba de 1,475 pesos, con una entrada, a 2,615 con entradas múltiples, según [Expansión](https://expansion.mx/mundo/2026/05/26/viajar-china-desde-mexico-implica-tramite-visa). Hay una excepción para escalas de hasta 240 horas hacia un tercer país, según el [Gobierno de Shanghái](https://english.shanghai.gov.cn/en-Individuals-ImmigrationandVisas-Visa-freepolicies/20260709/d70a1231ba4641ff9a024e53751ad480.html)." },
      { h2: "¿Cuántos días conviene ir?", answer: "Depende de cuántas ciudades quieras ver.", list: [
        "**4 días:** [solo Pekín](/destinos/cn/pekin/china-beijing-solo-4-dias-fch-cn-c04-004).",
        "**6 días:** [Pekín y Shanghái](/destinos/cn/pekin/china-beijing-shanghai-6-dias-fch-cn-c06-009).",
        "**8 días:** [Pekín, Xi'an y Shanghái](/destinos/cn/pekin/china-beijing-xi-an-shanghai-8-dias-fch-cn-c08-002).",
      ] },
      { h2: "¿Cómo pago allá?", answer: "Lleva tres opciones: código QR en el teléfono, tarjeta y algo de efectivo. Puedes ligar una tarjeta internacional a las apps de pago, según [People's Daily](https://en.people.cn/n3/2024/0412/c90000-20156127.html)." },
      { h2: "¿Funcionan Google y mis redes?", answer: "Google, Facebook, YouTube y X están bloqueados, según el [gobierno del Reino Unido](https://www.gov.uk/foreign-travel-advice/china/safety-and-security). Resuelve tu conexión desde México y avisa en casa cómo te van a localizar." },
      { h2: "¿Qué reservo primero?", answer: "La Ciudad Prohibida: no hay boletos del mismo día, cierra los lunes y se entra con el pasaporte de la reserva, según el [gobierno de Pekín](https://english.beijing.gov.cn/latest/news/202306/t20230629_3150036.html). Después, el tramo de la Gran Muralla; en Mutianyu se reserva hasta 15 días antes, según su [sitio oficial](https://en.mutianyugreatwall.com/article/4DlCYuBZ75h)." },
      { h2: "¿Cómo me muevo entre ciudades?", answer: "En tren de alta velocidad. De Pekín a Shanghái tarda desde cuatro horas y media en los trenes de día, según [TravelChinaGuide](https://www.travelchinaguide.com/china-trains/beijing-shanghai-highspeed.htm)." },
    ],
  },
  colombia: {
    aprobado: false,
    respuesta: "Entras sin visa como turista y con una semana alcanza para combinar dos o tres regiones, si las unes en avión. En diciembre de 2026, un circuito de 8 días por el Caribe colombiano está desde MXN $20,318 por persona, según [su ficha](/destinos/co/cartagena/colombia-tres-perlas-del-caribe-8-dias-dco-co-c08-004).",
    sections: [
      { h2: "¿Qué documentos me piden?", answer: "Pasaporte, boleto de salida y prueba de que puedes pagar tu estancia, según la [Guía del Viajero de la SRE](https://portales.sre.gob.mx/guiadeviaje/103-ficha-de-paises/255-colombia). Puedes quedarte hasta 90 días. El [Check-Mig](https://www.migracioncolombia.gov.co/tramites-y-servicios/aplicativos/checkmig) es un prerregistro en línea sin costo; conviene llenarlo antes del vuelo." },
      { h2: "¿Cuándo conviene ir?", answer: "De diciembre a marzo y en julio y agosto suele llover menos, según [Colombia Travel](https://colombia.travel/es/informacion-practica/clima). Cambia por región: Medellín tiene lluvia casi todo el año." },
      { h2: "¿Qué ciudades elijo?", answer: "Para un primer viaje, estas tres se combinan bien.", list: [
        "**[Bogotá](/destinos/co/bogota):** museos, y de ahí la Catedral de Sal de Zipaquirá o la laguna de Guatavita en un día.",
        "**[Medellín](/destinos/co/medellin):** la Comuna 13, a la que se llega por la estación de metro San Javier, según [Medellín.Travel](https://www.medellin.travel/comuna-13-3/?lang=en).",
        "**[Cartagena](/destinos/co/cartagena-co):** la ciudad amurallada y las Islas del Rosario, a unos 45 minutos en lancha, según [Colombia Travel](https://colombia.travel/pt/cartagena/ilhas-do-rosario-e-sao-bernardo).",
      ] },
      { h2: "¿Qué reviso antes de reservar?", answer: "Que la ficha diga si la entrada y el traslado van incluidos. Para el Parque Chingaza hace falta reserva confirmada, seguro y guía, según [Parques Nacionales](https://www.parquesnacionales.gov.co/wp-content/uploads/2025/07/ABC_visita_Parque-Nacional-Natural-Chingaza.pdf)." },
    ],
  },
  argentina: {
    aprobado: false,
    respuesta: "Elige primero la región y después las fechas, porque cada una tiene su temporada. Entras sin visa como turista. En diciembre de 2026, el [bus de ida y vuelta al glaciar Perito Moreno](/destinos/ar/el-calafate/bus-ida-y-vuelta-al-glaciar-perito-moreno) desde El Calafate está desde MXN $1,130 y la [caminata larga sobre el hielo](/destinos/ar/el-calafate/big-ice-glaciar-perito-moreno), desde MXN $11,690.",
    sections: [
      { h2: "¿Qué documentos me piden?", answer: "Pasaporte vigente, boleto de regreso, recursos para tu estancia y reserva de hotel o carta de invitación, según la [SRE](https://portales.sre.gob.mx/guiadeviaje/103-ficha-de-paises/279-argentina). También pide seguro médico con cobertura en Argentina. Puedes quedarte hasta 90 días, según el [Consulado de Argentina en México](https://cmexi.cancilleria.gob.ar/es/visa-de-turismo-tourist-visa)." },
      { h2: "¿Cuándo conviene ir?", answer: "Depende de la región.", list: [
        "**Patagonia y glaciares:** de septiembre a abril, según [Parques Nacionales](https://www.argentina.gob.ar/parquesnacionales/patagonia-austral/parque-nacional-los-glaciares/panoramica).",
        "**Cataratas del Iguazú:** todo el año, con temperaturas de 12 a 32 °C, según [Parques Nacionales](https://www.argentina.gob.ar/parquesnacionales/nea/parque-nacional-iguazu/panoramica).",
      ] },
      { h2: "¿Cómo armo la ruta?", answer: "Buenos Aires suele ser la entrada. De ahí elige una región más: glaciares en [El Calafate](/destinos/ar/el-calafate), cataratas en [Iguazú](/destinos/ar/iguazu) o vino en [Mendoza](/destinos/ar/mendoza). Con pocos días, dos regiones se disfrutan más que cuatro." },
      { h2: "¿Qué hago en Buenos Aires?", answer: "Un recorrido por los barrios, un paseo en barco por el [Delta del Tigre](/destinos/ar/buenos-aires/tigre-con-paseo-en-barco-por-el-delta) y una noche de tango. Los precios en pesos están en la [página de Buenos Aires](/destinos/ar/buenos-aires)." },
      { h2: "¿Qué ropa llevo?", answer: "Para Iguazú, ropa ligera, repelente y protector solar. Para los glaciares, abrigo en capas y rompevientos impermeable, según Parques Nacionales." },
    ],
  },
  mexico: {
    aprobado: false,
    respuesta: "En un fin de semana te alcanza para una zona por día: Chapultepec el sábado y Teotihuacán o Coyoacán el domingo. El museo y el castillo cuestan 105 pesos cada uno para visitantes nacionales y 210 para extranjeros, según el INAH ([museo](https://lugares.inah.gob.mx/en/node/4955), [castillo](https://lugares.inah.gob.mx/en/node/4961)).",
    sections: [
      { h2: "¿Qué hago el primer día?", answer: "El Museo Nacional de Antropología, de 9:00 a 18:00, y el Castillo de Chapultepec, de 9:00 a 17:00. Los dos abren de martes a domingo; el lunes no." },
      { h2: "¿Cuándo voy a Teotihuacán?", answer: "En un día aparte. Abre todos los días de 8:00 a 17:00, según el [INAH](https://lugares.inah.gob.mx/en/fut-cultura/6731). Llegar temprano ayuda con el sol." },
      { h2: "¿Cómo recorro el Centro Histórico?", answer: "A pie, en unas dos horas y media. El punto de encuentro exacto está en cada ficha de la [página de la ciudad](/destinos/mx/ciudad-de-mexico)." },
      { h2: "¿Y si prefiero ir a mi ritmo?", answer: "Hay recorridos autoguiados con app, de 45 minutos a 3 horas. Revisa el idioma en la ficha, porque algunos están solo en inglés." },
      { h2: "¿Qué hago de noche?", answer: "Lucha libre en la Arena México, un [recorrido de antojitos con cantina](/destinos/mx/ciudad-de-mexico/tour-privado-de-comida-callejera-y-bares-en-ciudad-de-mexico) o la Noche de Museos, el último miércoles de cada mes de 18:00 a 22:00, según el [portal turístico de la ciudad](https://mexicocity.cdmx.gob.mx/tag/museum-night/?lang=es)." },
    ],
  },
  europa: {
    aprobado: false,
    respuesta: "Para tu primer viaje, elige dos o tres ciudades y reserva los museos antes de volar. No necesitas visa para turismo de hasta 90 días en el espacio Schengen. En diciembre de 2026, una visita al Louvre con guía en español está desde MXN $1,958, según [su ficha](/destinos/fr/paris/louvre-con-guia-en-espanol-y-acceso-reservado-ext-fr-t01-027).",
    sections: [
      { h2: "¿Qué me piden en la frontera?", answer: "Pasaporte vigente, boleto de regreso y algo que muestre tus planes, según la [Embajada de México en Alemania](https://embamex.sre.gob.mx/alemania/index.php/es/de-turista-en-alemania). Desde el 10 de abril de 2026 registran tus huellas y una foto en lugar del sello, según el [gobierno de Francia](https://www.diplomatie.gouv.fr/en/services-to-foreigners/visiting-france/ees-the-new-european-border-entryexit-system-goes-live-on-10-april-2026). No hay que tramitarlo antes." },
      { h2: "¿Ya necesito el ETIAS?", answer: "No. En septiembre de 2026 todavía no operaba ni recibía solicitudes, según [Newland Chase](https://newlandchase.com/schengen-ees-flexibility-lapses-as-etias-launch-appears-likely-to-move-to-2027/). Si una página te lo quiere cobrar hoy, desconfía." },
      { h2: "¿Qué ciudades elijo?", answer: "Las que queden cerca entre sí.", list: [
        "**España:** [Madrid](/destinos/es/madrid) con Toledo y Segovia, o [Sevilla](/destinos/es/sevilla) con Córdoba y Granada.",
        "**Portugal:** [Lisboa](/destinos/pt/lisboa) con Sintra, y [Oporto](/destinos/pt/porto).",
        "**Francia:** [París](/destinos/fr/paris), una zona por día.",
        "**Europa central:** [Praga](/destinos/cz/praga) y [Budapest](/destinos/hu/budapest).",
        "**Grecia:** [Atenas](/destinos/gr/atenas), con un día al Cabo Sounion o a las islas.",
      ] },
      { h2: "¿Qué reservo antes de volar?", answer: "Lo que entra por horario. La Alhambra asigna la hora de los Palacios Nazaríes al comprar, según [Turespaña](https://www.spain.info/es/top/how-to-buy-tickets-visit-alhambra/). El Palacio de la Pena pide día y hora, según [Parques de Sintra](https://www.parquesdesintra.pt/pt/planear-a-visita/bilhetes-palacio-da-pena/). El [Louvre](https://www.louvre.fr/en/visit) recomienda apartar horario y cierra los martes." },
      { h2: "¿Cómo encuentro guía en español?", answer: "El idioma está en cada ficha. Revísalo antes de reservar, porque en una misma ciudad hay recorridos en español y otros solo en inglés." },
    ],
  },
};
