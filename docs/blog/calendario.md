# Calendario del blog diario (topic cluster) · v2, 11 dic 2026 (REQ-11268)

Fuente de verdad en código: `src/blog/content/calendario.ts` (un test exige que esta tabla y el código coincidan, REQ-961).
Derivado del catálogo publicado el 6 nov 2026 (sitemaps y páginas de ciudad de travelpuzzle.com.mx; ver `docs/blog/plan-blog-diario.md` §2).

- **Orden:** el agente toma el siguiente ID pendiente del tipo que le toca hoy (pago o free). Pendiente = ningún artículo (publicado o borrador) usa ese `clusterId` ni ese término.
- **Mezcla:** cada bloque de 10 trae 8 de pago y 2 de free tour (posiciones 5 y 10). El validador mide la mezcla en una ventana móvil de 10 días (REQ-962).
- **Free tour (FT-…):** encendido el 23-12-2026 (REQ-12100): 1 de cada 10 entradas; el resto, de pago.
- **Trending:** un tema trending del mismo tipo puede tomar el lugar del día; el ID del calendario queda pendiente para otro día (REQ-964).
- **Término objetivo:** uno por artículo; no se repite ni se parece (canibalización) a otro artículo, a un pilar ni a otro ID (REQ-970).

| # | ID | Pilar | Mix | Término objetivo | Página del catálogo |
|---|---|---|---|---|---|
| 1 | EU-01 | europa | pago | requisitos para entrar a europa 2026 mexicanos | /tours?search=Europa |
| 2 | CN-02 | china | pago | excursion a la gran muralla desde pekin | /destinos/cn/pekin |
| 3 | CO-01 | colombia | pago | excursiones de un dia desde bogota | /destinos/co/bogota |
| 4 | EU-02 | europa | pago | excursiones de un dia desde sevilla | /destinos/es/sevilla |
| 5 | FT-MX-01 | mexico | free | free tour en ciudad de mexico | /destinos/mx/ciudad-de-mexico |
| 6 | MX-01 | mexico | pago | tour a pie por el centro historico de la cdmx | /destinos/mx/ciudad-de-mexico |
| 7 | PE-01 | peru | pago | excursiones de un dia desde cusco | /destinos/pe/cusco |
| 8 | EU-03 | europa | pago | excursiones de un dia desde praga | /destinos/cz/praga |
| 9 | CN-03 | china | pago | visita guiada a la ciudad prohibida | /destinos/cn/pekin |
| 10 | FT-EU-01 | europa | free | free tour en paris en español | /destinos/fr/paris |
| 11 | EU-04 | europa | pago | visita guiada a la acropolis de atenas | /destinos/gr/atenas |
| 12 | CO-02 | colombia | pago | visita guiada por la ciudad amurallada de cartagena | /destinos/co/cartagena-co |
| 13 | EU-05 | europa | pago | tours guiados en lisboa | /destinos/pt/lisboa |
| 14 | CN-04 | china | pago | viaje a china de 8 dias desde mexico | /tours?search=China |
| 15 | FT-PE-01 | peru | free | free tour en lima | /destinos/pe/lima |
| 16 | EU-06 | europa | pago | excursiones desde madrid a toledo y segovia | /destinos/es/madrid |
| 17 | PE-02 | peru | pago | como llegar a machu picchu desde cusco | /destinos/pe/cusco |
| 18 | MX-02 | mexico | pago | tours autoguiados en la ciudad de mexico | /destinos/mx/ciudad-de-mexico |
| 19 | EU-07 | europa | pago | tours guiados en budapest | /destinos/hu/budapest |
| 20 | FT-EU-02 | europa | free | free tour en madrid | /destinos/es/madrid |
| 21 | CO-03 | colombia | pago | visitas guiadas en medellin | /destinos/co/medellin |
| 22 | EU-08 | europa | pago | tour a pie por paris con guia | /destinos/fr/paris |
| 23 | CN-05 | china | pago | como pagar en china siendo turista | /tours?search=China |
| 24 | PE-03 | peru | pago | laguna humantay desde cusco | /destinos/pe/cusco |
| 25 | FT-CO-01 | colombia | free | free tour en bogota | /destinos/co/bogota |
| 26 | EU-09 | europa | pago | visitas guiadas en barcelona | /destinos/es/barcelona |
| 27 | MX-03 | mexico | pago | que hacer en la ciudad de mexico en un fin de semana | /destinos/mx/ciudad-de-mexico |
| 28 | EU-10 | europa | pago | tours a pie en londres en español | /destinos/gb/londres |
| 29 | CN-06 | china | pago | internet en china para turistas | /tours?search=China |
| 30 | FT-EU-03 | europa | free | free tour en praga | /destinos/cz/praga |
| 31 | CO-04 | colombia | pago | requisitos de entrada a colombia para mexicanos | /destinos/co |
| 32 | EU-11 | europa | pago | excursiones de un dia desde lisboa | /destinos/pt/lisboa |
| 33 | PE-04 | peru | pago | mal de altura en cusco | /destinos/pe/cusco |
| 34 | CN-07 | china | pago | tren bala de pekin a shanghai | /destinos/cn/shanghai |
| 35 | FT-EU-04 | europa | free | free tour en lisboa | /destinos/pt/lisboa |
| 36 | EU-12 | europa | pago | tours en oporto | /destinos/pt/porto |
| 37 | CO-05 | colombia | pago | islas del rosario desde cartagena | /destinos/co/cartagena-co |
| 38 | MX-04 | mexico | pago | tour nocturno en la ciudad de mexico | /destinos/mx/ciudad-de-mexico |
| 39 | EU-13 | europa | pago | excursiones de un dia desde atenas | /destinos/gr/atenas |
| 40 | FT-EU-05 | europa | free | free tour en barcelona | /destinos/es/barcelona |
| 41 | AR-01 | argentina | pago | requisitos para viajar a argentina desde mexico 2026 | /destinos/ar |
| 42 | CM-01 | caribe-mexicano | pago | que hacer en cancun en 4 dias | /destinos/mx/cancun |
| 43 | CL-01 | chile | pago | requisitos de entrada a chile 2026 | /destinos/cl |
| 44 | BR-01 | brasil | pago | requisitos de entrada a brasil 2026 | /destinos/br |
| 45 | FT-CN-01 | china | free | free tour en pekin | /destinos/cn/pekin |
| 46 | EC-01 | ecuador | pago | requisitos para viajar a ecuador desde mexico 2026 | /destinos/ec |
| 47 | EU-14 | europa | pago | visita a la mezquita de cordoba | /destinos/es/cordoba |
| 48 | PE-05 | peru | pago | visitas guiadas en lima | /destinos/pe/lima |
| 49 | CN-08 | china | pago | cuando viajar a china | /tours?search=China |
| 50 | FT-EU-06 | europa | free | free tour en londres | /destinos/gb/londres |
| 51 | CO-06 | colombia | pago | excursiones desde medellin | /destinos/co/medellin |
| 52 | MX-05 | mexico | pago | museos de la ciudad de mexico con guia | /destinos/mx/ciudad-de-mexico |
| 53 | AR-02 | argentina | pago | cuanto cuesta un viaje a argentina | /destinos/ar |
| 54 | EU-15 | europa | pago | visita a la alhambra de granada | /destinos/es/granada |
| 55 | FT-MX-02 | mexico | free | cuanto dar de propina en un free tour | /la-primera-pieza |
| 56 | CM-02 | caribe-mexicano | pago | tours en cancun precios | /destinos/mx/cancun |
| 57 | PE-06 | peru | pago | montaña de colores desde cusco | /destinos/pe/cusco |
| 58 | CL-02 | chile | pago | cuanto cuesta un viaje a chile | /destinos/cl |
| 59 | CN-09 | china | pago | tours en shanghai en español | /destinos/cn/shanghai |
| 60 | FT-EU-07 | europa | free | free tour en sevilla | /destinos/es/sevilla |
| 61 | BR-02 | brasil | pago | vacunas para brasil | /destinos/br |
| 62 | CO-07 | colombia | pago | cuando viajar a colombia | /destinos/co |
| 63 | EC-02 | ecuador | pago | cuanto cuesta un viaje a ecuador | /destinos/ec |
| 64 | MX-06 | mexico | pago | como moverse en la ciudad de mexico como turista | /destinos/mx/ciudad-de-mexico |
| 65 | FT-AR-01 | argentina | free | free tour en buenos aires | /destinos/ar/buenos-aires |
| 66 | AR-03 | argentina | pago | excursiones desde buenos aires | /destinos/ar/buenos-aires |
| 67 | EU-16 | europa | pago | pompeya desde napoles | /destinos/it/napoles |
| 68 | CM-03 | caribe-mexicano | pago | tour a chichen itza desde cancun | /destinos/mx/cancun |
| 69 | PE-07 | peru | pago | tour al valle sagrado de los incas | /destinos/pe/cusco |
| 70 | FT-CL-01 | chile | free | free tour en santiago de chile | /destinos/cl/santiago-de-chile |
| 71 | CL-03 | chile | pago | que hacer en santiago de chile en 3 dias | /destinos/cl/santiago-de-chile |
| 72 | CN-10 | china | pago | viaje al tibet desde mexico | /tours?search=China |
| 73 | BR-03 | brasil | pago | cuanto cuesta un viaje a brasil | /destinos/br |
| 74 | CO-08 | colombia | pago | presupuesto para un viaje a colombia | /destinos/co |
| 75 | FT-BR-01 | brasil | free | free tour en rio de janeiro | /destinos/br |
| 76 | EC-03 | ecuador | pago | como llegar a galapagos desde mexico | /destinos/ec/islas-galapagos |
| 77 | MX-07 | mexico | pago | planes con niños en la cdmx | /destinos/mx/ciudad-de-mexico |
| 78 | AR-04 | argentina | pago | que hacer en buenos aires en 3 dias | /destinos/ar/buenos-aires |
| 79 | EU-17 | europa | pago | tours en amsterdam | /destinos/nl/amsterdam |
| 80 | FT-EC-01 | ecuador | free | free tour en quito | /destinos/ec |
| 81 | CM-04 | caribe-mexicano | pago | tour de cenotes en tulum | /destinos/mx/cancun |
| 82 | PE-08 | peru | pago | requisitos para viajar a peru siendo mexicano | /destinos/pe |
| 83 | CL-04 | chile | pago | excursiones desde santiago de chile | /destinos/cl/santiago-de-chile |
| 84 | CN-11 | china | pago | cuanto cuesta viajar a china desde mexico | /destinos/cn |
| 85 | FT-PE-02 | peru | free | free tour en cusco | /destinos/pe/cusco |
| 86 | BR-04 | brasil | pago | que hacer en rio de janeiro en 3 dias | /destinos/br |
| 87 | CO-09 | colombia | pago | que hacer en cartagena en 3 dias | /destinos/co/cartagena-co |
| 88 | EC-05 | ecuador | pago | que hacer en quito en 3 dias | /destinos/ec |
| 89 | MX-08 | mexico | pago | la cdmx en diciembre | /destinos/mx/ciudad-de-mexico |
| 90 | FT-CO-02 | colombia | free | free tour en cartagena | /destinos/co/cartagena-co |
| 91 | AR-05 | argentina | pago | cataratas del iguazu desde buenos aires | /destinos/ar/iguazu |
| 92 | EU-18 | europa | pago | tours guiados en roma | /destinos/it/roma |
| 93 | CM-05 | caribe-mexicano | pago | tour a cozumel desde cancun | /destinos/mx/cancun |
| 94 | PE-09 | peru | pago | machu picchu desde lima | /destinos/pe/lima |
| 95 | FT-CO-03 | colombia | free | free tour en medellin | /destinos/co/medellin |
| 96 | CL-05 | chile | pago | valparaiso desde santiago | /destinos/cl/santiago-de-chile |
| 97 | CN-12 | china | pago | itinerario china 15 dias | /destinos/cn |
| 98 | BR-05 | brasil | pago | como llegar al cristo redentor | /destinos/br |
| 99 | CO-10 | colombia | pago | que hacer en bogota en 2 dias | /destinos/co/bogota |
| 100 | FT-EU-08 | europa | free | free tour en roma | /destinos/it/roma |
| 101 | EC-06 | ecuador | pago | excursiones de un dia desde quito | /destinos/ec |
| 102 | MX-09 | mexico | pago | tour a teotihuacan desde la cdmx | /destinos/mx/ciudad-de-mexico |
| 103 | AR-06 | argentina | pago | perito moreno desde el calafate | /destinos/ar/el-calafate |
| 104 | EU-19 | europa | pago | tours en florencia | /destinos/it/florencia |
| 105 | FT-EU-09 | europa | free | free tour en amsterdam | /destinos/nl/amsterdam |
| 106 | CM-06 | caribe-mexicano | pago | isla mujeres desde cancun | /destinos/mx/cancun |
| 107 | PE-11 | peru | pago | que hacer en lima en 3 dias | /destinos/pe/lima |
| 108 | CL-06 | chile | pago | que hacer en san pedro de atacama | /destinos/cl/san-pedro-de-atacama |
| 109 | CN-13 | china | pago | guerreros de terracota xian entradas | /destinos/cn |
| 110 | FT-EU-10 | europa | free | free tour en atenas | /destinos/gr/atenas |
| 111 | BR-07 | brasil | pago | que hacer en sao paulo en 2 dias | /destinos/br |
| 112 | CO-11 | colombia | pago | tour por el eje cafetero | /destinos/co |
| 113 | EC-07 | ecuador | pago | mitad del mundo entradas | /destinos/ec |
| 114 | MX-10 | mexico | pago | trajineras en xochimilco | /destinos/mx/ciudad-de-mexico |
| 115 | FT-EU-11 | europa | free | free tour en budapest | /destinos/hu/budapest |
| 116 | AR-07 | argentina | pago | que hacer en bariloche | /destinos/ar/bariloche |
| 117 | EU-20 | europa | pago | cuanto dinero llevar a europa por 15 dias | /tours?search=Europa |
| 118 | CM-07 | caribe-mexicano | pago | cancun con niños | /destinos/mx/cancun |
| 119 | PE-12 | peru | pago | cuanto cuesta viajar a peru desde mexico | /destinos/pe |
| 120 | FT-EU-12 | europa | free | free tour en florencia | /destinos/it/florencia |
| 121 | CL-08 | chile | pago | torres del paine desde puerto natales | /destinos/cl/puerto-natales |
| 122 | CN-14 | china | pago | documentos para viajar a china | /destinos/cn |
| 123 | BR-08 | brasil | pago | foz do iguacu lado brasileño | /destinos/br/foz-de-iguazu |
| 124 | CO-13 | colombia | pago | guatape desde medellin | /destinos/co/medellin |
| 125 | FT-CN-02 | china | free | free tour en shanghai | /destinos/cn/shanghai |
| 126 | EC-11 | ecuador | pago | que hacer en baños de agua santa | /destinos/ec/banos |
| 127 | MX-11 | mexico | pago | que ver en coyoacan | /destinos/mx/ciudad-de-mexico |
| 128 | AR-08 | argentina | pago | tour de bodegas en mendoza | /destinos/ar/mendoza |
| 129 | EU-21 | europa | pago | itinerario europa 15 dias | /tours?search=Europa |
| 130 | FT-EU-13 | europa | free | free tour en oporto | /destinos/pt/porto |
| 131 | CM-08 | caribe-mexicano | pago | que hacer en cancun si llueve | /destinos/mx/cancun |
| 132 | PE-13 | peru | pago | boletos para machu picchu | /destinos/pe/cusco |
| 133 | CL-10 | chile | pago | cuando viajar a chile | /destinos/cl |
| 134 | CN-16 | china | pago | tours en español en china | /destinos/cn |
| 135 | FT-AR-02 | argentina | free | free tour en montevideo | /destinos/uy/montevideo |
| 136 | BR-11 | brasil | pago | cuando viajar a brasil | /destinos/br |
| 137 | CO-14 | colombia | pago | itinerario colombia 10 dias | /destinos/co |
| 138 | EC-12 | ecuador | pago | cuando viajar a galapagos | /destinos/ec/islas-galapagos |
| 139 | MX-13 | mexico | pago | lucha libre en la cdmx con tour | /destinos/mx/ciudad-de-mexico |
| 140 | FT-BR-02 | brasil | free | free tour en sao paulo | /destinos/br |
| 141 | AR-09 | argentina | pago | colonia del sacramento desde buenos aires | /destinos/uy/colonia |
| 142 | EU-22 | europa | pago | seguro de viaje para europa es obligatorio | /tours?search=Europa |
| 143 | CM-09 | caribe-mexicano | pago | tours en cancun para adultos mayores | /destinos/mx/cancun |
| 144 | PE-14 | peru | pago | cuando viajar a peru | /destinos/pe |
| 145 | FT-MX-03 | mexico | free | free tour nocturno en la cdmx | /destinos/mx/ciudad-de-mexico |
| 146 | CL-11 | chile | pago | observacion de estrellas en atacama | /destinos/cl/san-pedro-de-atacama |
| 147 | BR-13 | brasil | pago | como pagar en brasil siendo turista | /destinos/br |
| 148 | CO-16 | colombia | pago | tour comuna 13 medellin | /destinos/co/medellin |
| 149 | EC-13 | ecuador | pago | que hacer en cuenca ecuador | /destinos/ec/cuenca |
| 150 | FT-CM-01 | caribe-mexicano | free | free tour en playa del carmen | /destinos/mx/cancun |
| 151 | AR-11 | argentina | pago | patagonia argentina desde mexico | /destinos/ar/el-calafate |
| 152 | EU-23 | europa | pago | etias para mexicanos | /tours?search=Europa |
| 153 | CM-11 | caribe-mexicano | pago | snorkel en cozumel | /destinos/mx/cancun |
| 154 | PE-15 | peru | pago | itinerario peru 7 dias | /destinos/pe |
| 155 | FT-EU-14 | europa | free | free tour en viena | /tours?search=Viena |
| 156 | CL-14 | chile | pago | itinerario chile 10 dias | /destinos/cl |
| 157 | BR-15 | brasil | pago | itinerario brasil 10 dias | /destinos/br |
| 158 | EC-15 | ecuador | pago | itinerario ecuador 7 dias | /destinos/ec |
| 159 | AR-12 | argentina | pago | cuando viajar a argentina | /destinos/ar |
| 160 | FT-EU-15 | europa | free | free tour en berlin | /tours?search=Berlin |
| 161 | AR-15 | argentina | pago | que hacer en ushuaia | /destinos/ar/ushuaia |
| 162 | CM-10 | caribe-mexicano | pago | cenotes cerca de tulum | /destinos/mx/tulum |
| 163 | CL-07 | chile | pago | tour de vinos cerca de santiago | /destinos/cl/santiago-de-chile |
| 164 | BR-06 | brasil | pago | teleferico del pan de azucar | /destinos/br/rio-de-janeiro |
| 165 | FT-CL-02 | chile | free | free tour en valparaiso | /destinos/cl/valparaiso |
| 166 | EC-08 | ecuador | pago | mindo desde quito | /destinos/ec/quito |
| 167 | CM-12 | caribe-mexicano | pago | vida nocturna en cancun | /destinos/mx/cancun |
| 168 | CL-09 | chile | pago | tour al cajon del maipo | /destinos/cl/santiago-de-chile |
| 169 | BR-12 | brasil | pago | que hacer en salvador de bahia | /destinos/br/salvador |
| 170 | FT-EC-02 | ecuador | free | free tour en cuenca ecuador | /destinos/ec/cuenca |
| 171 | AR-10 | argentina | pago | tour de tango en buenos aires | /destinos/ar/buenos-aires |
| 172 | EC-09 | ecuador | pago | cotopaxi desde quito | /destinos/ec/quito |
| 173 | CM-14 | caribe-mexicano | pago | temporada de sargazo en cancun | /destinos/mx/cancun |
| 174 | CL-13 | chile | pago | que hacer en viña del mar | /destinos/cl/vina-del-mar |
| 175 | FT-BR-03 | brasil | free | free tour en salvador de bahia | /destinos/br/salvador |
| 176 | BR-14 | brasil | pago | rio de janeiro con niños | /destinos/br/rio-de-janeiro |
| 177 | EC-10 | ecuador | pago | mercado de otavalo desde quito | /destinos/ec/quito |
| 178 | CL-12 | chile | pago | isla de pascua desde santiago | /destinos/cl/isla-de-pascua |
| 179 | EC-14 | ecuador | pago | mal de altura en quito | /destinos/ec/quito |
| 180 | FT-CM-02 | caribe-mexicano | free | free tour en cozumel | /destinos/mx/cozumel |

Cobertura: 180 entradas (144 pago, 36 free = 80/20). europa 38, china 16, colombia 17, mexico 15, peru 16, argentina 15, caribe-mexicano 15, chile 16, brasil 16, ecuador 16. Filas 1 a 40 = v1 sin cambios; de la 41 en adelante, los pendientes del v1 y los nuevos del mapa (`docs/seo/mapa-clusteres.md`), alternando pilares para que los nuevos arranquen pronto. En reserva (fuera del calendario): EU-24, EU-25, EU-26, AR-13, AR-16, CM-13. Filas 161 a 180 (22 dic 2026, REQ-11752): completan 15 temas por pilar, solo con inventario publicado. El término `visa china para mexicanos` lo tiene el borrador escrito a mano CN-01 y no entra al calendario.
