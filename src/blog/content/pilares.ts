/**
 * REQ-11761: texto propio de cada página pilar (estrategia-topic-cluster §3). Solo en español. Datos con fuente enlazada.
 * `aprobado` pasa a true pilar por pilar con el OK de Adri y Claudia (Gate C, REQ-11268); antes solo se ve con BLOG_SHOW_DRAFTS.
 */
export interface GuiaPilar {
  aprobado: boolean;
  /** REQ-11798: primer párrafo, elegido por Adri (y por Claudia) en tarjeta el 22-12-2026. Cifras del catálogo de ese día. */
  apertura?: string;
  respuesta: string;
  /** Fotos con licencia y crédito que ya usan los artículos del pilar: «artículo/foto» de public/blog/img. */
  portada: string;
  sections: { h2: string; answer: string; list?: string[]; foto?: string }[];
}

export const GUIAS_PILAR: Record<string, GuiaPilar> = {
  peru: {
    aprobado: true, // OK de Adri y Claudia, 22-12-2026 07:57 UTC
    apertura: "Reunimos 140 experiencias en Perú. Lo primero que se aparta es Machu Picchu, antes que el vuelo.",
    respuesta: "Para tu primer viaje a Perú, deja Cusco como base, compra Machu Picchu antes que nada y guarda los primeros días para acostumbrarte a la altura. En diciembre de 2026, la excursión de un día a Machu Picchu desde Cusco está desde MXN $10,724 por persona, con tren, bus, entrada y guía, según [su ficha](/destinos/pe/cusco/machu-picchu-full-day-desde-cusco-iwp-pe-t01-023).",
    portada: "boletos-para-machu-picchu-2027/machu-picchu-entre-nubes",
    sections: [
      { h2: "¿Qué documentos necesito?", answer: "Pasaporte con al menos seis meses de vigencia; sin eso no te dejan entrar, según [Migraciones del Perú](https://www.gob.pe/es/institucion/migraciones/campa%C3%B1as/64003-essential-information-for-tourists-in-peru). Con pasaporte mexicano ordinario no necesitas visa de turismo y puedes quedarte hasta 183 días en un año, según el [Decreto Supremo 012-2024-RE](https://busquedas.elperuano.pe/dispositivo/NL/2278394-1) (consultado el 24 de diciembre de 2026). Antes de comprar, confirma las reglas de entrada con el consulado del Perú." },
      { h2: "¿Cuándo conviene ir?", answer: "Para menos lluvia, de abril a octubre; julio es el mes más seco en Cusco, según [WeatherSpark](https://es.weatherspark.com/y/25926/Clima-promedio-en-Cuzco-Per%C3%BA-durante-todo-el-a%C3%B1o). En temporada de lluvias el paisaje es más verde. Si quieres caminar el Camino Inca, toma en cuenta que [cierra cada año por mantenimiento](https://www.gob.pe/institucion/sernanp/noticias/1340984-comunicado-red-de-caminos-inka-suspension-temporal-por-conservacion-y-mantenimiento-anual), normalmente en febrero.", foto: "excursiones-de-un-dia-desde-cusco/lago-andes-cusco" },
      { h2: "¿Cuántos días necesito?", answer: "Nuestra propuesta es de cinco días completos en Cusco: uno para descansar y conocer la ciudad, uno para el Valle Sagrado, uno para Machu Picchu y dos para la montaña. Si tienes menos, [Valle Sagrado y Machu Picchu en 2 días](/destinos/pe/cusco/valle-sagrado-y-machu-picchu-2-dias-iwp-pe-t02-025) junta lo principal." },
      { h2: "¿Cuándo compro el boleto de Machu Picchu?", foto: "como-llegar-a-machu-picchu-desde-cusco/ruinas", answer: "En cuanto tengas fechas. Desde el 1 de enero de 2027 se puede comprar hasta con 365 días de anticipación, sujeto a disponibilidad, según el [Ministerio de Cultura del Perú](https://www.gob.pe/institucion/cultura/noticias/1485799-desde-el-15-de-diciembre-se-inicia-la-venta-de-boletos-de-ingreso-a-machupicchu-y-camino-inka-para-el-2027-segun-cronograma). El boleto trae hora de ingreso y no se entra fuera de ella." },
      { h2: "¿Cómo llego a Machu Picchu desde Cusco?", foto: "como-llegar-a-machu-picchu-desde-cusco/valle", answer: "En tren hasta Aguas Calientes y de ahí en bus, entre 25 y 30 minutos, según [PeruRail](https://www.perurail.com/how-to-plan-your-trip-to-machu-picchu-independently/). El tren tarda de 1 h 40 min a 3 h 30 min según el servicio." },
      { h2: "¿Cómo me preparo para la altura?", foto: "mal-de-altura-en-cusco/calle-empedrada-cusco", answer: "Descansa el primer día completo. Cusco está a unos 3,350 metros y el riesgo empieza al dormir a 2,450, según el [CDC](https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html). Si tienes un padecimiento o ya tuviste mal de altura, habla con tu médico antes del viaje." },
      { h2: "¿Qué hago cada día y cuánto cuesta?", foto: "excursiones-de-un-dia-desde-cusco/andenes-ollantaytambo", answer: "Empieza suave y deja lo más alto para el final. En diciembre de 2026, estos son los precios por persona en pesos mexicanos:", list: [
        "**Al llegar:** visita tranquila por la ciudad, como [Qoricancha y Sacsayhuamán](/destinos/pe/cusco/city-tour-cusco-qoricancha-y-sacsayhuaman-iwp-pe-t01-009), desde $329.",
        "**Después:** [Valle Sagrado](/destinos/pe/cusco/valle-sagrado-de-los-incas-pisac-y-ollantaytambo-iwp-pe-t01-015), desde $452, o [Maras y Moray](/destinos/pe/cusco/tour-maras-y-moray-iwp-pe-t01-013), desde $411.",
        "**Ya con la altura dominada:** la [laguna Humantay](/destinos/pe/cusco/laguna-humantay-iwp-pe-t01-019), desde $946, o la [Montaña de 7 Colores](/destinos/pe/cusco/montana-de-7-colores-vinicunca-iwp-pe-t01-016), que llega a 5,200 metros, desde $1,069.",
      ] },
    ],
  },
  china: {
    aprobado: true, // OK de Adri y Claudia, 22-12-2026 08:28 UTC
    apertura: "Claudia ya recorrió China; nuestro catálogo reúne 300 experiencias ahí. El consejo es uno: deja listos pago, apps y VPN antes de volar.",
    respuesta: "Para viajar a China como turista necesitas visa, una forma de pago probada y las apps instaladas antes de volar. En diciembre de 2026, un circuito de 8 días por Pekín, Xi'an y Shanghái está desde MXN $31,802 por persona, según [su ficha](/destinos/cn/pekin/china-beijing-xi-an-shanghai-8-dias-fch-cn-c08-002).",
    portada: "excursion-a-la-gran-muralla-desde-pekin/portada-gran-muralla",
    sections: [
      { h2: "¿Necesito visa?", answer: "Sí, para turismo se tramita la visa L. En mayo de 2026 costaba de 1,475 pesos, con una entrada, a 2,615 con entradas múltiples, según [Expansión](https://expansion.mx/mundo/2026/05/26/viajar-china-desde-mexico-implica-tramite-visa). Hay una excepción para escalas de hasta 240 horas hacia un tercer país, según el [Gobierno de Shanghái](https://english.shanghai.gov.cn/en-Individuals-ImmigrationandVisas-Visa-freepolicies/20260709/d70a1231ba4641ff9a024e53751ad480.html)." },
      { h2: "¿Cuándo conviene ir?", answer: "El otoño, de septiembre a noviembre, tiene clima templado, según [Trip.com](https://www.trip.com/guide/events/china-holidays.html). Evita el feriado nacional, que en 2027 va del 1 al 7 de octubre según [China Briefing](https://www.china-briefing.com/news/china-public-holiday-schedule-2027-official-calendar-working-days/), y el Año Nuevo chino, en febrero: viaja mucha gente dentro del país.", foto: "excursion-a-la-gran-muralla-desde-pekin/muralla-invierno" },
      { h2: "¿Cuántos días conviene ir y cuánto cuesta?", foto: "viaje-a-china-de-8-dias-desde-mexico/guerreros-xian", answer: "Depende de cuántas ciudades quieras ver. En diciembre de 2026, estos circuitos están, por persona y en pesos mexicanos:", list: [
        "**4 días:** [solo Pekín](/destinos/cn/pekin/china-beijing-solo-4-dias-fch-cn-c04-004), desde $11,217.",
        "**6 días:** [Pekín y Shanghái](/destinos/cn/pekin/china-beijing-shanghai-6-dias-fch-cn-c06-009), desde $21,571.",
        "**8 días:** [Pekín, Xi'an y Shanghái](/destinos/cn/pekin/china-beijing-xi-an-shanghai-8-dias-fch-cn-c08-002), desde $31,802.",
      ] },
      { h2: "¿Cómo pago allá?", foto: "como-pagar-en-china-siendo-turista/codigo-qr", answer: "Lleva tres opciones: código QR en el teléfono, tarjeta y algo de efectivo. Puedes ligar una tarjeta internacional a las apps de pago, según [People's Daily](https://en.people.cn/n3/2024/0412/c90000-20156127.html)." },
      { h2: "¿Funcionan Google y mis redes?", foto: "internet-en-china-para-turistas/faroles-pekin", answer: "Google, Facebook, YouTube y X están bloqueados, según el [gobierno del Reino Unido](https://www.gov.uk/foreign-travel-advice/china/safety-and-security). Resuelve tu conexión desde México y avisa en casa cómo te van a localizar." },
      { h2: "¿Qué reservo primero?", foto: "visita-guiada-a-la-ciudad-prohibida/portada-ciudad-prohibida", answer: "La Ciudad Prohibida: no hay boletos del mismo día, cierra los lunes y se entra con el pasaporte de la reserva, según el [gobierno de Pekín](https://english.beijing.gov.cn/latest/news/202306/t20230629_3150036.html). Después, el tramo de la Gran Muralla; en Mutianyu se reserva hasta 15 días antes, según su [sitio oficial](https://en.mutianyugreatwall.com/article/4DlCYuBZ75h)." },
      { h2: "¿Cómo me muevo entre ciudades?", foto: "tren-bala-de-pekin-a-shanghai/portada-tren-bala", answer: "En tren de alta velocidad. De Pekín a Shanghái tarda desde cuatro horas y media en los trenes de día, según [TravelChinaGuide](https://www.travelchinaguide.com/china-trains/beijing-shanghai-highspeed.htm)." },
    ],
  },
  colombia: {
    aprobado: true, // OK de Adri y Claudia, 22-12-2026 08:31 UTC
    apertura: "Reunimos más de 240 experiencias en Colombia. Entre Bogotá, Medellín y Cartagena, vuela: por carretera se te va el viaje.",
    respuesta: "Entras sin visa como turista y con una semana alcanza para combinar dos o tres regiones, si las unes en avión. En diciembre de 2026, una excursión de un día a las Islas del Rosario y Playa Blanca está desde EUR 39 por persona, según [su ficha](/destinos/co/cartagena-co/tour-a-las-islas-del-rosario-y-playa-blanca).",
    portada: "visita-guiada-ciudad-amurallada-cartagena/portada-cartagena",
    sections: [
      { h2: "¿Qué documentos me piden?", answer: "Pasaporte, boleto de salida y prueba de que puedes pagar tu estancia, según la [Guía del Viajero de la SRE](https://portales.sre.gob.mx/guiadeviaje/103-ficha-de-paises/255-colombia). Puedes quedarte hasta 90 días. El [Check-Mig](https://www.migracioncolombia.gov.co/tramites-y-servicios/aplicativos/checkmig) es un prerregistro en línea sin costo; conviene llenarlo antes del vuelo." },
      { h2: "¿Cuándo conviene ir?", foto: "requisitos-de-entrada-a-colombia-para-mexicanos/palmas-eje-cafetero", answer: "De diciembre a marzo y en julio y agosto suele llover menos, según [Colombia Travel](https://colombia.travel/es/informacion-practica/clima). Cambia por región: Medellín tiene lluvia casi todo el año." },
      { h2: "¿Qué ciudades elijo?", foto: "visita-guiada-en-medellin/portada-medellin", answer: "Para un primer viaje, estas tres se combinan bien.", list: [
        "**[Bogotá](/destinos/co/bogota):** museos, y de ahí la Catedral de Sal de Zipaquirá o la laguna de Guatavita en un día.",
        "**[Medellín](/destinos/co/medellin):** la Comuna 13, a la que se llega por la estación de metro San Javier, según [Medellín.Travel](https://www.medellin.travel/comuna-13-3/?lang=en).",
        "**[Cartagena](/destinos/co/cartagena-co):** la ciudad amurallada y las Islas del Rosario, a unos 45 minutos en lancha, según [Colombia Travel](https://colombia.travel/pt/cartagena/ilhas-do-rosario-e-sao-bernardo).",
      ] },
      { h2: "¿Cuántos días necesito y cuánto cuestan las excursiones?", answer: "Con ocho o nueve días recorres una región con calma o unes varias. En diciembre de 2026, estas excursiones de un día están, por persona:", list: [
        "**Caribe, desde Cartagena:** [Islas del Rosario y Playa Blanca](/destinos/co/cartagena-co/tour-a-las-islas-del-rosario-y-playa-blanca), desde EUR 39.",
        "**Montaña, desde Medellín:** [Guatapé y la Piedra del Peñol](/destinos/co/medellin/tour-guatape-desde-medellin-y-piedra-del-penol), desde EUR 42.",
        "**Desde Bogotá:** [Catedral de Sal de Zipaquirá](/destinos/co/bogota/catedral-de-sal-zipaquira-tour-grupal-con-salida-diaria), desde EUR 55.",
      ], foto: "islas-del-rosario-desde-cartagena/portada-lancha-cartagena" },
      { h2: "¿Qué reviso antes de reservar?", foto: "excursiones-de-un-dia-desde-bogota/frailejon-sumapaz", answer: "Que la ficha diga si la entrada y el traslado van incluidos. Para el Parque Chingaza hace falta reserva confirmada, seguro y guía, según [Parques Nacionales](https://www.parquesnacionales.gov.co/wp-content/uploads/2025/07/ABC_visita_Parque-Nacional-Natural-Chingaza.pdf)." },
    ],
  },
  argentina: {
    aprobado: true, // OK de Adri y Claudia, 22-12-2026 08:32 UTC
    apertura: "Claudia ha recorrido más de 40 países; reunimos más de 530 experiencias en Argentina. El consejo es uno: elige la región antes que la fecha.",
    respuesta: "Elige primero la región y después las fechas, porque cada una tiene su temporada. Entras sin visa como turista. En diciembre de 2026, el [bus de ida y vuelta al glaciar Perito Moreno](/destinos/ar/el-calafate/bus-ida-y-vuelta-al-glaciar-perito-moreno) desde El Calafate está desde MXN $1,130 y la [caminata larga sobre el hielo](/destinos/ar/el-calafate/big-ice-glaciar-perito-moreno), desde MXN $11,690.",
    portada: "cuando-viajar-a-argentina/portada-glaciar",
    sections: [
      { h2: "¿Qué documentos me piden?", answer: "Pasaporte vigente, boleto de regreso, recursos para tu estancia y reserva de hotel o carta de invitación, según la [SRE](https://portales.sre.gob.mx/guiadeviaje/103-ficha-de-paises/279-argentina). También pide seguro médico con cobertura en Argentina. Puedes quedarte hasta 90 días, según el [Consulado de Argentina en México](https://cmexi.cancilleria.gob.ar/es/visa-de-turismo-tourist-visa)." },
      { h2: "¿Cuándo conviene ir?", foto: "cuando-viajar-a-argentina/cataratas-iguazu", answer: "Depende de la región.", list: [
        "**Patagonia y glaciares:** de septiembre a abril, según [Parques Nacionales](https://www.argentina.gob.ar/parquesnacionales/patagonia-austral/parque-nacional-los-glaciares/panoramica).",
        "**Cataratas del Iguazú:** todo el año, con temperaturas de 12 a 32 °C, según [Parques Nacionales](https://www.argentina.gob.ar/parquesnacionales/nea/parque-nacional-iguazu/panoramica).",
      ] },
      { h2: "¿Cómo armo la ruta?", foto: "requisitos-para-viajar-a-argentina-desde-mexico-2026/portada-obelisco", answer: "Buenos Aires suele ser la entrada. De ahí elige una región más: glaciares en [El Calafate](/destinos/ar/el-calafate), cataratas en [Iguazú](/destinos/ar/iguazu) o vino en [Mendoza](/destinos/ar/mendoza). Con pocos días, dos regiones se disfrutan más que cuatro." },
      { h2: "¿Qué hago y cuánto cuesta?", foto: "requisitos-para-viajar-a-argentina-desde-mexico-2026/la-boca", answer: "Aparta un día por excursión grande. En diciembre de 2026, estos son los precios por persona en pesos mexicanos:", list: [
        "**Buenos Aires:** [recorrido por la ciudad](/destinos/ar/buenos-aires/city-tour-9), desde $658; [paseo en barco por el Delta del Tigre](/destinos/ar/buenos-aires/tigre-con-paseo-en-barco-por-el-delta), desde $1,048; [noche de tango](/destinos/ar/buenos-aires/la-ventana-tango-show), desde $1,439.",
        "**Iguazú:** [lado argentino de las cataratas](/destinos/ar/iguazu/cataratas-del-iguazu-lado-argentino), 8 horas, desde $761.",
        "**El Calafate:** [bus de ida y vuelta al Perito Moreno](/destinos/ar/el-calafate/bus-ida-y-vuelta-al-glaciar-perito-moreno), desde $1,130.",
      ] },
      { h2: "¿Qué ropa llevo?", foto: "cuando-viajar-a-argentina/perito-moreno", answer: "Para Iguazú, ropa ligera, repelente y protector solar. Para los glaciares, abrigo en capas y rompevientos impermeable, según Parques Nacionales." },
    ],
  },
  mexico: {
    aprobado: true, // OK de Adri y Claudia, 22-12-2026 08:33 UTC
    apertura: "Reunimos 66 experiencias en la Ciudad de México. No intentes cruzarla en un día: elige una zona y disfrútala completa.",
    respuesta: "En un fin de semana te alcanza para una zona por día: Chapultepec el sábado y Teotihuacán o Coyoacán el domingo. El museo y el castillo cuestan 105 pesos cada uno para visitantes nacionales y 210 para extranjeros, según el INAH ([museo](https://lugares.inah.gob.mx/en/node/4955), [castillo](https://lugares.inah.gob.mx/en/node/4961)).",
    portada: "que-hacer-en-la-ciudad-de-mexico-en-un-fin-de-semana/portada-angel-independencia",
    sections: [
      { h2: "¿Qué hago el primer día?", foto: "que-hacer-en-la-ciudad-de-mexico-en-un-fin-de-semana/castillo-de-chapultepec", answer: "El Museo Nacional de Antropología, de 9:00 a 18:00, y el Castillo de Chapultepec, de 9:00 a 17:00. Los dos abren de martes a domingo; el lunes no." },
      { h2: "¿Cuándo voy a Teotihuacán?", answer: "En un día aparte. Abre todos los días de 8:00 a 17:00, según el [INAH](https://lugares.inah.gob.mx/en/fut-cultura/6731). Llegar temprano ayuda con el sol." },
      { h2: "¿Cómo recorro el Centro Histórico?", foto: "tour-a-pie-por-el-centro-historico-de-la-cdmx/portada-zocalo", answer: "A pie, en unas dos horas y media. El punto de encuentro exacto está en cada ficha de la [página de la ciudad](/destinos/mx/ciudad-de-mexico)." },
      { h2: "¿Y si prefiero ir a mi ritmo?", foto: "tours-autoguiados-en-la-ciudad-de-mexico/coyoacan", answer: "Hay recorridos autoguiados con app, de 45 minutos a 3 horas. Revisa el idioma en la ficha, porque algunos están solo en inglés." },
      { h2: "¿Qué hago de noche?", foto: "tour-nocturno-en-la-ciudad-de-mexico/portada-bellas-artes-noche", answer: "Lucha libre en la Arena México, un [recorrido de antojitos con cantina](/destinos/mx/ciudad-de-mexico/tour-privado-de-comida-callejera-y-bares-en-ciudad-de-mexico) o la Noche de Museos, el último miércoles de cada mes de 18:00 a 22:00, según el [portal turístico de la ciudad](https://mexicocity.cdmx.gob.mx/tag/museum-night/?lang=es)." },
    ],
  },
  europa: {
    aprobado: true, // OK de Adri y Claudia, 22-12-2026 08:33 UTC
    apertura: "Claudia ha recorrido más de 40 países; nuestro catálogo reúne 4,500 experiencias en Europa. El consejo es uno: aparta antes lo que entra por horario.",
    respuesta: "Para tu primer viaje, elige dos o tres ciudades y reserva los museos antes de volar. No necesitas visa para turismo de hasta 90 días en el espacio Schengen. En diciembre de 2026, una visita al Louvre con guía en español está desde MXN $1,958, según [su ficha](/destinos/fr/paris/louvre-con-guia-en-espanol-y-acceso-reservado-ext-fr-t01-027).",
    portada: "requisitos-para-entrar-a-europa-2026/paris",
    sections: [
      { h2: "¿Qué me piden en la frontera?", foto: "requisitos-para-entrar-a-europa-2026/pasaporte", answer: "Pasaporte vigente, boleto de regreso y algo que muestre tus planes, según la [Embajada de México en Alemania](https://embamex.sre.gob.mx/alemania/index.php/es/de-turista-en-alemania). Desde el 10 de abril de 2026 registran tus huellas y una foto en lugar del sello, según el [gobierno de Francia](https://www.diplomatie.gouv.fr/en/services-to-foreigners/visiting-france/ees-the-new-european-border-entryexit-system-goes-live-on-10-april-2026). No hay que tramitarlo antes." },
      { h2: "¿Ya necesito el ETIAS?", answer: "No. En septiembre de 2026 todavía no operaba ni recibía solicitudes, según [Newland Chase](https://newlandchase.com/schengen-ees-flexibility-lapses-as-etias-launch-appears-likely-to-move-to-2027/). Si una página te lo quiere cobrar hoy, desconfía." },
      { h2: "¿Cuándo conviene ir?", answer: "En abril, mayo, septiembre y octubre sueles encontrar buen clima y menos gente que en verano, según [Worldpackers](https://www.worldpackers.com/articles/mejor-epoca-para-viajar-a-europa). En invierno hay menos visitantes y hace frío.", foto: "excursiones-de-un-dia-desde-sevilla/portada-catedral" },
      { h2: "¿Qué ciudades elijo?", foto: "excursiones-de-un-dia-desde-praga/portada-praga", answer: "Las que queden cerca entre sí.", list: [
        "**España:** [Madrid](/destinos/es/madrid) con Toledo y Segovia, o [Sevilla](/destinos/es/sevilla) con Córdoba y Granada.",
        "**Portugal:** [Lisboa](/destinos/pt/lisboa) con Sintra, y [Oporto](/destinos/pt/porto).",
        "**Francia:** [París](/destinos/fr/paris), una zona por día.",
        "**Europa central:** [Praga](/destinos/cz/praga) y [Budapest](/destinos/hu/budapest).",
        "**Grecia:** [Atenas](/destinos/gr/atenas), con un día al Cabo Sounion o a las islas.",
      ] },
      { h2: "¿Qué reservo antes de volar?", foto: "excursiones-de-un-dia-desde-lisboa/portada-sintra", answer: "Lo que entra por horario. La Alhambra asigna la hora de los Palacios Nazaríes al comprar, según [Turespaña](https://www.spain.info/es/top/how-to-buy-tickets-visit-alhambra/). El Palacio de la Pena pide día y hora, según [Parques de Sintra](https://www.parquesdesintra.pt/pt/planear-a-visita/bilhetes-palacio-da-pena/). El [Louvre](https://www.louvre.fr/en/visit) recomienda apartar horario y cierra los martes." },
      { h2: "¿Cuánto cuestan las visitas?", answer: "En París, por ejemplo, en diciembre de 2026 están, por persona y en pesos mexicanos:", list: [
        "[Notre-Dame e Île de la Cité con audioguía](/destinos/fr/paris/notre-dame-ile-de-la-cite-guiada-y-audioguia-ext-fr-t01-068), desde $418.",
        "[Louvre con guía en español](/destinos/fr/paris/louvre-con-guia-en-espanol-y-acceso-reservado-ext-fr-t01-027), desde $1,958.",
        "[Montmartre a pie con degustaciones](/destinos/fr/paris/montmartre-a-pie-con-degustaciones-ext-fr-t01-169), desde $2,178.",
      ], foto: "tour-a-pie-por-paris-con-guia/portada-louvre" },
      { h2: "¿Cómo encuentro guía en español?", foto: "tour-a-pie-por-paris-con-guia/montmartre", answer: "El idioma está en cada ficha. Revísalo antes de reservar, porque en una misma ciudad hay recorridos en español y otros solo en inglés." },
    ],
  },
  "free-tours": {
    aprobado: true, // REQ-12050: OK de Adri, 23-12-2026
    respuesta: "Un free tour es un recorrido a pie con guía local que reservas sin pagar; al terminar, le das al guía lo que consideres justo. Sirve para ubicarte al llegar. Para entrar a museos, ir en grupo chico o salir de la ciudad, te conviene una [visita guiada con costo](/tours?search=visita%20guiada).",
    portada: "tours-a-pie-en-londres-huelga-metro-diciembre-2026/puente",
    sections: [
      { h2: "¿Visita guiada o free tour?", foto: "tour-a-pie-por-paris-con-guia/montmartre", answer: "Depende de lo que quieras ver ese día.", list: [
        "**Visita guiada con costo:** conoces el precio antes de reservar. Elígela si buscas entradas a monumentos, un tema específico, comida incluida o un paseo privado.",
        "**Excursión de un día:** elígela si el lugar queda fuera de la ciudad y quieres el transporte resuelto.",
        "**Free tour:** elígelo para tu primera caminata por el centro. La entrada a los monumentos va aparte, salvo que la ficha diga otra cosa.",
      ] },
      { h2: "¿Cuánto cuesta una visita guiada?", foto: "excursiones-de-un-dia-desde-sevilla/portada-catedral", answer: "En diciembre de 2026 encuentras, por persona y en pesos mexicanos:", list: [
        "[Murales de la Ciudad de México a pie](/destinos/mx/ciudad-de-mexico/recorrido-a-pie-murales-de-ciudad-de-mexico), 3 horas, desde $641.",
        "[Alcázar, Catedral y Giralda en Sevilla](/destinos/es/sevilla/tour-por-el-alcazar-catedral-y-la-giralda), 3 horas y media, desde $1,389.",
        "[Montmartre a pie con degustaciones en París](/destinos/fr/paris/montmartre-a-pie-con-degustaciones-ext-fr-t01-169), desde $2,178.",
      ] },
      { h2: "¿Cómo funciona un free tour?", foto: "visitas-guiadas-en-barcelona/calle-arbolada", answer: "Eliges ciudad, idioma y horario, y apartas tu lugar sin pagar. Te llega un correo con el punto de encuentro. Caminas con el grupo, casi siempre entre una hora y media y tres horas, y al final decides cuánto darle al guía." },
      { h2: "¿Cuánto le doy al guía?", answer: "No hay una tarifa fija y la costumbre cambia de un país a otro. Piensa en cuánto duró, qué tanto te sirvió y tu presupuesto. Lleva efectivo en moneda local, porque no todos los guías aceptan tarjeta." },
      { h2: "¿Quién paga al guía?", answer: "Tú, con lo que le das al final. Cuentan que la idea se hizo popular en Berlín, cuando un guía que perdió su empleo se paró junto a la Puerta de Brandeburgo a ofrecer recorridos a cambio de propina, según [The Berliner](https://www.the-berliner.com/berlin/no-such-thing-as-a-free-tour-berlin-tour-guide-revolution/)." },
      { h2: "¿Y si ya no puedo ir?", answer: "Cancela desde el enlace de tu correo; no tiene costo. Avisar importa: el guía cuenta contigo y, en algunas empresas, paga una cuota por cada persona inscrita, según el mismo reportaje de [The Berliner](https://www.the-berliner.com/berlin/no-such-thing-as-a-free-tour-berlin-tour-guide-revolution/)." },
      { h2: "¿Puede ir mi grupo?", answer: "Sí, pero revisa la ficha: algunos free tours tienen tarifa fija para grupos grandes, y la ves antes de reservar. Si van en familia o quieren su propio ritmo, compara con una visita privada." },
      { h2: "¿Dónde reservo?", foto: "tour-a-pie-por-el-centro-historico-de-la-cdmx/bellas-artes-aerea", answer: "En la página de cada ciudad ves primero las experiencias con costo y después los free tours: empieza por la [Ciudad de México](/destinos/mx/ciudad-de-mexico), [Madrid](/destinos/es/madrid) o [París](/destinos/fr/paris). Si ya sabes que quieres un free tour, están reunidos en [La Primera Pieza](/la-primera-pieza)." },
    ],
  },
};
